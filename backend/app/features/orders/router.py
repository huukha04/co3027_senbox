import hashlib
import hmac
import json
import logging
import re
from typing import Any
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.core.config import settings
from app.core.database import get_db
from app.features.auth.dependencies import get_current_user, get_optional_current_user
from app.features.auth.models import User
from app.features.orders.models import Order
from app.features.orders.payos import (
  PayOSConfigurationError,
  PayOSRequestError,
  cancel_payment_link,
  create_payment_link,
  get_payos_payment_amount,
  get_payment_link_info,
  is_fully_paid_payment,
  is_successful_payment_webhook,
  is_unpaid_open_payment,
  is_confirmed_unpaid_payment as is_unpaid_terminal_payment,
  verify_webhook_signature,
)
from app.features.orders.repositories import OrderError, OrderRepository
from app.features.orders.schemas import (
  CheckoutCreateRequest,
  CheckoutResponse,
  OrderResponse,
  PublicOrderTrackingRequest,
  PublicOrderTrackingResponse,
)
from app.features.payments.models import Payment
from app.features.payments.webhooks import (
  VerifiedPayOSWebhook,
  claim_webhook_receipt,
  finish_webhook_receipt,
)
from app.features.payments.email_service import (
  PaymentConfirmationItem, PaymentConfirmationOrder, send_payment_confirmation_email,
)

logger = logging.getLogger(__name__)
router = APIRouter()
MAX_WEBHOOK_BODY_BYTES = 64 * 1024


def _payment_response(payment: Payment) -> CheckoutResponse:
  return CheckoutResponse.from_payment(payment)


def _checkout_payload_hash(payload: CheckoutCreateRequest, customer_id: UUID | None) -> str:
  canonical = json.dumps(
    {"customer_id": str(customer_id) if customer_id is not None else None,
     "payload": payload.model_dump(mode="json")},
    sort_keys=True, separators=(",", ":"), ensure_ascii=False,
  )
  return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _is_checkout_idempotency_conflict(error: IntegrityError) -> bool:
  name = getattr(getattr(error.orig, "diag", None), "constraint_name", None)
  if name == "uq_payments_checkout_idempotency_key_hash":
    return True
  message = str(error.orig)
  return (
    "payments.checkout_idempotency_key_hash" in message
    or "uq_payments_checkout_idempotency_key_hash" in message
  )


def _get_accessible_payment(
  repository: OrderRepository,
  payment_id: UUID,
  current_user: User | None,
  guest_payment_token: str | None,
) -> Payment | None:
  if current_user is not None:
    payment = repository.get_payment_for_customer(payment_id, current_user.id)
    if payment is not None:
      return payment
  if guest_payment_token:
    return repository.get_payment_for_guest(payment_id, guest_payment_token)
  return None


def _schedule_payment_confirmation_emails(
  background_tasks: BackgroundTasks,
  payment: Payment,
) -> None:
  grouped_orders: dict[str, tuple[str, list[Order]]] = {}
  for order in payment.orders:
    # Prepaid delivery cycles are covered by their paying order; grooming orders are included
    # because appointments booked through checkout get no separate booking email.
    if order.subscription_cycle_number is not None:
      continue
    recipient_email = order.customer_email.strip()
    if not recipient_email:
      logger.error("Skipping confirmation email for order %s without customer email", order.order_code)
      continue
    key = recipient_email.casefold()
    if key not in grouped_orders:
      grouped_orders[key] = (recipient_email, [])
    grouped_orders[key][1].append(order)

  if not grouped_orders:
    logger.info("Payment %s has no orders that need a confirmation email", getattr(payment, "payment_code", payment.id))
  for recipient_email, orders in grouped_orders.values():
    if not orders:
      continue
    logger.info(
      "Scheduling payment confirmation email for %s (%d orders)",
      payment.payment_code,
      len(orders),
    )
    customer_name = next(
      (order.recipient_name for order in orders if order.recipient_name),
      "Quý khách",
    )
    confirmation_orders = tuple(
      PaymentConfirmationOrder(
        order_code=order.order_code,
        order_type=order.order_type,
        amount_vnd=order.amount_vnd,
        items=tuple(
          PaymentConfirmationItem(
            name=item.item_name,
            quantity=item.quantity,
            unit_price_vnd=item.unit_price_vnd,
          )
          for item in order.details
        ),
      )
      for order in orders
    )
    background_tasks.add_task(
      send_payment_confirmation_email,
      recipient_email,
      customer_name,
      payment.payment_code,
      payment.amount_vnd,
      confirmation_orders,
      settings.smtp,
    )



