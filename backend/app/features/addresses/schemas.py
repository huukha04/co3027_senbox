from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.shared.delivery_area import require_supported_delivery_address


class AddressDetails(BaseModel):
  recipient_name: str = Field(min_length=1, max_length=120)
  address: str = Field(min_length=1, max_length=1000)
  phone: str = Field(min_length=5, max_length=32)

  model_config = {"extra": "forbid"}

  @field_validator("recipient_name", "address", "phone")
  @classmethod
  def strip_required_values(cls, value: str) -> str:
    stripped_value = value.strip()
    if not stripped_value:
      raise ValueError("This field must not be blank")
    return stripped_value

  @field_validator("address")
  @classmethod
  def require_delivery_area(cls, value: str) -> str:
    return require_supported_delivery_address(value) or value


class AddressCreateRequest(AddressDetails):
  is_default: bool = False


class AddressUpdateRequest(AddressDetails):
  pass


class AddressResponse(BaseModel):
  id: UUID
  user_id: UUID
  recipient_name: str
  address: str
  phone: str
  is_default: bool
  created_at: datetime
  updated_at: datetime

  model_config = {"from_attributes": True}
