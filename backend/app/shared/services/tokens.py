from datetime import datetime, timedelta, timezone
from typing import Any, Literal
from uuid import UUID

import jwt

from app.core.config import settings


class AccessTokenService:
  def create(
    self,
    user_id: UUID,
    email: str,
    principal_type: Literal["user", "admin"] = "user",
  ) -> str:
    now = datetime.now(timezone.utc)
    payload = {
      "sub": str(user_id),
      "email": email,
      "type": "access",
      "principal_type": principal_type,
      "iat": now,
      "exp": now + timedelta(minutes=settings.app.access_token_expire_minutes),
    }
    return jwt.encode(payload, settings.app.secret_key.get_secret_value(), algorithm="HS256")

  def decode(self, token: str) -> UUID:
    payload = self._decode_payload(token)
    if payload.get("principal_type") != "user":
      raise ValueError("Invalid user access token")
    return self._decode_subject(payload)

  def decode_admin(self, token: str) -> UUID:
    payload = self._decode_payload(token)
    if payload.get("principal_type") != "admin":
      raise ValueError("Invalid admin access token")
    return self._decode_subject(payload)

  def _decode_payload(self, token: str) -> dict[str, Any]:
    try:
      payload = jwt.decode(
        token,
        settings.app.secret_key.get_secret_value(),
        algorithms=["HS256"],
        options={"require": ["sub", "exp", "iat", "type", "principal_type"]},
      )
      if payload.get("type") != "access":
        raise ValueError("Invalid token type")
      return payload
    except (jwt.PyJWTError, KeyError, TypeError, ValueError) as exc:
      raise ValueError("Invalid access token") from exc

  @staticmethod
  def _decode_subject(payload: dict[str, Any]) -> UUID:
    try:
      return UUID(payload["sub"])
    except (KeyError, TypeError, ValueError) as exc:
      raise ValueError("Invalid access token") from exc

  @property
  def expires_in(self) -> int:
    return settings.app.access_token_expire_minutes * 60
