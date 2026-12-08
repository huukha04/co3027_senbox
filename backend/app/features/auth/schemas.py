from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
  email: EmailStr
  password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
  email: EmailStr
  password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
  id: UUID
  email: EmailStr
  active_at: datetime | None

  model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
  access_token: str
  token_type: str = "bearer"
  expires_in: int
  user: UserResponse


class AuthSessionResponse(BaseModel):
  authenticated: bool
  user: UserResponse | None

class OTPChallengeResponse(BaseModel):
  otp_required: bool = True
  challenge_id: str
  expires_in: int
  resend_after: int


class OTPResendRequest(BaseModel):
  challenge_id: str = Field(min_length=32, max_length=128, pattern=r"^[A-Za-z0-9_-]+$")


class OTPVerifyRequest(OTPResendRequest):
  code: str = Field(pattern=r"^[0-9]{6}$")


class EmailOTPRequest(BaseModel):
  email: EmailStr


class PasswordResetVerifyRequest(OTPVerifyRequest):
  new_password: str = Field(min_length=8, max_length=128)


class PasswordResetResponse(BaseModel):
  password_reset: bool
