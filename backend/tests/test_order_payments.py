import io
import json
from types import SimpleNamespace
from urllib.error import HTTPError
from uuid import uuid4

import pytest
from fastapi import BackgroundTasks, HTTPException
from pydantic import SecretStr, ValidationError

from app.core.config.payos import PayOSSetting
from app.core.config import settings
from app.features.orders.payos import (
  PayOSConfigurationError,
  PayOSRequestError,
  create_payment_link,
  create_signature,
  get_payos_payment_amount,
  get_payment_link_info,
  is_fully_paid_payment,
  is_successful_payment_webhook,
  verify_webhook_signature,
)
from app.features.orders.router import (
  _schedule_payment_confirmation_emails,
  check_payment_status,
)
from app.features.orders.schemas import CheckoutCreateRequest, OrderCreateRequest


def test_payos_webhook_signature_rejects_tampered_data(monkeypatch) -> None:
  checksum_key = "private-checksum-key"
  monkeypatch.setattr(
    settings.payos,
    "checksum_key",
    SecretStr(checksum_key),
  )
  monkeypatch.setattr(
    settings.payos,
    "client_id",
    SecretStr("test-client"),
  )
  monkeypatch.setattr(settings.payos, "api_key", SecretStr("test-api-key"))
  data = {
    "amount": 125000,
    "orderCode": 123456789,
    "status": "PAID",
    "reference": "payos-reference",
  }
  payload = {
    "data": data,
    "signature": create_signature(data, checksum_key),
  }

  assert verify_webhook_signature(payload)
  payload["data"]["amount"] = 1
  assert not verify_webhook_signature(payload)


def test_payos_success_webhook_without_status_is_recognized() -> None:
  assert is_successful_payment_webhook({
    "success": True,
    "data": {
      "code": "00",
      "desc": "Thành công",
      "orderCode": 123456,
      "amount": 1000,
    },
  })

  assert not is_successful_payment_webhook({
    "success": False,
    "data": {"code": "00", "status": "FAILED"},
  })
  assert not is_successful_payment_webhook({
    "success": True,
    "data": {"code": "01"},
  })


def test_payos_payment_info_uses_authenticated_lookup(monkeypatch) -> None:
  monkeypatch.setattr(settings.payos, "client_id", SecretStr("test-client"))
  monkeypatch.setattr(settings.payos, "api_key", SecretStr("test-api-key"))
  monkeypatch.setattr(settings.payos, "checksum_key", SecretStr("test-checksum-key"))
  requests = []

  def respond(request, **_kwargs):
    requests.append(request)
    data = {
      "orderCode": 123456,
      "amount": 1000,
      "amountPaid": 1000,
      "amountRemaining": 0,
      "status": "PAID",
    }
    return io.BytesIO(json.dumps({
      "code": "00",
      "data": data,
      "signature": create_signature(data, "test-checksum-key"),
    }).encode())

  monkeypatch.setattr("app.features.orders.payos.open_payos_request", respond)

  info = get_payment_link_info(123456)

  assert info["status"] == "PAID"
  assert requests[0].full_url.endswith("/v2/payment-requests/123456")
  assert requests[0].method == "GET"
  assert requests[0].get_header("X-client-id") == "test-client"
  assert requests[0].get_header("X-api-key") == "test-api-key"


def test_payos_full_payment_requires_matching_order_and_amount() -> None:
  paid_info = {
    "orderCode": 123456,
    "amount": 1000,
    "amountPaid": 1000,
    "amountRemaining": 0,
    "status": "PAID",
  }

  assert is_fully_paid_payment(
    paid_info,
    expected_order_code=123456,
    expected_amount=1000,
  )
  assert not is_fully_paid_payment(
    {**paid_info, "status": "PENDING"},
    expected_order_code=123456,
    expected_amount=1000,
  )
  with pytest.raises(PayOSRequestError, match="do not match"):
    is_fully_paid_payment(
      {**paid_info, "amountPaid": 999},
      expected_order_code=123456,
      expected_amount=1000,
    )


