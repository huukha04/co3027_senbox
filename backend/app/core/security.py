from fastapi import FastAPI
from starlette.datastructures import MutableHeaders
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.config import settings
from app.core.config.app import AppSetting
from app.core.rate_limits import LoginProtectionMiddleware, LoginRateLimiter


class SecurityHeadersMiddleware:
  def __init__(self, app: ASGIApp):
    self.app = app

  async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
    if scope["type"] != "http":
      await self.app(scope, receive, send)
      return

    async def secure_response(message: Message) -> None:
      if message["type"] == "http.response.start":
        headers = MutableHeaders(scope=message)
        headers.setdefault("X-Content-Type-Options", "nosniff")
        headers.setdefault("X-Frame-Options", "DENY")
        headers.setdefault("Referrer-Policy", "no-referrer")
        if headers.get("content-type", "").startswith("application/json"):
          headers.setdefault("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        if scope.get("path", "").startswith(("/auth/", "/admin/", "/customer/", "/payments/", "/orders", "/checkout/", "/grooming/bookings")):
          headers["Cache-Control"] = "no-store"
      await send(message)

    await self.app(scope, receive, secure_response)


def configure_security(app: FastAPI, config: AppSetting | None = None) -> None:
  selected = settings.app if config is None else config
  limiter = LoginRateLimiter(selected)
  app.state.login_rate_limiter = limiter
  app.add_middleware(LoginProtectionMiddleware, limiter=limiter)
  app.add_middleware(
    CORSMiddleware, allow_origins=selected.cors_origin_list,
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
    expose_headers=["Retry-After"],
  )
  if selected.is_production:
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=selected.allowed_host_list)
  app.add_middleware(SecurityHeadersMiddleware)


def validate_security_runtime(app: FastAPI) -> None:
  app.state.login_rate_limiter.validate_storage()
