
import asyncio
import json
import logging
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI, HTTPException
from sqlalchemy import MetaData, Table, inspect, select, text
from sqlalchemy import update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.schema import CreateIndex, CreateTable

from app.features.admins import models as admin_models  # noqa: F401
from app.features.admins.repositories import AdminRepository
from app.features.admins.usecases import AdminAuthUseCases
from app.features.box_groups import models as box_group_models  # noqa: F401
from app.features.box_groups.models import BoxGroup, BoxGroupCategory
from app.features.box_groups.repositories import seed_default_box_groups
from app.features.categories import models as category_models  # noqa: F401
from app.features.categories.repositories import (
  _make_slug,
  seed_default_product_categories,
)
from app.features.categories.models import ProductCategory
from app.features.categories.schemas import ProductCategorySlotKey
from app.features.auth import models as auth_models  # noqa: F401
from app.features.addresses import models as address_models  # noqa: F401
from app.features.customer_profiles import models as customer_profile_models  # noqa: F401
from app.features.deliveries import models as delivery_models  # noqa: F401
from app.features.deliveries.repositories import seed_default_shipping_carriers
from app.features.grooming_bookings import models as grooming_booking_models  # noqa: F401
from app.features.grooming_services import models as grooming_service_models  # noqa: F401
from app.features.inventory import models as inventory_models  # noqa: F401
from app.features.notifications import models as notification_models  # noqa: F401
from app.features.products import models as product_models  # noqa: F401
from app.features.orders import models as order_models  # noqa: F401
from app.features.payments import models as payment_models  # noqa: F401
from app.features.pets import models as pet_models  # noqa: F401
from app.features.subscriptions import models as subscription_models  # noqa: F401
from app.features.subscriptions.delivery import process_due_subscription_cycles
from app.core.config import settings
from app.features.auth.maintenance import run_auth_challenge_cleanup_worker, OAuthCallbackLogFilter
from app.core.security import configure_security, validate_security_runtime
from app.core.database import Base, SessionLocal, engine, get_db
from app.features.orders.models import Order, OrderDetail
from app.features.payments.models import Payment
from app.features.payments.migrations import (
  migrate_checkout_idempotency,
  migrate_payment_reservations,
)
from app.features.payments.expiry import process_expired_payment_holds
from app.features.payments.reconciliation import reconcile_payment_batch
from app.router import router

# Show the application's own INFO logs (email delivery, payments) next to uvicorn's.
_app_log_handler = logging.StreamHandler()
_app_log_handler.setFormatter(logging.Formatter("%(levelname)s:     [%(name)s] %(message)s"))
_app_logger = logging.getLogger("app")
_app_logger.setLevel(logging.INFO)
if not _app_logger.handlers:
  _app_logger.addHandler(_app_log_handler)

logger = logging.getLogger(__name__)
logging.getLogger("uvicorn.access").addFilter(OAuthCallbackLogFilter())


async def run_subscription_delivery_worker() -> None:
  while True:
    try:
      await asyncio.to_thread(process_due_subscription_cycles)
    except SQLAlchemyError:
      logger.exception("Could not process due prepaid subscription cycles")
    await asyncio.sleep(60)


async def run_payment_expiry_worker() -> None:
  while True:
    try:
      await asyncio.to_thread(process_expired_payment_holds)
    except SQLAlchemyError:
      logger.exception("Could not release expired payment reservations")
    await asyncio.sleep(30)


async def run_payment_reconciliation_worker() -> None:
  cursor = None
  while True:
    try:
      cursor, tasks = await asyncio.to_thread(reconcile_payment_batch, cursor)
      await tasks()
    except Exception:
      # CancelledError inherits BaseException, so shutdown still propagates.
      logger.exception("Could not reconcile pending payment batch")
    await asyncio.sleep(settings.app.payment_reconciliation_interval_seconds)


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


def migrate_grooming_service_image_url() -> None:
  with engine.begin() as connection:
    columns = {
      column["name"]
      for column in inspect(connection).get_columns("grooming_services")
    }
    column_definitions = {
      "image_url": "VARCHAR(2048)",
      "image_attribution": "VARCHAR(255)",
      "image_source_url": "VARCHAR(2048)",
    }
    for column_name, column_type in column_definitions.items():
      if column_name not in columns:
        connection.execute(
          text(
            f"ALTER TABLE grooming_services "
            f"ADD COLUMN {column_name} {column_type} NOT NULL DEFAULT ''",
          ),
        )


