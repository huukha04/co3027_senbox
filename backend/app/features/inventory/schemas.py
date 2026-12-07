from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


StockFilter = Literal["all", "low", "out"]


class InventoryItemResponse(BaseModel):
  id: UUID
  name: str
  slug: str
  category: str
  brand: str
  image_url: str
  is_active: bool
  stock_quantity: int
  reserved_quantity: int
  available_quantity: int
  is_low_stock: bool


class InventorySummaryResponse(BaseModel):
  total_products: int
  low_stock_products: int
  out_of_stock_products: int
  total_on_hand: int
  total_reserved: int
  total_available: int


class InventoryPageResponse(BaseModel):
  items: list[InventoryItemResponse]
  total: int
  limit: int
  offset: int
  low_stock_threshold: int
  summary: InventorySummaryResponse


class StockAdjustmentRequest(BaseModel):
  quantity_delta: int = Field(ge=-1_000_000, le=1_000_000)
  reason: str = Field(min_length=3, max_length=500)

  @field_validator("quantity_delta")
  @classmethod
  def require_nonzero_delta(cls, value: int) -> int:
    if value == 0:
      raise ValueError("Quantity adjustment must not be zero")
    return value

  @field_validator("reason")
  @classmethod
  def strip_reason(cls, value: str) -> str:
    stripped = value.strip()
    if len(stripped) < 3:
      raise ValueError("Reason must contain at least 3 non-whitespace characters")
    return stripped


class InventoryMovementResponse(BaseModel):
  id: UUID
  product_id: UUID
  quantity_delta: int
  quantity_before: int
  quantity_after: int
  reason: str
  admin_username: str | None
  created_at: datetime


class InventoryMovementPageResponse(BaseModel):
  items: list[InventoryMovementResponse]
  total: int
  limit: int
  offset: int