def test_manual_payment_check_settles_only_payos_confirmed_amount(monkeypatch) -> None:
  payment = SimpleNamespace(
    id=uuid4(),
    payment_method="PAYOS",
    payos_order_code=123456,
    status="PENDING",
    orders=[],
  )

  class Repository:
    def get_payment_for_customer(self, payment_id, customer_id):
      assert payment_id == payment.id
      assert customer_id == user.id
      return payment

    def settle_paid_payment(self, selected_payment):
      selected_payment.status = "PAID"

  user = SimpleNamespace(id=uuid4())
  repository = Repository()
  monkeypatch.setattr("app.features.orders.router.OrderRepository", lambda _db: repository)
  monkeypatch.setattr(
    "app.features.orders.router.get_payment_link_info",
    lambda order_code: {
      "orderCode": order_code,
      "amount": 1000,
      "amountPaid": 1000,
      "amountRemaining": 0,
      "status": "PAID",
    },
  )
  monkeypatch.setattr(
    "app.features.orders.router.get_payos_payment_amount",
    lambda _payment: 1000,
  )
  monkeypatch.setattr(
    "app.features.orders.router._payment_response",
    lambda selected_payment: selected_payment.status,
  )

  result = check_payment_status(
    payment.id,
    BackgroundTasks(),
    user,
    db=SimpleNamespace(commit=lambda: None),
  )

  assert result == "PAID"
  assert payment.status == "PAID"


def test_manual_payment_check_rejects_mismatched_paid_amount(monkeypatch) -> None:
  payment = SimpleNamespace(
    id=uuid4(),
    payment_method="PAYOS",
    payos_order_code=123456,
    status="PENDING",
  )
  user = SimpleNamespace(id=uuid4())

  class Repository:
    def get_payment_for_customer(self, *_args):
      return payment

  monkeypatch.setattr(
    "app.features.orders.router.OrderRepository",
    lambda _db: Repository(),
  )
  monkeypatch.setattr(
    "app.features.orders.router.get_payment_link_info",
    lambda _order_code: {
      "orderCode": 123456,
      "amount": 1000,
      "amountPaid": 999,
      "amountRemaining": 0,
      "status": "PAID",
    },
  )
  monkeypatch.setattr(
    "app.features.orders.router.get_payos_payment_amount",
    lambda _payment: 1000,
  )

  with pytest.raises(HTTPException) as error:
    check_payment_status(
      payment.id,
      BackgroundTasks(),
      user,
      db=SimpleNamespace(commit=lambda: None),
    )

  assert error.value.status_code == 409
  assert payment.status == "PENDING"


def test_payment_confirmation_email_includes_grooming_appointments() -> None:
  payment = SimpleNamespace(
    payment_code="TX-123456789",
    amount_vnd=200_000,
    orders=[
      SimpleNamespace(
        order_type="GROOMING",
        subscription_cycle_number=None,
        customer_email="buyer@example.com",
        order_code="SB-GROOMING",
        recipient_name="Buyer",
        amount_vnd=100_000,
        details=[],
      ),
      SimpleNamespace(
        order_type="RETAIL",
        subscription_cycle_number=None,
        customer_email="buyer@example.com",
        order_code="SB-RETAIL",
        recipient_name="Buyer",
        amount_vnd=100_000,
        details=[],
      ),
    ],
  )
  background_tasks = BackgroundTasks()

  _schedule_payment_confirmation_emails(background_tasks, payment)

  assert len(background_tasks.tasks) == 1
  included_orders = background_tasks.tasks[0].args[4]
  assert [order.order_code for order in included_orders] == ["SB-GROOMING", "SB-RETAIL"]


