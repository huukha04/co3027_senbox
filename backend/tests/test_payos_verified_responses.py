import io
import json
import urllib.error
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from pydantic import SecretStr

from app.core.config import settings
from app.features.orders import payos


CHECKSUM_KEY = "test-checksum-only"


@pytest.fixture(autouse=True)
def credentials(monkeypatch):
  monkeypatch.setattr(settings.payos, "client_id", SecretStr("test-client"))
  monkeypatch.setattr(settings.payos, "api_key", SecretStr("test-api-key"))
  monkeypatch.setattr(settings.payos, "checksum_key", SecretStr(CHECKSUM_KEY))
  monkeypatch.setattr(settings.payos, "test_amount_vnd", None)


@pytest.fixture
def payment():
  return SimpleNamespace(
    id=uuid4(), payment_code="PAY-123", payos_order_code=123,
    amount_vnd=120000, expires_at=datetime.now(timezone.utc) + timedelta(minutes=20),
  )


def link_data():
  return {
    "orderCode": 123, "amount": 120000, "currency": "VND", "status": "PENDING",
    "paymentLinkId": "verified-link", "checkoutUrl": "https://pay.payos.vn/web/verified-link",
    "qrCode": "test-bank-qr",
  }


def status_data(status="PAID"):
  paid = 120000 if status == "PAID" else 0
  return {
    "orderCode": 123, "amount": 120000, "amountPaid": paid,
    "amountRemaining": 120000 - paid, "status": status,
    "transactions": [{"reference": "test-reference", "amount": paid}],
  }


def respond_with(monkeypatch, data, *, signature=True):
  envelope = {"code": "00", "data": data}
  if signature:
    envelope["signature"] = payos.create_signature(data, CHECKSUM_KEY)
  requests = []

  def respond(request, **_kwargs):
    requests.append(request)
    return io.BytesIO(json.dumps(envelope).encode())

  monkeypatch.setattr(payos, "open_payos_request", respond)
  return requests, envelope


def test_create_accepts_only_verified_matching_link_and_signs_expiry_correctly(monkeypatch, payment):
  requests, _ = respond_with(monkeypatch, link_data())
  result = payos.create_payment_link(payment)
  assert result["checkout_url"] == "https://pay.payos.vn/web/verified-link"
  body = json.loads(requests[0].data)
  assert body["expiredAt"] == int(payment.expires_at.timestamp())
  signed_fields = {key: body[key] for key in (
    "amount", "cancelUrl", "description", "orderCode", "returnUrl",
  )}
  assert body["signature"] == payos.create_signature(signed_fields, CHECKSUM_KEY)


@pytest.mark.parametrize("field,value", [
  ("orderCode", 124), ("orderCode", True), ("amount", 1),
  ("currency", "USD"), ("checkoutUrl", "https://untrusted.example/payment"),
  ("checkoutUrl", "https://pay.payos.vn.untrusted.example/payment"),
  ("checkoutUrl", "javascript:alert(1)"), ("checkoutUrl", "http://pay.payos.vn/payment"),
])
def test_create_rejects_signed_but_wrong_identity_or_origin(monkeypatch, payment, field, value):
  data = {**link_data(), field: value}
  respond_with(monkeypatch, data)
  with pytest.raises(payos.PayOSRequestError):
    payos.create_payment_link(payment)


@pytest.mark.parametrize("operation", ["create", "get", "cancel"])
def test_every_provider_response_requires_signature(monkeypatch, payment, operation):
  respond_with(monkeypatch, link_data() if operation == "create" else status_data(), signature=False)
  with pytest.raises(payos.PayOSRequestError, match="signature"):
    if operation == "create":
      payos.create_payment_link(payment)
    elif operation == "get":
      payos.get_payment_link_info(123)
    else:
      payos.cancel_payment_link(123)


def test_response_modified_after_signing_is_rejected(monkeypatch):
  _, envelope = respond_with(monkeypatch, status_data())
  envelope["data"]["amountPaid"] = 1
  with pytest.raises(payos.PayOSRequestError, match="signature"):
    payos.get_payment_link_info(123)


