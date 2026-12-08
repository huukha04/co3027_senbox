import asyncio
import json
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier
from uuid import uuid4

import pytest
from fastapi import BackgroundTasks, HTTPException
from pydantic import SecretStr
from sqlalchemy import create_engine, delete, func, select
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from starlette.requests import Request

from app.core.config import settings
from app.core.database import Base
from app.features.admins.models import Admin  # noqa: F401
from app.features.auth.models import User
from app.features.inventory.models import InventoryMovement
from app.features.orders.models import Order, OrderStockReservation, payment_orders
from app.features.orders.payos import PayOSRequestError, create_signature
from app.features.orders.repositories import OrderRepository
from app.features.orders.router import (
  _apply_payos_webhook, cancel_payment, check_payment_status, receive_payos_webhook,
  retry_order_payment, retry_payment,
)
from app.features.orders.schemas import CheckoutCreateRequest, CheckoutResponse
from app.features.payments.models import OrderPaymentState, Payment, PaymentReview, PaymentWebhookReceipt
from app.features.payments.webhooks import VerifiedPayOSWebhook
from app.features.products.models import Product
from app.features.pets.models import PetProfile
from app.features.subscriptions.delivery import _process_one_due_subscription
from app.features.subscriptions.models import CustomerSubscription
from app.features.subscriptions.router import renew_subscription
from app.features.subscriptions.schemas import SubscriptionRenewRequest


CHECKSUM_KEY = "webhook-test-key"


@pytest.fixture
def webhook_db(monkeypatch):
  monkeypatch.setattr(settings.payos, "client_id", SecretStr("test-client"))
  monkeypatch.setattr(settings.payos, "api_key", SecretStr("test-api-key"))
  monkeypatch.setattr(settings.payos, "checksum_key", SecretStr(CHECKSUM_KEY))
  monkeypatch.setattr(settings.payos, "test_amount_vnd", None)
  engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
  )
  Base.metadata.create_all(engine)
  try:
    with Session(engine, autoflush=False) as db:
      yield db
  finally:
    engine.dispose()


def signed_payload(order_code: int, amount: int, **overrides) -> dict:
  data = {
    "orderCode": order_code,
    "amount": amount,
    "currency": "VND",
    "paymentLinkId": "test-link",
    "reference": "test-bank-reference",
    "code": "00",
    **overrides,
  }
  return {"success": data["code"] == "00", "data": data,
          "signature": create_signature(data, CHECKSUM_KEY)}


def send_webhook(db: Session, payload: dict):
  body = json.dumps(payload).encode()

  async def receive():
    return {"type": "http.request", "body": body, "more_body": False}

  request = Request({"type": "http", "method": "POST", "path": "/payments/payos/webhook", "headers": []}, receive)
  tasks = BackgroundTasks()
  response = asyncio.run(receive_payos_webhook(request, tasks, db))
  return response, tasks


def create_checkout(db: Session, *, quantity: int = 2, product: Product | None = None):
  if product is None:
    product = Product(name="Test product", slug=f"test-product-{uuid4().hex}", price_vnd=1000,
                      stock_quantity=10, reserved_quantity=0, is_active=True)
    db.add(product)
    db.commit()
  payment = OrderRepository(db).create_checkout(
    CheckoutCreateRequest(
      customer_email="buyer@example.com", recipient_name="Test Buyer",
      recipient_phone="0900000000", shipping_address="1 Test Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
      items=[{"product_id": product.id, "quantity": quantity, "order_type": "RETAIL"}],
    ), None, None,
  )
  payment.payos_payment_link_id = "test-link"
  db.commit()
  return payment, product


def create_prepaid_package(db: Session, *, include_retail: bool = False):
  user = User(id=uuid4(), email=f"buyer-{uuid4().hex}@example.com", password_hash="test-hash")
  pet = PetProfile(customer_id=user.id, name="Milo", species="DOG", age_months=24,
                   weight_kg=10, coat_type="SHORT")
  product = Product(name="Shared food", slug=f"shared-food-{uuid4().hex}", price_vnd=1000,
                    species="ALL", stock_quantity=20, reserved_quantity=0, is_active=True)
  db.add_all([user, pet, product])
  db.commit()
  items = [{"product_id": product.id, "quantity": 1, "order_type": "SUBSCRIPTION"}]
  if include_retail:
    items.append({"product_id": product.id, "quantity": 2, "order_type": "RETAIL"})
  payment = OrderRepository(db).create_checkout(CheckoutCreateRequest(
    customer_email=user.email, recipient_name="Test Buyer", recipient_phone="0900000000",
    shipping_address="1 Test Street, Phường Sài Gòn, Thành phố Hồ Chí Minh", items=items, pet_id=pet.id, pet_name=pet.name,
    subscription_frequency_days=30, subscription_cycles=3,
  ), user.id, user)
  return payment, product, user


