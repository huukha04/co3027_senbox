"""Current account permissions; ownership and private guest tokens remain mandatory."""

from enum import StrEnum
from types import MappingProxyType

from fastapi import HTTPException, status


class PrincipalRole(StrEnum):
  ROOT = "root"
  STAFF = "staff"
  CUSTOMER = "customer"
  GUEST = "guest"


class Permission(StrEnum):
  PUBLIC_ACCESS = "public:access"
  CUSTOMER_SELF = "customer:self"
  GUEST_CHECKOUT = "guest:checkout"
  GUEST_PAYMENT = "guest:payment-token"
  STAFF_READ = "staff:read"
  STAFF_CREATE = "staff:create"
  CATALOG_READ = "catalog:read"
  CATALOG_WRITE = "catalog:write"
  INVENTORY_READ = "inventory:read"
  INVENTORY_WRITE = "inventory:write"
  GROOMING_READ = "grooming:read"
  GROOMING_WRITE = "grooming:write"
  DELIVERY_READ = "delivery:read"
  DELIVERY_WRITE = "delivery:write"
  ORDERS_READ = "orders:read"
  TRANSACTIONS_READ = "transactions:read"
  DASHBOARD_READ = "dashboard:read"


_staff_permissions = frozenset({
  Permission.PUBLIC_ACCESS, Permission.STAFF_READ,
  Permission.CATALOG_READ, Permission.CATALOG_WRITE,
  Permission.INVENTORY_READ, Permission.INVENTORY_WRITE,
  Permission.GROOMING_READ, Permission.GROOMING_WRITE,
  Permission.DELIVERY_READ, Permission.DELIVERY_WRITE,
  Permission.ORDERS_READ, Permission.TRANSACTIONS_READ, Permission.DASHBOARD_READ,
})

ROLE_PERMISSIONS = MappingProxyType({
  PrincipalRole.ROOT: _staff_permissions | {Permission.STAFF_CREATE},
  PrincipalRole.STAFF: _staff_permissions,
  PrincipalRole.CUSTOMER: frozenset({Permission.PUBLIC_ACCESS, Permission.CUSTOMER_SELF}),
  PrincipalRole.GUEST: frozenset({Permission.PUBLIC_ACCESS, Permission.GUEST_CHECKOUT, Permission.GUEST_PAYMENT}),
})


def require_permission(role: PrincipalRole, permission: Permission | None) -> None:
  if permission is None or permission not in ROLE_PERMISSIONS.get(role, ()):
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Permission denied")


# Route templates, rather than request IDs, make new admin endpoints deny by default.
ADMIN_ROUTE_PERMISSIONS = MappingProxyType({
  ("GET", "/admin/admins"): Permission.STAFF_READ,
  ("POST", "/admin/admins"): Permission.STAFF_CREATE,
  ("GET", "/admin/products"): Permission.CATALOG_READ,
  ("GET", "/admin/products/page"): Permission.CATALOG_READ,
  ("GET", "/admin/products/{product_id}"): Permission.CATALOG_READ,
  ("POST", "/admin/products"): Permission.CATALOG_WRITE,
  ("PATCH", "/admin/products/{product_id}"): Permission.CATALOG_WRITE,
  ("GET", "/admin/product-categories"): Permission.CATALOG_READ,
  ("POST", "/admin/product-categories"): Permission.CATALOG_WRITE,
  ("PUT", "/admin/product-categories/{category_id}"): Permission.CATALOG_WRITE,
  ("DELETE", "/admin/product-categories/{category_id}"): Permission.CATALOG_WRITE,
  ("GET", "/admin/box-groups"): Permission.CATALOG_READ,
  ("POST", "/admin/box-groups"): Permission.CATALOG_WRITE,
  ("PUT", "/admin/box-groups/{group_id}"): Permission.CATALOG_WRITE,
  ("DELETE", "/admin/box-groups/{group_id}"): Permission.CATALOG_WRITE,
  ("GET", "/admin/inventory"): Permission.INVENTORY_READ,
  ("POST", "/admin/inventory/{product_id}/adjustments"): Permission.INVENTORY_WRITE,
  ("GET", "/admin/inventory/{product_id}/movements"): Permission.INVENTORY_READ,
  ("GET", "/admin/grooming/branches"): Permission.GROOMING_READ,
  ("GET", "/admin/grooming/branches/page"): Permission.GROOMING_READ,
  ("POST", "/admin/grooming/branches"): Permission.GROOMING_WRITE,
  ("PATCH", "/admin/grooming/branches/{branch_id}"): Permission.GROOMING_WRITE,
  ("DELETE", "/admin/grooming/branches/{branch_id}"): Permission.GROOMING_WRITE,
  ("GET", "/admin/grooming/services"): Permission.GROOMING_READ,
  ("GET", "/admin/grooming/services/page"): Permission.GROOMING_READ,
  ("POST", "/admin/grooming/services"): Permission.GROOMING_WRITE,
  ("PUT", "/admin/grooming/services/{service_id}"): Permission.GROOMING_WRITE,
  ("DELETE", "/admin/grooming/services/{service_id}"): Permission.GROOMING_WRITE,
  ("GET", "/admin/grooming/schedule"): Permission.GROOMING_READ,
  ("GET", "/admin/grooming/schedule/days"): Permission.GROOMING_READ,
  ("PUT", "/admin/grooming/schedule/day"): Permission.GROOMING_WRITE,
  ("PATCH", "/admin/grooming/schedule/slot/{slot_id}"): Permission.GROOMING_WRITE,
  ("GET", "/admin/grooming/bookings"): Permission.GROOMING_READ,
  ("GET", "/admin/grooming/bookings/page"): Permission.GROOMING_READ,
  ("PATCH", "/admin/grooming/bookings/{booking_id}"): Permission.GROOMING_WRITE,
  ("GET", "/admin/deliveries"): Permission.DELIVERY_READ,
  ("GET", "/admin/deliveries/summary"): Permission.DELIVERY_READ,
  ("GET", "/admin/deliveries/carriers"): Permission.DELIVERY_READ,
  ("POST", "/admin/deliveries/carriers"): Permission.DELIVERY_WRITE,
  ("PATCH", "/admin/deliveries/carriers/{carrier_id}"): Permission.DELIVERY_WRITE,
  ("PATCH", "/admin/deliveries/{order_id}"): Permission.DELIVERY_WRITE,
  ("GET", "/admin/orders"): Permission.ORDERS_READ,
  ("GET", "/admin/transactions"): Permission.TRANSACTIONS_READ,
  ("GET", "/admin/transactions/{transaction_id}"): Permission.TRANSACTIONS_READ,
  ("GET", "/admin/dashboard/revenue-by-type"): Permission.DASHBOARD_READ,
  ("GET", "/admin/dashboard/summary"): Permission.DASHBOARD_READ,
})
