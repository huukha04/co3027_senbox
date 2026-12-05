from datetime import datetime, timezone
from uuid import uuid4

import pytest

from app.features.admins.models import Admin
from app.features.admins.schemas import AdminCreateRequest
from app.features.admins.usecases import AdminAuthUseCases
from app.shared.services.staff_email import StaffEmailDeliveryError
from app.shared.services.password import PasswordService
from app.shared.services.tokens import AccessTokenService


class FakeSession:
  def __init__(self) -> None:
    self.commits = 0
    self.rollbacks = 0
    self.on_commit = lambda: None
    self.on_rollback = lambda: None

  def commit(self) -> None:
    self.on_commit()
    self.commits += 1

  def rollback(self) -> None:
    self.on_rollback()
    self.rollbacks += 1

  def refresh(self, _admin: Admin) -> None:
    return


class FakeAdminRepository:
  def __init__(self) -> None:
    self.admins: dict[str, Admin] = {}
    self.pending_admins: dict[str, Admin] = {}
    self.db = FakeSession()
    self.db.on_commit = self._commit_pending
    self.db.on_rollback = self.pending_admins.clear

  def find_by_username(self, username: str) -> Admin | None:
    normalized = username.strip().lower()
    return self.admins.get(normalized) or self.pending_admins.get(normalized)

  def find_by_email(self, email: str) -> Admin | None:
    return next(
      (
        admin
        for admin in [*self.admins.values(), *self.pending_admins.values()]
        if admin.email == email.strip().lower()
      ),
      None,
    )

  def _commit_pending(self) -> None:
    self.admins.update(self.pending_admins)
    self.pending_admins.clear()

  def create(
    self,
    username: str,
    password_hash: str,
    *,
    email: str | None = None,
    commit: bool = True,
  ) -> Admin:
    admin = Admin(
      id=uuid4(),
      username=username.strip().lower(),
      email=email,
      password_hash=password_hash,
      active_at=datetime.now(timezone.utc),
    )
    if commit:
      self.admins[admin.username] = admin
      self.db.commit()
    else:
      self.pending_admins[admin.username] = admin
    return admin

  def list_staff(self) -> list[Admin]:
    return list(self.admins.values())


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
  assert AdminCreateRequest(email=" Staff@Example.com ").email == "staff@example.com"
  with pytest.raises(ValueError, match="valid staff email"):
    AdminCreateRequest(email="not-an-email")


def test_root_provisions_unique_username_and_emails_temporary_password(monkeypatch) -> None:
  repository = FakeAdminRepository()
  sent_credentials: list[tuple[str, str, str]] = []
  monkeypatch.setattr(
    "app.features.admins.usecases.send_staff_credentials_email",
    lambda email, username, password, _smtp: sent_credentials.append(
      (email, username, password),
    ),
  )

  admin = AdminAuthUseCases(repository).provision_staff_account("operator@example.com")

  assert admin.username == "staff-operator"
  assert admin.email == "operator@example.com"
  assert repository.db.commits == 1
  assert sent_credentials[0][0:2] == ("operator@example.com", "staff-operator")
  assert PasswordService().verify(sent_credentials[0][2], admin.password_hash)


def test_staff_creation_rolls_back_when_credentials_cannot_be_emailed(monkeypatch) -> None:
  repository = FakeAdminRepository()
  monkeypatch.setattr(
    "app.features.admins.usecases.send_staff_credentials_email",
    lambda *_args: (_ for _ in ()).throw(StaffEmailDeliveryError("SMTP unavailable")),
  )

  with pytest.raises(RuntimeError, match="SMTP unavailable"):
    AdminAuthUseCases(repository).provision_staff_account("operator@example.com")

  assert repository.db.rollbacks == 1
  assert repository.db.commits == 0
  assert not repository.admins