def migrate_admin_email() -> None:
  with engine.begin() as connection:
    columns = {
      column["name"]
      for column in inspect(connection).get_columns("admins")
    }
    if "email" not in columns:
      connection.execute(
        text("ALTER TABLE admins ADD COLUMN email VARCHAR(255)"),
      )
    connection.execute(
      text(
        "CREATE UNIQUE INDEX IF NOT EXISTS uq_admins_email_active "
        "ON admins (email) WHERE email IS NOT NULL AND deleted_at IS NULL",
      ),
    )


def migrate_shared_product_categories() -> None:
  with engine.begin() as connection:
    tables = set(inspect(connection).get_table_names())
    if "products" not in tables or "box_group_categories" not in tables:
      return
    category_type = "UUID" if connection.dialect.name == "postgresql" else "CHAR(32)"
    product_columns = {
      column["name"]
      for column in inspect(connection).get_columns("products")
    }
    if "category_id" not in product_columns:
      connection.execute(
        text(
          "ALTER TABLE products ADD COLUMN category_id "
          f"{category_type} REFERENCES product_categories(id)",
        ),
      )
    if connection.dialect.name == "postgresql":
      connection.execute(
        text("ALTER TABLE products ALTER COLUMN category TYPE VARCHAR(120)"),
      )
    box_category_columns = {
      column["name"]
      for column in inspect(connection).get_columns("box_group_categories")
    }
    if "category_id" not in box_category_columns:
      connection.execute(
        text(
          "ALTER TABLE box_group_categories ADD COLUMN category_id "
          f"{category_type} REFERENCES product_categories(id)",
        ),
      )
    group_columns = {
      column["name"]
      for column in inspect(connection).get_columns("box_groups")
    }
    species_expression = (
      "box_groups.species"
      if "species" in group_columns
      else "'DOG'"
    )

  def normalized(value: str) -> str:
    return " ".join(value.casefold().split())

  def infer_slots(
    label: str,
    legacy_slot_keys: list[str] | None = None,
  ) -> list[ProductCategorySlotKey]:
    allowed = {"DRY_FOOD", "WET_FOOD_PATE", "LITTER_HYGIENE", "TOY_TREAT"}
    if legacy_slot_keys:
      return list(dict.fromkeys(key for key in legacy_slot_keys if key in allowed))
    value = normalized(label)
    if any(term in value for term in ("pate", "wet food", "thuc an uot")):
      return ["WET_FOOD_PATE"]
    if any(term in value for term in ("litter", "cat litter", "ve sinh", "ta lot", "hygiene")):
      return ["LITTER_HYGIENE"]
    if any(term in value for term in ("toy", "do choi", "treat", "banh thuong")):
      return ["TOY_TREAT"]
    if any(term in value for term in ("food", "thuc an", "hat", "dinh duong")):
      return ["DRY_FOOD", "WET_FOOD_PATE"]
    return []

  with SessionLocal() as db:
    categories = list(db.scalars(select(ProductCategory)))

    def resolve_category(
      name_en: str,
      name_vi: str,
      species: str,
      slot_keys: list[ProductCategorySlotKey],
    ) -> ProductCategory:
      available_species = {"ALL", species}
      names = {normalized(name_en), normalized(name_vi)}
      exact = [
        category
        for category in categories
        if category.species in available_species
        and category.deleted_at is None
        and category.is_active
        and names.intersection(
          {normalized(category.name_en), normalized(category.name_vi)},
        )
      ]
      if exact:
        exact.sort(key=lambda category: (category.species != species, category.display_order))
        return exact[0]
      if slot_keys:
        mapped = [
          category
          for category in categories
          if category.species in available_species
          and category.deleted_at is None
          and category.is_active
          and list(category.slot_keys) == slot_keys
        ]
        if mapped:
          mapped.sort(key=lambda category: (category.species != species, category.display_order))
          return mapped[0]

      clean_en = (name_en.strip() or name_vi.strip() or "Product category")[:120]
      clean_vi = (name_vi.strip() or name_en.strip() or "Danh mục sản phẩm")[:120]
      category = ProductCategory(
        slug=_make_slug(db, clean_en, species),
        name_en=clean_en,
        name_vi=clean_vi,
        species=species,
        slot_keys=slot_keys,
        is_active=True,
        display_order=100,
      )
      db.add(category)
      db.flush()
      categories.append(category)
      return category

    for product in db.scalars(
      select(product_models.Product).where(
        product_models.Product.category_id.is_(None),
        product_models.Product.category != "",
      ),
    ):
      category = resolve_category(
        product.category,
        product.category,
        product.species if product.species in {"DOG", "CAT"} else "ALL",
        infer_slots(product.category),
      )
      product.category_id = category.id
      product.category = category.name_vi

    legacy_columns = {
      column["name"]
      for column in inspect(engine).get_columns("box_group_categories")
    }
    if {"name_en", "name_vi", "slot_keys"}.issubset(legacy_columns):
      legacy_rows = db.execute(
        text(
          "SELECT box_group_categories.id, box_group_categories.category_id, "
          "box_group_categories.name_en, box_group_categories.name_vi, "
          f"box_group_categories.slot_keys, {species_expression} AS species "
          "FROM box_group_categories "
          "JOIN box_groups ON box_groups.id = box_group_categories.group_id "
          "WHERE box_group_categories.category_id IS NULL",
        ),
      ).mappings().all()
      for row in legacy_rows:
        raw_slot_keys = row["slot_keys"]
        if isinstance(raw_slot_keys, str):
          try:
            raw_slot_keys = json.loads(raw_slot_keys)
          except json.JSONDecodeError:
            raw_slot_keys = []
        slot_keys = infer_slots(
          row["name_en"] or row["name_vi"] or "",
          raw_slot_keys if isinstance(raw_slot_keys, list) else None,
        )
        category = resolve_category(
          row["name_en"] or row["name_vi"] or "Product category",
          row["name_vi"] or row["name_en"] or "Danh mục sản phẩm",
          row["species"] if row["species"] in {"DOG", "CAT"} else "ALL",
          slot_keys,
        )
        db.execute(
          update(BoxGroupCategory)
          .where(BoxGroupCategory.id == UUID(str(row["id"])))
          .values(category_id=category.id),
        )
    db.commit()


