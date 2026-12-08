"""Add owned holds without guessing how legacy aggregate reservations were allocated."""

from collections import Counter

from sqlalchemy import Engine, func, inspect, select, text
from sqlalchemy.orm import Session

from app.features.orders.models import Order, OrderStockReservation
from app.features.orders.reservations import expected_quantities
from app.features.payments.models import OrderPaymentState, PaymentReview, PaymentWebhookReceipt
from app.features.payments.obligations import CHECKOUT_HOLD_TTL, aware_utc, booking_starts_at
from app.features.grooming_bookings.models import GroomingBooking
from app.features.products.models import Product
from app.features.subscriptions.models import CustomerSubscription


class PaymentMigrationConflict(RuntimeError):
  """Legacy financial state needs an operator decision before the upgrade can proceed."""


def migrate_checkout_idempotency(engine: Engine) -> None:
  """Add nullable idempotency hashes without changing existing payment records."""
  if "payments" not in inspect(engine).get_table_names():
    return
  with engine.begin() as connection:
    columns = {column["name"] for column in inspect(connection).get_columns("payments")}
    if "checkout_idempotency_key_hash" not in columns:
      connection.execute(text(
        "ALTER TABLE payments ADD COLUMN checkout_idempotency_key_hash VARCHAR(64)",
      ))
    if "checkout_payload_hash" not in columns:
      connection.execute(text(
        "ALTER TABLE payments ADD COLUMN checkout_payload_hash VARCHAR(64)",
      ))
    connection.execute(text(
      "CREATE UNIQUE INDEX IF NOT EXISTS uq_payments_checkout_idempotency_key_hash "
      "ON payments (checkout_idempotency_key_hash)",
    ))


def _paid_package_remaining(db: Session, order: Order, payment_id) -> int:
  subscription = db.scalar(select(CustomerSubscription).where(
    CustomerSubscription.initial_order_id == order.id,
  )) if order.subscription_id is None else db.get(CustomerSubscription, order.subscription_id)
  if subscription is None:
    raise PaymentMigrationConflict(f"Paid package {order.id} has no subscription")
  if not 0 <= subscription.cycles_delivered <= subscription.cycles_purchased or subscription.cycles_remaining < 0:
    raise PaymentMigrationConflict(f"Subscription {subscription.id} has invalid prepaid cycle totals")
  packages = list(db.scalars(select(Order).where(
    (Order.id == subscription.initial_order_id) | (Order.subscription_id == subscription.id),
    Order.subscription_cycle_number.is_(None),
  )))
  owners: dict[int, object] = {}
  selected_cycles = []
  paid_packages = [package for package in packages if any(attempt.status == "PAID" for attempt in package.payments)]
  for package in packages:
    paid = [attempt for attempt in package.payments if attempt.status == "PAID"]
    if not paid:
      continue
    if len(paid) != 1:
      raise PaymentMigrationConflict(f"Package {package.id} has multiple paid attempts")
    cycles = [delivery.subscription_cycle_number for delivery in paid[0].orders
              if delivery.subscription_id == subscription.id and delivery.subscription_cycle_number is not None]
    if not cycles and len(paid_packages) == 1 and (package.subscription_cycles or 1) == subscription.cycles_purchased:
      # Older single-package subscriptions created delivery orders only when due.
      cycles = list(range(1, subscription.cycles_purchased + 1))
    if len(cycles) != (package.subscription_cycles or 1):
      raise PaymentMigrationConflict(f"Package {package.id} has ambiguous delivery ownership")
    for cycle in cycles:
      if cycle in owners:
        raise PaymentMigrationConflict(f"Subscription {subscription.id} has overlapping paid delivery ownership")
      owners[cycle] = package.id
    if paid[0].id == payment_id and package.id == order.id:
      selected_cycles = cycles
  expected_cycles = set(range(1, subscription.cycles_purchased + 1))
  if set(owners) != expected_cycles or subscription.cycles_remaining != subscription.cycles_purchased - subscription.cycles_delivered:
    raise PaymentMigrationConflict(f"Subscription {subscription.id} has inconsistent prepaid cycle totals")
  return sum(cycle > subscription.cycles_delivered for cycle in selected_cycles)


