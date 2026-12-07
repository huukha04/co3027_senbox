from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.features.admins.dependencies import get_current_admin, get_current_root_admin
from app.features.admins.models import Admin
from app.features.admins.repositories import AdminRepository
from app.features.admins.schemas import (
  AdminCreateRequest,
  AdminLoginRequest,
  AdminResponse,
  AdminStaffListResponse,
  AdminTokenResponse,
)
from app.features.auth import email_otp
from app.features.auth.schemas import OTPChallengeResponse, OTPResendRequest, OTPVerifyRequest
from app.features.admins.usecases import AdminAuthUseCases, AdminInvitationError


auth_router = APIRouter()
management_router = APIRouter()


def get_admin_auth_usecases(
  db: Session = Depends(get_db),
) -> AdminAuthUseCases:
  return AdminAuthUseCases(AdminRepository(db))


@auth_router.post("/login", response_model=AdminTokenResponse | OTPChallengeResponse)
def admin_login(
  payload: AdminLoginRequest,
  usecases: AdminAuthUseCases = Depends(get_admin_auth_usecases),
):
  try:
    if settings.app.admin_email_otp_enabled:
      admin = usecases.verify_credentials(payload.username, payload.password)
      return email_otp.issue(usecases.repository.db, email_otp.admin_email(admin), admin.password_hash, "admin_login", admin_id=admin.id)
    admin, access_token = usecases.login(payload.username, payload.password)
  except ValueError as exc:
    raise HTTPException(
      status_code=status.HTTP_401_UNAUTHORIZED,
      detail=str(exc),
      headers={"WWW-Authenticate": "Bearer"},
    ) from exc

  return AdminTokenResponse(
    access_token=access_token,
    expires_in=settings.app.access_token_expire_minutes * 60,
    admin=admin,
  )


@management_router.post(
  "",
  response_model=AdminResponse,
  status_code=status.HTTP_201_CREATED,
)
def create_admin(
  payload: AdminCreateRequest,
  _root_admin: Admin = Depends(get_current_root_admin),
  usecases: AdminAuthUseCases = Depends(get_admin_auth_usecases),
):
  try:
    return usecases.provision_staff_account(payload.email)
  except AdminInvitationError as exc:
    raise HTTPException(
      status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
      detail=str(exc),
    ) from exc
  except ValueError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  except IntegrityError:
    usecases.repository.db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="A staff account already uses this email or username",
    ) from None


@management_router.get("", response_model=AdminStaffListResponse)
def list_admins(
  current_admin: Admin = Depends(get_current_admin),
  usecases: AdminAuthUseCases = Depends(get_admin_auth_usecases),
):
  return {
    "items": usecases.repository.list_staff(),
    "can_create_staff": current_admin.username == "root",
  }


@auth_router.post("/otp/verify", response_model=AdminTokenResponse)
def verify_admin_email_otp(payload: OTPVerifyRequest, db: Session = Depends(get_db)):
  if not settings.app.admin_email_otp_enabled:
    raise HTTPException(503, "Admin email verification is not enabled")
  return email_otp.verify(db, payload.challenge_id, payload.code, admin=True)


@auth_router.post("/otp/resend", response_model=OTPChallengeResponse)
def resend_admin_email_otp(payload: OTPResendRequest, db: Session = Depends(get_db)):
  if not settings.app.admin_email_otp_enabled:
    raise HTTPException(503, "Admin email verification is not enabled")
  return email_otp.resend(db, payload.challenge_id, admin=True)