def migrate_box_group_content() -> None:
  species_was_missing = False
  with engine.begin() as connection:
    columns = {
      column["name"]
      for column in inspect(connection).get_columns("box_groups")
    }
    for column_name in ("description_en", "description_vi"):
      if column_name not in columns:
        connection.execute(
          text(
            f"ALTER TABLE box_groups "
            f"ADD COLUMN {column_name} VARCHAR(240) NOT NULL DEFAULT ''",
          ),
        )
    if "species" not in columns:
      species_was_missing = True
      connection.execute(
        text(
          "ALTER TABLE box_groups "
          "ADD COLUMN species VARCHAR(3) NOT NULL DEFAULT 'DOG'",
        ),
      )

    default_names = (
      ("Group 1", "Nhóm 1", "Living the Good Life", "Ăn sung mặc sướng"),
      ("Group 2", "Nhóm 2", "Tight Budget", "Thắt lưng buộc bụng"),
      ("Group 3", "Nhóm 3", "Pampered Royalty", "Lá ngọc cành vàng"),
    )
    for old_name_en, old_name_vi, name_en, name_vi in default_names:
      connection.execute(
        text(
          "UPDATE box_groups SET name_en = :name_en, name_vi = :name_vi "
          "WHERE name_en = :old_name_en AND name_vi = :old_name_vi",
        ),
        {
          "name_en": name_en,
          "name_vi": name_vi,
          "old_name_en": old_name_en,
          "old_name_vi": old_name_vi,
        },
      )

    connection.execute(
      text(
        "UPDATE box_groups SET description_en = CASE name_vi "
        "WHEN 'Ăn sung mặc sướng' THEN "
        "'A balanced selection of monthly essentials for your pet.' "
        "WHEN 'Thắt lưng buộc bụng' THEN 'A playful box of toys and treats.' "
        "WHEN 'Lá ngọc cành vàng' THEN CASE species "
        "WHEN 'DOG' THEN 'Food and hygiene essentials for dogs.' "
        "ELSE 'Food and litter essentials for cats.' END "
        "ELSE 'A thoughtfully curated box for your pet.' END "
        "WHERE trim(description_en) = ''",
      ),
    )
    connection.execute(
      text(
        "UPDATE box_groups SET description_vi = CASE name_vi "
        "WHEN 'Ăn sung mặc sướng' THEN "
        "'Hộp cân bằng các nhu yếu phẩm hằng tháng cho thú cưng.' "
        "WHEN 'Thắt lưng buộc bụng' THEN 'Hộp đồ chơi và bánh thưởng cho bé.' "
        "WHEN 'Lá ngọc cành vàng' THEN CASE species "
        "WHEN 'DOG' THEN 'Nhu yếu phẩm thức ăn và chăm sóc vệ sinh cho chó.' "
        "ELSE 'Nhu yếu phẩm thức ăn và cát vệ sinh cho mèo.' END "
        "ELSE 'Hộp được tuyển chọn phù hợp cho thú cưng.' END "
        "WHERE trim(description_vi) = ''",
      ),
    )

  if species_was_missing:
    with SessionLocal() as db:
      cat_group_exists = db.scalar(
        select(BoxGroup.id)
        .where(BoxGroup.species == "CAT")
        .limit(1),
      )
      if cat_group_exists is None:
        dog_groups = db.scalars(
          select(BoxGroup)
          .options(
            selectinload(BoxGroup.categories).selectinload(BoxGroupCategory.category),
          )
          .where(BoxGroup.species == "DOG", BoxGroup.deleted_at.is_(None)),
        ).all()
        cat_groups = []
        legacy_category_table = Table(
          "box_group_categories",
          MetaData(),
          autoload_with=engine,
        )
        for group in dog_groups:
          cat_categories: list[tuple[ProductCategory, bool, int]] = []
          for category_link in group.categories:
            category = category_link.category
            cat_category = category
            if category.species == "DOG":
              cat_category = db.scalar(
                select(ProductCategory).where(
                  ProductCategory.species == "CAT",
                  ProductCategory.slot_keys == category.slot_keys,
                  ProductCategory.deleted_at.is_(None),
                  ProductCategory.is_active.is_(True),
                ),
              ) or category
            cat_categories.append(
              (
                cat_category,
                category_link.required,
                category_link.display_order,
              ),
            )
          description_en = group.description_en
          description_vi = group.description_vi
          if group.name_vi == "Lá ngọc cành vàng":
            description_en = "Food and litter essentials for cats."
            description_vi = "Nhu yếu phẩm thức ăn và cát vệ sinh cho mèo."
          cat_groups.append(
            BoxGroup(
              name_en=group.name_en,
              name_vi=group.name_vi,
              description_en=description_en,
              description_vi=description_vi,
              species="CAT",
              is_active=group.is_active,
              display_order=group.display_order,
            ),
          )
          db.add(cat_groups[-1])
          db.flush()
          for category, required, category_order in cat_categories:
            def database_uuid(value: UUID) -> UUID | str:
              return value if engine.dialect.name == "postgresql" else value.hex

            values: dict[str, object] = {
              "id": database_uuid(uuid4()),
              "group_id": database_uuid(cat_groups[-1].id),
              "category_id": database_uuid(category.id),
              "required": required,
              "display_order": category_order,
              "created_at": datetime.now(timezone.utc),
              "updated_at": datetime.now(timezone.utc),
            }
            if "ratio_percent" in legacy_category_table.c:
              values["ratio_percent"] = 0
            if "name_en" in legacy_category_table.c:
              values["name_en"] = category.name_en
            if "name_vi" in legacy_category_table.c:
              values["name_vi"] = category.name_vi
            if "slot_keys" in legacy_category_table.c:
              values["slot_keys"] = list(category.slot_keys)
            db.execute(legacy_category_table.insert().values(**values))
        db.commit()