def _start_payment(payment: Payment, db: Session) -> None:
  OrderRepository(db).expire_payment_holds(payment)
  states = [order.payment_state for order in payment.orders if order.subscription_cycle_number is None]
  can_pay = payment.status == "PENDING" and bool(states) and all(
    state is not None and state.current_payment_id == payment.id
    and state.settled_payment_id is None and state.holds_expired_at is None
    for state in states
  )
  has_link = bool(payment.payos_checkout_url)
  db.commit()
  if not can_pay:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Payment holds are unavailable. Verify or cancel this attempt before retrying.",
    )
  if has_link:
    return
  try:
    link = create_payment_link(payment)
  except (PayOSConfigurationError, PayOSRequestError) as exc:
    guest_access_token = getattr(payment, "guest_access_token", None)
    detail = (
      {
        "message": str(exc),
        "payment_id": str(payment.id),
        "guest_access_token": guest_access_token,
      }
      if guest_access_token is not None
      else f"{exc}. Payment {payment.id} is saved and can be retried."
    )
    raise HTTPException(
      status_code=status.HTTP_502_BAD_GATEWAY,
      detail=detail,
    ) from exc
  payment.payos_payment_link_id = link["payment_link_id"]
  payment.payos_checkout_url = link["checkout_url"]
  payment.payos_qr_code = link["qr_code"]
  db.commit()
  db.refresh(payment)


@router.post("/checkout/orders", response_model=CheckoutResponse, status_code=status.HTTP_201_CREATED)
def create_checkout(
  payload: CheckoutCreateRequest,
  current_user: User | None = Depends(get_optional_current_user),
  db: Session = Depends(get_db),
  idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
):
  if idempotency_key is None or re.fullmatch(r"[A-Za-z0-9._~-]{32,128}", idempotency_key) is None:
    raise HTTPException(
      status_code=status.HTTP_400_BAD_REQUEST,
      detail="A high-entropy Idempotency-Key of 32 to 128 URL-safe characters is required",
    )
  if current_user is None and any(item.order_type == "SUBSCRIPTION" for item in payload.items):
    raise HTTPException(
      status_code=status.HTTP_401_UNAUTHORIZED,
      detail="Sign in is required for subscription orders",
    )
  customer_id = None if current_user is None else current_user.id
  key_hash = hashlib.sha256(idempotency_key.encode("ascii")).hexdigest()
  payload_hash = _checkout_payload_hash(payload, customer_id)
  repository = OrderRepository(db)

  def recover_existing() -> Payment | None:
    saved = repository.get_checkout_by_idempotency_key(key_hash)
    if saved is None:
      return None
    if (
      saved.customer_id != customer_id
      or not hmac.compare_digest(saved.checkout_payload_hash or "", payload_hash)
    ):
      raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Idempotency-Key was already used for a different checkout request",
      )
    try:
      repository.restore_idempotent_guest_token(saved, key_hash)
    except OrderError as exc:
      raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return saved

  try:
    payment = recover_existing()
    if payment is None:
      payment = repository.create_checkout(
        payload,
        customer_id,
        current_user,
        checkout_idempotency_key_hash=key_hash,
        checkout_payload_hash=payload_hash,
      )
  except IntegrityError as exc:
    db.rollback()
    if not _is_checkout_idempotency_conflict(exc):
      raise
    payment = recover_existing()
    if payment is None:
      raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="This checkout is being processed; retry with the same Idempotency-Key",
      ) from None
  except OrderError as exc:
    db.rollback()
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

  if payment.payment_method == "PAYOS" and payment.status == "PENDING":
    _start_payment(payment, db)
  return _payment_response(payment)


@router.post("/orders/{order_id}/payment", response_model=CheckoutResponse)
def retry_order_payment(
  order_id: UUID,
  current_user: User = Depends(get_current_user),
  db: Session = Depends(get_db),
):
  repository = OrderRepository(db)
  order = repository.get_for_customer(order_id, current_user.id)
  if order is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
  payment = repository.get_latest_payment(order)
  if payment is None or payment.payment_method != "PAYOS" or payment.status not in {"PENDING", "FAILED"}:
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Order cannot be paid")
  if payment.status == "FAILED":
    try:
      payment = repository.reopen_payment(payment)
    except OrderError as exc:
      db.rollback()
      raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
  _start_payment(payment, db)
  return _payment_response(payment)


