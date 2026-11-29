from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.features.admins.models import Admin
from app.features.admins.repositories import AdminRepository
from app.shared.services.tokens import AccessTokenService
from app.features.auth.dependencies import bearer_scheme, unauthorized_error


def get_current_admin(
  credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
  db: Session = Depends(get_db),
) -> Admin:
  if credentials is None:
    raise unauthorized_error()

  try:
    admin_id = AccessTokenService().decode_admin(credentials.credentials)
  except ValueError as exc:
    raise unauthorized_error() from exc

  admin = AdminRepository(db).find_by_id(admin_id)
  if admin is None or admin.active_at is None:
    raise unauthorized_error()
  return admin


def get_current_root_admin(
  current_admin: Admin = Depends(get_current_admin),
) -> Admin:
  if current_admin.username != "root":
    raise HTTPException(
      status_code=status.HTTP_403_FORBIDDEN,
      detail="Root admin access required",
    )
  return current_admin