def migrate_box_group_category_schema() -> None:
  with engine.begin() as connection:
    if "box_group_categories" not in inspect(connection).get_table_names():
      return
    column_info = {
      column["name"]: column
      for column in inspect(connection).get_columns("box_group_categories")
    }
    if "category_id" not in column_info:
      raise RuntimeError(
        "Cannot migrate Box category links; category_id is missing",
      )

    legacy_columns = {"ratio_percent", "name_en", "name_vi", "slot_keys"}
    columns_to_remove = legacy_columns.intersection(column_info)
    category_id_nullable = column_info["category_id"]["nullable"]
    if not columns_to_remove and not category_id_nullable:
      return

    if connection.dialect.name == "postgresql":
      if "ratio_percent" in columns_to_remove:
        connection.execute(
          text(
            "ALTER TABLE box_group_categories "
            "DROP CONSTRAINT IF EXISTS ck_box_group_categories_ratio_range",
          ),
        )
      null_category_count = connection.execute(
        text(
          "SELECT COUNT(*) FROM box_group_categories "
          "WHERE category_id IS NULL",
        ),
      ).scalar_one()
      if null_category_count:
        raise RuntimeError(
          "Cannot migrate Box category links; some entries have no category_id",
        )
      for column_name in sorted(columns_to_remove):
        connection.execute(
          text(f'ALTER TABLE box_group_categories DROP COLUMN "{column_name}"'),
        )
      if category_id_nullable:
        connection.execute(
          text(
            "ALTER TABLE box_group_categories "
            "ALTER COLUMN category_id SET NOT NULL",
          ),
        )
      return

    if connection.dialect.name != "sqlite":
      raise RuntimeError(
        f"Cannot migrate Box category links for {connection.dialect.name!r}",
      )

    null_category_count = connection.execute(
      text(
        "SELECT COUNT(*) FROM box_group_categories "
        "WHERE category_id IS NULL",
      ),
    ).scalar_one()
    if null_category_count:
      raise RuntimeError(
        "Cannot migrate Box category links; some entries have no category_id",
      )

    source = Table(
      "box_group_categories",
      MetaData(),
      autoload_with=connection,
    )
    preserved_columns = [
      column.name for column in BoxGroupCategory.__table__.columns
    ]
    missing_columns = set(preserved_columns).difference(source.c.keys())
    if missing_columns:
      raise RuntimeError(
        "Cannot migrate Box category links; missing columns: "
        + ", ".join(sorted(missing_columns)),
      )

    temporary_table = "box_group_categories_current"
    create_statement = str(
      CreateTable(BoxGroupCategory.__table__).compile(
        dialect=connection.dialect,
      ),
    ).replace(
      "CREATE TABLE box_group_categories",
      f"CREATE TABLE {temporary_table}",
      1,
    )
    connection.execute(text(create_statement))
    quoted_columns = ", ".join(f'"{name}"' for name in preserved_columns)
    connection.execute(
      text(
        f"INSERT INTO {temporary_table} ({quoted_columns}) "
        f"SELECT {quoted_columns} FROM box_group_categories",
      ),
    )
    connection.execute(text("DROP TABLE box_group_categories"))
    connection.execute(
      text(
        f"ALTER TABLE {temporary_table} RENAME TO box_group_categories",
      ),
    )
    for index in BoxGroupCategory.__table__.indexes:
      index_columns = ", ".join(f'"{column.name}"' for column in index.columns)
      connection.execute(
        text(
          f'CREATE INDEX IF NOT EXISTS "{index.name}" '
          f'ON box_group_categories ({index_columns})',
        ),
      )


