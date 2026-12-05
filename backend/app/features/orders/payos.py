import hashlib
import hmac
import json
import logging
import urllib.error
import urllib.request
from typing import Any
from urllib.parse import urlencode, urlsplit, urlunsplit

from app.core.config import settings
from app.features.payments.models import Payment

logger = logging.getLogger(__name__)
PAYOS_API_BASE = "https://api-merchant.payos.vn"


class PayOSConfigurationError(RuntimeError):
  pass


class PayOSRequestError(RuntimeError):
  pass


def _safe_provider_text(value: Any, secrets: tuple[str, ...] = ()) -> str | None:
  if not isinstance(value, (str, int, float)) or isinstance(value, bool):
    return None
  text = " ".join(str(value).split())
  for secret in secrets:
    if secret:
      text = text.replace(secret, "[redacted]")
  return text[:240] or None


def _provider_error_details(
  payload: Any,
  secrets: tuple[str, ...] = (),
) -> tuple[str | None, str | None]:
  if not isinstance(payload, dict):
    return None, None

  description = (
    payload.get("desc")
    or payload.get("message")
    or payload.get("error_description")
  )
  return (
    _safe_provider_text(payload.get("code"), secrets),
    _safe_provider_text(description, secrets),
  )


def _credentials() -> tuple[str, str, str]:
  client_id = settings.payos.client_id
  api_key = settings.payos.api_key
  checksum_key = settings.payos.checksum_key
  if client_id is None or api_key is None or checksum_key is None:
    raise PayOSConfigurationError("PayOS credentials are not configured")
  return (
    client_id.get_secret_value(),
    api_key.get_secret_value(),
    checksum_key.get_secret_value(),
  )


def get_payos_payment_amount(payment: Payment) -> int:
  test_amount = settings.payos.test_amount_vnd
  if test_amount is None:
    return payment.amount_vnd
  if settings.app.env != "local":
    raise PayOSConfigurationError(
      "PAYOS_TEST_AMOUNT_VND can only be used when APP_ENV=local",
    )
  return test_amount


def _canonical_data(data: dict[str, Any]) -> str:
  return "&".join(
    f"{key}={json.dumps(data[key], ensure_ascii=False, separators=(',', ':')) if isinstance(data[key], (dict, list)) else '' if data[key] is None else data[key]}"
    for key in sorted(data)
  )


def create_signature(data: dict[str, Any], checksum_key: str) -> str:
  return hmac.new(
    checksum_key.encode("utf-8"),
    _canonical_data(data).encode("utf-8"),
    hashlib.sha256,
  ).hexdigest()


def verify_webhook_signature(payload: dict[str, Any]) -> bool:
  signature = payload.get("signature")
  data = payload.get("data")
  if not isinstance(signature, str) or not isinstance(data, dict):
    return False
  _, _, checksum_key = _credentials()
  expected_signature = create_signature(data, checksum_key)
  return hmac.compare_digest(signature, expected_signature)


def is_successful_payment_webhook(payload: dict[str, Any]) -> bool:
  data = payload.get("data")
  if not isinstance(data, dict) or data.get("code") != "00":
    return False
  return payload.get("success") is True or data.get("status") == "PAID"


def _with_query(url: str, values: dict[str, str]) -> str:
  parts = urlsplit(url)
  query = "&".join(filter(None, (parts.query, urlencode(values))))
  return urlunsplit((parts.scheme, parts.netloc, parts.path, query, parts.fragment))