def exhausted_prepaid_package(db: Session):
  payment, product, user = create_prepaid_package(db)
  OrderRepository(db).settle_paid_payment(payment)
  subscription = db.scalar(select(CustomerSubscription).where(CustomerSubscription.customer_id == user.id))
  for _ in range(3):
    assert _process_one_due_subscription(db, datetime.now(timezone.utc) + timedelta(days=100))
    db.commit()
  subscription.next_billing_at = datetime.now(timezone.utc) - timedelta(seconds=1)
  db.commit()
  return subscription, product, user


def test_signed_sample_is_saved_and_acknowledged_without_creating_a_payment(webhook_db):
  payload = signed_payload(123, 3000, accountNumber="private-bank-account", counterAccountName="Private name")
  response, tasks = send_webhook(webhook_db, payload)
  receipt = webhook_db.scalar(select(PaymentWebhookReceipt))
  assert response["code"] == "00" and not tasks.tasks
  assert receipt.state == "UNMATCHED" and receipt.order_code == 123
  assert receipt.reference == "test-bank-reference"
  assert webhook_db.scalar(select(func.count()).select_from(Payment)) == 0
  assert "private-bank-account" not in repr(receipt.__dict__)
  assert "Private name" not in repr(receipt.__dict__)
  assert payload["signature"] not in repr(receipt.__dict__)
  send_webhook(webhook_db, payload)
  assert webhook_db.scalar(select(func.count()).select_from(PaymentWebhookReceipt)) == 1


def test_unknown_webhook_is_not_acknowledged_when_commit_fails(webhook_db, monkeypatch):
  def fail_commit():
    raise SQLAlchemyError("simulated database outage")

  monkeypatch.setattr(webhook_db, "commit", fail_commit)
  with pytest.raises(HTTPException) as error:
    send_webhook(webhook_db, signed_payload(123, 3000))
  assert error.value.status_code == 503


def test_tampered_webhook_cannot_create_a_receipt_or_change_stock(webhook_db):
  payment, product = create_checkout(webhook_db)
  payload = signed_payload(payment.payos_order_code, payment.amount_vnd)
  payload["data"]["amount"] = 1
  with pytest.raises(HTTPException) as error:
    send_webhook(webhook_db, payload)
  assert error.value.status_code == 400
  assert payment.status == "PENDING" and product.reserved_quantity == 2
  assert webhook_db.scalar(select(func.count()).select_from(PaymentWebhookReceipt)) == 0


def test_unsigned_outer_failure_cannot_poison_a_valid_signed_event(webhook_db):
  payment, product = create_checkout(webhook_db)
  payload = signed_payload(payment.payos_order_code, payment.amount_vnd)
  payload["success"] = False
  send_webhook(webhook_db, payload)
  assert payment.status == "PAID" and product.stock_quantity == 8
  payload["success"] = True
  send_webhook(webhook_db, payload)
  assert payment.status == "PAID" and product.stock_quantity == 8


def test_omitted_unsigned_success_flag_does_not_change_the_signed_result(webhook_db):
  payment, product = create_checkout(webhook_db)
  payload = signed_payload(payment.payos_order_code, payment.amount_vnd)
  del payload["success"]
  _, first_tasks = send_webhook(webhook_db, payload)
  payload["success"] = True
  _, repeated_tasks = send_webhook(webhook_db, payload)
  assert payment.status == "PAID" and product.stock_quantity == 8
  assert len(first_tasks.tasks) == 1 and not repeated_tasks.tasks
  assert webhook_db.scalar(select(func.count()).select_from(PaymentWebhookReceipt)) == 1


def test_unsigned_success_cannot_turn_a_signed_pending_event_into_payment(webhook_db):
  payment, product = create_checkout(webhook_db)
  send_webhook(webhook_db, signed_payload(payment.payos_order_code, payment.amount_vnd, status="PENDING"))
  assert payment.status == "PENDING" and product.reserved_quantity == 2
  assert webhook_db.scalar(select(PaymentWebhookReceipt)).state == "IGNORED"
  send_webhook(webhook_db, signed_payload(payment.payos_order_code, payment.amount_vnd))
  assert payment.status == "PAID"


