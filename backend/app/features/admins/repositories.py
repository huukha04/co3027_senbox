from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.features.admins.models import Admin


class AdminRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def find_by_username(self, username: str) -> Admin | None:
    return self.db.scalar(
      select(Admin).where(
        Admin.username == username.strip().lower(),
        Admin.deleted_at.is_(None),
      ),
    )

  def find_by_id(self, admin_id: UUID) -> Admin | None:
    return self.db.scalar(
      select(Admin).where(
        Admin.id == admin_id,
        Admin.deleted_at.is_(None),
      ),
    )

  def find_by_email(self, email: str) -> Admin | None:
    return self.db.scalar(
      select(Admin).where(
        Admin.email == email.strip().lower(),
        Admin.deleted_at.is_(None),
      ),
    )

  def list_staff(self) -> list[Admin]:
    return list(
      self.db.scalars(
        select(Admin)
        .where(Admin.deleted_at.is_(None))
        .order_by(Admin.username, Admin.id),
      ),
    )

  def create(
    self,
    username: str,
    password_hash: str,
    *,
    email: str | None = None,
    commit: bool = True,
  ) -> Admin:
    admin = Admin(
      username=username.strip().lower(),
      email=None if email is None else email.strip().lower(),
      password_hash=password_hash,
      active_at=datetime.now(timezone.utc),
    )
    self.db.add(admin)
    if commit:
      self.db.commit()
      self.db.refresh(admin)
    else:
      self.db.flush()
    return admin