def test_payos_settings_load_documented_environment_variables(monkeypatch) -> None:
  monkeypatch.setenv("PAYOS_CLIENT_ID", "test-client")
  monkeypatch.setenv("PAYOS_API_KEY", "test-api-key")
  monkeypatch.setenv("PAYOS_CHECKSUM_KEY", "test-checksum-key")
  monkeypatch.setenv("PAYOS_RETURN_URL", "https://example.test/return")
  monkeypatch.setenv("PAYOS_CANCEL_URL", "https://example.test/cancel")
  monkeypatch.setenv("PAYOS_TEST_AMOUNT_VND", "1000")

  payos_settings = PayOSSetting(_env_file=None)

  assert payos_settings.client_id == SecretStr("test-client")
  assert payos_settings.api_key == SecretStr("test-api-key")
  assert payos_settings.checksum_key == SecretStr("test-checksum-key")
  assert payos_settings.return_url == "https://example.test/return"
  assert payos_settings.cancel_url == "https://example.test/cancel"
  assert payos_settings.test_amount_vnd == 1000


def test_payos_http_error_includes_safe_provider_detail(monkeypatch) -> None:
  monkeypatch.setattr(settings.payos, "client_id", SecretStr("test-client"))
  monkeypatch.setattr(settings.payos, "api_key", SecretStr("test-api-key"))
  monkeypatch.setattr(settings.payos, "checksum_key", SecretStr("test-checksum-key"))
  monkeypatch.setattr(settings.payos, "test_amount_vnd", 1000)
  monkeypatch.setattr(settings.app, "env", "local")
  requests = []

  def reject_request(request, **_kwargs):
    requests.append(request)
    raise HTTPError(
      "https://payos.example/payment-requests",
      401,
      "Unauthorized",
      {"Content-Type": "application/json"},
      io.BytesIO(b'{"code":"401","message":"Invalid API key"}'),
    )

  monkeypatch.setattr("app.features.orders.payos.open_payos_request", reject_request)
  payment = SimpleNamespace(
    id=uuid4(),
    payment_code="TEST-PAYMENT",
    payos_order_code=123456,
    amount_vnd=100_000,
  )

  with pytest.raises(PayOSRequestError, match="HTTP 401 \\(code 401\\): Invalid API key"):
    create_payment_link(payment)
  assert requests[0].get_header("User-agent") == "SenBox-Backend/1.0"
  assert json.loads(requests[0].data.decode())["amount"] == 1000
  assert payment.amount_vnd == 100_000


def test_payos_test_amount_override_is_local_only(monkeypatch) -> None:
  monkeypatch.setattr(settings.payos, "test_amount_vnd", 1000)
  monkeypatch.setattr(settings.app, "env", "production")
  payment = SimpleNamespace(amount_vnd=100_000)

  with pytest.raises(PayOSConfigurationError, match="APP_ENV=local"):
    get_payos_payment_amount(payment)

  monkeypatch.setattr(settings.payos, "test_amount_vnd", None)
  assert get_payos_payment_amount(payment) == 100_000


def test_payos_http_error_reports_plain_text_without_leaking_keys(monkeypatch) -> None:
  client_id = "private-client"
  api_key = "private-api-key"
  checksum_key = "private-checksum-key"
  monkeypatch.setattr(settings.payos, "client_id", SecretStr(client_id))
  monkeypatch.setattr(settings.payos, "api_key", SecretStr(api_key))
  monkeypatch.setattr(settings.payos, "checksum_key", SecretStr(checksum_key))

  def reject_request(*_args, **_kwargs):
    raise HTTPError(
      "https://payos.example/payment-requests",
      403,
      "Forbidden",
      {"Content-Type": "text/plain", "Server": "payos"},
      io.BytesIO(f"Channel access denied: {api_key}".encode()),
    )

  monkeypatch.setattr("app.features.orders.payos.open_payos_request", reject_request)
  payment = SimpleNamespace(
    id=uuid4(),
    payment_code="TEST-PAYMENT",
    payos_order_code=123457,
    amount_vnd=100_000,
  )

  with pytest.raises(PayOSRequestError) as error:
    create_payment_link(payment)
  assert str(error.value) == "PayOS returned HTTP 403: Channel access denied: [redacted]"
  assert api_key not in str(error.value)

