from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from typing import Literal
from app.core.database import get_db
from app.features.admins.dependencies import get_current_admin
from app.features.admins.models import Admin
from app.features.inventory.errors import InventoryAdjustmentError
from app.features.inventory.repositories import InventoryRepository
from app.features.inventory.schemas import (
  InventoryMovementPageResponse,
  InventoryMovementResponse,
  InventoryPageResponse,
  StockAdjustmentRequest,
)


admin_router = APIRouter()


@admin_router.get("", response_model=InventoryPageResponse)
def list_admin_inventory(
  limit: int = Query(default=20, ge=1, le=100),
  offset: int = Query(default=0, ge=0),
  q: str = Query(default="", max_length=100),
  stock_filter: str = Query(default="all", pattern=r"^(all|low|out)$"),
  low_stock_threshold: int = Query(default=10, ge=0, le=1_000_000),
  sort_by: Literal["name", "category", "on_hand", "reserved", "available"] = Query(default="name"),
  sort_dir: Literal["asc", "desc"] = Query(default="asc"),
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  return InventoryRepository(db).list_inventory(
    limit=limit,
    offset=offset,
    query=q.strip(),
    stock_filter=stock_filter,
    low_stock_threshold=low_stock_threshold,
    sort_by=sort_by,
    sort_dir=sort_dir,
  )


@admin_router.post(
  "/{product_id}/adjustments",
  response_model=InventoryMovementResponse,
  status_code=status.HTTP_201_CREATED,
)
def adjust_admin_inventory(
  product_id: UUID,
  payload: StockAdjustmentRequest,
  current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  repository = InventoryRepository(db)
  try:
    movement = repository.adjust_stock(product_id, payload, current_admin.id)
  except InventoryAdjustmentError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  if movement is None:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Product not found",
    )
  return {
    "id": movement.id,
    "product_id": movement.product_id,
    "quantity_delta": movement.quantity_delta,
    "quantity_before": movement.quantity_before,
    "quantity_after": movement.quantity_after,
    "reason": movement.reason,
    "admin_username": current_admin.username,
    "created_at": movement.created_at,
  }


@admin_router.get(
  "/{product_id}/movements",
  response_model=InventoryMovementPageResponse,
)
def list_admin_inventory_movements(
  product_id: UUID,
  limit: int = Query(default=20, ge=1, le=100),
  offset: int = Query(default=0, ge=0),
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  result = InventoryRepository(db).list_movements(
    product_id,
    limit=limit,
    offset=offset,
  )
  if result is None:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Product not found",
    )
  return result