@pytest.mark.parametrize("overrides", [{"amount": 1}, {"currency": "USD"}, {"paymentLinkId": "wrong-link"}])
def test_mismatch_is_rejected_without_blocking_a_later_valid_webhook(webhook_db, overrides):
  payment, product = create_checkout(webhook_db)
  data = {"amount": payment.amount_vnd, **overrides}
  payload = signed_payload(payment.payos_order_code, data.pop("amount"), **data)
  with pytest.raises(HTTPException) as error:
    send_webhook(webhook_db, payload)
  assert error.value.status_code == 409
  assert payment.status == "PENDING" and product.reserved_quantity == 2
  assert webhook_db.scalar(select(PaymentWebhookReceipt)).state == "REJECTED"
  send_webhook(webhook_db, signed_payload(payment.payos_order_code, payment.amount_vnd))
  assert payment.status == "PAID" and product.stock_quantity == 8


def test_duplicate_success_changes_stock_and_schedules_email_once(webhook_db):
  payment, product = create_checkout(webhook_db)
  payload = signed_payload(payment.payos_order_code, payment.amount_vnd)
  _, first_tasks = send_webhook(webhook_db, payload)
  _, second_tasks = send_webhook(webhook_db, payload)
  assert payment.status == "PAID"
  assert (product.stock_quantity, product.reserved_quantity) == (8, 0)
  assert webhook_db.scalar(select(func.count()).select_from(InventoryMovement)) == 1
  assert webhook_db.scalar(select(func.count()).select_from(PaymentWebhookReceipt)) == 1
  assert len(first_tasks.tasks) == 1 and not second_tasks.tasks


def test_failure_replays_do_not_release_another_orders_stock(webhook_db):
  payment, product = create_checkout(webhook_db)
  other_payment, _ = create_checkout(webhook_db, product=product, quantity=3)
  payload = signed_payload(payment.payos_order_code, payment.amount_vnd, code="01", status="FAILED", amountPaid=0)
  send_webhook(webhook_db, payload)
  send_webhook(webhook_db, payload)
  send_webhook(webhook_db, signed_payload(payment.payos_order_code, payment.amount_vnd,
                                        code="01", status="FAILED", amountPaid=0, reference="redelivered-reference"))
  assert product.reserved_quantity == 3 and other_payment.status == "PENDING"


def test_guest_retry_returns_a_token_for_the_new_payment(webhook_db):
  payment, _ = create_checkout(webhook_db)
  repository = OrderRepository(webhook_db)
  repository.fail_payment(payment, "Test failure")
  retry = repository.reopen_payment(payment)
  response = CheckoutResponse.from_payment(retry)
  assert response.guest_access_token
  assert repository.get_payment_for_guest(retry.id, response.guest_access_token).id == retry.id


def test_repeating_an_old_failed_attempt_reuses_one_pending_attempt_and_guest_credential(webhook_db):
  payment, product = create_checkout(webhook_db)
  repository = OrderRepository(webhook_db)
  old_id, token = payment.id, payment.guest_access_token
  repository.fail_payment(payment, "Confirmed unpaid")
  retry = repository.reopen_payment(payment, guest_access_token=token)
  retry_id = retry.id
  webhook_db.expire_all()
  old_payment = repository.get_payment_for_guest(old_id, token)
  repeated = repository.reopen_payment(old_payment, guest_access_token=token)
  assert repeated.id == retry_id and repeated.guest_access_token == token
  assert repository.get_payment_for_guest(retry_id, token) is not None
  assert product.reserved_quantity == 2
  assert webhook_db.scalar(select(func.count()).select_from(Payment).where(Payment.status == "PENDING")) == 1
  holds = list(webhook_db.scalars(select(OrderStockReservation).where(OrderStockReservation.held_quantity > 0)))
  assert len(holds) == 1 and holds[0].held_quantity == 2
  assert webhook_db.scalar(select(OrderPaymentState)).current_payment_id == retry_id


@pytest.mark.parametrize("legacy_order_route", [False, True])
def test_retry_cannot_create_a_payment_link_after_holds_expire(webhook_db, monkeypatch, legacy_order_route):
  if legacy_order_route:
    payment, product, user = create_prepaid_package(webhook_db)
  else:
    payment, product = create_checkout(webhook_db)
    user = None
  payment.orders[0].payment_state.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
  webhook_db.commit()

  def unexpected_provider_call(_payment):
    raise AssertionError("An expired checkout must not create another payment link")

  monkeypatch.setattr("app.features.orders.router.create_payment_link", unexpected_provider_call)
  with pytest.raises(HTTPException) as error:
    if legacy_order_route:
      retry_order_payment(payment.orders[0].id, user, webhook_db)
    else:
      retry_payment(payment.id, None, payment.guest_access_token, webhook_db)
  assert error.value.status_code == 409
  assert payment.status == "PENDING" and product.reserved_quantity == 0
  assert payment.orders[0].payment_state.holds_expired_at is not None


