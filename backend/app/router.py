from fastapi import APIRouter

from app.features.addresses.router import router as addresses_router
from app.features.admins.router import auth_router as admin_auth_router
from app.features.admins.router import management_router as admins_router
from app.features.deliveries.router import admin_router as admin_deliveries_router
from app.features.dashboard.router import admin_router as admin_dashboard_router
from app.features.auth.router import router as auth_router
from app.features.box_groups.router import admin_router as admin_box_groups_router
from app.features.box_groups.router import customer_router as customer_box_groups_router
from app.features.categories.router import admin_router as admin_categories_router
from app.features.categories.router import customer_router as customer_categories_router
from app.features.customer_profiles.router import router as customer_profiles_router
from app.features.grooming_bookings.router import (
  admin_router as admin_grooming_bookings_router,
  customer_router as customer_grooming_bookings_router,
)
from app.features.grooming_services.router import admin_router as admin_grooming_services_router
from app.features.grooming_services.router import customer_router as customer_grooming_services_router
from app.features.inventory.router import admin_router as admin_inventory_router
from app.features.notifications.router import router as customer_notifications_router
from app.features.products.router import admin_router as admin_products_router
from app.features.products.router import customer_router as customer_products_router
from app.features.orders.router import router as orders_router
from app.features.orders.admin_router import admin_router as admin_orders_router
from app.features.payments.admin_router import admin_router as admin_transactions_router
from app.features.pets.router import customer_router as customer_pets_router
from app.features.pets.router import recommendation_router
from app.features.subscriptions.router import router as subscriptions_router

router = APIRouter()

router.include_router(
  auth_router,
  prefix="/auth",
  tags=["Authentication"],
)
router.include_router(
  admin_auth_router,
  prefix="/auth/admin",
  tags=["Admin authentication"],
)
router.include_router(
  admins_router,
  prefix="/admin/admins",
  tags=["Admin management"],
)
router.include_router(
  addresses_router,
  prefix="/customer/addresses",
  tags=["Customer addresses"],
)
router.include_router(
  customer_profiles_router,
  prefix="/customer/profile",
  tags=["Customer profile"],
)
router.include_router(
  customer_notifications_router,
  prefix="/customer/notifications",
  tags=["Customer notifications"],
)
router.include_router(
  customer_products_router,
  prefix="/products",
  tags=["Products"],
)
router.include_router(
  admin_products_router,
  prefix="/admin/products",
  tags=["Admin products"],
)
router.include_router(
  admin_inventory_router,
  prefix="/admin/inventory",
  tags=["Admin inventory"],
)
router.include_router(
  customer_box_groups_router,
  prefix="/box-groups",
  tags=["Box groups"],
)
router.include_router(
  admin_box_groups_router,
  prefix="/admin/box-groups",
  tags=["Admin box groups"],
)
router.include_router(
  customer_categories_router,
  prefix="/product-categories",
  tags=["Product categories"],
)
router.include_router(
  admin_categories_router,
  prefix="/admin/product-categories",
  tags=["Admin product categories"],
)
router.include_router(
  admin_deliveries_router,
  prefix="/admin/deliveries",
  tags=["Admin delivery management"],
)
router.include_router(
  admin_dashboard_router,
  prefix="/admin/dashboard",
  tags=["Admin dashboard"],
)
router.include_router(
  admin_transactions_router,
  prefix="/admin/transactions",
  tags=["Admin transactions"],
)
router.include_router(
  admin_orders_router,
  prefix="/admin/orders",
  tags=["Admin orders"],
)
router.include_router(
  orders_router,
  tags=["Orders and payments"],
)
router.include_router(
  customer_pets_router,
  prefix="/customer/pets",
  tags=["Customer pets"],
)
router.include_router(
  recommendation_router,
  prefix="/recommendations",
  tags=["Pet recommendations"],
)
router.include_router(
  subscriptions_router,
  prefix="/customer/subscriptions",
  tags=["Customer subscriptions"],
)
router.include_router(
  customer_grooming_bookings_router,
  prefix="/grooming",
  tags=["Grooming booking"],
)
router.include_router(
  admin_grooming_bookings_router,
  prefix="/admin/grooming",
  tags=["Admin grooming booking"],
)
router.include_router(
  customer_grooming_services_router,
  prefix="/grooming/services",
  tags=["Grooming services"],
)
router.include_router(
  admin_grooming_services_router,
  prefix="/admin/grooming/services",
  tags=["Admin grooming services"],
)
