
import json
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.features.admins import models as admin_models  # noqa: F401
from app.features.admins.repositories import AdminRepository
from app.features.admins.usecases import AdminAuthUseCases
from app.features.auth import models as auth_models  # noqa: F401
from app.features.addresses import models as address_models  # noqa: F401
from app.features.customer_profiles import models as customer_profile_models  # noqa: F401
from app.features.grooming_bookings import models as grooming_booking_models  # noqa: F401
from app.features.grooming_services import models as grooming_service_models  # noqa: F401
from app.features.notifications import models as notification_models  # noqa: F401
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine, get_db
from app.router import router

logger = logging.getLogger(__name__)


def bootstrap_root_admin() -> None:
  with SessionLocal() as db:
    repository = AdminRepository(db)
    root_admin_password = settings.app.root_admin_password
    if root_admin_password is None:
      if repository.find_by_username("root") is None:
        logger.warning(
          "Root admin is not initialized; set APP_ROOT_ADMIN_PASSWORD to bootstrap it",
        )
      return

    AdminAuthUseCases(repository).ensure_root_admin(
      root_admin_password.get_secret_value(),
    )


def export_openapi_schema(app: FastAPI) -> None:
  output_path = Path(__file__).resolve().parent.parent / ".docs" / "openapi.json"
  output_path.parent.mkdir(parents=True, exist_ok=True)
  output_path.write_text(
    json.dumps(app.openapi(), ensure_ascii=False, indent=2),
    encoding="utf-8",
  )


def migrate_legacy_grooming_bookings() -> None:
  with engine.begin() as connection:
    if connection.dialect.name == "postgresql":
      connection.execute(
        text(
          "ALTER TABLE grooming_bookings "
          "ADD COLUMN IF NOT EXISTS cancellation_reason VARCHAR(500)",
        ),
      )
      connection.execute(
        text(
          "ALTER TABLE grooming_bookings "
          "DROP CONSTRAINT IF EXISTS ck_grooming_bookings_status",
        ),
      )
    result = connection.execute(
      text(
        "UPDATE grooming_bookings "
        "SET status = CASE "
        "WHEN status = 'confirmed' THEN 'accepted' "
        "WHEN status = 'no_show' THEN 'cancelled' "
        "ELSE status END "
        "WHERE status IN ('confirmed', 'no_show')",
      ),
    )
    if connection.dialect.name == "postgresql":
      connection.execute(
        text(
          "ALTER TABLE grooming_bookings "
          "ADD CONSTRAINT ck_grooming_bookings_status "
          "CHECK (status IN ('pending', 'accepted', 'completed', 'cancelled'))",
        ),
      )
    migrated_count = result.rowcount
  if migrated_count:
    logger.info(
      "Migrated %s legacy grooming booking statuses",
      migrated_count,
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
  Base.metadata.create_all(bind=engine)
  migrate_legacy_grooming_bookings()
  bootstrap_root_admin()

  if settings.app.env in {"local", "development"}:
    export_openapi_schema(app)

  logger.info("Application started")

  yield

  # Shutdown
  engine.dispose()

  logger.info("Application stopped")


app = FastAPI(
  title=settings.app.name,
  debug=settings.app.debug,
  lifespan=lifespan,
)

app.add_middleware(
  CORSMiddleware,
  allow_origins=[
    origin.strip()
    for origin in settings.app.cors_origins.split(",")
    if origin.strip()
  ],
  allow_credentials=True,
  allow_methods=["*"],
  allow_headers=["*"],
)

app.include_router(router)


@app.get("/health", tags=["System"])
def health_check():
  return {
    "status": "ok",
    "env": settings.app.env,
  }


@app.get("/db", tags=["System"])
def db_check(db: Session = Depends(get_db)):
  try:
    db.execute(text("SELECT 1"))
    return {
      "status": "ok",
      "db": "connected",
    }
  except Exception as e:
    logger.exception("Database connection failed")
    raise HTTPException(
      status_code=500,
      detail="Database connection error",
    ) from e
