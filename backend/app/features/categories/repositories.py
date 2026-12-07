import re
import unicodedata
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database.mixins import utc_now
from app.features.box_groups.models import BoxGroup, BoxGroupCategory
from app.features.categories.models import ProductCategory
from app.features.categories.schemas import ProductCategoryInput, ProductCategorySpecies
from app.features.products.models import Product


class ProductCategoryInUseError(Exception):
  pass


def _slugify(value: str) -> str:
  normalized = value.replace("Đ", "D").replace("đ", "d")
  decomposed = unicodedata.normalize("NFKD", normalized)
  ascii_value = decomposed.encode("ascii", "ignore").decode("ascii").casefold()
  return re.sub(r"[^a-z0-9]+", "-", ascii_value).strip("-") or "category"


def _make_slug(db: Session, name_en: str, species: str, category_id: UUID | None = None) -> str:
  base = _slugify(name_en)
  if species != "ALL" and base != species.casefold() and not base.startswith(
    f"{species.casefold()}-",
  ):
    base = f"{species.casefold()}-{base}"
  slug = base
  suffix = 2
  while True:
    statement = select(ProductCategory.id).where(
      ProductCategory.slug == slug,
    )
    existing_id = db.scalar(statement)
    if existing_id is None or existing_id == category_id:
      return slug
    slug = f"{base}-{suffix}"
    suffix += 1


class ProductCategoryRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def list_active(
    self,
    species: ProductCategorySpecies | None = None,
  ) -> list[ProductCategory]:
    statement = select(ProductCategory).where(
      ProductCategory.deleted_at.is_(None),
      ProductCategory.is_active.is_(True),
    )
    if species is not None:
      statement = statement.where(
        ProductCategory.species.in_(("ALL", species)),
      )
    return list(
      self.db.scalars(
        statement.order_by(
          ProductCategory.display_order,
          ProductCategory.name_vi,
          ProductCategory.id,
        ),
      ),
    )

  def list_admin(self) -> list[ProductCategory]:
    return list(
      self.db.scalars(
        select(ProductCategory)
        .where(ProductCategory.deleted_at.is_(None))
        .order_by(
          ProductCategory.display_order,
          ProductCategory.species,
          ProductCategory.name_vi,
          ProductCategory.id,
        ),
      ),
    )

  def find_active(self, category_id: UUID) -> ProductCategory | None:
    return self.db.scalar(
      select(ProductCategory).where(
        ProductCategory.id == category_id,
        ProductCategory.deleted_at.is_(None),
        ProductCategory.is_active.is_(True),
      ),
    )

  def create(self, payload: ProductCategoryInput) -> ProductCategory:
    category = ProductCategory(
      slug=_make_slug(self.db, payload.name_en, payload.species),
      name_en=payload.name_en,
      name_vi=payload.name_vi,
      species=payload.species,
      slot_keys=payload.slot_keys,
      is_active=payload.is_active,
      display_order=payload.display_order,
    )
    self.db.add(category)
    self.db.commit()
    self.db.refresh(category)
    return category

  def update(
    self,
    category_id: UUID,
    payload: ProductCategoryInput,
  ) -> ProductCategory | None:
    category = self.db.scalar(
      select(ProductCategory)
      .where(
        ProductCategory.id == category_id,
        ProductCategory.deleted_at.is_(None),
      )
      .with_for_update(),
    )
    if category is None:
      return None

    if payload.species != category.species and self._is_in_use(category_id):
      raise ProductCategoryInUseError(
        "A category used by products or box groups cannot change species",
      )
    if category.is_active and not payload.is_active and self._is_in_use(category_id):
      raise ProductCategoryInUseError(
        "A category used by products or box groups cannot be deactivated",
      )

    category.slug = _make_slug(
      self.db,
      payload.name_en,
      payload.species,
      category_id,
    )
    category.name_en = payload.name_en
    category.name_vi = payload.name_vi
    category.species = payload.species
    category.slot_keys = payload.slot_keys
    category.is_active = payload.is_active
    category.display_order = payload.display_order
    for product in self.db.scalars(
      select(Product).where(Product.category_id == category_id),
    ):
      product.category = payload.name_vi
    self.db.commit()
    self.db.refresh(category)
    return category

  def delete(self, category_id: UUID) -> bool:
    category = self.db.scalar(
      select(ProductCategory)
      .where(
        ProductCategory.id == category_id,
        ProductCategory.deleted_at.is_(None),
      )
      .with_for_update(),
    )
    if category is None:
      return False
    if self._is_in_use(category_id):
      raise ProductCategoryInUseError(
        "A category used by a product or box group cannot be deleted",
      )
    category.deleted_at = utc_now()
    self.db.commit()
    return True

  def _is_in_use(self, category_id: UUID) -> bool:
    return any(
      (
        self.db.scalar(
          select(Product.id).where(Product.category_id == category_id).limit(1),
        ),
        self.db.scalar(
          select(BoxGroupCategory.id)
          .where(BoxGroupCategory.category_id == category_id)
          .limit(1),
        ),
      ),
    )


def seed_default_product_categories(db: Session) -> None:
  defaults = [
    ("dry-food", "Dry food", "Hạt khô", "ALL", ["DRY_FOOD"], 1),
    ("wet-food-pate", "Wet food / pate", "Pate / thức ăn ướt", "ALL", ["WET_FOOD_PATE"], 2),
    ("dog-pads-hygiene", "Pads & hygiene", "Tã lót & vệ sinh", "DOG", ["LITTER_HYGIENE"], 3),
    ("cat-litter-care", "Cat litter", "Cát vệ sinh", "CAT", ["LITTER_HYGIENE"], 3),
    ("toys-treats", "Toys & treats", "Đồ chơi & bánh thưởng", "ALL", ["TOY_TREAT"], 4),
    ("dog-food", "Food", "Đồ ăn", "DOG", ["DRY_FOOD", "WET_FOOD_PATE"], 5),
    ("cat-food", "Food", "Đồ ăn", "CAT", ["DRY_FOOD", "WET_FOOD_PATE"], 5),
  ]
  existing_slugs = set(db.scalars(select(ProductCategory.slug)))
  db.add_all(
    [
      ProductCategory(
        slug=slug,
        name_en=name_en,
        name_vi=name_vi,
        species=species,
        slot_keys=slot_keys,
        display_order=display_order,
      )
      for slug, name_en, name_vi, species, slot_keys, display_order in defaults
      if slug not in existing_slugs
    ],
  )
  if any(slug not in existing_slugs for slug, *_ in defaults):
    db.commit()
