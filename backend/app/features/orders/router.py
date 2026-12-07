import logging
from typing import Any
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.features.auth.dependencies import get_current_user, get_optional_current_user
from app.features.auth.models import User
from app.features.orders.models import Order
from app.features.orders.payos import (
  PayOSConfigurationError,
  PayOSRequestError,
  create_payment_link,
  get_payos_payment_amount,
  get_payment_link_info,
  is_fully_paid_payment,
  is_successful_payment_webhook,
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
from app.features.payments.email_service import (
  PaymentConfirmationItem,
  PaymentConfirmationOrder,
  send_payment_confirmation_email,
)

logger = logging.getLogger(__name__)
router = APIRouter()


def _payment_response(payment: Payment) -> CheckoutResponse:
  return CheckoutResponse.from_payment(payment)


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
):
  if current_user is None and any(item.order_type == "SUBSCRIPTION" for item in payload.items):
    raise HTTPException(
      status_code=status.HTTP_401_UNAUTHORIZED,
      detail="Sign in is required for subscription orders",
    )
  try:
    payment = OrderRepository(db).create_checkout(
      payload,
      None if current_user is None else current_user.id,
      current_user,
    )
  except OrderError as exc:
    db.rollback()
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

  if payment.payment_method == "PAYOS":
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
  if payment is None or payment.payment_method != "PAYOS" or payment.status == "PAID":
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Order cannot be paid")
  if payment.status == "FAILED":
    try:
      payment = repository.reopen_payment(payment)
    except OrderError as exc:
      db.rollback()
      raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
  elif payment.payos_checkout_url:
    return _payment_response(payment)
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


@router.post("/payments/payos/webhook")
async def receive_payos_webhook(
  request: Request,
  background_tasks: BackgroundTasks,
  db: Session = Depends(get_db),
):
  try:
    payload: Any = await request.json()
    if not isinstance(payload, dict) or not verify_webhook_signature(payload):
      raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid PayOS signature")
  except PayOSConfigurationError as exc:
    raise HTTPException(
      status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
      detail="PayOS webhook verification is not configured",
    ) from exc
  except ValueError as exc:
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid webhook payload") from exc

  data = payload.get("data")
  if not isinstance(data, dict):
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing webhook data")
  try:
    payos_order_code = int(data["orderCode"])
    amount = int(data["amount"])
  except (KeyError, TypeError, ValueError) as exc:
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid order data") from exc

  repository = OrderRepository(db)
  payment = repository.get_by_payos_code(payos_order_code)
  if payment is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
  try:
    expected_amount = get_payos_payment_amount(payment)
  except PayOSConfigurationError as exc:
    raise HTTPException(
      status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
      detail="Invalid PayOS test amount configuration",
    ) from exc
  if amount != expected_amount:
    logger.error("PayOS amount mismatch for payment %s", payment.id)
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Payment amount mismatch")
  if is_successful_payment_webhook(payload):
    was_paid = payment.status == "PAID"
    try:
      repository.settle_paid_payment(payment)
    except OrderError as exc:
      db.rollback()
      logger.exception("Could not settle PayOS payment %s", payment.id)
      raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Payment was received but order settlement needs support",
      ) from exc
    if not was_paid:
      _schedule_payment_confirmation_emails(background_tasks, payment)
  elif (
    payload.get("success") is False
    or data.get("code") not in (None, "00")
    or data.get("status") in {"FAILED", "CANCELLED"}
  ) and payment.status != "PAID":
    repository.fail_payment(
      payment,
      str(data.get("desc") or "PayOS payment was not completed"),
    )
  else:
    logger.warning(
      "PayOS webhook did not contain a recognized payment result for payment %s",
      payment.id,
    )

  return {"code": "00", "desc": "success", "data": None}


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
  if payment.payment_method != "PAYOS" or payment.payos_order_code is None:
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Payment cannot be checked with PayOS")
  if payment.status == "PAID":
    return _payment_response(payment)

  try:
    payment_info = get_payment_link_info(payment.payos_order_code)
    expected_amount = get_payos_payment_amount(payment)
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
      expected_order_code=payment.payos_order_code,
      expected_amount=expected_amount,
    )
  except PayOSRequestError as exc:
    logger.error("PayOS returned inconsistent payment details for payment %s", payment.id)
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="PayOS payment details do not match this payment",
    ) from exc

  if paid:
    was_paid = payment.status == "PAID"
    try:
      repository.settle_paid_payment(payment)
    except OrderError as exc:
      db.rollback()
      logger.exception("Could not settle PayOS payment %s after status check", payment.id)
      raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Payment was received but order settlement needs support",
      ) from exc
    if not was_paid:
      _schedule_payment_confirmation_emails(background_tasks, payment)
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
  if payment.payment_method != "PAYOS" or payment.status == "PAID":
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Payment cannot be retried")
  if payment.status == "FAILED":
    try:
      payment = repository.reopen_payment(payment)
    except OrderError as exc:
      db.rollback()
      raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
  elif payment.payos_checkout_url:
    return _payment_response(payment)
  _start_payment(payment, db)
  return _payment_response(payment)