def migrate_order_payment_schema() -> None:
  with engine.begin() as connection:
    inspector = inspect(connection)
    if "orders" not in inspector.get_table_names():
      return
    order_columns = {
      column["name"]
      for column in inspector.get_columns("orders")
    }
    for column_name, column_type in (
      ("subscription_cycles", "INTEGER"),
      ("subscription_cycle_number", "INTEGER"),
      ("shipping_carrier", "VARCHAR(100)"),
      ("tracking_number", "VARCHAR(120)"),
    ):
      if column_name not in order_columns:
        connection.execute(
          text(f"ALTER TABLE orders ADD COLUMN {column_name} {column_type}"),
        )

    if "customer_subscriptions" in inspector.get_table_names():
      subscription_columns = {
        column["name"]
        for column in inspector.get_columns("customer_subscriptions")
      }
      for column_name in ("cycles_purchased", "cycles_remaining", "cycles_delivered"):
        if column_name not in subscription_columns:
          connection.execute(
            text(
              f"ALTER TABLE customer_subscriptions "
              f"ADD COLUMN {column_name} INTEGER NOT NULL DEFAULT 0",
            ),
          )

  legacy_fields = {
    "items",
    "payment_method",
    "payment_status",
    "payos_order_code",
    "payos_payment_link_id",
    "payos_checkout_url",
    "payos_qr_code",
    "failure_reason",
  }
  order_columns = {
    column["name"]
    for column in inspect(engine).get_columns("orders")
  }
  legacy_columns = order_columns.intersection(legacy_fields)
  if legacy_columns:
    with SessionLocal() as db:
      selected_columns = [
        "id",
        "customer_id",
        "amount_vnd",
        "order_code",
        "order_type",
      ]
      selected_columns.extend(sorted(legacy_columns))
      if "grooming_booking_id" in order_columns:
        selected_columns.append("grooming_booking_id")
      rows = db.execute(
        text(f"SELECT {', '.join(selected_columns)} FROM orders"),
      ).mappings().all()
      migrated_details = 0
      migrated_payments = 0
      for row in rows:
        order_id = row["id"] if isinstance(row["id"], UUID) else UUID(str(row["id"]))
        order = db.get(Order, order_id)
        if order is None:
          continue
        if not order.details and isinstance(row.get("items"), list):
          for index, item in enumerate(row["items"], start=1):
            if not isinstance(item, dict):
              continue
            raw_product_id = item.get("product_id")
            try:
              product_id = UUID(raw_product_id) if isinstance(raw_product_id, str) else None
            except ValueError:
              product_id = None
            if product_id is not None and db.get(product_models.Product, product_id) is None:
              product_id = None
            quantity = item.get("quantity")
            unit_price = item.get("unit_price_vnd")
            if not isinstance(quantity, int) or not isinstance(unit_price, int):
              continue
            order.details.append(
              OrderDetail(
                line_number=index,
                product_id=product_id,
                item_type=str(item.get("order_type") or order.order_type),
                item_name=str(item.get("name") or "Order item")[:180],
                product_slug=str(item.get("slug") or "")[:200] or None,
                quantity=quantity,
                unit_price_vnd=unit_price,
                retail_price_vnd=(
                  item.get("retail_price_vnd")
                  if isinstance(item.get("retail_price_vnd"), int)
                  else None
                ),
              ),
            )
            migrated_details += 1
        has_payment_data = "payment_method" in legacy_columns and row.get("payment_method")
        if has_payment_data and not order.payments:
          payos_code = row.get("payos_order_code")
          payment = Payment(
            payment_code=f"TX-{secrets.randbelow(900_000_000) + 100_000_000}",
            customer_id=order.customer_id,
            amount_vnd=order.amount_vnd,
            payment_method=str(row["payment_method"]),
            status=str(row.get("payment_status") or "PENDING"),
            payos_order_code=payos_code,
            payos_payment_link_id=row.get("payos_payment_link_id"),
            payos_checkout_url=row.get("payos_checkout_url"),
            payos_qr_code=row.get("payos_qr_code"),
            failure_reason=row.get("failure_reason"),
          )
          payment.orders.append(order)
          db.add(payment)
          migrated_payments += 1
      db.commit()
    if migrated_details or migrated_payments:
      logger.info(
        "Migrated %s order details and %s payment records",
        migrated_details,
        migrated_payments,
      )

  if engine.dialect.name == "postgresql":
    with engine.begin() as connection:
      connection.execute(
        text("ALTER TABLE orders DROP CONSTRAINT IF EXISTS uq_orders_payos_order_code"),
      )
      for column_name in legacy_fields:
        connection.execute(
          text(f"ALTER TABLE orders DROP COLUMN IF EXISTS {column_name}"),
        )
      constraint_names = {
        constraint["name"]
        for constraint in inspect(connection).get_unique_constraints("orders")
      }
      if "uq_orders_subscription_cycle" not in constraint_names:
        connection.execute(
          text(
            "ALTER TABLE orders ADD CONSTRAINT uq_orders_subscription_cycle "
            "UNIQUE (subscription_id, subscription_cycle_number)",
          ),
        )


