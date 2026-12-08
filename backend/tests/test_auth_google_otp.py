"""Authentication regression tests: SQLite DB + simulated SMTP/Google endpoints.

Use the real JWT signing, OTP implementation, ORM and HTTP routing. Run with
backend requirements installed. No email or Google credentials are needed.
"""
import time
from types import SimpleNamespace
from urllib.parse import urlparse, parse_qs
from datetime import datetime, timezone

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import create_engine, select, func
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.database import Base, get_db
from app.features.auth.models import User
from app.features.admins.models import Admin
from app.features.auth.advanced_models import EmailChallenge, GoogleFlow, GoogleIdentity
from app.features.auth import email_otp, google_oauth
from app.features.auth.router import router
from app.features.admins.router import auth_router as admin_router
from app.shared.services.password import PasswordService
from app.shared.services.tokens import AccessTokenService

ORIGIN = "https://senbox.example"
CALLBACK = ORIGIN + "/api/auth/google/callback"


@pytest.fixture
def auth_env(monkeypatch):
  monkeypatch.setattr(settings.app, "email_otp_enabled", True)
  monkeypatch.setattr(settings.app, "admin_email_otp_enabled", True)
  monkeypatch.setattr(settings.app, "root_admin_otp_email", "root@example.com")
  monkeypatch.setattr(settings.app, "google_client_id", "fake-client.apps.googleusercontent.com")
  monkeypatch.setattr(settings.app, "google_client_secret", SecretStr("not-a-real-google-secret"))
  monkeypatch.setattr(settings.app, "google_redirect_uri", CALLBACK)
  monkeypatch.setattr(settings.app, "public_url", ORIGIN)
  monkeypatch.setattr(settings.app, "secret_key", SecretStr("unit-test-only-secret-for-otp-and-jwt-32-bytes"))
  engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
  Base.metadata.create_all(engine, tables=[User.__table__, Admin.__table__, EmailChallenge.__table__, GoogleFlow.__table__, GoogleIdentity.__table__])
  Session = sessionmaker(bind=engine, autoflush=False)
  sent = []
  monkeypatch.setattr(email_otp, "send_otp", lambda email, code: sent.append((email, code)))
  api = FastAPI()
  api.include_router(router, prefix="/auth")
  api.include_router(admin_router, prefix="/auth/admin")
  def override():
    with Session() as db:
      yield db
  api.dependency_overrides[get_db] = override
  with TestClient(api, base_url=ORIGIN, follow_redirects=False) as client:
    yield client, Session, sent
  engine.dispose()


def new_user(Session, email="person@example.com", password="strong-password"):
  with Session() as db:
    user = User(email=email, password_hash=PasswordService().hash(password), active_at=datetime.now(timezone.utc))
    db.add(user); db.commit(); return user.id


def register(client, email="person@example.com"):
  return client.post("/auth/register", json={"email": email, "password": "strong-password"})


def login(client, email="person@example.com", password="strong-password"):
  return client.post("/auth/login", json={"email": email, "password": password})


def request_passwordless_login(client, email="person@example.com"):
  return client.post("/auth/otp/login/request", json={"email": email})


def request_password_reset(client, email="person@example.com"):
  return client.post("/auth/password-reset/request", json={"email": email})


def verify(client, challenge, code, admin=False):
  route = "/auth/admin/otp/verify" if admin else "/auth/otp/verify"
  return client.post(route, json={"challenge_id": challenge, "code": code})


def test_register_requires_email_verification_before_creating_account(auth_env):
  client, Session, sent = auth_env
  response = register(client)
  assert response.status_code == 201
  challenge = response.json()["challenge_id"]
  assert "access_token" not in response.json()
  assert sent[-1][0] == "person@example.com"
  with Session() as db:
    assert db.scalar(select(func.count()).select_from(User)) == 0
    row = db.get(EmailChallenge, email_otp.key_for(challenge))
    assert row.digest != sent[-1][1]
    assert row.password_hash != "strong-password"
  response = verify(client, challenge, sent[-1][1])
  assert response.status_code == 200
  assert AccessTokenService().decode(response.json()["access_token"])
  assert verify(client, challenge, sent[-1][1]).status_code == 401
  assert login(client).json()["otp_required"] is True


