import logging
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.features.auth.models import User
from app.core.database import SessionLocal
from app.features.inventory.models import InventoryMovement
from app.features.orders.models import Order, OrderDetail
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

  products: list[tuple[Product, dict[str, object], int]] = []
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
    product = db.scalar(
      select(Product)
      .where(Product.id == product_id)
      .with_for_update(),
    )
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

  if not products:
    subscription.status = "FULFILLMENT_BLOCKED"
    logger.error("Subscription %s has no valid prepaid items", subscription.id)
    return True

  package_orders = list(
    db.scalars(
      select(Order)
      .where(
        or_(
          Order.id == subscription.initial_order_id,
          Order.subscription_id == subscription.id,
        ),
      )
      .order_by(Order.created_at.desc()),
    ),
  )
  payment = next(
    (
      payment
      for order in package_orders
      for payment in sorted(order.payments, key=lambda row: row.created_at, reverse=True)
      if payment.status == "PAID"
    ),
    None,
  )
  if payment is None:
    subscription.status = "FULFILLMENT_BLOCKED"
    logger.error("Subscription %s has no settled package payment", subscription.id)
    return True

  cycle_number = subscription.cycles_delivered + 1
  source_order = next(
    (
      order for order in package_orders
      if order.id == subscription.initial_order_id or order.subscription_id == subscription.id
    ),
    None,
  )
  customer_email = (
    source_order.customer_email
    if source_order is not None
    else db.scalar(select(User.email).where(User.id == subscription.customer_id))
  )
  if not customer_email:
    subscription.status = "FULFILLMENT_BLOCKED"
    logger.error("Subscription %s has no customer email", subscription.id)
    return True
  delivery_order = db.scalar(
    select(Order)
    .where(
      Order.subscription_id == subscription.id,
      Order.subscription_cycle_number == cycle_number,
    )
    .with_for_update(),
  )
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
  for line_number, (product, item, quantity) in enumerate(products, start=1):
    before = product.stock_quantity
    product.stock_quantity -= quantity
    product.reserved_quantity -= quantity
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
    db.add(
      InventoryMovement(
        product_id=product.id,
        quantity_delta=-quantity,
        quantity_before=before,
        quantity_after=product.stock_quantity,
        reason=f"Prepaid subscription cycle {cycle_number} for {subscription.pet_name}",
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
