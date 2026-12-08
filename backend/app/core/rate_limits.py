"""Login protection using atomic limits storage operations."""

import hashlib
import hmac
import json
import logging
import math
import time
from dataclasses import dataclass

from limits import RateLimitItemPerSecond
from limits.errors import StorageError
from limits.storage import MemoryStorage, RedisStorage
from limits.strategies import MovingWindowRateLimiter
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.config.app import AppSetting

logger = logging.getLogger(__name__)
LOGIN_PATHS = {
  "/auth/login": "email", "/auth/admin/login": "username",
  "/auth/register": "email", "/auth/otp/verify": "challenge_id",
  "/auth/otp/resend": "challenge_id", "/auth/otp/login/request": "email",
  "/auth/password-reset/request": "email", "/auth/password-reset/verify": "challenge_id",
  "/auth/google/start": None,
  "/auth/google/redeem": None,
  "/auth/admin/otp/verify": "challenge_id", "/auth/admin/otp/resend": "challenge_id",
}
MAX_LOGIN_BODY_BYTES = 16_384


@dataclass(frozen=True)
class LimitDecision:
  allowed: bool
  retry_after: int = 0


class LoginRateLimiter:
  def __init__(self, config: AppSetting):
    uri = config.rate_limit_storage_uri.get_secret_value()
    if config.is_production and uri == "memory://":
      raise ValueError("Production rate limiting requires shared Redis storage")
    self.storage = (
      MemoryStorage()
      if uri == "memory://"
      else RedisStorage(uri, key_prefix="SENBOX_LOGIN", wrap_exceptions=True,
                        socket_connect_timeout=1, socket_timeout=1)
    )
    self.strategy = MovingWindowRateLimiter(self.storage)
    self.ip_limit = RateLimitItemPerSecond(config.login_ip_limit, config.login_window_seconds)
    self.account_limit = RateLimitItemPerSecond(config.login_account_limit, config.login_window_seconds)
    self.key = config.secret_key.get_secret_value().encode("utf-8")

  def identifier(self, *parts: str) -> str:
    message = json.dumps(parts, ensure_ascii=True, separators=(",", ":")).encode("utf-8")
    return hmac.new(self.key, message, hashlib.sha256).hexdigest()

  def consume(self, route: str, client: str, account: str | None = None) -> LimitDecision:
    limit = self.ip_limit if account is None else self.account_limit
    kind = "ip" if account is None else "account-ip"
    key = self.identifier(client, account or "")
    if self.strategy.hit(limit, route, kind, key):
      return LimitDecision(True)
    window = self.strategy.get_window_stats(limit, route, kind, key)
    return LimitDecision(False, max(1, math.ceil(window.reset_time - time.time())))

  def validate_storage(self) -> None:
    try:
      healthy = self.storage.check()
    except (StorageError, OSError):
      raise RuntimeError("Login protection storage is unavailable") from None
    if not healthy:
      raise RuntimeError("Login protection storage is unavailable")


class LoginProtectionMiddleware:
  def __init__(self, app: ASGIApp, limiter: LoginRateLimiter):
    self.app = app
    self.limiter = limiter

  async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
    path = scope.get("path", "").rstrip("/")
    if scope["type"] != "http" or scope.get("method") != "POST" or path not in LOGIN_PATHS:
      await self.app(scope, receive, send)
      return
    # Only the ASGI peer is used. Configure Uvicorn to trust specific proxy IPs.
    client = scope.get("client")
    client_host = str(client[0]) if client else "unknown"
    if not await self._consume(scope, receive, send, path, client_host):
      return
    chunks = []
    size = 0
    while True:
      message = await receive()
      if message["type"] == "http.disconnect":
        return
      chunk = message.get("body", b"")
      size += len(chunk)
      if size > MAX_LOGIN_BODY_BYTES:
        await JSONResponse({"detail": "Login request is too large"}, status_code=413)(scope, receive, send)
        return
      chunks.append(chunk)
      if not message.get("more_body", False):
        break
    body = b"".join(chunks)
    try:
      payload = json.loads(body)
      value = payload.get(LOGIN_PATHS[path]) if isinstance(payload, dict) else None
      account = value.strip().casefold() if isinstance(value, str) else None
    except (ValueError, UnicodeDecodeError):
      account = None
    if account and not await self._consume(scope, receive, send, path, client_host, account):
      return
    # OTP issuance and verification also have a global account/challenge limit,
    # independent of changing client IPs.
    if account and path in {
      "/auth/login", "/auth/admin/login", "/auth/register", "/auth/otp/verify",
      "/auth/otp/resend", "/auth/otp/login/request", "/auth/password-reset/request",
      "/auth/password-reset/verify", "/auth/admin/otp/verify", "/auth/admin/otp/resend",
    }:
      if not await self._consume(scope, receive, send, path, "global-account", account):
        return
    consumed = False

    async def replay_body() -> Message:
      nonlocal consumed
      if not consumed:
        consumed = True
        return {"type": "http.request", "body": body, "more_body": False}
      return await receive()

    await self.app(scope, replay_body, send)

  async def _consume(self, scope, receive, send, path, client_host, account=None) -> bool:
    try:
      decision = await run_in_threadpool(self.limiter.consume, path, client_host, account)
    except (StorageError, OSError):
      logger.warning("Login protection storage is unavailable")
      response = JSONResponse(
        {"detail": "Sign-in protection is temporarily unavailable. Please try again later."},
        status_code=503, headers={"Retry-After": "5", "Cache-Control": "no-store"},
      )
      await response(scope, receive, send)
      return False
    if decision.allowed:
      return True
    response = JSONResponse(
      {"detail": "Too many sign-in attempts. Please try again later."},
      status_code=429, headers={"Retry-After": str(decision.retry_after), "Cache-Control": "no-store"},
    )
    await response(scope, receive, send)
    return False