def migrate_order_delivery_schedule() -> None:
  with engine.begin() as connection:
    if "orders" not in inspect(connection).get_table_names():
      return
    columns = {
      column["name"]
      for column in inspect(connection).get_columns("orders")
    }
    if "scheduled_delivery_at" not in columns:
      column_type = (
        "TIMESTAMP WITH TIME ZONE"
        if connection.dialect.name == "postgresql"
        else "DATETIME"
      )
      connection.execute(
        text(f"ALTER TABLE orders ADD COLUMN scheduled_delivery_at {column_type}"),
      )
    if connection.dialect.name == "postgresql":
      connection.execute(
        text(
          "UPDATE orders "
          "SET scheduled_delivery_at = created_at + INTERVAL '7 days' "
          "WHERE order_type = 'RETAIL' AND scheduled_delivery_at IS NULL",
        ),
      )
      connection.execute(
        text(
          "UPDATE orders SET scheduled_delivery_at = created_at "
          "WHERE order_type = 'SUBSCRIPTION' "
          "AND subscription_cycle_number IS NOT NULL "
          "AND scheduled_delivery_at IS NULL",
        ),
      )
    else:
      connection.execute(
        text(
          "UPDATE orders "
          "SET scheduled_delivery_at = DATETIME(created_at, '+7 days') "
          "WHERE order_type = 'RETAIL' AND scheduled_delivery_at IS NULL",
        ),
      )
      connection.execute(
        text(
          "UPDATE orders SET scheduled_delivery_at = created_at "
          "WHERE order_type = 'SUBSCRIPTION' "
          "AND subscription_cycle_number IS NOT NULL "
          "AND scheduled_delivery_at IS NULL",
        ),
      )