def test_login_no_token_until_otp_and_wrong_password_does_not_send(auth_env):
  client, Session, sent = auth_env
  user_id = new_user(Session)
  assert login(client, password="wrong").status_code == 401
  assert not sent
  response = login(client)
  assert response.status_code == 200 and "access_token" not in response.json()
  challenge = response.json()["challenge_id"]
  code = sent[-1][1]
  wrong = "000000" if code != "000000" else "000001"
  assert verify(client, challenge, wrong).status_code == 401
  ok = verify(client, challenge, code)
  assert ok.status_code == 200
  assert AccessTokenService().decode(ok.json()["access_token"]) == user_id
  assert verify(client, challenge, code).status_code == 401


def test_passwordless_otp_login_requires_a_valid_email_code(auth_env):
  client, Session, sent = auth_env
  user_id = new_user(Session)
  response = request_passwordless_login(client)
  assert response.status_code == 200
  assert response.json()["otp_required"] is True
  assert sent[-1][0] == "person@example.com"
  challenge = response.json()["challenge_id"]
  assert "access_token" not in response.json()
  result = verify(client, challenge, sent[-1][1])
  assert result.status_code == 200
  assert AccessTokenService().decode(result.json()["access_token"]) == user_id
  assert verify(client, challenge, sent[-1][1]).status_code == 401


def test_passwordless_login_does_not_disclose_unknown_email(auth_env):
  client, Session, sent = auth_env
  response = request_passwordless_login(client, "unknown@example.com")
  assert response.status_code == 200
  assert response.json()["otp_required"] is True
  assert not sent
  challenge = response.json()["challenge_id"]
  assert verify(client, challenge, "000000").status_code == 401
  with Session() as db:
    row = db.get(EmailChallenge, email_otp.key_for(challenge))
    row.sent_at -= 61
    db.commit()
  assert client.post("/auth/otp/resend", json={"challenge_id": challenge}).status_code == 200
  assert not sent


def test_password_reset_changes_password_only_after_email_code(auth_env):
  client, Session, sent = auth_env
  user_id = new_user(Session)
  response = request_password_reset(client)
  assert response.status_code == 200
  assert response.json()["otp_required"] is True
  assert sent[-1][0] == "person@example.com"
  challenge = response.json()["challenge_id"]
  code = sent[-1][1]
  wrong = "000000" if code != "000000" else "000001"
  payload = {"challenge_id": challenge, "code": wrong, "new_password": "updated-password"}
  assert client.post("/auth/password-reset/verify", json=payload).status_code == 401
  with Session() as db:
    user = db.get(User, user_id)
    assert PasswordService().verify("strong-password", user.password_hash)
  payload["code"] = code
  result = client.post("/auth/password-reset/verify", json=payload)
  assert result.status_code == 200
  assert result.json() == {"password_reset": True}
  assert verify(client, challenge, code).status_code == 401
  with Session() as db:
    user = db.get(User, user_id)
    assert PasswordService().verify("updated-password", user.password_hash)
    assert not PasswordService().verify("strong-password", user.password_hash)
  assert login(client, password="strong-password").status_code == 401
  assert login(client, password="updated-password").json()["otp_required"] is True


def test_password_reset_does_not_disclose_unknown_email(auth_env):
  client, Session, sent = auth_env
  response = request_password_reset(client, "unknown@example.com")
  assert response.status_code == 200
  assert response.json()["otp_required"] is True
  assert not sent
  challenge = response.json()["challenge_id"]
  assert client.post("/auth/password-reset/verify", json={
    "challenge_id": challenge,
    "code": "000000",
    "new_password": "updated-password",
  }).status_code == 401
  assert not sent


def test_password_reset_challenge_is_not_valid_for_login_otp(auth_env):
  client, Session, sent = auth_env
  new_user(Session)
  challenge = request_password_reset(client).json()["challenge_id"]
  code = sent[-1][1]
  assert verify(client, challenge, code).status_code == 401
  result = client.post("/auth/password-reset/verify", json={
    "challenge_id": challenge,
    "code": code,
    "new_password": "updated-password",
  })
  assert result.status_code == 200


def test_five_wrong_attempts_block_even_correct_code(auth_env):
  client, Session, sent = auth_env
  new_user(Session)
  challenge = login(client).json()["challenge_id"]
  code = sent[-1][1]
  wrong = "000000" if code != "000000" else "000001"
  for _ in range(5): assert verify(client, challenge, wrong).status_code == 401
  assert verify(client, challenge, code).status_code == 401