def test_expiry_releases_only_owned_holds_without_guessing_money_status(webhook_db):
  payment, product = create_checkout(webhook_db)
  other_payment, _ = create_checkout(webhook_db, product=product, quantity=3)
  token = payment.guest_access_token
  state = payment.orders[0].payment_state
  state.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
  webhook_db.commit()
  repository = OrderRepository(webhook_db)
  assert repository.expire_payment_holds(payment)
  assert not repository.expire_payment_holds(payment)
  response = CheckoutResponse.from_payment(payment)
  assert response.payment_status == "PENDING" and response.holds_expired
  assert payment.orders[0].status == "CANCELLED"
  assert other_payment.status == "PENDING" and product.reserved_quantity == 3
  assert repository.reopen_payment(payment, guest_access_token=token).id == payment.id
  assert product.reserved_quantity == 3
  repository.fail_payment(payment, "Provider confirmed unpaid expiry")
  retry = repository.reopen_payment(payment, guest_access_token=token)
  assert retry.id != payment.id and retry.status == "PENDING"
  assert not CheckoutResponse.from_payment(retry).holds_expired
  assert product.reserved_quantity == 5


def test_late_money_after_failure_cannot_consume_another_orders_hold(webhook_db):
  payment, product = create_checkout(webhook_db)
  OrderRepository(webhook_db).fail_payment(payment, "Confirmed unpaid")
  other_payment, _ = create_checkout(webhook_db, product=product, quantity=10)
  response, tasks = send_webhook(webhook_db, signed_payload(payment.payos_order_code, payment.amount_vnd))
  assert response["code"] == "00" and not tasks.tasks
  assert payment.status == "REVIEW_REQUIRED" and payment.review.reason == "OWNED_STOCK_UNAVAILABLE"
  assert payment.orders[0].status == "CANCELLED" and other_payment.status == "PENDING"
  assert (product.stock_quantity, product.reserved_quantity) == (10, 10)
  assert webhook_db.scalar(select(func.count()).select_from(InventoryMovement)) == 0
  assert webhook_db.scalar(select(func.count()).select_from(PaymentReview)) == 1


def test_late_money_for_a_superseded_attempt_keeps_the_current_attempts_hold(webhook_db):
  payment, product = create_checkout(webhook_db)
  repository = OrderRepository(webhook_db)
  repository.fail_payment(payment, "Confirmed unpaid")
  current = repository.reopen_payment(payment)
  _, tasks = send_webhook(webhook_db, signed_payload(payment.payos_order_code, payment.amount_vnd))
  assert not tasks.tasks and payment.status == "REVIEW_REQUIRED"
  assert payment.review.reason == "SUPERSEDED_OR_ALREADY_SETTLED"
  assert current.status == "PENDING" and product.reserved_quantity == 2
  assert payment.orders[0].payment_state.current_payment_id == current.id
  assert payment.orders[0].status == "PENDING_PAYMENT"


def test_received_money_after_ttl_is_recorded_for_review_without_a_confirmation_email(webhook_db, monkeypatch):
  payment, product = create_checkout(webhook_db)
  payment.orders[0].payment_state.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
  webhook_db.commit()
  info = {"orderCode": payment.payos_order_code, "amount": payment.amount_vnd,
          "amountPaid": payment.amount_vnd, "amountRemaining": 0, "status": "PAID"}
  monkeypatch.setattr("app.features.orders.router.get_payment_link_info", lambda _code: info)
  tasks = BackgroundTasks()
  result = check_payment_status(payment.id, tasks, None, payment.guest_access_token, webhook_db)
  assert result.payment_status == "REVIEW_REQUIRED" and result.holds_expired
  assert result.review_reason == "PAYMENT_AFTER_HOLD_EXPIRED" and not tasks.tasks
  assert (product.stock_quantity, product.reserved_quantity) == (10, 0)
  assert payment.review.amount_received_vnd == payment.amount_vnd


def test_legacy_aggregate_stock_is_not_treated_as_owned_by_a_paid_order(webhook_db):
  payment, product = create_checkout(webhook_db)
  webhook_db.execute(delete(OrderStockReservation))
  webhook_db.execute(delete(OrderPaymentState))
  webhook_db.commit()
  send_webhook(webhook_db, signed_payload(payment.payos_order_code, payment.amount_vnd))
  assert payment.status == "REVIEW_REQUIRED" and payment.review.reason == "LEGACY_RESERVATION_UNKNOWN"
  assert (product.stock_quantity, product.reserved_quantity) == (10, 2)


