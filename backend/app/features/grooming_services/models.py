from uuid import UUID

from sqlalchemy import BigInteger, CheckConstraint, ForeignKey, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin


class GroomingService(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
  __tablename__ = "grooming_services"
  __table_args__ = (
    CheckConstraint("duration_minutes > 0", name="ck_grooming_services_duration"),
    CheckConstraint("price_vnd >= 0", name="ck_grooming_services_price"),
    CheckConstraint(
      "status IN ('active', 'draft')",
      name="ck_grooming_services_status",
    ),
    CheckConstraint("display_order >= 0", name="ck_grooming_services_display_order"),
  )

  name: Mapped[str] = mapped_column(String(120), nullable=False)
  description: Mapped[str] = mapped_column(Text, default="", nullable=False)
  image_url: Mapped[str] = mapped_column(
    String(2048),
    default="",
    server_default=text("''"),
    nullable=False,
  )
  image_attribution: Mapped[str] = mapped_column(
    String(255),
    default="",
    server_default=text("''"),
    nullable=False,
  )
  image_source_url: Mapped[str] = mapped_column(
    String(2048),
    default="",
    server_default=text("''"),
    nullable=False,
  )
  duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
  price_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False)
  branch_availability: Mapped[str] = mapped_column(
    String(255),
    default="All branches",
    nullable=False,
  )
  status: Mapped[str] = mapped_column(
    String(16),
    default="active",
    server_default=text("'active'"),
    nullable=False,
  )
  display_order: Mapped[int] = mapped_column(
    Integer,
    default=0,
    server_default=text("0"),
    nullable=False,
  )
  updated_by: Mapped[UUID | None] = mapped_column(
    ForeignKey("admins.id", ondelete="SET NULL"),
    nullable=True,
  )
