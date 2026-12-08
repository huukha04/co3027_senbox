"""Google OpenID Connect authorization code flow with PKCE and one-time handoff.

Only Customer identities are created. Existing local accounts are never linked
implicitly by an email address. Google's tokens are not persisted or returned.
"""
import base64
import hashlib
import hmac
import json
import secrets
import time
from datetime import datetime, timezone
from urllib.parse import urlencode
from urllib.request import Request as UrlRequest, urlopen

import jwt
from fastapi import HTTPException, Request
from fastapi.responses import RedirectResponse, JSONResponse
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.features.auth.advanced_models import GoogleFlow, GoogleIdentity
from app.features.auth.email_otp import key_for, token_response
from app.features.auth.models import User
from app.features.auth.repositories import AuthRepository
from app.shared.services.password import PasswordService

AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN = "https://oauth2.googleapis.com/token"
JWKS = jwt.PyJWKClient("https://www.googleapis.com/oauth2/v3/certs", timeout=8)
STATE_COOKIE = "senbox_google_browser"
REDEEM_COOKIE = "senbox_google_redeem"
FLOW_TTL = 600
REDEEM_TTL = 120


def enabled() -> bool:
  app = settings.app
  return bool(app.google_client_id and app.google_client_secret and app.google_redirect_uri)


def ensure_enabled() -> None:
  if not enabled():
    raise HTTPException(503, "Google sign-in is not configured")


def require_browser_origin(request: Request) -> None:
  # Browser POSTs initiating or redeeming login must come from the SenBox origin.
  origin = request.headers.get("origin", "")
  if origin != settings.app.public_url.rstrip("/"):
    raise HTTPException(403, "Invalid authentication origin")


def set_cookie(response, name, value, ttl):
  response.set_cookie(name, value, max_age=ttl, httponly=True, samesite="lax",
                      secure=settings.app.public_url.startswith("https://"), path="/")


def clear_cookie(response, name):
  response.delete_cookie(name, path="/", httponly=True, samesite="lax",
                         secure=settings.app.public_url.startswith("https://"))


def start(db: Session, request: Request):
  ensure_enabled()
  require_browser_origin(request)
  now = int(time.time())
  state = secrets.token_urlsafe(32)
  browser = secrets.token_urlsafe(32)
  nonce = secrets.token_urlsafe(32)
  verifier = secrets.token_urlsafe(64)
  challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
  db.execute(delete(GoogleFlow).where(GoogleFlow.expires_at <= now))
  db.add(GoogleFlow(key=key_for(state), purpose="authorize", browser_hash=key_for(browser),
                    nonce=nonce, verifier=verifier, expires_at=now + FLOW_TTL))
  db.commit()
  app = settings.app
  params = {"client_id": app.google_client_id, "redirect_uri": app.google_redirect_uri,
            "response_type": "code", "scope": "openid email", "state": state,
            "nonce": nonce, "code_challenge": challenge, "code_challenge_method": "S256",
            "prompt": "select_account"}
  response = JSONResponse({"authorization_url": AUTHORIZE + "?" + urlencode(params)})
  set_cookie(response, STATE_COOKIE, browser, FLOW_TTL)
  clear_cookie(response, REDEEM_COOKIE)
  return response


def consume_flow(db, value, purpose, browser=None):
  if not value or len(value) > 128:
    raise HTTPException(401, "Invalid or expired Google sign-in")
  key = key_for(value)
  row = db.get(GoogleFlow, key)
  now = int(time.time())
  if row is None or row.purpose != purpose or row.expires_at <= now:
    raise HTTPException(401, "Invalid or expired Google sign-in")
  if purpose == "authorize" and (not browser or not row.browser_hash or not hmac.compare_digest(row.browser_hash, key_for(browser))):
    raise HTTPException(401, "Invalid or expired Google sign-in")
  result = (row.nonce, row.verifier, row.user_id)
  count = db.execute(delete(GoogleFlow).where(GoogleFlow.key == key, GoogleFlow.purpose == purpose,
                    GoogleFlow.expires_at > now), execution_options={"synchronize_session": False}).rowcount
  if count != 1:
    db.rollback()
    raise HTTPException(401, "Invalid or expired Google sign-in")
  db.commit()
  return result