def test_prepaid_delivery_consumes_its_owned_stock_and_paid_holds_do_not_expire(webhook_db):
  payment, product, user = create_prepaid_package(webhook_db, include_retail=True)
  assert product.reserved_quantity == 5
  repository = OrderRepository(webhook_db)
  assert repository.settle_paid_payment(payment)
  assert (product.stock_quantity, product.reserved_quantity) == (18, 3)
  assert not repository.expire_payment_holds(payment, now=datetime.now(timezone.utc) + timedelta(days=100))
  other_payment, _ = create_checkout(webhook_db, product=product, quantity=4)
  other_order_id = other_payment.orders[0].id
  subscription = webhook_db.scalar(select(CustomerSubscription).where(CustomerSubscription.customer_id == user.id))
  first_due = subscription.next_billing_at.replace(tzinfo=timezone.utc)
  assert _process_one_due_subscription(webhook_db, first_due + timedelta(seconds=1))
  webhook_db.commit()
  assert not _process_one_due_subscription(webhook_db, first_due + timedelta(seconds=1))
  assert (product.stock_quantity, product.reserved_quantity) == (17, 6)
  own_other_hold = webhook_db.scalar(select(OrderStockReservation).where(OrderStockReservation.order_id == other_order_id))
  assert own_other_hold.held_quantity == 4 and own_other_hold.consumed_quantity == 0
  source_order = next(order for order in payment.orders if order.order_type == "SUBSCRIPTION"
                      and order.subscription_cycle_number is None)
  prepaid_hold = source_order.stock_reservations[0]
  assert prepaid_hold.expires_at is None
  assert (prepaid_hold.held_quantity, prepaid_hold.consumed_quantity, prepaid_hold.released_quantity) == (2, 1, 0)


def test_failed_old_renewal_cannot_stop_a_new_paid_package(webhook_db):
  subscription, product, user = exhausted_prepaid_package(webhook_db)
  repository = OrderRepository(webhook_db)
  old = repository.create_subscription_renewal(subscription, user.id, 3)
  old.orders[0].payment_state.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
  webhook_db.commit()
  repository.expire_payment_holds(old)
  # An older deployment could create the second purchase while the first was unresolved.
  current = repository.create_subscription_renewal(subscription, user.id, 3)
  assert repository.settle_paid_payment(current)
  repository.fail_payment(old, "Provider confirmed unpaid")
  assert subscription.status == "ACTIVE" and subscription.cycles_remaining == 3
  assert product.reserved_quantity == 3 and current.status == "PAID"


def test_renewal_endpoint_reuses_an_expired_unresolved_payment(webhook_db, monkeypatch):
  subscription, product, user = exhausted_prepaid_package(webhook_db)
  repository = OrderRepository(webhook_db)
  payment = repository.create_subscription_renewal(subscription, user.id, 3)
  payment.orders[0].payment_state.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
  webhook_db.commit()
  repository.expire_payment_holds(payment)
  before = webhook_db.scalar(select(func.count()).select_from(Payment))

  def unexpected_provider_call(_payment):
    raise AssertionError("An unresolved expired attempt must not create another payment link")

  monkeypatch.setattr("app.features.subscriptions.router.create_payment_link", unexpected_provider_call)
  result = renew_subscription(subscription.id, SubscriptionRenewRequest(cycles=3), user, webhook_db)
  assert result.id == payment.id and result.payment_status == "PENDING" and result.holds_expired
  assert product.reserved_quantity == 0
  assert webhook_db.scalar(select(func.count()).select_from(Payment)) == before


def test_cancel_releases_stock_only_after_authenticated_terminal_unpaid_confirmation(webhook_db, monkeypatch):
  payment, product = create_checkout(webhook_db)
  base = {"orderCode": payment.payos_order_code, "amount": payment.amount_vnd,
          "amountPaid": 0, "amountRemaining": payment.amount_vnd}
  states = iter(["PENDING", "CANCELLED"])
  cancelled = []

  def get_info(_code):
    assert not webhook_db.in_transaction()
    return {**base, "status": next(states)}

  monkeypatch.setattr("app.features.orders.router.get_payment_link_info", get_info)
  monkeypatch.setattr("app.features.orders.router.cancel_payment_link", cancelled.append)
  result = cancel_payment(payment.id, BackgroundTasks(), None, payment.guest_access_token, webhook_db)
  assert result.payment_status == "FAILED" and product.reserved_quantity == 0
  assert cancelled == [base["orderCode"]]


