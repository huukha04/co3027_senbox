from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PostgreSQLUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Payment(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "payments"
  __table_args__ = (
    UniqueConstraint("payment_code", name="uq_payments_payment_code"),
    UniqueConstraint("payos_order_code", name="uq_payments_payos_order_code"),
    UniqueConstraint(
      "checkout_idempotency_key_hash",
      name="uq_payments_checkout_idempotency_key_hash",
    ),
  )

  payment_code: Mapped[str] = mapped_column(String(32), nullable=False)
  customer_id: Mapped[UUID | None] = mapped_column(
    PostgreSQLUUID(as_uuid=True),
    ForeignKey("users.id", ondelete="RESTRICT"),
    nullable=True,
  )
  amount_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False)
  payment_method: Mapped[str] = mapped_column(String(16), nullable=False)
  status: Mapped[str] = mapped_column(String(16), default="PENDING", nullable=False)
  payos_order_code: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
  payos_payment_link_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
  payos_checkout_url: Mapped[str | None] = mapped_column(Text, nullable=True)
  payos_qr_code: Mapped[str | None] = mapped_column(Text, nullable=True)
  failure_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
  guest_access_token_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
  checkout_idempotency_key_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
  checkout_payload_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)

  orders: Mapped[list["Order"]] = relationship(
    "Order",
    secondary="payment_orders",
    back_populates="payments",
  )
  review: Mapped["PaymentReview | None"] = relationship(back_populates="payment", uselist=False)

  @property
  def expires_at(self) -> datetime | None:
    deadlines = [order.payment_state.expires_at for order in self.orders
                 if order.subscription_cycle_number is None and order.payment_state is not None
                 and order.payment_state.current_payment_id == self.id
                 and order.payment_state.expires_at is not None]
    return min((value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value for value in deadlines), default=None)

  @property
  def holds_expired(self) -> bool:
    if self.status not in {"PENDING", "REVIEW_REQUIRED"}:
      return False
    orders = [order for order in self.orders if order.subscription_cycle_number is None]
    return not orders or any(order.payment_state is None
      or order.payment_state.current_payment_id != self.id
      or order.payment_state.holds_expired_at is not None for order in orders) or (
      self.expires_at is not None and self.expires_at <= datetime.now(timezone.utc)
    )


class OrderPaymentState(TimestampMixin, Base):
  __tablename__ = "order_payment_states"

  order_id: Mapped[UUID] = mapped_column(ForeignKey("orders.id", ondelete="RESTRICT"), primary_key=True)
  current_payment_id: Mapped[UUID] = mapped_column(ForeignKey("payments.id", ondelete="RESTRICT"), nullable=False, index=True)
  settled_payment_id: Mapped[UUID | None] = mapped_column(ForeignKey("payments.id", ondelete="RESTRICT"), nullable=True)
  expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
  holds_expired_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
  order: Mapped["Order"] = relationship(back_populates="payment_state")


class PaymentReview(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "payment_reviews"
  __table_args__ = (UniqueConstraint("payment_id", name="uq_payment_review_payment"),)

  payment_id: Mapped[UUID] = mapped_column(ForeignKey("payments.id", ondelete="RESTRICT"), nullable=False)
  reason: Mapped[str] = mapped_column(String(64), nullable=False)
  amount_received_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False)
  resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
  payment: Mapped[Payment] = relationship(back_populates="review")


class PaymentWebhookReceipt(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "payment_webhook_receipts"
  __table_args__ = (
    UniqueConstraint("provider", "payload_digest", name="uq_payment_webhook_digest"),
    CheckConstraint(
      "state IN ('RECEIVED', 'UNMATCHED', 'PROCESSED', 'IGNORED', 'REJECTED')",
      name="ck_payment_webhook_state",
    ),
  )

  provider: Mapped[str] = mapped_column(String(16), default="PAYOS", nullable=False)
  payload_digest: Mapped[str] = mapped_column(String(64), nullable=False)
  payment_id: Mapped[UUID | None] = mapped_column(
    ForeignKey("payments.id", ondelete="SET NULL"),
    nullable=True,
    index=True,
  )
  order_code: Mapped[int] = mapped_column(BigInteger, nullable=False, index=True)
  amount_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False)
  currency: Mapped[str | None] = mapped_column(String(8), nullable=True)
  payment_link_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
  reference: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
  provider_code: Mapped[str | None] = mapped_column(String(16), nullable=True)
  provider_status: Mapped[str | None] = mapped_column(String(24), nullable=True)
  reported_success: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
  state: Mapped[str] = mapped_column(String(16), default="RECEIVED", nullable=False)
  reason: Mapped[str | None] = mapped_column(String(160), nullable=True)
  processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
