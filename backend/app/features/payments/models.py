from uuid import UUID

from sqlalchemy import BigInteger, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PostgreSQLUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Payment(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "payments"
  __table_args__ = (
    UniqueConstraint("payment_code", name="uq_payments_payment_code"),
    UniqueConstraint("payos_order_code", name="uq_payments_payos_order_code"),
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

  orders: Mapped[list["Order"]] = relationship(
    "Order",
    secondary="payment_orders",
    back_populates="payments",
  )
