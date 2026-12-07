from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.features.grooming_bookings.models import GroomingBooking, GroomingServiceSlot
from app.features.orders.models import Order, payment_orders
from app.features.payments.models import OrderPaymentState, Payment
from app.features.subscriptions.models import CustomerSubscription


CHECKOUT_HOLD_TTL = timedelta(minutes=30)


def aware_utc(value: datetime) -> datetime:
  return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def booking_starts_at(booking: GroomingBooking) -> datetime:
  return datetime.combine(booking.booking_date, booking.starts_at, tzinfo=ZoneInfo("Asia/Ho_Chi_Minh")).astimezone(timezone.utc)


@dataclass
class LockedPaymentObligation:
  payment: Payment
  orders: list[Order]
  states: dict[UUID, OrderPaymentState]


def get_current_payment_for_order(db: Session, order_id: UUID) -> Payment | None:
  state = db.get(OrderPaymentState, order_id)
  if state is not None:
    return db.get(Payment, state.settled_payment_id or state.current_payment_id)
  return db.scalar(
    select(Payment).join(payment_orders, Payment.id == payment_orders.c.payment_id)
    .where(payment_orders.c.order_id == order_id).order_by(Payment.created_at.desc(), Payment.id.desc()).limit(1),
  )


def lock_payment_obligation(db: Session, payment: Payment) -> LockedPaymentObligation:
  order_ids = list(db.scalars(select(payment_orders.c.order_id).join(Order, Order.id == payment_orders.c.order_id)
                            .where(payment_orders.c.payment_id == payment.id, Order.subscription_cycle_number.is_(None))))
  subscription_ids = list(db.scalars(select(Order.subscription_id).where(Order.id.in_(order_ids), Order.subscription_id.is_not(None))))
  subscription_ids.extend(db.scalars(select(CustomerSubscription.id).where(CustomerSubscription.initial_order_id.in_(order_ids))))
  if subscription_ids:
    list(db.scalars(select(CustomerSubscription).where(CustomerSubscription.id.in_(subscription_ids))
                    .order_by(CustomerSubscription.id).with_for_update()))
  orders = list(db.scalars(select(Order).where(Order.id.in_(order_ids)).order_by(Order.id)
                          .with_for_update().execution_options(populate_existing=True)))
  payment = db.scalar(select(Payment).where(Payment.id == payment.id).with_for_update()
                      .execution_options(populate_existing=True))
  if payment is None:
    raise ValueError("Payment no longer exists")
  states = {row.order_id: row for row in db.scalars(
    select(OrderPaymentState).where(OrderPaymentState.order_id.in_(order_ids)).with_for_update()
    .execution_options(populate_existing=True),
  )}
  return LockedPaymentObligation(payment, orders, states)


def lock_payment_bookings(db: Session, orders: list[Order]) -> dict[UUID, GroomingBooking]:
  booking_ids = [order.grooming_booking_id for order in orders if order.grooming_booking_id is not None]
  if not booking_ids:
    return {}
  slot_ids = list(db.scalars(select(GroomingBooking.slot_id).where(GroomingBooking.id.in_(booking_ids))))
  list(db.scalars(select(GroomingServiceSlot).where(GroomingServiceSlot.id.in_(slot_ids))
                  .order_by(GroomingServiceSlot.id).with_for_update()))
  bookings = {booking.id: booking for booking in db.scalars(
    select(GroomingBooking).where(GroomingBooking.id.in_(booking_ids)).order_by(GroomingBooking.id)
    .with_for_update().execution_options(populate_existing=True),
  )}
  return {order.id: bookings[order.grooming_booking_id] for order in orders
          if order.grooming_booking_id in bookings}