def test_cancel_provider_outage_does_not_falsely_confirm_cancellation(webhook_db, monkeypatch):
  payment, product = create_checkout(webhook_db)

  def unavailable(_code):
    raise PayOSRequestError("Provider is unavailable")

  monkeypatch.setattr("app.features.orders.router.get_payment_link_info", unavailable)
  with pytest.raises(HTTPException) as error:
    cancel_payment(payment.id, BackgroundTasks(), None, payment.guest_access_token, webhook_db)
  assert error.value.status_code == 409
  assert payment.status == "PENDING" and product.reserved_quantity == 2


def test_cancel_cannot_use_another_orders_unpaid_provider_response(webhook_db, monkeypatch):
  payment, product = create_checkout(webhook_db)
  info = {"orderCode": payment.payos_order_code + 1, "amount": payment.amount_vnd,
          "amountPaid": 0, "amountRemaining": payment.amount_vnd, "status": "PENDING"}
  cancelled = []
  monkeypatch.setattr("app.features.orders.router.get_payment_link_info", lambda _code: info)
  monkeypatch.setattr("app.features.orders.router.cancel_payment_link", cancelled.append)
  with pytest.raises(HTTPException) as error:
    cancel_payment(payment.id, BackgroundTasks(), None, payment.guest_access_token, webhook_db)
  assert error.value.status_code == 409 and not cancelled
  assert payment.status == "PENDING" and product.reserved_quantity == 2


def test_cancel_detects_money_received_and_schedules_confirmation_once(webhook_db, monkeypatch):
  payment, product = create_checkout(webhook_db)
  monkeypatch.setattr("app.features.orders.router.get_payment_link_info", lambda _code: {
    "orderCode": payment.payos_order_code, "amount": payment.amount_vnd,
    "amountPaid": payment.amount_vnd, "amountRemaining": 0, "status": "PAID",
  })
  cancelled = []
  monkeypatch.setattr("app.features.orders.router.cancel_payment_link", cancelled.append)
  tasks = BackgroundTasks()
  result = cancel_payment(payment.id, tasks, None, payment.guest_access_token, webhook_db)
  assert result.payment_status == "PAID" and len(tasks.tasks) == 1
  assert not cancelled and product.stock_quantity == 8
  with pytest.raises(HTTPException) as error:
    cancel_payment(payment.id, tasks, None, payment.guest_access_token, webhook_db)
  assert error.value.status_code == 409 and len(tasks.tasks) == 1


@pytest.mark.parametrize("provider_status", ["CANCELLED", "EXPIRED"])
def test_authenticated_lookup_closes_only_confirmed_unpaid_payments(webhook_db, monkeypatch, provider_status):
  payment, product = create_checkout(webhook_db)
  monkeypatch.setattr("app.features.orders.router.get_payment_link_info", lambda _code: {
    "orderCode": payment.payos_order_code, "amount": payment.amount_vnd,
    "amountPaid": 0, "amountRemaining": payment.amount_vnd, "status": provider_status,
  })
  response = check_payment_status(payment.id, BackgroundTasks(), None, payment.guest_access_token, webhook_db)
  assert response.payment_status == "FAILED" and product.reserved_quantity == 0
  check_payment_status(payment.id, BackgroundTasks(), None, payment.guest_access_token, webhook_db)
  assert product.reserved_quantity == 0


def test_cancelled_lookup_with_money_received_needs_reconciliation(webhook_db, monkeypatch):
  payment, product = create_checkout(webhook_db)
  monkeypatch.setattr("app.features.orders.router.get_payment_link_info", lambda _code: {
    "orderCode": payment.payos_order_code, "amount": payment.amount_vnd,
    "amountPaid": 1, "amountRemaining": payment.amount_vnd - 1, "status": "CANCELLED",
  })
  with pytest.raises(HTTPException) as error:
    check_payment_status(payment.id, BackgroundTasks(), None, payment.guest_access_token, webhook_db)
  assert error.value.status_code == 409
  assert payment.status == "PENDING" and product.reserved_quantity == 2


def test_paid_payment_cannot_be_downgraded_by_a_failure_or_status_query(webhook_db, monkeypatch):
  payment, product = create_checkout(webhook_db)
  send_webhook(webhook_db, signed_payload(payment.payos_order_code, payment.amount_vnd))
  send_webhook(webhook_db, signed_payload(payment.payos_order_code, payment.amount_vnd,
                                        code="01", status="FAILED", amountPaid=0))

  def unexpected_query(_code):
    raise AssertionError("A settled payment must not be downgraded")

  monkeypatch.setattr("app.features.orders.router.get_payment_link_info", unexpected_query)
  result = check_payment_status(payment.id, BackgroundTasks(), None, payment.guest_access_token, webhook_db)
  assert result.payment_status == "PAID" and product.stock_quantity == 8