def migrate_delivery_failure_reason() -> None:
  with engine.begin() as connection:
    if "orders" not in inspect(connection).get_table_names():
      return
    columns = {
      column["name"]
      for column in inspect(connection).get_columns("orders")
    }
    if "delivery_failure_reason" not in columns:
      connection.execute(
        text("ALTER TABLE orders ADD COLUMN delivery_failure_reason VARCHAR(500)"),
      )


def migrate_order_customer_email() -> None:
  with engine.begin() as connection:
    inspector = inspect(connection)
    if "orders" not in inspector.get_table_names():
      return
    columns = {
      column["name"]
      for column in inspector.get_columns("orders")
    }
    if "customer_email" not in columns:
      connection.execute(
        text(
          "ALTER TABLE orders "
          "ADD COLUMN customer_email VARCHAR(255) NOT NULL DEFAULT ''",
        ),
      )
    if connection.dialect.name == "postgresql":
      connection.execute(
        text(
          "UPDATE orders SET customer_email = users.email "
          "FROM users WHERE orders.customer_id = users.id "
          "AND (orders.customer_email = '' OR orders.customer_email IS NULL)",
        ),
      )
      connection.execute(
        text("ALTER TABLE orders ALTER COLUMN customer_email DROP DEFAULT"),
      )
      connection.execute(
        text("ALTER TABLE orders ALTER COLUMN customer_email SET NOT NULL"),
      )
    else:
      connection.execute(
        text(
          "UPDATE orders SET customer_email = "
          "(SELECT users.email FROM users WHERE users.id = orders.customer_id) "
          "WHERE customer_email = '' OR customer_email IS NULL",
        ),
      )