def create_payment_link(payment: Payment) -> dict[str, str]:
  client_id, api_key, checksum_key = _credentials()
  amount_vnd = get_payos_payment_amount(payment)
  return_url = _with_query(
    settings.payos.return_url,
    {"paymentId": str(payment.id)},
  )
  cancel_url = _with_query(
    settings.payos.cancel_url,
    {"paymentId": str(payment.id)},
  )
  description = f"SenBox {payment.payment_code}"[:25]
  request_data: dict[str, Any] = {
    "orderCode": payment.payos_order_code,
    "amount": amount_vnd,
    "description": description,
    "cancelUrl": cancel_url,
    "returnUrl": return_url,
  }
  request_data["signature"] = create_signature(request_data, checksum_key)
  request = urllib.request.Request(
    f"{PAYOS_API_BASE}/v2/payment-requests",
    data=json.dumps(request_data).encode("utf-8"),
    headers={
      "Content-Type": "application/json",
      "User-Agent": "SenBox-Backend/1.0",
      "x-client-id": client_id,
      "x-api-key": api_key,
    },
    method="POST",
  )
  try:
    with urllib.request.urlopen(request, timeout=15) as response:
      response_payload = json.loads(response.read().decode("utf-8"))
  except urllib.error.HTTPError as exc:
    response_body = exc.read()
    headers = exc.headers or {}
    content_type = _safe_provider_text(headers.get("Content-Type")) or "unknown"
    try:
      error_payload = json.loads(response_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
      error_payload = None
    secret_values = (client_id, api_key, checksum_key)
    code, description = _provider_error_details(error_payload, secret_values)
    if description is None and content_type.lower().startswith("text/plain"):
      description = _safe_provider_text(
        response_body.decode("utf-8", errors="replace"),
        secret_values,
      )
    server = _safe_provider_text(headers.get("Server")) or "unknown"
    request_id = _safe_provider_text(
      headers.get("x-request-id") or headers.get("cf-ray"),
    )
    logger.warning(
      "PayOS payment-link request failed for payment %s "
      "(HTTP %s, content_type=%s, server=%s, request_id=%s, code=%s, detail=%s)",
      payment.id,
      exc.code,
      content_type,
      server,
      request_id or "unavailable",
      code or "unknown",
      description or "unavailable",
    )
    message = f"PayOS returned HTTP {exc.code}"
    if code:
      message += f" (code {code})"
    if description:
      message += f": {description}"
    raise PayOSRequestError(message) from exc
  except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
    logger.warning(
      "PayOS payment-link request failed for payment %s (%s)",
      payment.id,
      type(exc).__name__,
    )
    raise PayOSRequestError("Could not reach PayOS to create a payment link") from exc

  code, description = _provider_error_details(response_payload)
  if code != "00" or not isinstance(response_payload, dict) or not isinstance(response_payload.get("data"), dict):
    logger.warning(
      "PayOS rejected payment-link request for payment %s with code=%s, detail=%s",
      payment.id,
      code or "unknown",
      description or "unavailable",
    )
    message = "PayOS rejected the payment-link request"
    if code:
      message += f" (code {code})"
    if description:
      message += f": {description}"
    raise PayOSRequestError(message)

  data = response_payload["data"]
  checkout_url = data.get("checkoutUrl")
  payment_link_id = data.get("paymentLinkId")
  if not isinstance(checkout_url, str) or not isinstance(payment_link_id, str):
    raise PayOSRequestError("PayOS response is missing checkout details")
  return {
    "checkout_url": checkout_url,
    "payment_link_id": payment_link_id,
    "qr_code": str(data.get("qrCode") or ""),
  }


def get_payment_link_info(order_code: int) -> dict[str, Any]:
  client_id, api_key, checksum_key = _credentials()
  request = urllib.request.Request(
    f"{PAYOS_API_BASE}/v2/payment-requests/{order_code}",
    headers={
      "User-Agent": "SenBox-Backend/1.0",
      "x-client-id": client_id,
      "x-api-key": api_key,
    },
    method="GET",
  )
  try:
    with urllib.request.urlopen(request, timeout=15) as response:
      response_payload = json.loads(response.read().decode("utf-8"))
  except urllib.error.HTTPError as exc:
    response_body = exc.read()
    try:
      error_payload = json.loads(response_body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
      error_payload = None
    code, description = _provider_error_details(
      error_payload,
      (client_id, api_key, checksum_key),
    )
    logger.warning(
      "PayOS payment-status request failed for order %s (HTTP %s, code=%s, detail=%s)",
      order_code,
      exc.code,
      code or "unknown",
      description or "unavailable",
    )
    message = f"PayOS returned HTTP {exc.code}"
    if code:
      message += f" (code {code})"
    if description:
      message += f": {description}"
    raise PayOSRequestError(message) from exc
  except (
    urllib.error.URLError,
    TimeoutError,
    UnicodeDecodeError,
    json.JSONDecodeError,
  ) as exc:
    logger.warning(
      "PayOS payment-status request failed for order %s (%s)",
      order_code,
      type(exc).__name__,
    )
    raise PayOSRequestError("Could not reach PayOS to verify payment status") from exc

  code, description = _provider_error_details(
    response_payload,
    (client_id, api_key, checksum_key),
  )
  if (
    code != "00"
    or not isinstance(response_payload, dict)
    or not isinstance(response_payload.get("data"), dict)
  ):
    logger.warning(
      "PayOS payment-status request was rejected for order %s (code=%s, detail=%s)",
      order_code,
      code or "unknown",
      description or "unavailable",
    )
    message = "PayOS could not verify this payment"
    if code:
      message += f" (code {code})"
    if description:
      message += f": {description}"
    raise PayOSRequestError(message)

  return response_payload["data"]


def is_fully_paid_payment(
  payment_info: dict[str, Any],
  *,
  expected_order_code: int,
  expected_amount: int,
) -> bool:
  if payment_info.get("status") != "PAID":
    return False

  try:
    values = [
      payment_info["orderCode"],
      payment_info["amount"],
      payment_info["amountPaid"],
      payment_info["amountRemaining"],
    ]
    if any(isinstance(value, bool) or not isinstance(value, (int, str)) for value in values):
      raise ValueError
    order_code, amount, amount_paid, amount_remaining = (int(value) for value in values)
  except (KeyError, TypeError, ValueError) as exc:
    raise PayOSRequestError("PayOS returned incomplete payment details") from exc

  if (
    order_code != expected_order_code
    or amount != expected_amount
    or amount_paid != expected_amount
    or amount_remaining != 0
  ):
    raise PayOSRequestError("PayOS payment details do not match the saved payment")
  return True
