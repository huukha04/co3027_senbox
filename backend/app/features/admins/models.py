from datetime import datetime

from sqlalchemy import Index, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin


class Admin(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
  __tablename__ = "admins"
  __table_args__ = (
    Index(
      "uq_admins_username_active",
      "username",
      unique=True,
      postgresql_where=text("deleted_at IS NULL"),
    ),
    Index(
      "uq_admins_email_active",
      "email",
      unique=True,
      postgresql_where=text("email IS NOT NULL AND deleted_at IS NULL"),
      sqlite_where=text("email IS NOT NULL AND deleted_at IS NULL"),
    ),
  )

  username: Mapped[str] = mapped_column(String(64), nullable=False)
  email: Mapped[str | None] = mapped_column(String(255), nullable=True)
  password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
  active_at: Mapped[datetime | None] = mapped_column(nullable=True)
