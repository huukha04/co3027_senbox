from app.features.admins.models import Admin
from app.features.admins.repositories import AdminRepository
from app.shared.services.password import PasswordService
from app.shared.services.tokens import AccessTokenService


class AdminAuthUseCases:
  def __init__(self, repository: AdminRepository) -> None:
    self.repository = repository
    self.passwords = PasswordService()
    self.access_tokens = AccessTokenService()

  def login(self, username: str, password: str) -> tuple[Admin, str]:
    admin = self.repository.find_by_username(username.strip().lower())
    if admin is None or admin.active_at is None:
      raise ValueError("Invalid username or password")
    if not self.passwords.verify(password, admin.password_hash):
      raise ValueError("Invalid username or password")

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

  def ensure_root_admin(self, password: str) -> Admin:
    existing_root = self.repository.find_by_username("root")
    if existing_root is not None:
      return existing_root
    return self.repository.create(
      username="root",
      password_hash=self.passwords.hash(password),
    )
