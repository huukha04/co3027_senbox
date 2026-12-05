from uuid import UUID

from sqlalchemy import Boolean, Float, ForeignKey, JSON, String, Text
from sqlalchemy.dialects.postgresql import UUID as PostgreSQLUUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class PetProfile(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "customer_pets"

  customer_id: Mapped[UUID] = mapped_column(
    PostgreSQLUUID(as_uuid=True),
    ForeignKey("users.id", ondelete="CASCADE"),
    nullable=False,
    index=True,
  )
  name: Mapped[str] = mapped_column(String(50), nullable=False)
  species: Mapped[str] = mapped_column(String(8), nullable=False)
  breed: Mapped[str] = mapped_column(String(100), default="", nullable=False)
  age_months: Mapped[int] = mapped_column(nullable=False)
  weight_kg: Mapped[float] = mapped_column(Float, nullable=False)
  coat_type: Mapped[str] = mapped_column(String(20), nullable=False)
  allergy_tags: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
  health_notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
  is_neutered: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