def migrate_payment_reservations(engine: Engine) -> dict[str, int]:
  """Create additive tables and atomically backfill only uniquely attributable legacy holds.

  Stop old application workers before upgrading. A conflict leaves every existing
  reservation unchanged; reconcile the reported records instead of resetting stock.
  """
  for table in (OrderPaymentState.__table__, OrderStockReservation.__table__,
                PaymentReview.__table__, PaymentWebhookReceipt.__table__):
    table.create(engine, checkfirst=True)
  with Session(engine, autoflush=False) as db, db.begin():
    if engine.dialect.name == "postgresql":
      db.execute(text("SELECT pg_advisory_xact_lock(30270051)"))
      db.execute(text("LOCK TABLE orders, payments, payment_orders, products, customer_subscriptions, "
                      "grooming_bookings, order_payment_states, order_stock_reservations IN SHARE ROW EXCLUSIVE MODE"))
    existing = set(db.scalars(select(OrderPaymentState.order_id)))
    legacy = list(db.scalars(select(Order).where(Order.subscription_cycle_number.is_(None))
                            .order_by(Order.id)))
    planned = Counter()
    additions = []
    reservation_count = 0
    for order in legacy:
      if order.id in existing:
        continue
      payments = list(order.payments)
      if not payments:
        raise PaymentMigrationConflict(f"Order {order.id} has no payment")
      paid = [payment for payment in payments if payment.status == "PAID"]
      pending = [payment for payment in payments if payment.status == "PENDING"]
      if len(paid) > 1 or len(pending) > 1 or (paid and pending):
        raise PaymentMigrationConflict(f"Order {order.id} has conflicting active payment attempts")
      payment = (paid or pending or sorted(payments, key=lambda item: (aware_utc(item.created_at), str(item.id)), reverse=True))[0]
      if payment.status not in {"PAID", "PENDING", "FAILED", "UNPAID"}:
        raise PaymentMigrationConflict(f"Order {order.id} has an unresolved financial state")
      if paid and order.status in {"CANCELLED", "PENDING_PAYMENT"}:
        raise PaymentMigrationConflict(f"Paid order {order.id} has an inconsistent fulfillment state")
      if pending and order.status != "PENDING_PAYMENT":
        raise PaymentMigrationConflict(f"Pending payment for order {order.id} has no provable active hold")
      deadline = aware_utc(payment.created_at) + CHECKOUT_HOLD_TTL if pending else None
      if order.grooming_booking_id is not None:
        booking = db.get(GroomingBooking, order.grooming_booking_id)
        if booking is None or (pending and booking.status != "pending") or (paid and booking.status == "cancelled"):
          raise PaymentMigrationConflict(f"Booking for order {order.id} conflicts with its payment")
        if deadline is not None:
          deadline = min(deadline, booking_starts_at(booking))
      state = OrderPaymentState(order_id=order.id, current_payment_id=payment.id,
        settled_payment_id=payment.id if paid else None, expires_at=deadline)
      additions.append(state)
      if payment.payment_method != "PAYOS":
        continue
      quantities = expected_quantities(order)
      remaining_cycles = _paid_package_remaining(db, order, payment.id) if paid and order.order_type == "SUBSCRIPTION" else 0
      for product_id, quantity in quantities.items():
        held = quantity if pending else 0
        consumed = quantity if paid else 0
        if paid and order.order_type == "SUBSCRIPTION":
          held = quantity // (order.subscription_cycles or 1) * remaining_cycles
          consumed = quantity - held
        released = quantity - held - consumed
        planned[product_id] += held
        additions.append(OrderStockReservation(order_id=order.id, product_id=product_id, quantity=quantity,
          held_quantity=held, consumed_quantity=consumed, released_quantity=released,
          expires_at=deadline, close_reason=None if held else "LEGACY_BACKFILL"))
        reservation_count += 1
    if additions:
      owned = Counter(dict(db.execute(select(OrderStockReservation.product_id,
        func.sum(OrderStockReservation.held_quantity)).group_by(OrderStockReservation.product_id)).all()))
      for product in db.scalars(select(Product).order_by(Product.id).with_for_update()):
        expected = owned[product.id] + planned[product.id]
        if product.reserved_quantity != expected or product.stock_quantity < expected:
          raise PaymentMigrationConflict(f"Product {product.id} reserved totals cannot be attributed safely: "
            f"stored={product.reserved_quantity}, attributable={expected}, stock={product.stock_quantity}")
      db.add_all(additions)
      db.flush()
    return {"orders_backfilled": len(additions) - reservation_count, "reservations_backfilled": reservation_count}
