from typing import Any
from uuid import UUID

from sqlalchemy import Boolean, ForeignKey, Index, JSON, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Notification(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "notifications"
  __table_args__ = (
    Index("ix_notifications_user_created", "user_id", "created_at"),
  )

  user_id: Mapped[UUID] = mapped_column(
    ForeignKey("users.id", ondelete="CASCADE"),
    nullable=False,
  )
  type: Mapped[str] = mapped_column(String(100), nullable=False)
  payload: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
  is_read: Mapped[bool] = mapped_column(
    Boolean,
    default=False,
    server_default=text("false"),
    nullable=False,
  )