@router.get("/orders", response_model=list[OrderResponse])
def list_orders(
  current_user: User = Depends(get_current_user),
  db: Session = Depends(get_db),
):
  return [
    OrderResponse.from_order(order)
    for order in OrderRepository(db).list_for_customer(current_user.id)
  ]


@router.get("/orders/by-code/{order_code}", response_model=OrderResponse)
def get_order_by_code(
  order_code: str,
  current_user: User = Depends(get_current_user),
  db: Session = Depends(get_db),
):
  order = db.scalar(
    select(Order).where(
      Order.order_code == order_code,
      Order.customer_id == current_user.id,
    ),
  )
  if order is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
  return OrderResponse.from_order(order)


@router.get("/orders/{order_id}", response_model=OrderResponse)
def get_order(
  order_id: UUID,
  current_user: User = Depends(get_current_user),
  db: Session = Depends(get_db),
):
  order = OrderRepository(db).get_for_customer(order_id, current_user.id)
  if order is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
  return OrderResponse.from_order(order)


@router.post("/orders/track", response_model=PublicOrderTrackingResponse)
def track_order(
  payload: PublicOrderTrackingRequest,
  db: Session = Depends(get_db),
):
  order = OrderRepository(db).get_for_public_tracking(
    payload.order_code,
    str(payload.customer_email),
  )
  if order is None:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Order not found",
    )
  return PublicOrderTrackingResponse.from_order(order)


def _apply_payos_webhook(
  payload: dict[str, Any],
  event: VerifiedPayOSWebhook,
  background_tasks: BackgroundTasks,
  db: Session,
):
  try:
    receipt = claim_webhook_receipt(db, event)
    if receipt.state == "REJECTED":
      reason = receipt.reason
      db.rollback()
      raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=reason)
    if receipt.state != "RECEIVED":
      db.commit()
      return {"code": "00", "desc": "success", "data": None}

    repository = OrderRepository(db)
    payment = repository.get_by_payos_code(event.order_code)
    if payment is None:
      # payOS sends a signed sample when confirming the URL. Keep it for review.
      finish_webhook_receipt(receipt, "UNMATCHED", "No matching payment")
      db.commit()
      return {"code": "00", "desc": "success", "data": None}

    receipt.payment_id = payment.id
    expected_amount = get_payos_payment_amount(payment)
    mismatch = None
    if event.amount_vnd != expected_amount:
      mismatch = "Payment amount mismatch"
    elif event.currency is not None and event.currency != "VND":
      mismatch = "Payment currency mismatch"
    elif (
      payment.payos_payment_link_id
      and event.payment_link_id
      and payment.payos_payment_link_id != event.payment_link_id
    ):
      mismatch = "Payment link mismatch"
    if mismatch is not None:
      finish_webhook_receipt(receipt, "REJECTED", mismatch)
      db.commit()
      raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=mismatch)

    newly_paid = False
    if is_successful_payment_webhook(payload):
      newly_paid = repository.settle_paid_payment(payment, commit=False)
      if payment.payos_payment_link_id is None and event.payment_link_id:
        payment.payos_payment_link_id = event.payment_link_id
      finish_webhook_receipt(receipt, "PROCESSED")
    elif (
      event.provider_status in {"FAILED", "CANCELLED", "EXPIRED"}
      and type(payload["data"].get("amountPaid")) is int
      and payload["data"]["amountPaid"] == 0
    ):
      changed = repository.fail_payment(payment, "PayOS payment was not completed", commit=False)
      finish_webhook_receipt(receipt, "PROCESSED" if changed else "IGNORED")
    else:
      finish_webhook_receipt(receipt, "IGNORED", "No final payment result")
    db.commit()
    if newly_paid:
      _schedule_payment_confirmation_emails(background_tasks, payment)
  except PayOSConfigurationError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
      detail="Invalid PayOS test amount configuration",
    ) from exc
  except OrderError as exc:
    db.rollback()
    logger.error("PayOS result needs manual settlement for order %s", event.order_code)
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Payment result needs support before it can be applied",
    ) from exc
  except SQLAlchemyError as exc:
    db.rollback()
    logger.error("Could not persist a PayOS webhook result")
    raise HTTPException(
      status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
      detail="Payment processing is temporarily unavailable",
    ) from exc

  return {"code": "00", "desc": "success", "data": None}