@pytest.fixture
def postgresql_webhook_engine(monkeypatch):
  from sqlalchemy.schema import CreateSchema, DropSchema
  database_url = os.environ.get("SENBOX_TEST_DATABASE_URL")
  if not database_url:
    pytest.skip("Set SENBOX_TEST_DATABASE_URL for real PostgreSQL concurrency tests; each run creates an isolated schema")
  if not make_url(database_url).drivername.startswith("postgresql"):
    raise ValueError("PostgreSQL is required for row-lock concurrency evidence")
  schema = f"senbox_payment_test_{uuid4().hex}"
  admin_engine = create_engine(database_url)
  with admin_engine.begin() as connection:
    connection.execute(CreateSchema(schema))
  engine = create_engine(database_url, connect_args={"options": f"-c search_path={schema} -c lock_timeout=5000 -c statement_timeout=15000"})
  monkeypatch.setattr(settings.payos, "test_amount_vnd", None)
  try:
    Base.metadata.create_all(engine)
    yield engine
  finally:
    engine.dispose()
    with admin_engine.begin() as connection:
      connection.execute(DropSchema(schema, cascade=True))
    admin_engine.dispose()


def test_concurrent_deliveries_apply_once_on_postgresql(postgresql_webhook_engine):
  engine = postgresql_webhook_engine
  with Session(engine, autoflush=False) as db:
    payment, product = create_checkout(db)
    payment_id, product_id = payment.id, product.id
    payload = signed_payload(payment.payos_order_code, payment.amount_vnd)
  event = VerifiedPayOSWebhook.from_verified_payload(payload)
  barrier = Barrier(2)

  def deliver():
    with Session(engine, autoflush=False) as db:
      tasks = BackgroundTasks()
      barrier.wait(timeout=10)
      response = _apply_payos_webhook(payload, event, tasks, db)
      return response, len(tasks.tasks)

  with ThreadPoolExecutor(max_workers=2) as pool:
    results = list(pool.map(lambda _index: deliver(), range(2)))
  assert all(response["code"] == "00" for response, _ in results)
  assert sum(email_count for _, email_count in results) == 1
  with Session(engine) as db:
    assert db.get(Payment, payment_id).status == "PAID"
    product = db.get(Product, product_id)
    assert (product.stock_quantity, product.reserved_quantity) == (8, 0)
    assert db.scalar(select(func.count()).select_from(PaymentWebhookReceipt)
                     .where(PaymentWebhookReceipt.payment_id == payment_id)) == 1
    assert db.scalar(select(func.count()).select_from(InventoryMovement)
                     .where(InventoryMovement.product_id == product_id)) == 1


def test_concurrent_guest_retries_reuse_one_attempt_on_postgresql(postgresql_webhook_engine):
  engine = postgresql_webhook_engine
  with Session(engine, autoflush=False) as db:
    payment, product = create_checkout(db)
    old_id, product_id, order_id = payment.id, product.id, payment.orders[0].id
    guest_token = payment.guest_access_token
    OrderRepository(db).fail_payment(payment, "Provider confirmed unpaid")
  barrier = Barrier(2)

  def retry():
    with Session(engine, autoflush=False) as db:
      repository = OrderRepository(db)
      old_payment = repository.get_payment_for_guest(old_id, guest_token)
      barrier.wait(timeout=10)
      current = repository.reopen_payment(old_payment, guest_access_token=guest_token)
      token = getattr(current, "guest_access_token", None)
      assert repository.get_payment_for_guest(current.id, token) is not None
      return current.id, token

  with ThreadPoolExecutor(max_workers=2) as pool:
    results = list(pool.map(lambda _index: retry(), range(2)))
  assert results[0] == results[1] and results[0][1] == guest_token
  with Session(engine) as db:
    current_id = db.get(OrderPaymentState, order_id).current_payment_id
    assert current_id == results[0][0] and current_id != old_id
    product = db.get(Product, product_id)
    assert (product.stock_quantity, product.reserved_quantity) == (10, 2)
    assert db.scalar(select(func.count()).select_from(Payment)
                     .join(payment_orders, payment_orders.c.payment_id == Payment.id)
                     .where(payment_orders.c.order_id == order_id, Payment.status == "PENDING")) == 1
    holds = list(db.scalars(select(OrderStockReservation).where(
      OrderStockReservation.order_id == order_id, OrderStockReservation.held_quantity > 0,
    )))
    assert len(holds) == 1 and holds[0].held_quantity == 2


