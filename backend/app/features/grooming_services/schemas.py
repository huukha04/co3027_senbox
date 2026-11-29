from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


ServiceStatus = Literal["active", "draft"]


class GroomingServiceFields(BaseModel):
  name: str = Field(min_length=1, max_length=120)
  description: str = Field(default="", max_length=2000)
  duration_minutes: int = Field(gt=0)
  price_vnd: int = Field(ge=0)
  branch_availability: str = Field(default="All branches", min_length=1, max_length=255)
  status: ServiceStatus = "active"
  display_order: int = Field(default=0, ge=0)

  model_config = {"extra": "forbid"}

  @field_validator("name", "branch_availability")
  @classmethod
  def strip_required_values(cls, value: str) -> str:
    stripped_value = value.strip()
    if not stripped_value:
      raise ValueError("This field must not be blank")
    return stripped_value

  @field_validator("description")
  @classmethod
  def strip_description(cls, value: str) -> str:
    return value.strip()


class GroomingServiceCreateRequest(GroomingServiceFields):
  pass


class GroomingServiceUpdateRequest(GroomingServiceFields):
  pass


class GroomingServiceResponse(BaseModel):
  id: UUID
  name: str
  description: str
  duration_minutes: int
  price_vnd: int
  branch_availability: str
  status: ServiceStatus
  display_order: int
  created_at: datetime
  updated_at: datetime
  updated_by: UUID | None

  model_config = {"from_attributes": True}