def test_expiry_and_resend_does_not_extend_lifetime(auth_env):
  client, Session, sent = auth_env
  new_user(Session)
  challenge = login(client).json()["challenge_id"]
  first = sent[-1][1]
  payload = {"challenge_id": challenge}
  assert client.post("/auth/otp/resend", json=payload).status_code == 429
  with Session() as db:
    row = db.get(EmailChallenge, email_otp.key_for(challenge))
    expires = row.expires_at
    row.sent_at -= 61
    db.commit()
  assert client.post("/auth/otp/resend", json=payload).status_code == 200
  new = sent[-1][1]
  assert new != first
  assert verify(client, challenge, first).status_code == 401
  with Session() as db:
    row = db.get(EmailChallenge, email_otp.key_for(challenge))
    assert row.expires_at == expires and row.attempts == 1
    row.expires_at = int(time.time()) - 1
    db.commit()
  assert verify(client, challenge, new).status_code == 401


def test_smtp_outage_never_issues_token_or_creates_registration(auth_env, monkeypatch):
  client, Session, sent = auth_env
  def unavailable(*args): raise HTTPException(503, "Email verification temporarily unavailable")
  monkeypatch.setattr(email_otp, "send_otp", unavailable)
  response = register(client)
  assert response.status_code == 503 and "access_token" not in response.json()
  with Session() as db:
    assert db.scalar(select(func.count()).select_from(User)) == 0
    assert db.scalar(select(func.count()).select_from(EmailChallenge)) == 0


def test_admin_otp_is_separate_and_never_customer_token(auth_env):
  client, Session, sent = auth_env
  with Session() as db:
    root = Admin(username="root", password_hash=PasswordService().hash("strong-password"), active_at=datetime.now(timezone.utc))
    db.add(root); db.commit(); root_id = root.id
  result = client.post("/auth/admin/login", json={"username": "root", "password": "strong-password"})
  assert result.status_code == 200 and "access_token" not in result.json()
  challenge = result.json()["challenge_id"]
  assert sent[-1][0] == "root@example.com"
  code = sent[-1][1]
  assert verify(client, challenge, code).status_code == 401
  done = verify(client, challenge, code, admin=True)
  assert done.status_code == 200
  token = done.json()["access_token"]
  assert AccessTokenService().decode_admin(token) == root_id
  with pytest.raises(ValueError): AccessTokenService().decode(token)
  assert verify(client, challenge, code, admin=True).status_code == 401


def test_customer_challenge_cannot_be_used_on_admin_endpoint(auth_env):
  client, Session, sent = auth_env
  challenge = register(client).json()["challenge_id"]
  assert verify(client, challenge, sent[-1][1], admin=True).status_code == 401
  assert verify(client, challenge, sent[-1][1]).status_code == 200


def begin_google(client):
  response = client.post("/auth/google/start", json={}, headers={"Origin": ORIGIN})
  assert response.status_code == 200
  params = parse_qs(urlparse(response.json()["authorization_url"]).query)
  assert params["code_challenge_method"] == ["S256"]
  assert params["scope"] == ["openid email"]
  assert params["redirect_uri"] == [CALLBACK]
  assert "HttpOnly" in response.headers["set-cookie"] and "Secure" in response.headers["set-cookie"]
  return params["state"][0]


def test_google_pkce_state_and_redeem_once(auth_env, monkeypatch):
  client, Session, sent = auth_env
  state = begin_google(client)
  def exchange(code, verifier, nonce):
    assert code == "test-code" and len(verifier) >= 43 and len(nonce) >= 32
    return {"subject": "google-user-1", "email": "google@example.com"}
  monkeypatch.setattr(google_oauth, "exchange", exchange)
  response = client.get("/auth/google/callback", params={"code": "test-code", "state": state})
  assert response.status_code == 303 and response.headers["location"] == ORIGIN + "/login?google=ready"
  assert "access_token" not in response.headers["location"]
  assert client.post("/auth/google/redeem", headers={"Origin": "https://evil.example"}).status_code == 403
  done = client.post("/auth/google/redeem", headers={"Origin": ORIGIN})
  assert done.status_code == 200
  user_id = AccessTokenService().decode(done.json()["access_token"])
  assert client.post("/auth/google/redeem", headers={"Origin": ORIGIN}).status_code == 401
  with Session() as db:
    assert db.get(GoogleIdentity, "google-user-1").user_id == user_id
  assert client.get("/auth/google/callback", params={"code": "test-code", "state": state}).headers["location"].endswith("google=error")


