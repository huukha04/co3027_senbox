from datetime import datetime
from uuid import UUID
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.features.orders.schemas import OrderResponse


DeliveryStatus = Literal[
  "CONFIRMED",
  "PACKING",
  "SHIPPING",
  "DELIVERY_FAILED",
  "DELIVERED",
]


class AdminDeliveryPageResponse(BaseModel):
  items: list[OrderResponse]
  total: int
  limit: int
  offset: int


class DeliverySummaryResponse(BaseModel):
  processing: int
  failed: int
  due: int
  overdue: int


class AdminDeliveryUpdateRequest(BaseModel):
  status: DeliveryStatus
  shipping_carrier: str | None = Field(default=None, max_length=100)
  tracking_number: str | None = Field(default=None, max_length=120)
  delivery_failure_reason: str | None = Field(default=None, max_length=500)

  @field_validator("shipping_carrier", "tracking_number", "delivery_failure_reason")
  @classmethod
  def strip_optional_values(cls, value: str | None) -> str | None:
    if value is None:
      return None
    return value.strip() or None

  @model_validator(mode="after")
  def require_tracking_for_shipment(self) -> "AdminDeliveryUpdateRequest":
    if self.status in {"SHIPPING", "DELIVERY_FAILED", "DELIVERED"} and not (
      self.shipping_carrier and self.tracking_number
    ):
      raise ValueError("Carrier and tracking number are required for shipped orders")
    if self.status == "DELIVERY_FAILED" and not self.delivery_failure_reason:
      raise ValueError("A reason is required for a failed delivery")
    if self.status != "DELIVERY_FAILED" and self.delivery_failure_reason:
      raise ValueError("A delivery failure reason is only valid for failed deliveries")
    return self


class DeliveryNotFoundError(LookupError):
  pass


class DeliveryStatusConflictError(ValueError):
  pass


class ShippingCarrierCreateRequest(BaseModel):
  name: str = Field(min_length=1, max_length=100)

  @field_validator("name")
  @classmethod
  def normalize_name(cls, value: str) -> str:
    normalized = value.strip()
    if not normalized:
      raise ValueError("Carrier name is required")
    return normalized


class ShippingCarrierUpdateRequest(ShippingCarrierCreateRequest):
  is_active: bool


class ShippingCarrierResponse(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: UUID
  name: str
  is_active: bool
  created_at: datetime
  updated_at: datetime