def test_cancel_checks_signed_identity_and_zero_paid_balance(monkeypatch):
  requests, _ = respond_with(monkeypatch, status_data("CANCELLED"))
  info = payos.cancel_payment_link(123)
  assert requests[0].method == "POST"
  assert requests[0].full_url.endswith("/123/cancel")
  assert payos.is_confirmed_unpaid_payment(info, expected_order_code=123, expected_amount=120000)
  assert not payos.is_confirmed_unpaid_payment(
    {**info, "amountPaid": 1000, "amountRemaining": 119000},
    expected_order_code=123, expected_amount=120000,
  )


def test_signed_cancellation_for_other_order_is_rejected(monkeypatch):
  respond_with(monkeypatch, {**status_data("CANCELLED"), "orderCode": 999})
  with pytest.raises(payos.PayOSRequestError, match="different payment"):
    payos.cancel_payment_link(123)


@pytest.mark.parametrize("outer_success", [True, False, None])
def test_unsigned_envelope_cannot_change_signed_success(outer_success):
  data = {"orderCode": 123, "amount": 120000, "code": "00", "currency": "VND"}
  envelope = {"success": outer_success, "data": data,
              "signature": payos.create_signature(data, CHECKSUM_KEY)}
  assert payos.verify_webhook_signature(envelope)
  assert payos.is_successful_payment_webhook(envelope)


@pytest.mark.parametrize("signature", ["ký không hợp lệ", "", "a" * 63, "z" * 64])
def test_untrusted_signature_does_not_raise(signature):
  assert not payos.verify_webhook_signature({"data": {"amount": 1000}, "signature": signature})


def test_ambiguous_signed_webhook_fields_are_rejected():
  data = {"orderCode": 123, "amount": 120000, "description": "test&amount=1"}
  assert not payos.verify_webhook_signature({
    "data": data, "signature": payos.create_signature(data, CHECKSUM_KEY),
  })


@pytest.mark.parametrize("name", ["client_id", "api_key", "checksum_key"])
def test_empty_credentials_fail_before_network(monkeypatch, payment, name):
  monkeypatch.setattr(settings.payos, name, SecretStr(" "))
  monkeypatch.setattr(payos, "open_payos_request", lambda *_a, **_k: pytest.fail("Network called"))
  with pytest.raises(payos.PayOSConfigurationError):
    payos.create_payment_link(payment)


def test_expired_checkout_never_creates_new_payment_link(monkeypatch, payment):
  payment.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
  monkeypatch.setattr(payos, "open_payos_request", lambda *_a, **_k: pytest.fail("Network called"))
  with pytest.raises(payos.PayOSRequestError, match="expired"):
    payos.create_payment_link(payment)


def test_open_payment_with_money_is_not_safe_to_cancel():
  info = status_data("PENDING")
  assert payos.is_unpaid_open_payment(info, expected_order_code=123, expected_amount=120000)
  info.update(amountPaid=1000, amountRemaining=119000)
  assert not payos.is_unpaid_open_payment(info, expected_order_code=123, expected_amount=120000)


def test_duplicate_json_fields_are_rejected(monkeypatch):
  monkeypatch.setattr(payos, "open_payos_request", lambda *_a, **_k: io.BytesIO(
    b'{"code":"00","data":{"orderCode":123,"orderCode":999}}',
  ))
  with pytest.raises(payos.PayOSRequestError, match="duplicate"):
    payos.get_payment_link_info(123)


def test_lost_create_response_recovers_same_signed_link_without_a_new_obligation(monkeypatch, payment):
  requests = []
  data = {**status_data("PENDING"), "id": "existing-link"}

  def respond(request, **_kwargs):
    requests.append(request)
    if request.method == "POST":
      raise urllib.error.URLError("Simulated lost response")
    return io.BytesIO(json.dumps({
      "code": "00", "data": data, "signature": payos.create_signature(data, CHECKSUM_KEY),
    }).encode())

  monkeypatch.setattr(payos, "open_payos_request", respond)
  recovered = payos.create_payment_link(payment)
  assert [request.method for request in requests] == ["POST", "GET"]
  assert json.loads(requests[0].data)["orderCode"] == 123
  assert requests[1].full_url.endswith("/123")
  assert recovered["checkout_url"] == "https://pay.payos.vn/web/existing-link"