def verify_id_token(raw: str, nonce: str) -> dict:
  if not isinstance(raw, str) or len(raw) > 16384:
    raise ValueError("Invalid ID token")
  key = JWKS.get_signing_key_from_jwt(raw).key
  claims = jwt.decode(raw, key, algorithms=["RS256"], audience=settings.app.google_client_id,
                      issuer=["https://accounts.google.com", "accounts.google.com"],
                      options={"require": ["iss", "aud", "exp", "iat", "sub", "nonce", "email", "email_verified"]})
  if (not isinstance(claims["nonce"], str) or not hmac.compare_digest(claims["nonce"], nonce)
      or claims["email_verified"] is not True
      or not isinstance(claims["sub"], str) or not 1 <= len(claims["sub"]) <= 255
      or ("azp" in claims and claims["azp"] != settings.app.google_client_id)
      or (isinstance(claims["aud"], list) and len(claims["aud"]) > 1 and claims.get("azp") != settings.app.google_client_id)):
    raise ValueError("Invalid Google identity claims")
  email = TypeAdapter(EmailStr).validate_python(claims["email"]).strip().lower()
  if len(email) > 255:
    raise ValueError("Invalid Google email")
  return {"subject": claims["sub"], "email": email}


def exchange(code: str, verifier: str, nonce: str):
  app = settings.app
  body = urlencode({"grant_type": "authorization_code", "code": code,
                    "client_id": app.google_client_id, "client_secret": app.google_client_secret.get_secret_value(),
                    "redirect_uri": app.google_redirect_uri, "code_verifier": verifier}).encode()
  try:
    req = UrlRequest(TOKEN, data=body, headers={"Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json"})
    with urlopen(req, timeout=10) as response:
      data = json.loads(response.read(65_537))
    return verify_id_token(data["id_token"], nonce)
  except (OSError, ValueError, TypeError, KeyError, jwt.PyJWTError, ValidationError):
    # Never expose provider response bodies, codes, tokens or secrets in errors/logs.
    raise HTTPException(401, "Google sign-in could not be verified") from None


def resolve_identity(db: Session, subject: str, email: str) -> User:
  repo = AuthRepository(db)
  identity = db.get(GoogleIdentity, subject)
  if identity is not None:
    user = repo.find_user_by_id(identity.user_id)
    if user is None or user.active_at is None or user.email != email:
      raise HTTPException(409, "Google account is unavailable or its email changed")
    return user
  if repo.find_user_by_email(email) is not None:
    raise HTTPException(409, "An account already uses this email; use password sign-in")
  # Unknown, unguessable random password; Google never becomes an admin principal.
  user = User(email=email, password_hash=PasswordService().hash(secrets.token_urlsafe(48)),
              active_at=datetime.now(timezone.utc))
  db.add(user)
  db.flush()
  db.add(GoogleIdentity(subject=subject, user_id=user.id))
  db.flush()
  return user


def callback(db: Session, request: Request, state: str | None, code: str | None, error: str | None):
  ensure_enabled()
  result = "error"
  handoff = None
  try:
    nonce, verifier, _ = consume_flow(db, state, "authorize", request.cookies.get(STATE_COOKIE))
    if error or not code or len(code) > 4096:
      raise HTTPException(401, "Google sign-in was cancelled")
    claims = exchange(code, verifier, nonce)
    user = resolve_identity(db, **claims)
    handoff = secrets.token_urlsafe(32)
    db.add(GoogleFlow(key=key_for(handoff), purpose="redeem", user_id=user.id,
                      expires_at=int(time.time()) + REDEEM_TTL))
    db.commit()
    result = "ready"
  except (HTTPException, IntegrityError):
    db.rollback()
  response = RedirectResponse(settings.app.public_url.rstrip("/") + "/login?google=" + result, status_code=303)
  clear_cookie(response, STATE_COOKIE)
  if handoff and result == "ready":
    set_cookie(response, REDEEM_COOKIE, handoff, REDEEM_TTL)
  else:
    clear_cookie(response, REDEEM_COOKIE)
  return response


def redeem(db: Session, request: Request):
  ensure_enabled()
  require_browser_origin(request)
  _, _, user_id = consume_flow(db, request.cookies.get(REDEEM_COOKIE), "redeem")
  user = AuthRepository(db).find_user_by_id(user_id)
  if user is None or user.active_at is None:
    raise HTTPException(401, "Google account is unavailable")
  response = JSONResponse(token_response(user).model_dump(mode="json"))
  clear_cookie(response, REDEEM_COOKIE)
  return response
