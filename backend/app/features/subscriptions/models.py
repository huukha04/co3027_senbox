from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PostgreSQLUUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.core.database.mixins import utc_now


class CustomerSubscription(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "customer_subscriptions"
  __table_args__ = (
    UniqueConstraint("initial_order_id", name="uq_subscriptions_initial_order"),
  )

  customer_id: Mapped[UUID] = mapped_column(
    PostgreSQLUUID(as_uuid=True),
    ForeignKey("users.id", ondelete="RESTRICT"),
    nullable=False,
    index=True,
  )
  pet_id: Mapped[UUID] = mapped_column(
    ForeignKey("customer_pets.id", ondelete="RESTRICT"),
    nullable=False,
  )
  initial_order_id: Mapped[UUID] = mapped_column(
    ForeignKey("orders.id", ondelete="RESTRICT"),
    nullable=False,
  )
  pet_name: Mapped[str] = mapped_column(String(50), nullable=False)
  frequency_days: Mapped[int] = mapped_column(Integer, nullable=False)
  cycles_purchased: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
  cycles_remaining: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
  cycles_delivered: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
  status: Mapped[str] = mapped_column(String(20), default="ACTIVE", nullable=False)
  next_billing_at: Mapped[datetime] = mapped_column(
    DateTime(timezone=True),
    nullable=False,
    default=utc_now,
  )
  items: Mapped[list[dict[str, object]]] = mapped_column(JSON, nullable=False)
  payment_method: Mapped[str] = mapped_column(
    String(24),
    default="PAYOS_MANUAL",
    nullable=False,
  )
