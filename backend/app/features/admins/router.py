from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.features.admins.dependencies import get_current_root_admin
from app.features.admins.models import Admin
from app.features.admins.repositories import AdminRepository
from app.features.admins.schemas import (
  AdminCreateRequest,
  AdminLoginRequest,
  AdminResponse,
  AdminTokenResponse,
)
from app.features.admins.usecases import AdminAuthUseCases


auth_router = APIRouter()
management_router = APIRouter()


def get_admin_auth_usecases(
  db: Session = Depends(get_db),
) -> AdminAuthUseCases:
  return AdminAuthUseCases(AdminRepository(db))


@auth_router.post("/login", response_model=AdminTokenResponse)
def admin_login(
  payload: AdminLoginRequest,
  usecases: AdminAuthUseCases = Depends(get_admin_auth_usecases),
):
  try:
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
    return usecases.create_admin(payload.username, payload.password)
  except ValueError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  except IntegrityError:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Username is already registered",
    ) from None