def test_google_wrong_browser_state_and_origin_rejected(auth_env, monkeypatch):
  client, Session, sent = auth_env
  assert client.post("/auth/google/start", headers={"Origin": "https://evil.example"}).status_code == 403
  state = begin_google(client)
  client.cookies.clear()
  monkeypatch.setattr(google_oauth, "exchange", lambda *args: pytest.fail("Must not exchange without browser binding"))
  assert client.get("/auth/google/callback", params={"code": "test-code", "state": state}).headers["location"].endswith("google=error")


def test_google_does_not_auto_link_existing_password_account(auth_env, monkeypatch):
  client, Session, sent = auth_env
  new_user(Session, "existing@example.com")
  state = begin_google(client)
  monkeypatch.setattr(google_oauth, "exchange", lambda *args: {"subject": "unlinked-google-sub", "email": "existing@example.com"})
  response = client.get("/auth/google/callback", params={"code": "test-code", "state": state})
  assert response.headers["location"].endswith("google=error")
  assert client.post("/auth/google/redeem", headers={"Origin": ORIGIN}).status_code == 401
  with Session() as db:
    assert db.get(GoogleIdentity, "unlinked-google-sub") is None


@pytest.mark.parametrize("changed", ["nonce", "aud", "iss", "email_verified", "exp", "azp", "signature"])
def test_google_id_token_checks_real_rsa_signature_and_claims(auth_env, monkeypatch, changed):
  private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
  other = rsa.generate_private_key(public_exponent=65537, key_size=2048) if changed == "signature" else private
  monkeypatch.setattr(google_oauth.JWKS, "get_signing_key_from_jwt", lambda token: SimpleNamespace(key=private.public_key()))
  now = int(time.time())
  claims = {"iss": "https://accounts.google.com", "aud": settings.app.google_client_id,
            "exp": now + 300, "iat": now, "sub": "google-user", "nonce": "expected-nonce",
            "email": "google@example.com", "email_verified": True}
  good = jwt.encode(claims, private, algorithm="RS256")
  assert google_oauth.verify_id_token(good, "expected-nonce")["subject"] == "google-user"
  changes = {"nonce": "wrong", "aud": "another-client", "iss": "https://evil.example", "email_verified": False, "exp": now - 1, "azp": "another-client"}
  if changed != "signature": claims[changed] = changes[changed]
  bad = jwt.encode(claims, other, algorithm="RS256")
  with pytest.raises((ValueError, jwt.PyJWTError)):
    google_oauth.verify_id_token(bad, "expected-nonce")


def test_otp_is_bound_to_challenge_and_current_password(auth_env):
  client, Session, sent = auth_env
  first_id = new_user(Session)
  new_user(Session, "second@example.com")
  first = login(client).json()["challenge_id"]
  code = sent[-1][1]
  second = login(client, email="second@example.com").json()["challenge_id"]
  other_code = sent[-1][1]
  if code != other_code:
    assert verify(client, first, other_code).status_code == 401
  with Session() as db:
    user = db.get(User, first_id)
    user.password_hash = PasswordService().hash("changed-password")
    db.commit()
  assert verify(client, first, code).status_code == 401
  assert verify(client, second, other_code).status_code == 200


def test_google_repeat_login_uses_stable_subject_and_no_duplicate_users(auth_env, monkeypatch):
  client, Session, sent = auth_env
  monkeypatch.setattr(google_oauth, "exchange", lambda *args: {"subject": "google-stable", "email": "google@example.com"})
  ids = []
  for _ in range(2):
    state = begin_google(client)
    assert client.get("/auth/google/callback", params={"state": state, "code": "test-code"}).headers["location"].endswith("google=ready")
    response = client.post("/auth/google/redeem", headers={"Origin": ORIGIN})
    ids.append(AccessTokenService().decode(response.json()["access_token"]))
  assert ids[0] == ids[1]
  with Session() as db:
    assert db.scalar(select(func.count()).select_from(User)) == 1