def test_active_prepaid_topup_keeps_each_cycle_with_its_original_paid_package(webhook_db):
  initial, product, user = create_prepaid_package(webhook_db)
  repository = OrderRepository(webhook_db)
  repository.settle_paid_payment(initial)
  subscription = webhook_db.scalar(select(CustomerSubscription).where(CustomerSubscription.customer_id == user.id))
  initial_order = next(order for order in initial.orders if order.subscription_cycle_number is None)
  topup = repository.create_subscription_renewal(subscription, user.id, 1)
  repository.settle_paid_payment(topup)
  topup_order = next(order for order in topup.orders if order.subscription_cycle_number is None)
  initial_hold = initial_order.stock_reservations[0]
  topup_hold = topup_order.stock_reservations[0]
  due = datetime.now(timezone.utc) + timedelta(days=200)
  assert _process_one_due_subscription(webhook_db, due)
  webhook_db.commit()
  assert (initial_hold.held_quantity, topup_hold.held_quantity) == (2, 1)
  first_cycle = webhook_db.scalar(select(Order).where(Order.subscription_id == subscription.id,
                                                       Order.subscription_cycle_number == 1))
  assert [payment.id for payment in first_cycle.payments] == [initial.id]
  for _ in range(3):
    assert _process_one_due_subscription(webhook_db, due)
    webhook_db.commit()
  assert (initial_hold.held_quantity, topup_hold.held_quantity) == (0, 0)
  assert (initial_hold.consumed_quantity, topup_hold.consumed_quantity) == (3, 1)
  fourth_cycle = webhook_db.scalar(select(Order).where(Order.subscription_id == subscription.id,
                                                        Order.subscription_cycle_number == 4))
  assert [payment.id for payment in fourth_cycle.payments] == [topup.id]
  assert (product.stock_quantity, product.reserved_quantity) == (16, 0)


def test_reconciliation_recovers_after_provider_outage_without_a_webhook(webhook_db, monkeypatch):
  from app.features.payments.reconciliation import reconcile_payment_batch

  payment, product = create_checkout(webhook_db)
  payment_id, order_code, amount = payment.id, payment.payos_order_code, payment.amount_vnd
  monkeypatch.setattr("app.features.payments.reconciliation.SessionLocal", lambda: Session(webhook_db.get_bind(), autoflush=False))

  def unavailable(_code):
    raise PayOSRequestError("provider temporarily unavailable")

  monkeypatch.setattr("app.features.orders.router.get_payment_link_info", unavailable)
  cursor, tasks = reconcile_payment_batch()
  assert cursor == payment_id and not tasks.tasks
  webhook_db.expire_all()
  assert payment.status == "PENDING" and product.reserved_quantity == 2

  monkeypatch.setattr("app.features.orders.router.get_payment_link_info", lambda code: {
    "orderCode": code, "amount": amount, "amountPaid": amount,
    "amountRemaining": 0, "status": "PAID",
  })
  # The scanner wraps after reaching the end of its ID range.
  assert reconcile_payment_batch(cursor)[0] is None
  _, tasks = reconcile_payment_batch()
  webhook_db.expire_all()
  assert payment.payos_order_code == order_code and payment.status == "PAID"
  assert payment.orders[0].status == "CONFIRMED" and product.stock_quantity == 8
  assert product.reserved_quantity == 0 and len(tasks.tasks) == 1
  _, repeated_tasks = reconcile_payment_batch()
  webhook_db.expire_all()
  assert not repeated_tasks.tasks and product.stock_quantity == 8


def test_reconciliation_routes_late_money_to_review_without_consuming_stock(webhook_db, monkeypatch):
  from app.features.payments.reconciliation import reconcile_payment_batch

  payment, product = create_checkout(webhook_db)
  payment_id, amount = payment.id, payment.amount_vnd
  state = webhook_db.get(OrderPaymentState, payment.orders[0].id)
  state.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
  webhook_db.commit()
  assert OrderRepository(webhook_db).expire_payment_holds(payment)
  monkeypatch.setattr("app.features.payments.reconciliation.SessionLocal", lambda: Session(webhook_db.get_bind(), autoflush=False))
  monkeypatch.setattr("app.features.orders.router.get_payment_link_info", lambda code: {
    "orderCode": code, "amount": amount, "amountPaid": amount,
    "amountRemaining": 0, "status": "PAID",
  })
  _, tasks = reconcile_payment_batch()
  webhook_db.expire_all()
  assert payment.id == payment_id and payment.status == "REVIEW_REQUIRED"
  assert payment.review is not None and payment.review.amount_received_vnd == amount
  assert product.stock_quantity == 10 and product.reserved_quantity == 0
  assert not tasks.tasks
