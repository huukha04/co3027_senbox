from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from typing import Literal
from app.core.config import settings
from app.core.database import get_db
from app.features.admins.dependencies import get_current_admin
from app.features.admins.models import Admin
from app.features.deliveries.repositories import (
  DeliveryRepository,
  ShippingCarrierNameConflictError,
)
from app.features.deliveries.schemas import (
  AdminDeliveryPageResponse,
  AdminDeliveryUpdateRequest,
  DeliverySummaryResponse,
  DeliveryNotFoundError,
  DeliveryStatusConflictError,
  ShippingCarrierCreateRequest,
  ShippingCarrierResponse,
  ShippingCarrierUpdateRequest,
)
from app.features.orders.models import Order
from app.features.orders.schemas import OrderResponse
from app.features.payments.email_service import send_order_status_email
admin_router = APIRouter()


@admin_router.get("/summary", response_model=DeliverySummaryResponse)
def get_admin_delivery_summary(
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  return DeliveryRepository(db).get_summary()


@admin_router.get("", response_model=AdminDeliveryPageResponse)
def list_admin_deliveries(
  limit: int = Query(default=20, ge=1, le=100),
  offset: int = Query(default=0, ge=0),
  q: str = Query(default="", max_length=100),
  status_filter: str = Query(
    default="all",
    pattern=r"^(all|CONFIRMED|PACKING|SHIPPING|DELIVERY_FAILED|DELIVERED)$",
  ),
  sort_by: Literal["created_at", "order_code", "recipient", "status", "scheduled_delivery_at", "amount"] = Query(default="created_at"),
  sort_dir: Literal["asc", "desc"] = Query(default="desc"),
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  result = DeliveryRepository(db).list_orders(
    limit=limit,
    offset=offset,
    query=q.strip(),
    status_filter=status_filter,
    sort_by=sort_by,
    sort_dir=sort_dir,
  )
  return {
    **result,
    "items": [
      OrderResponse.from_order(order)
      for order in result["items"]
    ],
  }


@admin_router.get("/carriers", response_model=list[ShippingCarrierResponse])
def list_admin_shipping_carriers(
  active_only: bool = Query(default=False),
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  return DeliveryRepository(db).list_carriers(active_only=active_only)


@admin_router.post(
  "/carriers",
  response_model=ShippingCarrierResponse,
  status_code=status.HTTP_201_CREATED,
)
def create_shipping_carrier(
  payload: ShippingCarrierCreateRequest,
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  try:
    return DeliveryRepository(db).create_carrier(payload)
  except ShippingCarrierNameConflictError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  except IntegrityError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Carrier name is already in use",
    ) from exc


@admin_router.patch(
  "/carriers/{carrier_id}",
  response_model=ShippingCarrierResponse,
)
def update_shipping_carrier(
  carrier_id: UUID,
  payload: ShippingCarrierUpdateRequest,
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  try:
    carrier = DeliveryRepository(db).update_carrier(carrier_id, payload)
  except ShippingCarrierNameConflictError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  except IntegrityError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Carrier name is already in use",
    ) from exc
  if carrier is None:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Shipping carrier not found",
    )
  return carrier


@admin_router.patch(
  "/{order_id}",
  response_model=OrderResponse,
)
def update_admin_delivery(
  order_id: UUID,
  payload: AdminDeliveryUpdateRequest,
  background_tasks: BackgroundTasks,
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  repository = DeliveryRepository(db)
  existing_order = db.get(Order, order_id)
  previous_status = None if existing_order is None else existing_order.status
  try:
    order = repository.update_order(order_id, payload)
  except DeliveryNotFoundError as exc:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail=str(exc),
    ) from exc
  except DeliveryStatusConflictError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  if previous_status != order.status:
    background_tasks.add_task(
      send_order_status_email,
      order.customer_email,
      order.recipient_name or "Quý khách",
      order.order_code,
      order.status,
      order.shipping_carrier,
      order.tracking_number,
      order.scheduled_delivery_at,
      order.delivery_failure_reason,
      settings.smtp,
    )
  return OrderResponse.from_order(order)