def test_subscription_orders_reject_cod_and_require_saved_pet() -> None:
  with pytest.raises(ValidationError):
    OrderCreateRequest(
      order_type="SUBSCRIPTION",
      payment_method="COD",
      items=[{"product_id": str(uuid4()), "quantity": 1, "order_type": "SUBSCRIPTION"}],
      recipient_name="SenBox Customer",
      recipient_phone="0901234567",
      shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
      pet_name="Milo",
      subscription_frequency_days=30,
      pet_id=str(uuid4()),
    )

  with pytest.raises(ValidationError):
    OrderCreateRequest(
      order_type="SUBSCRIPTION",
      payment_method="PAYOS",
      items=[{"product_id": str(uuid4()), "quantity": 1, "order_type": "SUBSCRIPTION"}],
      recipient_name="SenBox Customer",
      recipient_phone="0901234567",
      shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
      pet_name="Milo",
      subscription_frequency_days=30,
    )


def test_order_type_must_match_mixed_cart_items() -> None:
  with pytest.raises(ValidationError):
    OrderCreateRequest(
      order_type="RETAIL",
      payment_method="PAYOS",
      items=[
        {"product_id": str(uuid4()), "quantity": 1, "order_type": "RETAIL"},
        {"product_id": str(uuid4()), "quantity": 1, "order_type": "SUBSCRIPTION"},
      ],
      recipient_name="SenBox Customer",
      recipient_phone="0901234567",
      shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
      pet_name="Milo",
      subscription_frequency_days=30,
      pet_id=str(uuid4()),
    )


def test_prepaid_cycle_packages_are_limited_to_supported_choices() -> None:
  with pytest.raises(ValidationError):
    CheckoutCreateRequest(
      payment_method="PAYOS",
      items=[{
        "product_id": str(uuid4()),
        "quantity": 1,
        "order_type": "SUBSCRIPTION",
      }],
      recipient_name="SenBox Customer",
      recipient_phone="0901234567",
      shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
      pet_id=str(uuid4()),
      pet_name="Milo",
      subscription_frequency_days=30,
      subscription_cycles=2,
    )


@pytest.mark.parametrize("frequency_days", [45, 60])
def test_subscription_checkout_only_allows_30_day_frequency(
  frequency_days: int,
) -> None:
  with pytest.raises(ValidationError):
    CheckoutCreateRequest(
      payment_method="PAYOS",
      customer_email="buyer@example.com",
      items=[{
        "product_id": str(uuid4()),
        "quantity": 1,
        "order_type": "SUBSCRIPTION",
      }],
      recipient_name="SenBox Customer",
      recipient_phone="0901234567",
      shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
      pet_id=str(uuid4()),
      pet_name="Milo",
      subscription_frequency_days=frequency_days,
      subscription_cycles=1,
    )

  with pytest.raises(ValidationError):
    OrderCreateRequest(
      order_type="SUBSCRIPTION",
      payment_method="PAYOS",
      items=[{
        "product_id": str(uuid4()),
        "quantity": 1,
        "order_type": "SUBSCRIPTION",
      }],
      recipient_name="SenBox Customer",
      recipient_phone="0901234567",
      shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
      pet_id=str(uuid4()),
      pet_name="Milo",
      subscription_frequency_days=frequency_days,
      subscription_cycles=1,
    )


def test_subscription_checkout_accepts_fixed_30_day_frequency() -> None:
  checkout = CheckoutCreateRequest(
    payment_method="PAYOS",
    customer_email="buyer@example.com",
    items=[{
      "product_id": str(uuid4()),
      "quantity": 1,
      "order_type": "SUBSCRIPTION",
    }],
    recipient_name="SenBox Customer",
    recipient_phone="0901234567",
    shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    pet_id=str(uuid4()),
    pet_name="Milo",
    subscription_frequency_days=30,
    subscription_cycles=1,
  )

  assert checkout.subscription_frequency_days == 30
