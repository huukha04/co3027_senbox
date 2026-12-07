import hashlib
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.features.payments.models import PaymentWebhookReceipt


def _integer_field(data: dict[str, Any], name: str) -> int:
  value = data.get(name)
  if isinstance(value, bool) or not isinstance(value, (int, str)):
    raise ValueError(f"Invalid {name}")
  number = int(value)
  if number < 0 or number > 9_223_372_036_854_775_807:
    raise ValueError(f"Invalid {name}")
  return number


def _optional_text(data: dict[str, Any], name: str, limit: int) -> str | None:
  value = data.get(name)
  if value is None:
    return None
  if not isinstance(value, str) or len(value) > limit:
    raise ValueError(f"Invalid {name}")
  return value


@dataclass(frozen=True)
class VerifiedPayOSWebhook:
  payload_digest: str
  order_code: int
  amount_vnd: int
  currency: str | None
  payment_link_id: str | None
  reference: str | None
  provider_code: str | None
  provider_status: str | None
  reported_success: bool | None

  @classmethod
  def from_verified_payload(cls, payload: dict[str, Any]) -> "VerifiedPayOSWebhook":
    data = payload["data"]
    # Only data is covered by the provider's signature.
    success = None
    canonical = json.dumps(
      data,
      sort_keys=True,
      ensure_ascii=False,
      separators=(",", ":"),
      allow_nan=False,
    )
    return cls(
      payload_digest=hashlib.sha256(canonical.encode("utf-8")).hexdigest(),
      order_code=_integer_field(data, "orderCode"),
      amount_vnd=_integer_field(data, "amount"),
      currency=_optional_text(data, "currency", 8),
      payment_link_id=_optional_text(data, "paymentLinkId", 120),
      reference=_optional_text(data, "reference", 120),
      provider_code=_optional_text(data, "code", 16),
      provider_status=_optional_text(data, "status", 24),
      reported_success=success,
    )


def claim_webhook_receipt(db: Session, event: VerifiedPayOSWebhook) -> PaymentWebhookReceipt:
  statement = (
    select(PaymentWebhookReceipt)
    .where(
      PaymentWebhookReceipt.provider == "PAYOS",
      PaymentWebhookReceipt.payload_digest == event.payload_digest,
    )
    .with_for_update()
    .execution_options(populate_existing=True)
  )
  existing = db.scalar(statement)
  if existing is not None:
    return existing

  receipt = PaymentWebhookReceipt(
    provider="PAYOS",
    payload_digest=event.payload_digest,
    order_code=event.order_code,
    amount_vnd=event.amount_vnd,
    currency=event.currency,
    payment_link_id=event.payment_link_id,
    reference=event.reference,
    provider_code=event.provider_code,
    provider_status=event.provider_status,
    reported_success=event.reported_success,
    state="RECEIVED",
  )
  try:
    with db.begin_nested():
      db.add(receipt)
      db.flush()
  except IntegrityError:
    # Another delivery may have inserted the same signed event while we waited.
    existing = db.scalar(statement)
    if existing is None:
      raise
    return existing
  return receipt


def finish_webhook_receipt(
  receipt: PaymentWebhookReceipt,
  state: str,
  reason: str | None = None,
) -> None:
  receipt.state = state
  receipt.reason = reason
  receipt.processed_at = datetime.now(timezone.utc)
