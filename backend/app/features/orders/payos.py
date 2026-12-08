import hashlib
import hmac
import json
import logging
import re
import urllib.error
import urllib.request
from datetime import datetime, timezone
from typing import Any
from urllib.parse import urlencode, urlsplit, urlunsplit

from app.core.config import settings
from app.features.payments.models import Payment
from app.shared.payos_http import open_payos_request

logger = logging.getLogger(__name__)
PAYOS_API_BASE = "https://api-merchant.payos.vn"
MAX_PROVIDER_RESPONSE_BYTES = 256 * 1024
MAX_SAFE_INTEGER = 2**53 - 1


class PayOSConfigurationError(RuntimeError):
  pass


class PayOSRequestError(RuntimeError):
  def __init__(self, message: str, *, reason: str = "UNAVAILABLE") -> None:
    super().__init__(message)
    self.reason = reason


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
  if any(value is None or not value.get_secret_value().strip()
         for value in (client_id, api_key, checksum_key)):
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
  parts = []
  for key in sorted(data):
    value = data[key]
    if value is None or value in ("undefined", "null"):
      rendered = ""
    elif isinstance(value, bool):
      rendered = "true" if value else "false"
    elif isinstance(value, list):
      items = [dict(sorted(item.items())) if isinstance(item, dict) else item
               for item in value]
      rendered = json.dumps(items, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    else:
      rendered = str(value)
    parts.append(f"{key}={rendered}")
  return "&".join(parts)


def create_signature(data: dict[str, Any], checksum_key: str) -> str:
  if not checksum_key.strip():
    raise PayOSConfigurationError("PayOS checksum key is empty")
  return hmac.new(
    checksum_key.encode("utf-8"),
    _canonical_data(data).encode("utf-8"),
    hashlib.sha256,
  ).hexdigest()


def verify_webhook_signature(payload: dict[str, Any]) -> bool:
  data = payload.get("data")
  if not isinstance(data, dict):
    return False
  # Flat, typed fields prevent ambiguous key/value boundaries in the signed string.
  for key, value in data.items():
    if not re.fullmatch(r"[A-Za-z0-9_]+", key) or key == "__proto__":
      return False
    if value is None:
      continue
    if isinstance(value, bool):
      return False
    if isinstance(value, int) and abs(value) <= MAX_SAFE_INTEGER:
      continue
    if isinstance(value, str) and "=" not in value:
      continue
    return False
  return _verify_signed_response(payload)


def _verify_signed_response(payload: dict[str, Any]) -> bool:
  signature, data = payload.get("signature"), payload.get("data")
  if not isinstance(signature, str) or not isinstance(data, dict):
    return False
  if not re.fullmatch(r"[0-9a-f]{64}", signature):
    return False
  _, _, checksum_key = _credentials()
  expected_signature = create_signature(data, checksum_key)
  return hmac.compare_digest(signature.encode("ascii"), expected_signature.encode("ascii"))


def is_successful_payment_webhook(payload: dict[str, Any]) -> bool:
  data = payload.get("data")
  if not isinstance(data, dict) or data.get("code") != "00":
    return False
  return data.get("status") in (None, "PAID")


def _unique_json_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
  result: dict[str, Any] = {}
  for key, value in pairs:
    if key in result:
      raise PayOSRequestError("PayOS returned duplicate JSON fields", reason="INVALID_RESPONSE")
    result[key] = value
  return result


def _read_response(response) -> dict[str, Any]:
  raw = response.read(MAX_PROVIDER_RESPONSE_BYTES + 1)
  if len(raw) > MAX_PROVIDER_RESPONSE_BYTES:
    raise PayOSRequestError("PayOS response is too large", reason="INVALID_RESPONSE")
  return json.loads(raw.decode("utf-8"), object_pairs_hook=_unique_json_keys)


def _verified_data(payload: dict[str, Any]) -> dict[str, Any]:
  if not _verify_signed_response(payload):
    raise PayOSRequestError("PayOS response signature is invalid", reason="INVALID_RESPONSE")
  return payload["data"]


def _integer(value: Any) -> int:
  if isinstance(value, bool) or not isinstance(value, (int, str)):
    raise ValueError("An integer is required")
  number = int(value)
  if not 0 <= number <= MAX_SAFE_INTEGER or str(number) != str(value):
    raise ValueError("An unsigned safe integer is required")
  return number


def _with_query(url: str, values: dict[str, str]) -> str:
  parts = urlsplit(url)
  query = "&".join(filter(None, (parts.query, urlencode(values))))
  return urlunsplit((parts.scheme, parts.netloc, parts.path, query, parts.fragment))


def _create_payment_link(payment: Payment) -> dict[str, str]:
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
  deadline = getattr(payment, "expires_at", None)
  if deadline is not None:
    if deadline.tzinfo is None:
      deadline = deadline.replace(tzinfo=timezone.utc)
    if deadline <= datetime.now(timezone.utc):
      raise PayOSRequestError("Payment reservation has expired", reason="HOLD_EXPIRED")
    # payOS signs the five required fields, excluding expiredAt.
    request_data["expiredAt"] = int(deadline.timestamp())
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
    with open_payos_request(request, timeout=15) as response:
      response_payload = _read_response(response)
  except urllib.error.HTTPError as exc:
    response_body = exc.read(MAX_PROVIDER_RESPONSE_BYTES)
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
  except (urllib.error.URLError, TimeoutError, UnicodeDecodeError, json.JSONDecodeError) as exc:
    logger.warning(
      "PayOS payment-link request failed for payment %s (%s)",
      payment.id,
      type(exc).__name__,
    )
    raise PayOSRequestError("Could not reach PayOS to create a payment link") from exc

  code, description = _provider_error_details(response_payload, (client_id, api_key, checksum_key))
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

  data = _verified_data(response_payload)
  try:
    if (_integer(data["orderCode"]) != payment.payos_order_code
        or _integer(data["amount"]) != amount_vnd
        or data.get("currency") != "VND"):
      raise ValueError
  except (KeyError, TypeError, ValueError) as exc:
    raise PayOSRequestError("PayOS link does not match this payment", reason="INVALID_RESPONSE") from exc
  checkout_url = data.get("checkoutUrl")
  payment_link_id = data.get("paymentLinkId")
  if (not isinstance(checkout_url, str) or not isinstance(payment_link_id, str)
      or not payment_link_id or len(payment_link_id) > 120):
    raise PayOSRequestError("PayOS response is missing checkout details")
  parsed = urlsplit(checkout_url)
  if (parsed.scheme != "https" or parsed.netloc != "pay.payos.vn"
      or parsed.username or parsed.password or parsed.fragment):
    raise PayOSRequestError("PayOS returned an unsafe checkout URL", reason="INVALID_RESPONSE")
  return {
    "checkout_url": checkout_url,
    "payment_link_id": payment_link_id,
    "qr_code": str(data.get("qrCode") or ""),
  }


def create_payment_link(payment: Payment) -> dict[str, str]:
  try:
    return _create_payment_link(payment)
  except PayOSRequestError as creation_error:
    if creation_error.reason in {"INVALID_RESPONSE", "HOLD_EXPIRED"}:
      raise
    try:
      # A timed-out create may already exist at payOS. Keep the same order code.
      info = get_payment_link_info(payment.payos_order_code)
      if (_integer(info["amount"]) != get_payos_payment_amount(payment)
          or info.get("status") not in {"PENDING", "PROCESSING", "PAID"}
          or info.get("currency", "VND") != "VND"):
        raise ValueError
      link_id = info.get("id")
      if not isinstance(link_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,120}", link_id):
        raise ValueError
      saved_id = getattr(payment, "payos_payment_link_id", None)
      if saved_id and saved_id != link_id:
        raise ValueError
    except (PayOSRequestError, ValueError, TypeError, KeyError):
      raise creation_error from None
    return {
      "checkout_url": f"https://pay.payos.vn/web/{link_id}",
      "payment_link_id": link_id,
      "qr_code": "",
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
    with open_payos_request(request, timeout=15) as response:
      response_payload = _read_response(response)
  except urllib.error.HTTPError as exc:
    response_body = exc.read(MAX_PROVIDER_RESPONSE_BYTES)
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

  data = _verified_data(response_payload)
  try:
    if _integer(data["orderCode"]) != order_code:
      raise ValueError
  except (KeyError, TypeError, ValueError) as exc:
    raise PayOSRequestError("PayOS status belongs to a different payment", reason="INVALID_RESPONSE") from exc
  return data


def cancel_payment_link(order_code: int) -> dict[str, Any]:
  client_id, api_key, checksum_key = _credentials()
  body = {"cancellationReason": "Customer requested cancellation"}
  body["signature"] = create_signature(body, checksum_key)
  request = urllib.request.Request(
    f"{PAYOS_API_BASE}/v2/payment-requests/{order_code}/cancel",
    data=json.dumps(body).encode("utf-8"),
    headers={"Content-Type": "application/json", "User-Agent": "SenBox-Backend/1.0",
             "x-client-id": client_id, "x-api-key": api_key},
    method="POST",
  )
  try:
    with open_payos_request(request, timeout=15) as response:
      payload = _read_response(response)
  except (urllib.error.URLError, TimeoutError, UnicodeDecodeError, json.JSONDecodeError) as exc:
    raise PayOSRequestError("PayOS has not confirmed cancellation; check the payment again") from exc
  if not isinstance(payload, dict) or payload.get("code") != "00":
    raise PayOSRequestError("PayOS has not confirmed cancellation", reason="REJECTED")
  data = _verified_data(payload)
  try:
    if _integer(data["orderCode"]) != order_code:
      raise ValueError
  except (KeyError, TypeError, ValueError) as exc:
    raise PayOSRequestError("PayOS cancellation belongs to a different payment", reason="INVALID_RESPONSE") from exc
  return data


def _has_unpaid_balance(
  payment_info: dict[str, Any],
  *,
  expected_order_code: int,
  expected_amount: int,
) -> bool:
  try:
    identity_matches = (
      _integer(payment_info["orderCode"]) == expected_order_code
      and _integer(payment_info["amount"]) == expected_amount
    )
    paid = _integer(payment_info["amountPaid"])
    remaining = _integer(payment_info["amountRemaining"])
  except (KeyError, TypeError, ValueError) as exc:
    raise PayOSRequestError("PayOS returned incomplete cancellation details", reason="INVALID_RESPONSE") from exc
  if not identity_matches:
    raise PayOSRequestError("PayOS cancellation does not match the saved payment", reason="INVALID_RESPONSE")
  return paid == 0 and remaining == expected_amount


def is_confirmed_unpaid_payment(
  payment_info: dict[str, Any],
  *,
  expected_order_code: int,
  expected_amount: int,
) -> bool:
  return payment_info.get("status") in {"CANCELLED", "EXPIRED"} and _has_unpaid_balance(
    payment_info, expected_order_code=expected_order_code, expected_amount=expected_amount,
  )


def is_unpaid_open_payment(
  payment_info: dict[str, Any],
  *,
  expected_order_code: int,
  expected_amount: int,
) -> bool:
  if payment_info.get("status") not in {"PENDING", "PROCESSING"}:
    return False
  return _has_unpaid_balance(
    payment_info,
    expected_order_code=expected_order_code,
    expected_amount=expected_amount,
  )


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
    order_code, amount, amount_paid, amount_remaining = (_integer(value) for value in values)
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
