import time
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from limits.errors import StorageError

from app.core.config.app import AppSetting
from app.core.rate_limits import MAX_LOGIN_BODY_BYTES
from app.core.security import configure_security, validate_security_runtime
from app.features.admins.router import auth_router, get_admin_auth_usecases
from app.features.auth.router import router, get_auth_usecases


class DeniedLogin:
  def login(self, *_args):
    raise ValueError("Invalid credentials")


def make_app(**changes):
  values = {"name": "Security test", "env": "test", "port": 8000, "debug": False,
            "secret_key": "test-only-secret-for-auth-security-tests", "login_ip_limit": 10,
            "login_account_limit": 5, "login_window_seconds": 60,
            "cors_origins": "http://localhost:5173", "rate_limit_storage_uri": "memory://"}
  values.update(changes)
  config = AppSetting(_env_file=None, **values)
  application = FastAPI()
  application.include_router(router, prefix="/auth")
  application.include_router(auth_router, prefix="/auth/admin")
  application.dependency_overrides[get_auth_usecases] = DeniedLogin
  application.dependency_overrides[get_admin_auth_usecases] = DeniedLogin
  configure_security(application, config)
  return application


@pytest.mark.parametrize("path,payload", [
  ("/auth/login", {"email": "person@example.com", "password": "incorrect"}),
  ("/auth/admin/login", {"username": "staff-person", "password": "incorrect"}),
])
def test_login_has_account_limit_retry_after_and_security_headers(path, payload):
  application = make_app()
  validate_security_runtime(application)
  with TestClient(application) as client:
    for _ in range(5):
      assert client.post(path, json=payload).status_code == 401
    response = client.post(path, json=payload, headers={"Origin": "http://localhost:5173"})
  assert response.status_code == 429
  assert 1 <= int(response.headers["Retry-After"]) <= 60
  assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
  assert "Retry-After" in response.headers["access-control-expose-headers"]
  assert response.headers["cache-control"] == "no-store"
  assert response.headers["x-content-type-options"] == "nosniff"
  assert "default-src 'none'" in response.headers["content-security-policy"]


def test_ip_limit_applies_across_accounts_and_ignores_spoofed_forwarded_headers():
  application = make_app(login_ip_limit=3, login_account_limit=3)
  with TestClient(application) as client:
    responses = [client.post("/auth/login", json={"email": f"person{i}@example.com", "password": "incorrect"},
                             headers={"X-Forwarded-For": f"198.51.100.{i}"}) for i in range(4)]
  assert [response.status_code for response in responses] == [401, 401, 401, 429]


def test_account_normalization_and_route_separation():
  application = make_app(login_account_limit=1)
  with TestClient(application) as client:
    assert client.post("/auth/admin/login", json={"username": " STAFF-PERSON ", "password": "wrong"}).status_code == 401
    assert client.post("/auth/admin/login", json={"username": "staff-person", "password": "wrong"}).status_code == 429
    assert client.post("/auth/login", json={"email": "staff-person@example.com", "password": "wrong"}).status_code == 401


def test_rate_limit_window_reopens():
  application = make_app(login_ip_limit=1, login_account_limit=1, login_window_seconds=1)
  with TestClient(application) as client:
    payload = {"email": "person@example.com", "password": "incorrect"}
    assert client.post("/auth/login", json=payload).status_code == 401
    assert client.post("/auth/login", json=payload).status_code == 429
    time.sleep(1.05)
    assert client.post("/auth/login", json=payload).status_code == 401


def test_unavailable_storage_fails_closed_without_secret_disclosure(monkeypatch):
  application = make_app()

  def unavailable(*_args):
    raise StorageError(Exception("redis://:sensitive-password@redis:6379"))

  monkeypatch.setattr(application.state.login_rate_limiter, "consume", unavailable)
  with TestClient(application) as client:
    response = client.post("/auth/login", json={"email": "person@example.com", "password": "incorrect"})
  assert response.status_code == 503
  assert response.headers["Retry-After"] == "5"
  assert "sensitive-password" not in response.text


def test_startup_rejects_unavailable_storage(monkeypatch):
  application = make_app()
  monkeypatch.setattr(application.state.login_rate_limiter.storage, "check", lambda: False)
  with pytest.raises(RuntimeError, match="storage is unavailable"):
    validate_security_runtime(application)


def test_login_body_limit_and_invalid_json_do_not_bypass_ip_limit():
  application = make_app(login_ip_limit=2)
  with TestClient(application) as client:
    assert client.post("/auth/login", content=b"x" * (MAX_LOGIN_BODY_BYTES + 1)).status_code == 413
    assert client.post("/auth/login", content=b"{", headers={"Content-Type": "application/json"}).status_code == 422
    assert client.post("/auth/login", content=b"{}").status_code == 429


def test_production_host_guard_rejects_unlisted_hosts(monkeypatch):
  from app.core import rate_limits

  monkeypatch.setattr(rate_limits, "RedisStorage", lambda *_args, **_kwargs: rate_limits.MemoryStorage())
  application = make_app(env="production", public_url="https://senbox.example",
                         cors_origins="https://senbox.example", allowed_hosts="senbox.example",
                         secret_key="test-only-07fba6c51ed84929a30408db1c78239e",
                         rate_limit_storage_uri="redis://localhost:6379/0")
  with TestClient(application) as client:
    assert client.get("/auth/session", headers={"Host": "attacker.example"}).status_code == 400
    assert client.get("/auth/session", headers={"Host": "senbox.example"}).status_code == 200


def test_storage_identifiers_do_not_contain_email_or_client_address():
  limiter = make_app().state.login_rate_limiter
  identifier = limiter.identifier("192.0.2.50", "person@example.com")
  assert len(identifier) == 64
  assert "person" not in identifier
  assert "192.0.2.50" not in identifier


def test_otp_verification_has_global_challenge_limit_across_client_ips():
  application = make_app(login_ip_limit=100, login_account_limit=2)
  limiter = application.state.login_rate_limiter
  route = "/auth/otp/verify"
  challenge = "opaque-test-challenge"
  assert limiter.consume(route, "global-account", challenge).allowed
  assert limiter.consume(route, "global-account", challenge).allowed
  assert not limiter.consume(route, "global-account", challenge).allowed
  assert limiter.consume("/auth/admin/otp/verify", "global-account", challenge).allowed


@pytest.mark.parametrize("route,account", [
  ("/auth/otp/login/request", "person@example.com"),
  ("/auth/password-reset/request", "person@example.com"),
  ("/auth/password-reset/verify", "opaque-challenge"),
])
def test_new_email_auth_routes_use_account_and_ip_limits(route, account):
  application = make_app(login_ip_limit=10, login_account_limit=1)
  limiter = application.state.login_rate_limiter
  assert limiter.consume(route, "client-ip", account).allowed
  assert not limiter.consume(route, "client-ip", account).allowed
  assert limiter.consume(route, "other-client-ip", account).allowed


def test_otp_http_endpoint_is_rate_limited_even_for_invalid_payloads():
  application = make_app(login_ip_limit=2, login_account_limit=2)
  with TestClient(application) as client:
    for _ in range(2):
      assert client.post("/auth/otp/verify", json={}).status_code == 422
    response = client.post("/auth/otp/verify", json={})
    assert response.status_code == 429 and int(response.headers["Retry-After"]) >= 1
