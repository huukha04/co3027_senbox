from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.features.categories.models import ProductCategory
from app.features.inventory.models import InventoryMovement
from app.features.orders.models import Order, OrderDetail
from app.features.products.models import Product
from app.features.products.schemas import ProductCreateRequest, ProductUpdateRequest


# Orders in these states never completed a sale, so they do not count toward best sellers.
UNSOLD_ORDER_STATUSES = ("PENDING_PAYMENT", "PAYMENT_FAILED", "CANCELLED")


class InvalidProductCategoryError(Exception):
  pass


class ProductRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def list_active(
    self,
    *,
    query: str = "",
    categories: list[str] | None = None,
    species: str = "",
    brand: str = "",
    min_price: int | None = None,
    max_price: int | None = None,
    in_stock: bool = False,
    sort: str = "name",
    limit: int = 20,
    offset: int = 0,
  ) -> list[Product]:
    statement = select(Product).where(
      Product.deleted_at.is_(None),
      Product.is_active.is_(True),
    )
    if query:
      statement = statement.where(Product.name.ilike(f"%{query}%"))
    if categories:
      statement = statement.where(Product.category.in_(categories))
    if species:
      statement = statement.where(Product.species.in_((species, "ALL")))
    if brand:
      statement = statement.where(Product.brand == brand)
    if min_price is not None:
      statement = statement.where(Product.price_vnd >= min_price)
    if max_price is not None:
      statement = statement.where(Product.price_vnd <= max_price)
    if in_stock:
      statement = statement.where(Product.stock_quantity > Product.reserved_quantity)

    ordering = {
      "name": (Product.name.asc(), Product.id.asc()),
      "price_asc": (Product.price_vnd.asc(), Product.name.asc(), Product.id.asc()),
      "price_desc": (Product.price_vnd.desc(), Product.name.asc(), Product.id.asc()),
      "newest": (Product.created_at.desc(), Product.id.desc()),
    }.get(sort)
    if sort == "best_selling":
      units_sold = (
        select(
          OrderDetail.product_id.label("product_id"),
          func.sum(OrderDetail.quantity).label("units"),
        )
        .join(Order, Order.id == OrderDetail.order_id)
        .where(
          OrderDetail.product_id.is_not(None),
          Order.status.not_in(UNSOLD_ORDER_STATUSES),
        )
        .group_by(OrderDetail.product_id)
        .subquery()
      )
      statement = statement.outerjoin(units_sold, units_sold.c.product_id == Product.id)
      ordering = (
        func.coalesce(units_sold.c.units, 0).desc(),
        Product.created_at.desc(),
        Product.id.asc(),
      )
    return list(
      self.db.scalars(
        statement.order_by(*ordering).offset(offset).limit(limit),
      ),
    )

  def list_filter_options(self) -> dict[str, list[str]]:
    active_products = (
      Product.deleted_at.is_(None),
      Product.is_active.is_(True),
    )
    categories = list(
      self.db.scalars(
        select(Product.category)
        .where(*active_products, Product.category != "")
        .distinct()
        .order_by(Product.category),
      ),
    )
    brands = list(
      self.db.scalars(
        select(Product.brand)
        .where(*active_products, Product.brand != "")
        .distinct()
        .order_by(Product.brand),
      ),
    )
    return {"categories": categories, "brands": brands}

  def list_all(self) -> list[Product]:
    return list(
      self.db.scalars(
        select(Product)
        .where(Product.deleted_at.is_(None))
        .order_by(Product.created_at.desc()),
      ),
    )

  def list_all_page(
    self,
    *,
    limit: int,
    offset: int,
    sort: str = "newest",
    sort_by: str | None = None,
    sort_dir: str = "asc",
  ) -> tuple[list[Product], int]:
    statement = select(Product).where(Product.deleted_at.is_(None))
    total = self.db.scalar(
      select(func.count()).select_from(Product).where(Product.deleted_at.is_(None)),
    ) or 0
    if sort_by is not None:
      column = {
        "created_at": Product.created_at,
        "name": Product.name,
        "category": Product.category,
        "price": Product.price_vnd,
        "stock": Product.stock_quantity,
        "status": Product.is_active,
      }.get(sort_by, Product.created_at)
      ordering = (column.asc() if sort_dir == "asc" else column.desc(), Product.name.asc(), Product.id.asc())
    else:
      ordering = {
        "newest": (Product.created_at.desc(), Product.id.desc()),
        "name_asc": (Product.name.asc(), Product.id.asc()),
        "name_desc": (Product.name.desc(), Product.id.desc()),
      }[sort]
    items = list(
      self.db.scalars(
        statement.order_by(*ordering)
        .offset(offset)
        .limit(limit),
      ),
    )
    return items, total

  def find_active_by_slug(self, slug: str) -> Product | None:
    return self.db.scalar(
      select(Product).where(
        Product.slug == slug,
        Product.deleted_at.is_(None),
        Product.is_active.is_(True),
      ),
    )

  def find_by_id(self, product_id: UUID) -> Product | None:
    return self.db.scalar(
      select(Product).where(
        Product.id == product_id,
        Product.deleted_at.is_(None),
      ),
    )

  def find_active_for_update(self, product_id: UUID) -> Product | None:
    return self.db.scalar(
      select(Product)
      .where(
        Product.id == product_id,
        Product.deleted_at.is_(None),
        Product.is_active.is_(True),
      )
      .with_for_update(),
    )

  def create(
    self,
    payload: ProductCreateRequest,
    created_by: UUID | None = None,
  ) -> Product:
    product = Product(**payload.model_dump())
    category = self._find_valid_category(product.category_id, product.species)
    if category is not None:
      product.category = category.name_vi
    self.db.add(product)
    self.db.flush()
    if product.stock_quantity > 0:
      self.db.add(
        InventoryMovement(
          product_id=product.id,
          admin_id=created_by,
          quantity_delta=product.stock_quantity,
          quantity_before=0,
          quantity_after=product.stock_quantity,
          reason="Initial stock",
        ),
      )
    self.db.commit()
    self.db.refresh(product)
    return product

  def update(self, product_id: UUID, payload: ProductUpdateRequest) -> Product | None:
    product = self.db.scalar(
      select(Product)
      .where(Product.id == product_id, Product.deleted_at.is_(None))
      .with_for_update(),
    )
    if product is None:
      return None
    previous_category_id = product.category_id
    for field, value in payload.model_dump(exclude={"stock_quantity"}).items():
      setattr(product, field, value)
    category = self._find_valid_category(
      product.category_id,
      product.species,
      allow_inactive=product.category_id == previous_category_id,
    )
    if category is not None:
      product.category = category.name_vi
    self.db.commit()
    self.db.refresh(product)
    return product

  def _find_valid_category(
    self,
    category_id: UUID | None,
    product_species: str,
    *,
    allow_inactive: bool = False,
  ) -> ProductCategory | None:
    if category_id is None:
      return None
    statement = select(ProductCategory).where(
      ProductCategory.id == category_id,
      ProductCategory.deleted_at.is_(None),
    )
    if not allow_inactive:
      statement = statement.where(ProductCategory.is_active.is_(True))
    category = self.db.scalar(statement)
    if category is None:
      raise InvalidProductCategoryError("Choose an active product category")
    if category.species not in ("ALL", product_species):
      raise InvalidProductCategoryError(
        "The product category is not available for this pet species",
      )
    return category
