from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from threading import Barrier
from uuid import uuid4

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.features.grooming_bookings.models import GroomingBooking, GroomingBookingDay
from app.features.orders.models import Order, OrderStockReservation
from app.features.orders.repositories import OrderError, OrderRepository
from app.features.orders.schemas import CheckoutCreateRequest
from app.features.payments.expiry import process_expired_payment_holds
from app.features.payments.models import Payment, PaymentReview
from app.features.products.models import Product
from test_grooming_bookings import make_slot
from test_payos_webhooks import postgresql_webhook_engine, webhook_db  # noqa: F401


def open_slot(db):
  slot = make_slot(db)
  day = db.get(GroomingBookingDay, slot.booking_day_id)
  day.booking_date = date.today() + timedelta(days=1)
  day.is_open = True
  slot.is_enabled = True
  db.commit()
  return slot


def grooming_checkout(db, slot_id, *, product=None, quantity=1):
  return OrderRepository(db).create_checkout(CheckoutCreateRequest(
    customer_email="guest@example.com",
    recipient_name="Guest", recipient_phone="0900000000",
    shipping_address="1 Test Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    items=[] if product is None else [{"product_id": product.id, "quantity": quantity, "order_type": "RETAIL"}],
    grooming={"slot_id": slot_id, "pet_name": "Milo", "customer_name": "Guest",
              "customer_phone": "0900000000", "customer_email": "guest@example.com"},
  ), None, None)


def test_expiry_worker_releases_slot_and_late_money_does_not_take_the_new_booking(webhook_db, monkeypatch):
  slot = open_slot(webhook_db)
  old = grooming_checkout(webhook_db, slot.id)
  old_order = old.orders[0]
  old_booking = webhook_db.get(GroomingBooking, old_order.grooming_booking_id)
  old_order.payment_state.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
  webhook_db.commit()
  monkeypatch.setattr("app.features.payments.expiry.SessionLocal", lambda: Session(webhook_db.get_bind(), autoflush=False))
  assert process_expired_payment_holds() == 1
  assert process_expired_payment_holds() == 0
  webhook_db.expire_all()
  assert old.status == "PENDING" and old_order.status == "CANCELLED"
  assert old_booking.status == "cancelled" and old_booking.cancellation_reason == "PAYMENT_HOLD_EXPIRED"
  current = grooming_checkout(webhook_db, slot.id)
  current_booking = webhook_db.get(GroomingBooking, current.orders[0].grooming_booking_id)
  assert OrderRepository(webhook_db).settle_paid_payment(old) is False
  assert old.status == "REVIEW_REQUIRED" and old_booking.status == "cancelled"
  assert current.status == "PENDING" and current_booking.status == "pending"
  assert webhook_db.scalar(select(PaymentReview).where(PaymentReview.payment_id == old.id)).reason == "PAYMENT_AFTER_HOLD_EXPIRED"


def test_grooming_retry_rechecks_capacity_without_creating_a_second_attempt(webhook_db):
  slot = open_slot(webhook_db)
  old = grooming_checkout(webhook_db, slot.id)
  repository = OrderRepository(webhook_db)
  repository.fail_payment(old, "Provider confirmed unpaid")
  old_booking = webhook_db.get(GroomingBooking, old.orders[0].grooming_booking_id)
  assert old_booking.status == "cancelled"
  current = grooming_checkout(webhook_db, slot.id)
  with pytest.raises(OrderError, match="fully booked"):
    repository.reopen_payment(old, guest_access_token=old.guest_access_token)
  webhook_db.rollback()
  assert old.status == "FAILED" and old_booking.status == "cancelled"
  assert current.status == "PENDING"
  assert webhook_db.scalar(select(func.count()).select_from(Payment)) == 2


def test_mixed_checkout_rolls_back_slot_and_payment_if_stock_is_unavailable(webhook_db):
  slot = open_slot(webhook_db)
  product = Product(name="Limited food", slug=f"limited-{uuid4().hex}", price_vnd=1000,
                    stock_quantity=1, reserved_quantity=0, is_active=True)
  webhook_db.add(product)
  webhook_db.commit()
  with pytest.raises(OrderError):
    grooming_checkout(webhook_db, slot.id, product=product, quantity=2)
  webhook_db.rollback()
  assert webhook_db.scalar(select(func.count()).select_from(GroomingBooking)) == 0
  assert webhook_db.scalar(select(func.count()).select_from(Payment)) == 0
  assert webhook_db.scalar(select(func.count()).select_from(OrderStockReservation)) == 0
  assert product.reserved_quantity == 0
  assert grooming_checkout(webhook_db, slot.id).status == "PENDING"


def test_two_checkouts_cannot_reserve_the_last_slot_on_postgresql(postgresql_webhook_engine):
  engine = postgresql_webhook_engine
  with Session(engine, autoflush=False) as db:
    slot_id = open_slot(db).id
  barrier = Barrier(2)

  def checkout(_index):
    with Session(engine, autoflush=False) as db:
      barrier.wait(timeout=10)
      try:
        grooming_checkout(db, slot_id)
        return "reserved"
      except OrderError as exc:
        db.rollback()
        assert "fully booked" in str(exc)
        return "full"

  with ThreadPoolExecutor(max_workers=2) as pool:
    outcomes = list(pool.map(checkout, range(2)))
  assert sorted(outcomes) == ["full", "reserved"]
  with Session(engine) as db:
    assert db.scalar(select(func.count()).select_from(GroomingBooking)) == 1
    assert db.scalar(select(func.count()).select_from(Order)) == 1
    assert db.scalar(select(func.count()).select_from(Payment)) == 1
    order = db.scalar(select(Order))
    assert order.payment_state.current_payment_id == order.payments[0].id
