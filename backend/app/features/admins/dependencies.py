from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from starlette.routing import NoMatchFound

from app.core.database import get_db
from app.core.permissions import ADMIN_ROUTE_PERMISSIONS, PrincipalRole, require_permission
from app.features.admins.models import Admin
from app.features.admins.repositories import AdminRepository
from app.shared.services.tokens import AccessTokenService
from app.features.auth.dependencies import bearer_scheme, unauthorized_error


def get_current_admin(
  request: Request,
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
  role = PrincipalRole.ROOT if admin.username == "root" else PrincipalRole.STAFF
  route = request.scope.get("route")
  try:
    # url_path_for preserves nested router prefixes across FastAPI versions.
    route_path = str(request.app.url_path_for(
      route.name, **{name: f"{{{name}}}" for name in route.param_convertors},
    ))
    resolved_path = str(request.app.url_path_for(route.name, **request.path_params))
    actual_path = request.scope["path"]
    root_path = request.scope.get("root_path", "").rstrip("/")
    if root_path and actual_path.startswith(f"{root_path}/"):
      actual_path = actual_path[len(root_path):]
    if resolved_path != actual_path:
      route_path = None
  except (AttributeError, NoMatchFound, ValueError):
    route_path = None
  require_permission(role, ADMIN_ROUTE_PERMISSIONS.get((request.method, route_path)))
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