def _unique_json_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
  result = {}
  for key, value in pairs:
    if key in result:
      raise ValueError("Duplicate JSON key")
    result[key] = value
  return result


@router.post("/payments/payos/webhook")
async def receive_payos_webhook(
  request: Request,
  background_tasks: BackgroundTasks,
  db: Session = Depends(get_db),
):
  body = bytearray()
  async for chunk in request.stream():
    body.extend(chunk)
    if len(body) > MAX_WEBHOOK_BODY_BYTES:
      raise HTTPException(status_code=status.HTTP_413_CONTENT_TOO_LARGE, detail="Webhook payload is too large")
  try:
    payload: Any = json.loads(body, object_pairs_hook=_unique_json_object)
    if not isinstance(payload, dict) or not verify_webhook_signature(payload):
      raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid PayOS signature")
    event = VerifiedPayOSWebhook.from_verified_payload(payload)
  except PayOSConfigurationError as exc:
    raise HTTPException(
      status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
      detail="PayOS webhook verification is not configured",
    ) from exc
  except (ValueError, TypeError, KeyError) as exc:
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid webhook payload") from exc
  return await run_in_threadpool(_apply_payos_webhook, payload, event, background_tasks, db)


@router.get("/payments/{payment_id}", response_model=CheckoutResponse)
def get_payment(
  payment_id: UUID,
  current_user: User | None = Depends(get_optional_current_user),
  guest_payment_token: str | None = Header(default=None, alias="X-Guest-Payment-Token"),
  db: Session = Depends(get_db),
):
  payment = _get_accessible_payment(
    OrderRepository(db),
    payment_id,
    current_user,
    guest_payment_token,
  )
  if payment is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
  return _payment_response(payment)


@router.post("/payments/{payment_id}/check", response_model=CheckoutResponse)
def check_payment_status(
  payment_id: UUID,
  background_tasks: BackgroundTasks,
  current_user: User | None = Depends(get_optional_current_user),
  guest_payment_token: str | None = Header(default=None, alias="X-Guest-Payment-Token"),
  db: Session = Depends(get_db),
):
  repository = OrderRepository(db)
  payment = _get_accessible_payment(
    repository,
    payment_id,
    current_user,
    guest_payment_token,
  )
  if payment is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
  refresh_saved_payment(payment, repository, background_tasks, db)
  return _payment_response(payment)


def refresh_saved_payment(
  payment: Payment,
  repository: OrderRepository,
  background_tasks: BackgroundTasks,
  db: Session,
) -> None:
  """Reconcile a trusted internal payment using authenticated provider data.

  External callers must first authorize access; the background worker selects
  records from the database. Never use redirect parameters as payment evidence.
  """
  if payment.payment_method != "PAYOS" or payment.payos_order_code is None:
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Payment cannot be checked with PayOS")
  if payment.status in {"PAID", "REVIEW_REQUIRED"}:
    return

  try:
    expected_amount = get_payos_payment_amount(payment)
    provider_order_code = payment.payos_order_code
    db.commit()
    payment_info = get_payment_link_info(provider_order_code)
  except PayOSConfigurationError as exc:
    raise HTTPException(
      status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
      detail="PayOS payment verification is not configured",
    ) from exc
  except PayOSRequestError as exc:
    raise HTTPException(
      status_code=status.HTTP_502_BAD_GATEWAY,
      detail=str(exc),
    ) from exc

  try:
    paid = is_fully_paid_payment(
      payment_info,
      expected_order_code=provider_order_code,
      expected_amount=expected_amount,
    )
    unpaid_terminal = is_unpaid_terminal_payment(
      payment_info,
      expected_order_code=provider_order_code,
      expected_amount=expected_amount,
    )
    if not paid and payment_info.get("status") in {"CANCELLED", "EXPIRED"} and not unpaid_terminal:
      raise PayOSRequestError("A closed payment with received funds needs reconciliation")
  except PayOSRequestError as exc:
    logger.error("PayOS returned inconsistent payment details for payment %s", payment.id)
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="PayOS payment details do not match this payment",
    ) from exc

  if paid:
    try:
      newly_paid = repository.settle_paid_payment(payment)
    except OrderError as exc:
      db.rollback()
      logger.exception("Could not settle PayOS payment %s after status check", payment.id)
      raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Payment was received but order settlement needs support",
      ) from exc
    if newly_paid:
      _schedule_payment_confirmation_emails(background_tasks, payment)
  elif unpaid_terminal:
    try:
      repository.fail_payment(payment, "PayOS confirmed that the unpaid payment was closed")
    except OrderError as exc:
      db.rollback()
      raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Payment result needs support before it can be applied",
      ) from exc
  else:
    repository.expire_payment_holds(payment)


