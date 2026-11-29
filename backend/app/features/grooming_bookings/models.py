from datetime import date, time
from uuid import UUID

from sqlalchemy import (
  Boolean,
  BigInteger,
  CheckConstraint,
  Date,
  ForeignKey,
  Index,
  Integer,
  String,
  Text,
  Time,
  UniqueConstraint,
  text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, SoftDeleteMixin, TimestampMixin, UUIDPrimaryKeyMixin


class GroomingBranch(UUIDPrimaryKeyMixin, TimestampMixin, SoftDeleteMixin, Base):
  __tablename__ = "grooming_branches"
  __table_args__ = (
    Index(
      "uq_grooming_branches_name_active",
      "name",
      unique=True,
      postgresql_where=text("deleted_at IS NULL"),
    ),
  )

  name: Mapped[str] = mapped_column(String(120), nullable=False)
  address: Mapped[str] = mapped_column(String(300), nullable=False)
  phone: Mapped[str] = mapped_column(String(32), default="", nullable=False)
  is_active: Mapped[bool] = mapped_column(
    Boolean,
    default=True,
    server_default=text("true"),
    nullable=False,
  )


class GroomingBookingDay(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "grooming_booking_days"
  __table_args__ = (
    UniqueConstraint("branch_id", "booking_date", name="uq_grooming_booking_days_branch_date"),
  )

  branch_id: Mapped[UUID] = mapped_column(
    ForeignKey("grooming_branches.id", ondelete="CASCADE"),
    nullable=False,
  )
  booking_date: Mapped[date] = mapped_column(Date, nullable=False)
  is_open: Mapped[bool] = mapped_column(
    Boolean,
    default=False,
    server_default=text("false"),
    nullable=False,
  )


class GroomingServiceSlot(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "grooming_service_slots"
  __table_args__ = (
    UniqueConstraint(
      "booking_day_id",
      "service_id",
      "starts_at",
      name="uq_grooming_service_slots_day_service_time",
    ),
    CheckConstraint("capacity > 0", name="ck_grooming_service_slots_capacity"),
  )

  booking_day_id: Mapped[UUID] = mapped_column(
    ForeignKey("grooming_booking_days.id", ondelete="CASCADE"),
    nullable=False,
  )
  service_id: Mapped[UUID] = mapped_column(
    ForeignKey("grooming_services.id", ondelete="RESTRICT"),
    nullable=False,
  )
  starts_at: Mapped[time] = mapped_column(Time, nullable=False)
  capacity: Mapped[int] = mapped_column(Integer, nullable=False)
  is_enabled: Mapped[bool] = mapped_column(
    Boolean,
    default=False,
    server_default=text("false"),
    nullable=False,
  )


class GroomingBooking(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "grooming_bookings"
  __table_args__ = (
    CheckConstraint(
      "status IN ('pending', 'accepted', 'completed', 'cancelled')",
      name="ck_grooming_bookings_status",
    ),
    Index("ix_grooming_bookings_slot_status", "slot_id", "status"),
    Index("ix_grooming_bookings_customer_created", "customer_id", "created_at"),
  )

  slot_id: Mapped[UUID] = mapped_column(
    ForeignKey("grooming_service_slots.id", ondelete="RESTRICT"),
    nullable=False,
  )
  customer_id: Mapped[UUID | None] = mapped_column(
    ForeignKey("users.id", ondelete="SET NULL"),
    nullable=True,
  )
  branch_id: Mapped[UUID] = mapped_column(
    ForeignKey("grooming_branches.id", ondelete="RESTRICT"),
    nullable=False,
  )
  service_id: Mapped[UUID] = mapped_column(
    ForeignKey("grooming_services.id", ondelete="RESTRICT"),
    nullable=False,
  )
  booking_date: Mapped[date] = mapped_column(Date, nullable=False)
  starts_at: Mapped[time] = mapped_column(Time, nullable=False)
  branch_name: Mapped[str] = mapped_column(String(120), nullable=False)
  service_name: Mapped[str] = mapped_column(String(120), nullable=False)
  customer_name: Mapped[str] = mapped_column(String(120), nullable=False)
  customer_phone: Mapped[str] = mapped_column(String(32), nullable=False)
  customer_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
  price_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False)
  pet_name: Mapped[str] = mapped_column(String(120), nullable=False)
  note: Mapped[str] = mapped_column(Text, default="", nullable=False)
  cancellation_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
  status: Mapped[str] = mapped_column(
    String(16),
    default="pending",
    server_default=text("'pending'"),
    nullable=False,
  )
