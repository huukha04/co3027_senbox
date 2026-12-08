from collections import defaultdict
from datetime import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.features.inventory.models import InventoryMovement
from app.features.orders.models import Order, OrderStockReservation
from app.features.products.models import Product


class ReservationError(ValueError):
  pass


def lock_products(db: Session, product_ids: list[UUID]) -> dict[UUID, Product]:
  return {row.id: row for row in db.scalars(
    select(Product).where(Product.id.in_(set(product_ids))).order_by(Product.id)
    .with_for_update().execution_options(populate_existing=True),
  )}


def expected_quantities(order: Order) -> dict[UUID, int]:
  quantities: dict[UUID, int] = defaultdict(int)
  for detail in order.details:
    if detail.product_id is not None:
      cycles = (order.subscription_cycles or 1) if detail.item_type == "SUBSCRIPTION" else 1
      quantities[detail.product_id] += detail.quantity * cycles
  return dict(quantities)


def held_reservations(db: Session, order_ids: list[UUID]) -> list[OrderStockReservation]:
  return list(db.scalars(select(OrderStockReservation)
                        .where(OrderStockReservation.order_id.in_(order_ids), OrderStockReservation.held_quantity > 0)
                        .order_by(OrderStockReservation.order_id, OrderStockReservation.product_id, OrderStockReservation.id)
                        .with_for_update().execution_options(populate_existing=True)))


def verify_order_holds(order: Order, rows: list[OrderStockReservation], products: dict[UUID, Product]) -> None:
  owned: dict[UUID, int] = defaultdict(int)
  for row in rows:
    if row.order_id == order.id:
      owned[row.product_id] += row.held_quantity
  expected = expected_quantities(order)
  if owned != expected:
    raise ReservationError("The order does not own the stock needed for settlement")
  for product_id, quantity in expected.items():
    product = products.get(product_id)
    if product is None or product.reserved_quantity < quantity or product.stock_quantity < quantity:
      raise ReservationError("The order's stock reservation needs reconciliation")


def release_holds(rows: list[OrderStockReservation], products: dict[UUID, Product], reason: str) -> None:
  totals: dict[UUID, int] = defaultdict(int)
  for row in rows:
    totals[row.product_id] += row.held_quantity
  for product_id, quantity in totals.items():
    if product_id not in products or products[product_id].reserved_quantity < quantity:
      raise ReservationError("Reserved stock totals are inconsistent")
  for row in rows:
    products[row.product_id].reserved_quantity -= row.held_quantity
    row.released_quantity += row.held_quantity
    row.held_quantity = 0
    row.close_reason = reason


def consume_holds(
  db: Session,
  rows: list[OrderStockReservation],
  products: dict[UUID, Product],
  quantities: dict[UUID, int],
  reason: str,
) -> None:
  owned: dict[UUID, int] = defaultdict(int)
  for row in rows:
    owned[row.product_id] += row.held_quantity
  for product_id, quantity in quantities.items():
    product = products.get(product_id)
    if quantity <= 0 or owned[product_id] < quantity or product is None or min(product.stock_quantity, product.reserved_quantity) < quantity:
      raise ReservationError("Owned stock is unavailable")
  remaining = quantities.copy()
  for row in rows:
    used = min(row.held_quantity, remaining.get(row.product_id, 0))
    row.held_quantity -= used
    row.consumed_quantity += used
    remaining[row.product_id] = remaining.get(row.product_id, 0) - used
    if row.held_quantity == 0:
      row.close_reason = "CONSUMED"
  for product_id, quantity in quantities.items():
    product = products[product_id]
    before = product.stock_quantity
    product.stock_quantity -= quantity
    product.reserved_quantity -= quantity
    db.add(InventoryMovement(product_id=product_id, quantity_delta=-quantity,
                             quantity_before=before, quantity_after=product.stock_quantity, reason=reason))


def add_order_holds(order: Order, products: dict[UUID, Product], expires_at: datetime) -> None:
  quantities = expected_quantities(order)
  for product_id, quantity in quantities.items():
    product = products.get(product_id)
    if product is None or not product.is_active or product.deleted_at is not None or product.stock_quantity - product.reserved_quantity < quantity:
      raise ReservationError("Insufficient stock to reserve this order")
  for product_id, quantity in quantities.items():
    products[product_id].reserved_quantity += quantity
    order.stock_reservations.append(OrderStockReservation(
      product_id=product_id, quantity=quantity, held_quantity=quantity,
      consumed_quantity=0, released_quantity=0, expires_at=expires_at,
    ))
