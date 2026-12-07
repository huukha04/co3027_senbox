from uuid import uuid4

import pytest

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
