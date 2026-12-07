from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import Permission, PrincipalRole, require_permission
from app.features.auth.models import User
from app.features.auth.repositories import AuthRepository
from app.shared.services.tokens import AccessTokenService


bearer_scheme = HTTPBearer(auto_error=False)


def unauthorized_error() -> HTTPException:
  return HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Invalid or missing access token",
    headers={"WWW-Authenticate": "Bearer"},
  )


def get_optional_current_user(
  credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
  db: Session = Depends(get_db),
) -> User | None:
  if credentials is None:
    return None

  try:
    user_id = AccessTokenService().decode(credentials.credentials)
  except ValueError as exc:
    raise unauthorized_error() from exc

  user = AuthRepository(db).find_user_by_id(user_id)
  if user is None or user.active_at is None:
    raise unauthorized_error()
  require_permission(PrincipalRole.CUSTOMER, Permission.CUSTOMER_SELF)
  return user


def get_current_user(
  credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
  db: Session = Depends(get_db),
) -> User:
  if credentials is None:
    raise unauthorized_error()

  try:
    user_id = AccessTokenService().decode(credentials.credentials)
  except ValueError as exc:
    raise unauthorized_error() from exc

  user = AuthRepository(db).find_user_by_id(user_id)
  if user is None or user.active_at is None:
    raise unauthorized_error()
  require_permission(PrincipalRole.CUSTOMER, Permission.CUSTOMER_SELF)
  return user
