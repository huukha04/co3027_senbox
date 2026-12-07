from uuid import UUID

from sqlalchemy import ForeignKey, String
from sqlalchemy.dialects.postgresql import UUID as PostgreSQLUUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, TimestampMixin


class CustomerProfile(TimestampMixin, Base):
  __tablename__ = "customer_profiles"

  user_id: Mapped[UUID] = mapped_column(
    PostgreSQLUUID(as_uuid=True),
    ForeignKey("users.id", ondelete="CASCADE"),
    primary_key=True,
  )
  full_name: Mapped[str] = mapped_column(String(120), nullable=False)
  phone: Mapped[str] = mapped_column(String(32), nullable=False)
