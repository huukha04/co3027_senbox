from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.features.auth.dependencies import get_current_user
from app.features.auth.models import User
from app.features.orders.models import Order
from app.features.orders.payos import (
  PayOSConfigurationError,
  PayOSRequestError,
  create_payment_link,
)
from app.features.orders.repositories import OrderError, OrderRepository
from app.features.orders.schemas import CheckoutResponse
from app.features.payments.models import OrderPaymentState, Payment
from app.features.payments.obligations import aware_utc
from app.features.subscriptions.models import CustomerSubscription
from app.features.subscriptions.schemas import (
  SubscriptionActionRequest,
  SubscriptionRenewRequest,
  SubscriptionResponse,
)

router = APIRouter()


@router.get("", response_model=list[SubscriptionResponse])
def list_customer_subscriptions(
  current_user: User = Depends(get_current_user),
  db: Session = Depends(get_db),
):
  return list(
    db.scalars(
      select(CustomerSubscription)
      .where(CustomerSubscription.customer_id == current_user.id)
      .order_by(CustomerSubscription.created_at.desc()),
    ),
  )


@router.patch("/{subscription_id}", response_model=SubscriptionResponse)
def manage_subscription(
  subscription_id: UUID,
  payload: SubscriptionActionRequest,
  current_user: User = Depends(get_current_user),
  db: Session = Depends(get_db),
):
  subscription = db.scalar(
    select(CustomerSubscription)
    .where(
      CustomerSubscription.id == subscription_id,
      CustomerSubscription.customer_id == current_user.id,
    )
    .with_for_update(),
  )
  if subscription is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subscription not found")

  now = datetime.now(timezone.utc)
  if payload.action == "skip":
    if subscription.status != "ACTIVE":
      raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only active subscriptions can be skipped")
    subscription.next_billing_at = subscription.next_billing_at + timedelta(days=subscription.frequency_days)
  elif payload.action == "pause":
    if subscription.status != "ACTIVE":
      raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only active subscriptions can be paused")
    subscription.status = "PAUSED"
  elif payload.action == "resume":
    if subscription.status != "PAUSED":
      raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only paused subscriptions can be resumed")
    subscription.status = "ACTIVE"
    subscription.next_billing_at = max(
      subscription.next_billing_at,
      now + timedelta(days=3),
    )
  else:
    if subscription.status == "CANCELLED":
      raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Subscription is already cancelled")
    if subscription.cycles_remaining > 0:
      raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="A prepaid subscription cannot be cancelled while paid delivery cycles remain",
      )
    subscription.status = "CANCELLED"
  db.commit()
  db.refresh(subscription)
  return subscription


@router.post(
  "/{subscription_id}/renew",
  response_model=CheckoutResponse,
  status_code=status.HTTP_201_CREATED,
)
def renew_subscription(
  subscription_id: UUID,
  payload: SubscriptionRenewRequest,
  current_user: User = Depends(get_current_user),
  db: Session = Depends(get_db),
):
  subscription = db.scalar(
    select(CustomerSubscription)
    .where(
      CustomerSubscription.id == subscription_id,
      CustomerSubscription.customer_id == current_user.id,
    )
    .with_for_update(),
  )
  if subscription is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subscription not found")
  if subscription.status not in {"ACTIVE", "RENEWAL_DUE", "PAYMENT_FAILED"}:
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Subscription cannot be renewed")

  repository = OrderRepository(db)
  payment = db.scalar(
    select(Payment)
    .join(OrderPaymentState, OrderPaymentState.current_payment_id == Payment.id)
    .join(Order, Order.id == OrderPaymentState.order_id)
    .where(
      Order.subscription_id == subscription.id,
      Order.subscription_cycle_number.is_(None),
      Payment.status.in_(("PENDING", "REVIEW_REQUIRED")),
    )
    .order_by(Payment.created_at.desc())
    .limit(1),
  )
  if payment is not None:
    response = CheckoutResponse.from_payment(payment)
    should_start_link = payment.status == "PENDING" and not response.holds_expired and not payment.payos_checkout_url
    db.commit()
    if should_start_link:
      try:
        link = create_payment_link(payment)
      except (PayOSConfigurationError, PayOSRequestError) as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
      payment.payos_payment_link_id = link["payment_link_id"]
      payment.payos_checkout_url = link["checkout_url"]
      payment.payos_qr_code = link["qr_code"]
      db.commit()
      db.refresh(payment)
      return CheckoutResponse.from_payment(payment)
    return response

  try:
    payment = repository.create_subscription_renewal(
      subscription,
      current_user.id,
      payload.cycles,
    )
  except OrderError as exc:
    db.rollback()
    raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc

  try:
    link = create_payment_link(payment)
  except (PayOSConfigurationError, PayOSRequestError) as exc:
    raise HTTPException(
      status_code=status.HTTP_502_BAD_GATEWAY,
      detail=f"{exc}. Payment {payment.id} is saved and can be retried.",
    ) from exc
  payment.payos_payment_link_id = link["payment_link_id"]
  payment.payos_checkout_url = link["checkout_url"]
  payment.payos_qr_code = link["qr_code"]
  db.commit()
  db.refresh(payment)
  return CheckoutResponse.from_payment(payment)
