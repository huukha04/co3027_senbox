import re
import secrets

from app.core.config import settings
from app.features.admins.models import Admin
from app.features.admins.repositories import AdminRepository
from app.shared.services.password import PasswordService
from app.shared.services.staff_email import (
  StaffEmailDeliveryError,
  send_staff_credentials_email,
)
from app.shared.services.tokens import AccessTokenService


class AdminInvitationError(RuntimeError):
  pass


class AdminAuthUseCases:
  def __init__(self, repository: AdminRepository) -> None:
    self.repository = repository
    self.passwords = PasswordService()
    self.access_tokens = AccessTokenService()

  def verify_credentials(self, username: str, password: str) -> Admin:
    admin = self.repository.find_by_username(username.strip().lower())
    if admin is None or admin.active_at is None:
      raise ValueError("Invalid username or password")
    if not self.passwords.verify(password, admin.password_hash):
      raise ValueError("Invalid username or password")

    return admin

  def login(self, username: str, password: str) -> tuple[Admin, str]:
    admin = self.verify_credentials(username, password)
    token = self.access_tokens.create(
      admin.id,
      admin.username,
      principal_type="admin",
    )
    return admin, token

  def create_admin(self, username: str, password: str) -> Admin:
    if self.repository.find_by_username(username) is not None:
      raise ValueError("Username is already registered")
    return self.repository.create(
      username=username,
      password_hash=self.passwords.hash(password),
    )

  def provision_staff_account(self, email: str) -> Admin:
    normalized_email = email.strip().lower()
    if self.repository.find_by_email(normalized_email) is not None:
      raise ValueError("A staff account already uses this email")

    local_part = normalized_email.partition("@")[0]
    username_base = re.sub(r"[^a-z0-9._-]+", "-", local_part).strip("._-")
    username_base = f"staff-{username_base or 'user'}"[:56].rstrip("._-")
    username = username_base
    suffix = 2
    while self.repository.find_by_username(username) is not None:
      suffix_text = f"-{suffix}"
      username = f"{username_base[:64 - len(suffix_text)]}{suffix_text}"
      suffix += 1

    temporary_password = secrets.token_urlsafe(18)
    admin = self.repository.create(
      username,
      self.passwords.hash(temporary_password),
      email=normalized_email,
      commit=False,
    )
    try:
      send_staff_credentials_email(
        normalized_email,
        username,
        temporary_password,
        settings.smtp,
      )
    except StaffEmailDeliveryError as exc:
      self.repository.db.rollback()
      raise AdminInvitationError(str(exc)) from exc

    self.repository.db.commit()
    self.repository.db.refresh(admin)
    return admin

  def ensure_root_admin(self, password: str) -> Admin:
    existing_root = self.repository.find_by_username("root")
    if existing_root is not None:
      return existing_root
    return self.repository.create(
      username="root",
      password_hash=self.passwords.hash(password),
    )