def _rebuild_sqlite_table(connection, model) -> None:
  table_name = model.__tablename__
  inspector = inspect(connection)
  source_columns = {
    column["name"]: column
    for column in inspector.get_columns(table_name)
  }
  target_columns = list(model.__table__.columns)
  temporary_table = f"{table_name}_guest_checkout"
  create_statement = str(CreateTable(model.__table__).compile(dialect=connection.dialect))
  create_statement = create_statement.replace(
    f"CREATE TABLE {table_name} (",
    f"CREATE TABLE {temporary_table} (",
    1,
  )
  connection.execute(text(create_statement))

  column_names = ", ".join(f'"{column.name}"' for column in target_columns)
  select_values = ", ".join(
    f'"{column.name}"' if column.name in source_columns else f'NULL AS "{column.name}"'
    for column in target_columns
  )
  connection.execute(
    text(
      f'INSERT INTO "{temporary_table}" ({column_names}) '
      f'SELECT {select_values} FROM "{table_name}"',
    ),
  )
  connection.execute(text(f'DROP TABLE "{table_name}"'))
  connection.execute(
    text(f'ALTER TABLE "{temporary_table}" RENAME TO "{table_name}"'),
  )
  for index in model.__table__.indexes:
    statement = str(CreateIndex(index).compile(dialect=connection.dialect))
    statement = statement.replace("CREATE INDEX ", "CREATE INDEX IF NOT EXISTS ", 1)
    connection.execute(text(statement))


def migrate_guest_checkout_schema() -> None:
  with engine.begin() as connection:
    inspector = inspect(connection)
    tables = set(inspector.get_table_names())
    if not {"orders", "payments"}.issubset(tables):
      return
    if connection.dialect.name == "postgresql":
      order_columns = {
        column["name"]: column
        for column in inspector.get_columns("orders")
      }
      payment_columns = {
        column["name"]: column
        for column in inspector.get_columns("payments")
      }
      if not order_columns["customer_id"]["nullable"]:
        connection.execute(
          text("ALTER TABLE orders ALTER COLUMN customer_id DROP NOT NULL"),
        )
      if not payment_columns["customer_id"]["nullable"]:
        connection.execute(
          text("ALTER TABLE payments ALTER COLUMN customer_id DROP NOT NULL"),
        )
      if "guest_access_token_hash" not in payment_columns:
        connection.execute(
          text("ALTER TABLE payments ADD COLUMN guest_access_token_hash VARCHAR(64)"),
        )
      return

    order_columns = {
      column["name"]: column
      for column in inspector.get_columns("orders")
    }
    payment_columns = {
      column["name"]: column
      for column in inspector.get_columns("payments")
    }
    if not order_columns["customer_id"]["nullable"]:
      _rebuild_sqlite_table(connection, Order)
    if (
      not payment_columns["customer_id"]["nullable"]
      or "guest_access_token_hash" not in payment_columns
    ):
      _rebuild_sqlite_table(connection, Payment)


@asynccontextmanager
async def lifespan(app: FastAPI):
  await asyncio.to_thread(validate_security_runtime, app)
  Base.metadata.create_all(bind=engine)
  with SessionLocal() as db:
    seed_default_shipping_carriers(db)
  with SessionLocal() as db:
    seed_default_product_categories(db)
  migrate_shared_product_categories()
  migrate_box_group_content()
  migrate_box_group_category_schema()
  with SessionLocal() as db:
    seed_default_box_groups(db)
  migrate_admin_email()
  migrate_order_payment_schema()
  migrate_order_delivery_schedule()
  migrate_delivery_failure_reason()
  migrate_order_customer_email()
  migrate_guest_checkout_schema()
  migrate_legacy_grooming_bookings()
  migrate_grooming_service_image_url()
  migrate_checkout_idempotency(engine)
  migrate_payment_reservations(engine)
  bootstrap_root_admin()

  if settings.app.env in {"local", "development"}:
    export_openapi_schema(app)

  delivery_worker = asyncio.create_task(run_subscription_delivery_worker())
  expiry_worker = asyncio.create_task(run_payment_expiry_worker())
  workers = [delivery_worker, expiry_worker]
  if settings.app.env != "test":
    workers.append(asyncio.create_task(run_auth_challenge_cleanup_worker()))
  if settings.app.payment_reconciliation_enabled and settings.app.env != "test":
    workers.append(asyncio.create_task(run_payment_reconciliation_worker()))
  logger.info("Application started")

  try:
    yield
  finally:
    for worker in workers:
      worker.cancel()
    await asyncio.gather(*workers, return_exceptions=True)
    engine.dispose()
    logger.info("Application stopped")


app = FastAPI(
  title=settings.app.name,
  debug=settings.app.debug,
  lifespan=lifespan,
)

configure_security(app)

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
