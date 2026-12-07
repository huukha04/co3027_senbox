import json

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.database import get_db
from app.features.auth.dependencies import get_optional_current_user
from app.features.inventory.models import InventoryMovement
from app.features.orders.repositories import OrderRepository
from app.features.orders.router import router
from app.features.payments.models import Payment, PaymentWebhookReceipt
from test_payos_webhooks import create_checkout, signed_payload, webhook_db  # noqa: F401


@pytest.fixture
def client(webhook_db, monkeypatch):
  app = FastAPI()
  app.include_router(router, prefix="/api")
  app.dependency_overrides[get_db] = lambda: webhook_db
  app.dependency_overrides[get_optional_current_user] = lambda: None
  monkeypatch.setattr("app.features.orders.router._schedule_payment_confirmation_emails", lambda *_args: None)
  with TestClient(app) as test_client:
    yield test_client


def test_http_webhook_verification_registration_and_duplicate_delivery(client, webhook_db):
  path = "/api/payments/payos/webhook"
  assert client.post(path, json=signed_payload(123, 3000)).status_code == 200
  payment, product = create_checkout(webhook_db)
  payload = signed_payload(payment.payos_order_code, payment.amount_vnd)
  tampered = {**payload, "data": {**payload["data"], "amount": payment.amount_vnd + 1}}
  assert client.post(path, json=tampered).status_code == 400
  assert client.post(path, json=signed_payload(payment.payos_order_code, payment.amount_vnd + 1)).status_code == 409
  assert payment.status == "PENDING" and product.stock_quantity == 10
  payload["success"] = False
  assert client.post(path, json=payload).status_code == 200
  payload.pop("success")
  assert client.post(path, json=payload).status_code == 200
  webhook_db.expire_all()
  assert payment.status == "PAID" and product.stock_quantity == 8
  assert webhook_db.scalar(select(func.count()).select_from(InventoryMovement)) == 1
  assert webhook_db.scalar(select(func.count()).select_from(PaymentWebhookReceipt)) == 3


def test_http_webhook_rejects_duplicate_json_keys_before_receipt(client, webhook_db):
  payload = signed_payload(123, 3000)
  encoded = json.dumps(payload).replace('"amount": 3000', '"amount": 1, "amount": 3000')
  assert client.post("/api/payments/payos/webhook", content=encoded,
                     headers={"Content-Type": "application/json"}).status_code == 400
  assert webhook_db.scalar(select(func.count()).select_from(PaymentWebhookReceipt)) == 0


def test_http_retry_returns_a_usable_guest_credential_and_reuses_pending_attempt(client, webhook_db, monkeypatch):
  payment, product = create_checkout(webhook_db)
  old_id = payment.id
  token = payment.guest_access_token
  OrderRepository(webhook_db).fail_payment(payment, "Provider confirmed unpaid")
  monkeypatch.setattr("app.features.orders.router.create_payment_link", lambda _payment: {
    "payment_link_id": "new-test-link", "checkout_url": "https://pay.payos.vn/web/test-link", "qr_code": "TEST-QR",
  })
  path = f"/api/payments/{old_id}/retry"
  assert client.post(path).status_code == 404
  response = client.post(path, headers={"X-Guest-Payment-Token": token})
  assert response.status_code == 200
  current = response.json()
  assert current["id"] != str(old_id) and current["guest_access_token"]
  current_path = f"/api/payments/{current['id']}"
  assert client.get(current_path).status_code == 404
  assert client.get(current_path, headers={"X-Guest-Payment-Token": current["guest_access_token"]}).status_code == 200
  repeated = client.post(path, headers={"X-Guest-Payment-Token": token})
  assert repeated.status_code == 200 and repeated.json()["id"] == current["id"]
  assert repeated.json()["guest_access_token"] == current["guest_access_token"]
  assert product.reserved_quantity == 2


def test_guest_payment_rejects_token_for_another_checkout(client, webhook_db):
  first, _ = create_checkout(webhook_db)
  second, _ = create_checkout(webhook_db)
  first_token = first.guest_access_token
  path = f"/api/payments/{second.id}"
  headers = {"X-Guest-Payment-Token": first_token}
  assert client.get(path, headers=headers).status_code == 404
  assert client.post(f"{path}/check", headers=headers).status_code == 404
  assert client.post(f"{path}/cancel", headers=headers).status_code == 404
  assert client.post(f"{path}/retry", headers=headers).status_code == 404
  assert second.status == "PENDING"


def test_initial_checkout_replay_returns_saved_payment_and_guest_token(client, webhook_db):
  from app.features.products.models import Product

  product = Product(
    name="Idempotency test product", slug="idempotency-test-product",
    price_vnd=1000, stock_quantity=10, reserved_quantity=0, is_active=True,
  )
  webhook_db.add(product)
  webhook_db.commit()
  payload = {
    "payment_method": "COD",
    "customer_email": "guest@example.com",
    "recipient_name": "Guest Buyer",
    "recipient_phone": "0900000000",
    "shipping_address": "1 Test Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    "items": [{"product_id": str(product.id), "quantity": 1, "order_type": "RETAIL"}],
  }
  headers = {"Idempotency-Key": "initial-checkout-key-0123456789abcdef"}

  first = client.post("/api/checkout/orders", json=payload, headers=headers)
  assert first.status_code == 201
  first_body = first.json()
  webhook_db.expunge_all()

  replay = client.post("/api/checkout/orders", json=payload, headers=headers)

  assert replay.status_code == 201
  assert replay.json()["id"] == first_body["id"]
  assert replay.json()["guest_access_token"] == first_body["guest_access_token"]
  assert webhook_db.scalar(select(func.count()).select_from(Payment)) == 1


def test_checkout_idempotency_key_cannot_be_reused_for_another_payload(client, webhook_db):
  from app.features.products.models import Product

  product = Product(
    name="Idempotency mismatch product", slug="idempotency-mismatch-product",
    price_vnd=1000, stock_quantity=10, reserved_quantity=0, is_active=True,
  )
  webhook_db.add(product)
  webhook_db.commit()
  payload = {
    "payment_method": "COD",
    "customer_email": "guest@example.com",
    "recipient_name": "Guest Buyer",
    "recipient_phone": "0900000000",
    "shipping_address": "1 Test Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    "items": [{"product_id": str(product.id), "quantity": 1, "order_type": "RETAIL"}],
  }
  headers = {"Idempotency-Key": "initial-checkout-key-0123456789abcdef"}
  assert client.post("/api/checkout/orders", json=payload, headers=headers).status_code == 201

  changed = {**payload, "items": [{**payload["items"][0], "quantity": 2}]}
  response = client.post("/api/checkout/orders", json=changed, headers=headers)

  assert response.status_code == 409
  assert webhook_db.scalar(select(func.count()).select_from(Payment)) == 1


def test_initial_checkout_requires_a_high_entropy_idempotency_key(client):
  response = client.post("/api/checkout/orders", json={
    "payment_method": "COD",
    "customer_email": "guest@example.com",
    "recipient_name": "Guest Buyer",
    "recipient_phone": "0900000000",
    "shipping_address": "1 Test Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    "items": [{"product_id": "00000000-0000-0000-0000-000000000001", "quantity": 1}],
  })

  assert response.status_code == 400
