from datetime import datetime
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
  username: str = Field(min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9._-]+$")
  password: str = Field(min_length=8, max_length=128)

  @field_validator("username")
  @classmethod
  def normalize_username(cls, value: str) -> str:
    normalized = value.strip().lower()
    if not normalized:
      raise ValueError("Username must not be blank")
    if normalized == "root":
      raise ValueError("The root username is reserved")
    return normalized


class AdminResponse(BaseModel):
  id: UUID
  username: str
  active_at: datetime | None

  model_config = {"from_attributes": True}


class AdminTokenResponse(BaseModel):
  access_token: str
  token_type: str = "bearer"
  expires_in: int
  admin: AdminResponse
