import logging
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.features.auth.models import User
from app.core.database import SessionLocal
from app.features.orders.models import Order, OrderDetail
from app.features.orders.reservations import ReservationError, consume_holds, held_reservations, lock_products
from app.features.payments.models import OrderPaymentState, Payment
from app.features.products.models import Product
from app.features.subscriptions.models import CustomerSubscription

logger = logging.getLogger(__name__)


def _new_order_code() -> str:
  return f"SB-{secrets.randbelow(900_000_000) + 100_000_000}"


def _process_one_due_subscription(db: Session, now: datetime) -> bool:
  subscription = db.scalar(
    select(CustomerSubscription)
    .where(
      CustomerSubscription.status == "ACTIVE",
      CustomerSubscription.next_billing_at <= now,
    )
    .order_by(CustomerSubscription.next_billing_at, CustomerSubscription.id)
    .with_for_update(skip_locked=True)
    .limit(1),
  )
  if subscription is None:
    return False
  if subscription.cycles_remaining <= 0:
    subscription.status = "RENEWAL_DUE"
    return True

  purchase_orders = list(db.scalars(
    select(Order).where(
      or_(Order.id == subscription.initial_order_id, Order.subscription_id == subscription.id),
      Order.subscription_cycle_number.is_(None),
    ).order_by(Order.id).with_for_update(),
  ))
  states = list(db.scalars(select(OrderPaymentState).where(
    OrderPaymentState.order_id.in_([order.id for order in purchase_orders]),
    OrderPaymentState.settled_payment_id.is_not(None),
  )))
  state_by_order = {state.order_id: state for state in states}
  cycle_number = subscription.cycles_delivered + 1
  delivery_order = db.scalar(
    select(Order).where(
      Order.subscription_id == subscription.id,
      Order.subscription_cycle_number == cycle_number,
    ).with_for_update(),
  )
  if delivery_order is not None:
    paid_ids = {payment.id for payment in delivery_order.payments if payment.status == "PAID"}
    owners = [order for order in purchase_orders if order.id in state_by_order
              and state_by_order[order.id].settled_payment_id in paid_ids]
  else:
    # Legacy single-package subscriptions may create each delivery only when due.
    owners = [order for order in purchase_orders if order.id in state_by_order]
  if len(owners) != 1:
    subscription.status = "FULFILLMENT_BLOCKED"
    logger.error("Subscription %s has ambiguous paid cycle ownership", subscription.id)
    return True
  source_order = owners[0]
  payment = db.get(Payment, state_by_order[source_order.id].settled_payment_id)
  if payment is None or payment.status != "PAID":
    subscription.status = "FULFILLMENT_BLOCKED"
    logger.error("Subscription %s has no settled package payment", subscription.id)
    return True
  reservations = held_reservations(db, [source_order.id])
  products_by_id = lock_products(db, [row.product_id for row in reservations])
  products: list[tuple[Product, dict[str, object], int]] = []
  quantities: dict[UUID, int] = {}
  for item in subscription.items:
    product_id_value = item.get("product_id")
    quantity = item.get("quantity")
    if not isinstance(product_id_value, str) or not isinstance(quantity, int) or quantity < 1:
      subscription.status = "FULFILLMENT_BLOCKED"
      logger.error("Subscription %s has invalid prepaid item data", subscription.id)
      return True
    try:
      product_id = UUID(product_id_value)
    except ValueError:
      subscription.status = "FULFILLMENT_BLOCKED"
      logger.error("Subscription %s has an invalid product ID", subscription.id)
      return True
    product = products_by_id.get(product_id)
    if (
      product is None
      or product.stock_quantity < quantity
      or product.reserved_quantity < quantity
    ):
      subscription.status = "FULFILLMENT_BLOCKED"
      logger.error(
        "Subscription %s cannot fulfill its next prepaid cycle for product %s",
        subscription.id,
        product_id,
      )
      return True
    products.append((product, item, quantity))
    quantities[product_id] = quantities.get(product_id, 0) + quantity

  if not products:
    subscription.status = "FULFILLMENT_BLOCKED"
    logger.error("Subscription %s has no valid prepaid items", subscription.id)
    return True

  customer_email = (
    source_order.customer_email
    if source_order is not None
    else db.scalar(select(User.email).where(User.id == subscription.customer_id))
  )
  if not customer_email:
    subscription.status = "FULFILLMENT_BLOCKED"
    logger.error("Subscription %s has no customer email", subscription.id)
    return True
  create_delivery_details = delivery_order is None
  if delivery_order is None:
    delivery_order = Order(
      order_code=_new_order_code(),
      order_type="SUBSCRIPTION",
      customer_id=subscription.customer_id,
      customer_email=customer_email,
      status="CONFIRMED",
      amount_vnd=0,
      recipient_name=None if source_order is None else source_order.recipient_name,
      recipient_phone=None if source_order is None else source_order.recipient_phone,
      shipping_address=None if source_order is None else source_order.shipping_address,
      pet_name=subscription.pet_name,
      subscription_frequency_days=subscription.frequency_days,
      subscription_cycles=None,
      pet_id=subscription.pet_id,
      subscription_id=subscription.id,
      subscription_cycle_number=cycle_number,
      scheduled_delivery_at=subscription.next_billing_at,
    )
  try:
    consume_holds(
      db, sorted(reservations, key=lambda row: (row.created_at, str(row.id))), products_by_id, quantities,
      f"Prepaid subscription cycle {subscription.cycles_delivered + 1} for {subscription.pet_name}",
    )
  except ReservationError:
    subscription.status = "FULFILLMENT_BLOCKED"
    logger.error("Subscription %s cannot consume its own prepaid stock", subscription.id)
    return True
  for line_number, (product, item, quantity) in enumerate(products, start=1):
    if create_delivery_details:
      delivery_order.details.append(
        OrderDetail(
          line_number=line_number,
          product_id=product.id,
          item_type="SUBSCRIPTION",
          item_name=str(item.get("name") or product.name)[:180],
          product_slug=str(item.get("slug") or product.slug)[:200],
          quantity=quantity,
          unit_price_vnd=0,
          retail_price_vnd=(
            item.get("retail_price_vnd")
            if isinstance(item.get("retail_price_vnd"), int)
            else product.price_vnd
          ),
        ),
      )

  if delivery_order not in payment.orders:
    payment.orders.append(delivery_order)
  subscription.cycles_remaining -= 1
  subscription.cycles_delivered += 1
  subscription.next_billing_at += timedelta(days=subscription.frequency_days)
  if subscription.cycles_remaining == 0:
    subscription.status = "RENEWAL_DUE"
  return True


def process_due_subscription_cycles(limit: int = 100) -> int:
  processed = 0
  now = datetime.now(timezone.utc)
  for _ in range(limit):
    with SessionLocal() as db:
      if not _process_one_due_subscription(db, now):
        db.rollback()
        break
      db.commit()
      processed += 1
  return processed
