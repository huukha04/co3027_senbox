from datetime import datetime, timezone
from uuid import uuid4

import pytest

from app.features.admins.models import Admin
from app.features.admins.schemas import AdminCreateRequest
from app.features.admins.usecases import AdminAuthUseCases
from app.shared.services.password import PasswordService
from app.shared.services.tokens import AccessTokenService


class FakeAdminRepository:
  def __init__(self) -> None:
    self.admins: dict[str, Admin] = {}

  def find_by_username(self, username: str) -> Admin | None:
    return self.admins.get(username.strip().lower())

  def create(self, username: str, password_hash: str) -> Admin:
    admin = Admin(
      id=uuid4(),
      username=username.strip().lower(),
      password_hash=password_hash,
      active_at=datetime.now(timezone.utc),
    )
    self.admins[admin.username] = admin
    return admin


def test_root_bootstrap_is_idempotent() -> None:
  repository = FakeAdminRepository()
  usecases = AdminAuthUseCases(repository)

  root = usecases.ensure_root_admin("root-password")
  existing_root = usecases.ensure_root_admin("changed-password")

  assert existing_root.id == root.id
  assert PasswordService().verify("root-password", root.password_hash)
  assert not PasswordService().verify("changed-password", root.password_hash)


def test_admin_login_returns_admin_scoped_access_token() -> None:
  repository = FakeAdminRepository()
  usecases = AdminAuthUseCases(repository)
  admin = usecases.ensure_root_admin("root-password")

  logged_in_admin, access_token = usecases.login("ROOT", "root-password")

  assert logged_in_admin.id == admin.id
  assert AccessTokenService().decode_admin(access_token) == admin.id


def test_admin_login_rejects_invalid_password() -> None:
  repository = FakeAdminRepository()
  usecases = AdminAuthUseCases(repository)
  usecases.ensure_root_admin("root-password")

  with pytest.raises(ValueError, match="Invalid username or password"):
    usecases.login("root", "wrong-password")


def test_root_can_create_admin_account_but_cannot_duplicate_username() -> None:
  repository = FakeAdminRepository()
  usecases = AdminAuthUseCases(repository)

  admin = usecases.create_admin("service-admin", "another-password")

  assert admin.username == "service-admin"
  with pytest.raises(ValueError, match="already registered"):
    usecases.create_admin("SERVICE-ADMIN", "another-password")


def test_root_username_cannot_be_created_through_admin_management() -> None:
  with pytest.raises(ValueError, match="root username is reserved"):
    AdminCreateRequest(username="root", password="another-password")
