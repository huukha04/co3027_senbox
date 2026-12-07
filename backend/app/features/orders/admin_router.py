from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.features.admins.dependencies import get_current_admin
from app.features.admins.models import Admin
from app.features.orders.repositories import AdminOrderRepository
from app.features.orders.schemas import AdminOrderPageResponse, AdminOrderResponse


admin_router = APIRouter()


@admin_router.get("", response_model=AdminOrderPageResponse)
def list_admin_orders(
  limit: int = Query(default=20, ge=1, le=100),
  offset: int = Query(default=0, ge=0),
  q: str = Query(default="", max_length=100),
  order_type_filter: Literal[
    "all",
    "RETAIL",
    "SUBSCRIPTION",
    "MIXED",
    "GROOMING",
  ] = Query(default="all"),
  status_filter: Literal[
    "all",
    "PENDING_PAYMENT",
    "CONFIRMED",
    "PACKING",
    "SHIPPING",
    "DELIVERY_FAILED",
    "DELIVERED",
    "CANCELLED",
  ] = Query(default="all"),
  sort_by: Literal["created_at", "order_code", "customer", "type", "status", "amount"] = Query(default="created_at"),
  sort_dir: Literal["asc", "desc"] = Query(default="desc"),
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  page = AdminOrderRepository(db).list_orders(
    limit=limit,
    offset=offset,
    query=q.strip(),
    order_type_filter=order_type_filter,
    status_filter=status_filter,
    sort_by=sort_by,
    sort_dir=sort_dir,
  )
  return {
    **page,
    "items": [AdminOrderResponse.from_order(order) for order in page["items"]],
  }
