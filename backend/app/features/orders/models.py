from datetime import datetime
from uuid import UUID

from sqlalchemy import BigInteger, CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, String, Table, Text, UniqueConstraint, text
from sqlalchemy.dialects.postgresql import UUID as PostgreSQLUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.features.payments.models import OrderPaymentState, Payment


payment_orders = Table(
  "payment_orders",
  Base.metadata,
  Column(
    "payment_id",
    PostgreSQLUUID(as_uuid=True),
    ForeignKey("payments.id", ondelete="CASCADE"),
    primary_key=True,
  ),
  Column(
    "order_id",
    PostgreSQLUUID(as_uuid=True),
    ForeignKey("orders.id", ondelete="RESTRICT"),
    primary_key=True,
  ),
)


class Order(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "orders"
  __table_args__ = (
    UniqueConstraint("order_code", name="uq_orders_order_code"),
    UniqueConstraint(
      "subscription_id",
      "subscription_cycle_number",
      name="uq_orders_subscription_cycle",
    ),
    Index("ix_orders_customer_created", "customer_id", "created_at"),
  )

  order_code: Mapped[str] = mapped_column(String(32), nullable=False)
  order_type: Mapped[str] = mapped_column(String(20), nullable=False)
  customer_id: Mapped[UUID | None] = mapped_column(
    PostgreSQLUUID(as_uuid=True),
    ForeignKey("users.id", ondelete="RESTRICT"),
    nullable=True,
  )
  customer_email: Mapped[str] = mapped_column(String(255), nullable=False)
  status: Mapped[str] = mapped_column(String(24), default="PENDING_PAYMENT", nullable=False)
  amount_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False)
  recipient_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
  recipient_phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
  shipping_address: Mapped[str | None] = mapped_column(Text, nullable=True)
  shipping_carrier: Mapped[str | None] = mapped_column(String(100), nullable=True)
  tracking_number: Mapped[str | None] = mapped_column(String(120), nullable=True)
  delivery_failure_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
  pet_name: Mapped[str | None] = mapped_column(String(50), nullable=True)
  subscription_frequency_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
  subscription_cycles: Mapped[int | None] = mapped_column(Integer, nullable=True)
  grooming_booking_id: Mapped[UUID | None] = mapped_column(
    ForeignKey("grooming_bookings.id", ondelete="RESTRICT"),
    nullable=True,
    unique=True,
  )
  pet_id: Mapped[UUID | None] = mapped_column(
    ForeignKey("customer_pets.id", ondelete="SET NULL"),
    nullable=True,
  )
  subscription_id: Mapped[UUID | None] = mapped_column(
    ForeignKey(
      "customer_subscriptions.id",
      ondelete="SET NULL",
      use_alter=True,
      name="fk_orders_subscription_id",
    ),
    nullable=True,
  )
  subscription_cycle_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
  scheduled_delivery_at: Mapped[datetime | None] = mapped_column(
    DateTime(timezone=True),
    nullable=True,
  )

  details: Mapped[list["OrderDetail"]] = relationship(
    back_populates="order",
    cascade="all, delete-orphan",
    order_by="OrderDetail.line_number",
  )
  payments: Mapped[list["Payment"]] = relationship(
    secondary=payment_orders,
    back_populates="orders",
  )
  payment_state: Mapped["OrderPaymentState | None"] = relationship(back_populates="order", uselist=False)
  stock_reservations: Mapped[list["OrderStockReservation"]] = relationship(back_populates="order")


class OrderDetail(UUIDPrimaryKeyMixin, Base):
  __tablename__ = "order_details"
  __table_args__ = (
    UniqueConstraint("order_id", "line_number", name="uq_order_details_order_line"),
    Index("ix_order_details_product", "product_id"),
  )

  order_id: Mapped[UUID] = mapped_column(
    ForeignKey("orders.id", ondelete="CASCADE"),
    nullable=False,
  )
  line_number: Mapped[int] = mapped_column(Integer, nullable=False)
  product_id: Mapped[UUID | None] = mapped_column(
    ForeignKey("products.id", ondelete="SET NULL"),
    nullable=True,
  )
  item_type: Mapped[str] = mapped_column(String(20), nullable=False)
  item_name: Mapped[str] = mapped_column(String(180), nullable=False)
  product_slug: Mapped[str | None] = mapped_column(String(200), nullable=True)
  quantity: Mapped[int] = mapped_column(Integer, nullable=False)
  unit_price_vnd: Mapped[int] = mapped_column(BigInteger, nullable=False)
  retail_price_vnd: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

  order: Mapped[Order] = relationship(back_populates="details")


class OrderStockReservation(UUIDPrimaryKeyMixin, TimestampMixin, Base):
  __tablename__ = "order_stock_reservations"
  __table_args__ = (
    CheckConstraint("quantity > 0", name="ck_order_reservation_quantity"),
    CheckConstraint("held_quantity >= 0 AND consumed_quantity >= 0 AND released_quantity >= 0", name="ck_order_reservation_counts"),
    CheckConstraint("quantity = held_quantity + consumed_quantity + released_quantity", name="ck_order_reservation_balance"),
    Index("uq_order_product_held_reservation", "order_id", "product_id", unique=True,
          postgresql_where=text("held_quantity > 0"), sqlite_where=text("held_quantity > 0")),
  )

  order_id: Mapped[UUID] = mapped_column(ForeignKey("orders.id", ondelete="RESTRICT"), nullable=False, index=True)
  product_id: Mapped[UUID] = mapped_column(ForeignKey("products.id", ondelete="RESTRICT"), nullable=False, index=True)
  quantity: Mapped[int] = mapped_column(Integer, nullable=False)
  held_quantity: Mapped[int] = mapped_column(Integer, nullable=False)
  consumed_quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
  released_quantity: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
  expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
  close_reason: Mapped[str | None] = mapped_column(String(32), nullable=True)
  order: Mapped[Order] = relationship(back_populates="stock_reservations")
