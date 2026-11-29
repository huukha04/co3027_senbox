from fastapi import APIRouter

from app.features.addresses.router import router as addresses_router
from app.features.admins.router import auth_router as admin_auth_router
from app.features.admins.router import management_router as admins_router
from app.features.auth.router import router as auth_router
from app.features.customer_profiles.router import router as customer_profiles_router
from app.features.grooming_bookings.router import (
  admin_router as admin_grooming_bookings_router,
  customer_router as customer_grooming_bookings_router,
)
from app.features.grooming_services.router import admin_router as admin_grooming_services_router
from app.features.grooming_services.router import customer_router as customer_grooming_services_router
from app.features.notifications.router import router as customer_notifications_router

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
