from uuid import UUID

from sqlalchemy import and_, case, func, select
from sqlalchemy.orm import Session

from app.shared.sorting import SortDirection, sort_clauses
from app.features.admins.models import Admin
from app.features.inventory.errors import InventoryAdjustmentError
from app.features.inventory.models import InventoryMovement
from app.features.inventory.schemas import (
  InventorySummaryResponse,
  StockAdjustmentRequest,
)
from app.features.products.models import Product


class InventoryRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def list_inventory(
    self,
    *,
    limit: int,
    offset: int,
    query: str = "",
    stock_filter: str = "all",
    low_stock_threshold: int = 10,
    sort_by: str = "name",
    sort_dir: SortDirection = "asc",
  ) -> dict[str, object]:
    available = Product.stock_quantity - Product.reserved_quantity
    sort_columns = {
      "name": Product.name,
      "category": Product.category,
      "on_hand": Product.stock_quantity,
      "reserved": Product.reserved_quantity,
      "available": available,
    }
    active_products = Product.deleted_at.is_(None)
    if query:
      search = f"%{query}%"
      active_products = and_(
        active_products,
        Product.name.ilike(search)
        | Product.slug.ilike(search)
        | Product.brand.ilike(search),
      )

    summary_query = select(
      func.count(Product.id),
      func.coalesce(
        func.sum(
          case(
            (and_(available > 0, available <= low_stock_threshold), 1),
            else_=0,
          ),
        ),
        0,
      ),
      func.coalesce(func.sum(case((available == 0, 1), else_=0)), 0),
      func.coalesce(func.sum(Product.stock_quantity), 0),
      func.coalesce(func.sum(Product.reserved_quantity), 0),
      func.coalesce(func.sum(available), 0),
    ).where(Product.deleted_at.is_(None))
    summary_row = self.db.execute(summary_query).one()
    summary = InventorySummaryResponse(
      total_products=summary_row[0],
      low_stock_products=summary_row[1],
      out_of_stock_products=summary_row[2],
      total_on_hand=summary_row[3],
      total_reserved=summary_row[4],
      total_available=summary_row[5],
    )

    statement = select(Product).where(active_products)
    if stock_filter == "low":
      statement = statement.where(available > 0, available <= low_stock_threshold)
    elif stock_filter == "out":
      statement = statement.where(available == 0)

    total = self.db.scalar(
      select(func.count()).select_from(statement.order_by(None).subquery()),
    ) or 0
    products = list(
      self.db.scalars(
        statement.order_by(*sort_clauses(
          sort_columns.get(sort_by, Product.name),
          sort_dir,
          Product.name.asc(),
          Product.id.asc(),
        ))
        .offset(offset)
        .limit(limit),
      ),
    )
    return {
      "items": [
        {
          "id": product.id,
          "name": product.name,
          "slug": product.slug,
          "category": product.category,
          "brand": product.brand,
          "image_url": product.image_url,
          "is_active": product.is_active,
          "stock_quantity": product.stock_quantity,
          "reserved_quantity": product.reserved_quantity,
          "available_quantity": product.stock_quantity - product.reserved_quantity,
          "is_low_stock": (
            0 < product.stock_quantity - product.reserved_quantity
            <= low_stock_threshold
          ),
        }
        for product in products
      ],
      "total": total,
      "limit": limit,
      "offset": offset,
      "low_stock_threshold": low_stock_threshold,
      "summary": summary,
    }

  def adjust_stock(
    self,
    product_id: UUID,
    payload: StockAdjustmentRequest,
    admin_id: UUID,
  ) -> InventoryMovement | None:
    product = self.db.scalar(
      select(Product)
      .where(Product.id == product_id, Product.deleted_at.is_(None))
      .with_for_update(),
    )
    if product is None:
      return None

    quantity_before = product.stock_quantity
    quantity_after = quantity_before + payload.quantity_delta
    if quantity_after > 1_000_000:
      raise InventoryAdjustmentError("Stock cannot exceed 1,000,000 units.")
    if quantity_after < product.reserved_quantity:
      raise InventoryAdjustmentError(
        "Stock cannot be reduced below the quantity already reserved for orders",
      )

    product.stock_quantity = quantity_after
    movement = InventoryMovement(
      product_id=product.id,
      admin_id=admin_id,
      quantity_delta=payload.quantity_delta,
      quantity_before=quantity_before,
      quantity_after=quantity_after,
      reason=payload.reason,
    )
    self.db.add(movement)
    self.db.commit()
    self.db.refresh(movement)
    return movement

  def list_movements(
    self,
    product_id: UUID,
    *,
    limit: int,
    offset: int,
  ) -> dict[str, object] | None:
    product_exists = self.db.scalar(
      select(Product.id).where(
        Product.id == product_id,
        Product.deleted_at.is_(None),
      ),
    )
    if product_exists is None:
      return None

    statement = (
      select(InventoryMovement, Admin.username)
      .outerjoin(Admin, InventoryMovement.admin_id == Admin.id)
      .where(InventoryMovement.product_id == product_id)
    )
    total = self.db.scalar(
      select(func.count())
      .select_from(InventoryMovement)
      .where(InventoryMovement.product_id == product_id),
    ) or 0
    rows = self.db.execute(
      statement.order_by(
        InventoryMovement.created_at.desc(),
        InventoryMovement.id.desc(),
      )
      .offset(offset)
      .limit(limit),
    )
    return {
      "items": [
        {
          "id": movement.id,
          "product_id": movement.product_id,
          "quantity_delta": movement.quantity_delta,
          "quantity_before": movement.quantity_before,
          "quantity_after": movement.quantity_after,
          "reason": movement.reason,
          "admin_username": admin_username,
          "created_at": movement.created_at,
        }
        for movement, admin_username in rows
      ],
      "total": total,
      "limit": limit,
      "offset": offset,
    }