def test_google_expired_state_never_calls_provider(auth_env, monkeypatch):
  client, Session, sent = auth_env
  state = begin_google(client)
  with Session() as db:
    flow = db.get(GoogleFlow, email_otp.key_for(state))
    flow.expires_at = int(time.time()) - 1
    db.commit()
  monkeypatch.setattr(google_oauth, "exchange", lambda *args: pytest.fail("expired state must not contact Google"))
  assert client.get("/auth/google/callback", params={"state": state, "code": "test-code"}).headers["location"].endswith("google=error")


def test_admin_with_no_email_fails_closed(auth_env, monkeypatch):
  client, Session, sent = auth_env
  with Session() as db:
    staff = Admin(username="staff-test", password_hash=PasswordService().hash("strong-password"), active_at=datetime.now(timezone.utc))
    db.add(staff); db.commit()
  response = client.post("/auth/admin/login", json={"username": "staff-test", "password": "strong-password"})
  assert response.status_code == 503 and "access_token" not in response.json()
  assert not sent


def test_google_provider_failure_cannot_mint_token(auth_env, monkeypatch):
  client, Session, sent = auth_env
  state = begin_google(client)
  def unavailable(*args): raise HTTPException(401, "Google sign-in could not be verified")
  monkeypatch.setattr(google_oauth, "exchange", unavailable)
  assert client.get("/auth/google/callback", params={"state": state, "code": "test-code"}).headers["location"].endswith("google=error")
  assert client.post("/auth/google/redeem", headers={"Origin": ORIGIN}).status_code == 401
  with Session() as db:
    assert db.scalar(select(func.count()).select_from(User)) == 0


def test_concurrent_otp_claim_has_one_winner(auth_env, tmp_path, monkeypatch):
  from concurrent.futures import ThreadPoolExecutor
  from threading import Barrier
  client, Session, sent = auth_env
  engine = create_engine(f"sqlite:///{tmp_path / 'otp-race.sqlite'}", connect_args={"timeout": 10})
  Base.metadata.create_all(engine, tables=[User.__table__, Admin.__table__, EmailChallenge.__table__])
  Local = sessionmaker(bind=engine, autoflush=False)
  user_id = new_user(Local)
  with Local() as db:
    user = db.get(User, user_id)
    challenge = email_otp.issue(db, user.email, user.password_hash, "login", user.id)["challenge_id"]
  code = sent[-1][1]
  original = email_otp.otp_digest
  barrier = Barrier(2, timeout=10)
  def simultaneous(key, otp):
    result = original(key, otp)
    barrier.wait()
    return result
  monkeypatch.setattr(email_otp, "otp_digest", simultaneous)
  def attempt():
    with Local() as db:
      try:
        response = email_otp.verify(db, challenge, code)
        return 200 if AccessTokenService().decode(response.access_token) == user_id else 500
      except HTTPException as exc:
        return exc.status_code
  with ThreadPoolExecutor(max_workers=2) as pool:
    futures = [pool.submit(attempt) for _ in range(2)]
    assert sorted(f.result(timeout=20) for f in futures) == [200, 401]
  engine.dispose()


def test_google_exchange_posts_code_verifier_and_never_exposes_provider_tokens(auth_env, monkeypatch):
  import io
  import json
  from urllib.parse import parse_qs
  client, Session, sent = auth_env
  seen = []
  def fake_urlopen(request, timeout):
    seen.append(request)
    return io.BytesIO(json.dumps({"id_token": "fake-signed-id-token", "access_token": "never-expose-google-access-token"}).encode())
  monkeypatch.setattr(google_oauth, "urlopen", fake_urlopen)
  monkeypatch.setattr(google_oauth, "verify_id_token", lambda token, nonce: {"subject": "checked-sub", "email": "google@example.com"})
  result = google_oauth.exchange("test-code", "test-verifier", "test-nonce")
  fields = parse_qs(seen[0].data.decode())
  assert fields["code_verifier"] == ["test-verifier"] and fields["code"] == ["test-code"]
  assert fields["redirect_uri"] == [CALLBACK] and fields["grant_type"] == ["authorization_code"]
  assert seen[0].full_url == google_oauth.TOKEN
  assert result == {"subject": "checked-sub", "email": "google@example.com"}
