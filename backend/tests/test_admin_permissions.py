from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.core.permissions import ADMIN_ROUTE_PERMISSIONS, Permission, PrincipalRole, require_permission
from app.features.admins.dependencies import get_current_admin
from app.features.admins.repositories import AdminRepository
from app.features.admins.router import get_admin_auth_usecases
from app.features.categories.repositories import ProductCategoryRepository
from app.features.payments.repositories import AdminTransactionRepository
from app.router import router
from app.shared.services.tokens import AccessTokenService


def test_every_admin_endpoint_has_an_explicit_permission():
  application = FastAPI()
  application.include_router(router)
  endpoints = {
    (method.upper(), path)
    for path, methods in application.openapi()["paths"].items()
    if path.startswith("/admin/")
    for method in methods
    if method in {"get", "post", "put", "patch", "delete"}
  }
  assert endpoints == set(ADMIN_ROUTE_PERMISSIONS)


@pytest.mark.parametrize("role,permission,allowed", [
  (PrincipalRole.ROOT, Permission.STAFF_CREATE, True),
  (PrincipalRole.STAFF, Permission.STAFF_CREATE, False),
  (PrincipalRole.STAFF, Permission.CATALOG_WRITE, True),
  (PrincipalRole.STAFF, Permission.INVENTORY_WRITE, True),
  (PrincipalRole.STAFF, Permission.TRANSACTIONS_READ, True),
  (PrincipalRole.CUSTOMER, Permission.CUSTOMER_SELF, True),
  (PrincipalRole.CUSTOMER, Permission.CATALOG_WRITE, False),
  (PrincipalRole.GUEST, Permission.GUEST_PAYMENT, True),
  (PrincipalRole.GUEST, Permission.CUSTOMER_SELF, False),
  (PrincipalRole.GUEST, Permission.TRANSACTIONS_READ, False),
])
def test_current_role_matrix(role, permission, allowed):
  if allowed:
    require_permission(role, permission)
  else:
    with pytest.raises(HTTPException) as error:
      require_permission(role, permission)
    assert error.value.status_code == 403


def test_real_admin_dependencies_preserve_staff_access_and_root_only_creation(monkeypatch):
  application = FastAPI()
  application.include_router(router)
  application.dependency_overrides[get_db] = lambda: SimpleNamespace()
  now = datetime.now(timezone.utc)
  staff = SimpleNamespace(id=uuid4(), username="staff-test", email="staff@example.com", active_at=now)
  root = SimpleNamespace(id=uuid4(), username="root", email=None, active_at=now)
  records = {staff.id: staff, root.id: root}
  monkeypatch.setattr(AdminRepository, "find_by_id", lambda _self, identity: records.get(identity))
  monkeypatch.setattr(AdminTransactionRepository, "list_transactions", lambda *_args, **_kwargs: {
    "items": [], "total": 0, "limit": 20, "offset": 0,
  })
  deleted = []
  monkeypatch.setattr(ProductCategoryRepository, "delete", lambda _self, identity: deleted.append(identity) or True)
  application.dependency_overrides[get_admin_auth_usecases] = lambda: SimpleNamespace(
    provision_staff_account=lambda _email: staff,
  )

  @application.get("/admin/unmapped")
  def new_admin_route(_admin=Depends(get_current_admin)):
    return {"ok": True}

  @application.get("/admin/name-collision", name="list_admin_transactions")
  def colliding_route(_admin=Depends(get_current_admin)):
    return {"ok": True}

  service = AccessTokenService()
  staff_headers = {"Authorization": f"Bearer {service.create(staff.id, staff.username, 'admin')}"}
  root_headers = {"Authorization": f"Bearer {service.create(root.id, root.username, 'admin')}"}
  user_headers = {"Authorization": f"Bearer {service.create(uuid4(), 'user@example.com')}"}
  category_id = uuid4()
  with TestClient(application) as client:
    assert client.get("/admin/transactions").status_code == 401
    assert client.get("/admin/transactions", headers=user_headers).status_code == 401
    assert client.get("/admin/transactions", headers=staff_headers).status_code == 200
    assert client.delete(f"/admin/product-categories/{category_id}", headers=staff_headers).status_code == 204
    assert client.post("/admin/admins", headers=staff_headers, json={"email": "new@example.com"}).status_code == 403
    assert client.post("/admin/admins", headers=root_headers, json={"email": "new@example.com"}).status_code == 201
    assert client.get("/admin/unmapped", headers=root_headers).status_code == 403
    assert client.get("/admin/name-collision", headers=root_headers).status_code == 403
    staff.active_at = None
    assert client.get("/admin/transactions", headers=staff_headers).status_code == 401
  assert deleted == [category_id]
