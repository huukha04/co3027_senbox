from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import create_engine, delete, func, inspect, select, text
from sqlalchemy.exc import IntegrityError

from app.features.orders.models import OrderStockReservation
from app.features.orders.repositories import OrderRepository
from app.features.payments.migrations import (
  PaymentMigrationConflict,
  migrate_checkout_idempotency,
  migrate_payment_reservations,
)
from app.features.payments.models import OrderPaymentState, Payment
from app.features.subscriptions.delivery import _process_one_due_subscription
from app.features.subscriptions.models import CustomerSubscription
from test_payos_webhooks import create_checkout, create_prepaid_package, webhook_db  # noqa: F401


def test_checkout_idempotency_migration_adds_nullable_unique_key_to_existing_payments():
  engine = create_engine("sqlite+pysqlite:///:memory:")
  try:
    with engine.begin() as connection:
      connection.execute(text("CREATE TABLE payments (id VARCHAR(32) PRIMARY KEY)"))
    migrate_checkout_idempotency(engine)
    migrate_checkout_idempotency(engine)
    columns = {column["name"] for column in inspect(engine).get_columns("payments")}
    indexes = inspect(engine).get_indexes("payments")
    assert {"checkout_idempotency_key_hash", "checkout_payload_hash"} <= columns
    assert any(index["name"] == "uq_payments_checkout_idempotency_key_hash" and index["unique"] for index in indexes)
    with engine.begin() as connection:
      connection.execute(text(
        "INSERT INTO payments (id, checkout_idempotency_key_hash) VALUES ('first', 'same-key')",
      ))
    with pytest.raises(IntegrityError, match="UNIQUE constraint failed"):
      with engine.begin() as connection:
        connection.execute(text(
          "INSERT INTO payments (id, checkout_idempotency_key_hash) VALUES ('second', 'same-key')",
        ))
  finally:
    engine.dispose()


def remove_owned_state(db):
  db.execute(delete(OrderStockReservation))
  db.execute(delete(OrderPaymentState))
  db.commit()
  db.expire_all()


def test_legacy_pending_holds_are_backfilled_once_without_changing_inventory(webhook_db):
  payment, product = create_checkout(webhook_db)
  order_id = payment.orders[0].id
  remove_owned_state(webhook_db)
  engine = webhook_db.get_bind()
  assert migrate_payment_reservations(engine) == {"orders_backfilled": 1, "reservations_backfilled": 1}
  assert migrate_payment_reservations(engine) == {"orders_backfilled": 0, "reservations_backfilled": 0}
  webhook_db.expire_all()
  state = webhook_db.get(OrderPaymentState, order_id)
  hold = webhook_db.scalar(select(OrderStockReservation))
  assert state.current_payment_id == payment.id and state.settled_payment_id is None
  assert state.expires_at is not None
  assert (hold.held_quantity, hold.consumed_quantity, hold.released_quantity) == (2, 0, 0)
  assert (product.stock_quantity, product.reserved_quantity) == (10, 2)


def test_legacy_paid_prepaid_stock_remains_owned_and_can_be_delivered(webhook_db):
  payment, product, user = create_prepaid_package(webhook_db)
  OrderRepository(webhook_db).settle_paid_payment(payment)
  subscription = webhook_db.scalar(select(CustomerSubscription).where(CustomerSubscription.customer_id == user.id))
  remove_owned_state(webhook_db)
  result = migrate_payment_reservations(webhook_db.get_bind())
  webhook_db.expire_all()
  assert result == {"orders_backfilled": 1, "reservations_backfilled": 1}
  state = webhook_db.get(OrderPaymentState, subscription.initial_order_id)
  hold = webhook_db.scalar(select(OrderStockReservation))
  assert state.settled_payment_id == payment.id and state.expires_at is None
  assert hold.held_quantity == 3 and hold.expires_at is None
  assert (product.stock_quantity, product.reserved_quantity) == (20, 3)
  assert _process_one_due_subscription(webhook_db, datetime.now(timezone.utc) + timedelta(days=10))
  webhook_db.commit()
  assert (product.stock_quantity, product.reserved_quantity) == (19, 2)
  assert (hold.held_quantity, hold.consumed_quantity) == (2, 1)


@pytest.mark.parametrize("defect", ["aggregate_mismatch", "two_pending", "paid_cancelled"])
def test_ambiguous_legacy_state_blocks_upgrade_without_changing_business_rows(webhook_db, defect):
  payment, product = create_checkout(webhook_db)
  order = payment.orders[0]
  if defect == "aggregate_mismatch":
    product.reserved_quantity = 1
  elif defect == "two_pending":
    other = Payment(payment_code="PAY-LEGACY-OTHER", amount_vnd=payment.amount_vnd,
                    payment_method="PAYOS", status="PENDING", payos_order_code=987654321)
    other.orders.append(order)
    webhook_db.add(other)
  else:
    OrderRepository(webhook_db).settle_paid_payment(payment)
    order.status = "CANCELLED"
  webhook_db.commit()
  before = (payment.status, order.status, product.stock_quantity, product.reserved_quantity)
  remove_owned_state(webhook_db)
  with pytest.raises(PaymentMigrationConflict):
    migrate_payment_reservations(webhook_db.get_bind())
  webhook_db.expire_all()
  assert before == (payment.status, order.status, product.stock_quantity, product.reserved_quantity)
  assert webhook_db.scalar(select(func.count()).select_from(OrderPaymentState)) == 0
  assert webhook_db.scalar(select(func.count()).select_from(OrderStockReservation)) == 0


def test_negative_legacy_prepaid_totals_are_rejected(webhook_db):
  payment, product, user = create_prepaid_package(webhook_db)
  OrderRepository(webhook_db).settle_paid_payment(payment)
  subscription = webhook_db.scalar(select(CustomerSubscription).where(CustomerSubscription.customer_id == user.id))
  subscription.cycles_delivered = 5
  subscription.cycles_remaining = -2
  webhook_db.commit()
  remove_owned_state(webhook_db)
  with pytest.raises(PaymentMigrationConflict, match="invalid prepaid cycle totals"):
    migrate_payment_reservations(webhook_db.get_bind())
  webhook_db.expire_all()
  assert product.reserved_quantity == 3
  assert webhook_db.scalar(select(func.count()).select_from(OrderPaymentState)) == 0
