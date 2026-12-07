from datetime import datetime, timedelta, timezone
from uuid import uuid4

import jwt
import pytest

from app.core.config import settings
from app.shared.services.password import PasswordService
from app.shared.services.tokens import AccessTokenService


def test_password_service_hashes_and_verifies_password() -> None:
  service = PasswordService()
  password = "strong-password"

  hashed_password = service.hash(password)

  assert hashed_password != password
  assert service.verify(password, hashed_password)
  assert not service.verify("wrong-password", hashed_password)


def test_admin_access_tokens_are_separate_from_user_tokens() -> None:
  service = AccessTokenService()
  subject_id = uuid4()
  user_token = service.create(subject_id, "user@example.com")
  admin_token = service.create(
    subject_id,
    "root",
    principal_type="admin",
  )

  assert service.decode(user_token) == subject_id
  assert service.decode_admin(admin_token) == subject_id
  with pytest.raises(ValueError, match="Invalid user access token"):
    service.decode(admin_token)
  with pytest.raises(ValueError, match="Invalid admin access token"):
    service.decode_admin(user_token)


@pytest.mark.parametrize("missing", ["sub", "exp", "iat", "type", "principal_type"])
def test_signed_tokens_must_contain_required_claims(missing):
  now = datetime.now(timezone.utc)
  payload = {"sub": str(uuid4()), "exp": now + timedelta(minutes=5), "iat": now,
             "type": "access", "principal_type": "user"}
  del payload[missing]
  token = jwt.encode(payload, settings.app.secret_key.get_secret_value(), algorithm="HS256")
  with pytest.raises(ValueError, match="Invalid access token"):
    AccessTokenService().decode(token)


def test_expired_and_wrongly_signed_tokens_are_rejected():
  now = datetime.now(timezone.utc)
  payload = {"sub": str(uuid4()), "exp": now - timedelta(seconds=1), "iat": now - timedelta(minutes=5),
             "type": "access", "principal_type": "user"}
  token = jwt.encode(payload, settings.app.secret_key.get_secret_value(), algorithm="HS256")
  with pytest.raises(ValueError):
    AccessTokenService().decode(token)
  payload["exp"] = now + timedelta(minutes=5)
  token = jwt.encode(payload, "different-test-only-signing-secret-32-characters", algorithm="HS256")
  with pytest.raises(ValueError):
    AccessTokenService().decode(token)
