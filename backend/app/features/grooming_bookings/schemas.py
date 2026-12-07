from datetime import date, datetime, time
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


BookingStatus = Literal["pending", "accepted", "completed", "cancelled"]


class BranchFields(BaseModel):
  name: str = Field(min_length=1, max_length=120)
  address: str = Field(min_length=1, max_length=300)
  phone: str = Field(default="", max_length=32)

  @field_validator("name", "address")
  @classmethod
  def strip_required_values(cls, value: str) -> str:
    stripped = value.strip()
    if not stripped:
      raise ValueError("This field must not be blank")
    return stripped

  @field_validator("phone")
  @classmethod
  def strip_phone(cls, value: str) -> str:
    return value.strip()


class BranchCreateRequest(BranchFields):
  pass


class BranchUpdateRequest(BranchFields):
  is_active: bool


class BranchResponse(BaseModel):
  id: UUID
  name: str
  address: str
  phone: str
  is_active: bool

  model_config = {"from_attributes": True}


class BookingDayUpdateRequest(BaseModel):
  branch_id: UUID
  booking_date: date
  is_open: bool


class ServiceSlotUpdateRequest(BaseModel):
  capacity: int = Field(ge=1, le=500)
  is_enabled: bool


class AdminServiceSlotResponse(BaseModel):
  id: UUID
  service_id: UUID
  service_name: str
  starts_at: time
  capacity: int
  booked_count: int
  is_enabled: bool


class AdminScheduleResponse(BaseModel):
  branch_id: UUID
  booking_date: date
  is_open: bool
  slots: list[AdminServiceSlotResponse]


class AdminScheduleDayResponse(BaseModel):
  booking_date: date
  is_open: bool


class AvailableDateResponse(BaseModel):
  booking_date: date


class AvailableSlotResponse(BaseModel):
  id: UUID
  starts_at: time
  capacity: int
  remaining: int


class BookingCreateRequest(BaseModel):
  slot_id: UUID
  pet_name: str = Field(min_length=1, max_length=120)
  customer_name: str | None = Field(default=None, max_length=120)
  customer_phone: str | None = Field(default=None, max_length=32)
  customer_email: EmailStr
  note: str = Field(default="", max_length=2000)

  @field_validator("pet_name", "note")
  @classmethod
  def strip_values(cls, value: str) -> str:
    return value.strip()

  @field_validator("customer_email", mode="before")
  @classmethod
  def strip_customer_email(cls, value: object) -> object:
    return value.strip() if isinstance(value, str) else value

  @field_validator("customer_name", "customer_phone")
  @classmethod
  def strip_optional_contact_values(cls, value: str | None) -> str | None:
    return None if value is None else value.strip() or None


class GuestBookingLookupRequest(BaseModel):
  booking_id: UUID
  customer_phone: str = Field(min_length=6, max_length=32)

  @field_validator("customer_phone")
  @classmethod
  def strip_phone(cls, value: str) -> str:
    return value.strip()


class BookingStatusUpdateRequest(BaseModel):
  status: BookingStatus
  cancellation_reason: str | None = Field(default=None, min_length=1, max_length=500)

  @field_validator("cancellation_reason", mode="before")
  @classmethod
  def strip_cancellation_reason(cls, value: str | None) -> str | None:
    return value.strip() if isinstance(value, str) else value


class AdminBookingStatusUpdateRequest(BookingStatusUpdateRequest):
  @model_validator(mode="after")
  def require_cancellation_reason(self) -> "AdminBookingStatusUpdateRequest":
    if self.status == "cancelled" and self.cancellation_reason is None:
      raise ValueError("A cancellation reason is required")
    return self


class BookingResponse(BaseModel):
  id: UUID
  customer_name: str
  customer_phone: str
  customer_email: str | None
  branch_id: UUID
  branch_name: str
  service_id: UUID
  service_name: str
  booking_date: date
  starts_at: time
  price_vnd: int
  pet_name: str
  note: str
  cancellation_reason: str | None
  status: BookingStatus
  created_at: datetime
  payment_id: UUID | None = None
  payment_status: str | None = None
  reservation_expires_at: datetime | None = None

  model_config = {"from_attributes": True}


class AdminBookingCounts(BaseModel):
  all: int
  pending: int
  accepted: int
  completed: int
  cancelled: int


class AdminBookingPageResponse(BaseModel):
  items: list[BookingResponse]
  total: int
  limit: int
  offset: int
  counts: AdminBookingCounts
