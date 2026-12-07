from datetime import datetime, time, timedelta, timezone
from uuid import UUID

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.shared.sorting import SortDirection, sort_clauses
from app.features.deliveries.models import ShippingCarrier
from app.features.orders.models import Order
from app.features.deliveries.schemas import (
  AdminDeliveryUpdateRequest,
  DeliveryNotFoundError,
  DeliveryStatusConflictError,
  ShippingCarrierCreateRequest,
  ShippingCarrierUpdateRequest,
)


DELIVERY_STATUSES = (
  "CONFIRMED",
  "PACKING",
  "SHIPPING",
  "DELIVERY_FAILED",
  "DELIVERED",
)
DELIVERY_TRANSITIONS = {
  "CONFIRMED": {"PACKING"},
  "PACKING": {"SHIPPING"},
  "SHIPPING": {"DELIVERY_FAILED", "DELIVERED"},
  "DELIVERY_FAILED": {"SHIPPING"},
  "DELIVERED": set(),
}
DEFAULT_SHIPPING_CARRIERS = (
  "Be",
  "Grab",
  "Viettel Post",
  "GHN",
  "GHTK",
  "VNPost",
  "J&T Express",
  "Ninja Van",
  "Shopee Express",
)


class ShippingCarrierNameConflictError(ValueError):
  pass


class DeliveryRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def list_carriers(self, *, active_only: bool = False) -> list[ShippingCarrier]:
    statement = select(ShippingCarrier)
    if active_only:
      statement = statement.where(ShippingCarrier.is_active.is_(True))
    return list(self.db.scalars(statement.order_by(ShippingCarrier.name, ShippingCarrier.id)))

  def create_carrier(
    self,
    payload: ShippingCarrierCreateRequest,
  ) -> ShippingCarrier:
    if self._carrier_name_exists(payload.name):
      raise ShippingCarrierNameConflictError("Carrier name is already in use")
    carrier = ShippingCarrier(name=payload.name)
    self.db.add(carrier)
    self.db.commit()
    self.db.refresh(carrier)
    return carrier

  def update_carrier(
    self,
    carrier_id: UUID,
    payload: ShippingCarrierUpdateRequest,
  ) -> ShippingCarrier | None:
    carrier = self.db.scalar(
      select(ShippingCarrier)
      .where(ShippingCarrier.id == carrier_id)
      .with_for_update(),
    )
    if carrier is None:
      return None
    if self._carrier_name_exists(payload.name, exclude_id=carrier_id):
      raise ShippingCarrierNameConflictError("Carrier name is already in use")
    carrier.name = payload.name
    carrier.is_active = payload.is_active
    self.db.commit()
    self.db.refresh(carrier)
    return carrier

  def _carrier_name_exists(self, name: str, *, exclude_id: UUID | None = None) -> bool:
    statement = select(ShippingCarrier.id).where(
      func.lower(ShippingCarrier.name) == name.casefold(),
    )
    if exclude_id is not None:
      statement = statement.where(ShippingCarrier.id != exclude_id)
    return self.db.scalar(statement) is not None

  @staticmethod
  def _deliverable_orders():
    return and_(
      or_(
        Order.order_type == "RETAIL",
        and_(
          Order.order_type == "SUBSCRIPTION",
          Order.subscription_cycle_number.is_not(None),
        ),
      ),
      Order.status.in_(DELIVERY_STATUSES),
    )

  def list_orders(
    self,
    *,
    limit: int,
    offset: int,
    query: str = "",
    status_filter: str = "all",
    sort_by: str = "created_at",
    sort_dir: SortDirection = "desc",
  ) -> dict[str, object]:
    sort_columns = {
      "created_at": Order.created_at,
      "order_code": Order.order_code,
      "recipient": Order.recipient_name,
      "status": Order.status,
      "scheduled_delivery_at": Order.scheduled_delivery_at,
      "amount": Order.amount_vnd,
    }
    statement = select(Order).where(self._deliverable_orders())
    if query:
      search = f"%{query}%"
      statement = statement.where(
        or_(
          Order.order_code.ilike(search),
          Order.recipient_name.ilike(search),
          Order.recipient_phone.ilike(search),
          Order.shipping_address.ilike(search),
        ),
      )
    if status_filter != "all":
      statement = statement.where(Order.status == status_filter)

    total = self.db.scalar(
      select(func.count()).select_from(statement.order_by(None).subquery()),
    ) or 0
    orders = list(
      self.db.scalars(
        statement.order_by(*sort_clauses(
          sort_columns.get(sort_by, Order.created_at),
          sort_dir,
          Order.created_at.desc(),
          Order.id.desc(),
        ))
        .options(selectinload(Order.details), selectinload(Order.payments))
        .offset(offset)
        .limit(limit),
      ),
    )
    return {
      "items": orders,
      "total": total,
      "limit": limit,
      "offset": offset,
    }

  def get_summary(self) -> dict[str, int]:
    local_timezone = timezone(timedelta(hours=7))
    today = datetime.now(local_timezone).date()
    start_of_today = datetime.combine(today, time.min, tzinfo=local_timezone).astimezone(timezone.utc)
    start_of_tomorrow = start_of_today + timedelta(days=1)
    active_delivery = self._deliverable_orders()
    not_delivered = Order.status != "DELIVERED"

    def count_orders(*conditions) -> int:
      return self.db.scalar(
        select(func.count(Order.id)).where(active_delivery, *conditions),
      ) or 0

    return {
      "processing": count_orders(not_delivered),
      "failed": count_orders(Order.status == "DELIVERY_FAILED"),
      "due": count_orders(
        not_delivered,
        Order.scheduled_delivery_at >= start_of_today,
        Order.scheduled_delivery_at < start_of_tomorrow,
      ),
      "overdue": count_orders(
        not_delivered,
        Order.scheduled_delivery_at < start_of_today,
      ),
    }

  def update_order(
    self,
    order_id: UUID,
    payload: AdminDeliveryUpdateRequest,
  ) -> Order:
    order = self.db.scalar(
      select(Order)
      .where(Order.id == order_id, self._deliverable_orders())
      .with_for_update(),
    )
    if order is None:
      raise DeliveryNotFoundError("Delivery order not found")

    if (
      payload.status != order.status
      and payload.status not in DELIVERY_TRANSITIONS[order.status]
    ):
      raise DeliveryStatusConflictError(
        f"Cannot move a {order.status.lower()} order to {payload.status.lower()}",
      )

    if payload.status in {"SHIPPING", "DELIVERY_FAILED", "DELIVERED"} and not (
      payload.shipping_carrier and payload.tracking_number
    ):
      raise DeliveryStatusConflictError(
        "Carrier and tracking number are required for shipped orders",
      )

    order.status = payload.status
    if payload.shipping_carrier is not None:
      order.shipping_carrier = payload.shipping_carrier
    if payload.tracking_number is not None:
      order.tracking_number = payload.tracking_number
    order.delivery_failure_reason = (
      payload.delivery_failure_reason
      if payload.status == "DELIVERY_FAILED"
      else None
    )
    self.db.commit()
    self.db.refresh(order)
    return order


def seed_default_shipping_carriers(db: Session) -> None:
  existing_names = {
    name.casefold()
    for name in db.scalars(select(ShippingCarrier.name))
  }
  missing_carriers = [
    ShippingCarrier(name=name)
    for name in DEFAULT_SHIPPING_CARRIERS
    if name.casefold() not in existing_names
  ]
  if not missing_carriers:
    return
  db.add_all(missing_carriers)
  db.commit()
from uuid import UUID
