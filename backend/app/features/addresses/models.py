from uuid import UUID

from sqlalchemy import Boolean, ForeignKey, Index, String, Text, text
from sqlalchemy.dialects.postgresql import UUID as PostgreSQLUUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import (
  Base,
  SoftDeleteMixin,
  TimestampMixin,
  UUIDPrimaryKeyMixin,
)


class Address(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
  __tablename__ = "addresses"
  __table_args__ = (
    Index(
      "uq_addresses_default_per_user",
      "user_id",
      unique=True,
      postgresql_where=text("is_default IS TRUE AND deleted_at IS NULL"),
    ),
  )

  user_id: Mapped[UUID] = mapped_column(
    PostgreSQLUUID(as_uuid=True),
    ForeignKey("users.id"),
    nullable=False,
    index=True,
  )
  recipient_name: Mapped[str] = mapped_column(String(120), nullable=False)
  address: Mapped[str] = mapped_column(Text, nullable=False)
  phone: Mapped[str] = mapped_column(String(32), nullable=False)
  is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