@router.post("/payments/{payment_id}/cancel", response_model=CheckoutResponse)
def cancel_payment(
  payment_id: UUID,
  background_tasks: BackgroundTasks,
  current_user: User | None = Depends(get_optional_current_user),
  guest_payment_token: str | None = Header(default=None, alias="X-Guest-Payment-Token"),
  db: Session = Depends(get_db),
):
  repository = OrderRepository(db)
  payment = _get_accessible_payment(repository, payment_id, current_user, guest_payment_token)
  if payment is None:
    raise HTTPException(status_code=404, detail="Payment not found")
  if payment.payment_method != "PAYOS" or payment.payos_order_code is None:
    raise HTTPException(status_code=409, detail="This payment cannot be cancelled with PayOS")
  if payment.status in {"PAID", "REVIEW_REQUIRED"}:
    raise HTTPException(status_code=409, detail="Received payments require support; cancellation is not a refund")
  if payment.status == "FAILED":
    return _payment_response(payment)
  order_code = payment.payos_order_code
  try:
    amount = get_payos_payment_amount(payment)
    db.commit()
    info = get_payment_link_info(order_code)
    paid = is_fully_paid_payment(info, expected_order_code=order_code, expected_amount=amount)
    if paid:
      if repository.settle_paid_payment(payment):
        _schedule_payment_confirmation_emails(background_tasks, payment)
      return _payment_response(payment)
    closed = is_unpaid_terminal_payment(info, expected_order_code=order_code, expected_amount=amount)
    if not closed:
      if not is_unpaid_open_payment(info, expected_order_code=order_code, expected_amount=amount):
        raise PayOSRequestError("Payment is not confirmed unpaid; check again or contact support")
      cancel_payment_link(order_code)
      info = get_payment_link_info(order_code)
      if is_fully_paid_payment(info, expected_order_code=order_code, expected_amount=amount):
        if repository.settle_paid_payment(payment):
          _schedule_payment_confirmation_emails(background_tasks, payment)
        return _payment_response(payment)
      closed = is_unpaid_terminal_payment(info, expected_order_code=order_code, expected_amount=amount)
    if not closed:
      raise PayOSRequestError("Cancellation is not confirmed; check the payment again")
    repository.fail_payment(payment, "PayOS confirmed customer cancellation")
  except PayOSConfigurationError as exc:
    db.rollback()
    raise HTTPException(status_code=503, detail="PayOS cancellation is not configured") from exc
  except PayOSRequestError as exc:
    db.rollback()
    raise HTTPException(status_code=409, detail=str(exc)) from exc
  except OrderError as exc:
    db.rollback()
    raise HTTPException(status_code=409, detail=str(exc)) from exc
  return _payment_response(payment)


@router.post("/payments/{payment_id}/retry", response_model=CheckoutResponse)
def retry_payment(
  payment_id: UUID,
  current_user: User | None = Depends(get_optional_current_user),
  guest_payment_token: str | None = Header(default=None, alias="X-Guest-Payment-Token"),
  db: Session = Depends(get_db),
):
  repository = OrderRepository(db)
  payment = _get_accessible_payment(
    repository,
    payment_id,
    current_user,
    guest_payment_token,
  )
  if payment is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
  if payment.payment_method != "PAYOS" or payment.status not in {"PENDING", "FAILED"}:
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Payment cannot be retried")
  if payment.status == "FAILED":
    try:
      payment = repository.reopen_payment(payment, guest_access_token=guest_payment_token)
    except OrderError as exc:
      db.rollback()
      raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
  _start_payment(payment, db)
  return _payment_response(payment)
