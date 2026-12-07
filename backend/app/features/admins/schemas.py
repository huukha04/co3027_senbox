from datetime import datetime
import re
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class AdminLoginRequest(BaseModel):
  username: str = Field(min_length=1, max_length=64)
  password: str = Field(min_length=1, max_length=128)

  @field_validator("username")
  @classmethod
  def normalize_username(cls, value: str) -> str:
    normalized = value.strip().lower()
    if not normalized:
      raise ValueError("Username must not be blank")
    return normalized


class AdminCreateRequest(BaseModel):
  email: str = Field(min_length=6, max_length=255)

  @field_validator("email")
  @classmethod
  def normalize_email(cls, value: str) -> str:
    normalized = value.strip().lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", normalized):
      raise ValueError("Enter a valid staff email address")
    return normalized


class AdminResponse(BaseModel):
  id: UUID
  username: str
  email: str | None
  active_at: datetime | None

  model_config = {"from_attributes": True}


class AdminStaffListResponse(BaseModel):
  items: list[AdminResponse]
  can_create_staff: bool


class AdminTokenResponse(BaseModel):
  access_token: str
  token_type: str = "bearer"
  expires_in: int
  admin: AdminResponse
