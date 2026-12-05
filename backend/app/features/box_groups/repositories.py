from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database.mixins import utc_now
from app.features.categories.models import ProductCategory
from app.features.box_groups.models import BoxGroup, BoxGroupCategory
from app.features.box_groups.schemas import BoxGroupInput, BoxGroupSpecies


class InvalidBoxGroupCategoryError(Exception):
  pass


class BoxGroupRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def list_active(self, species: BoxGroupSpecies) -> list[BoxGroup]:
    return list(
      self.db.scalars(
        select(BoxGroup)
        .options(
          selectinload(BoxGroup.categories).selectinload(BoxGroupCategory.category),
        )
        .where(
          BoxGroup.deleted_at.is_(None),
          BoxGroup.is_active.is_(True),
          BoxGroup.species == species,
        )
        .order_by(BoxGroup.display_order, BoxGroup.created_at, BoxGroup.id),
      ),
    )

  def list_admin(self) -> list[BoxGroup]:
    return list(
      self.db.scalars(
        select(BoxGroup)
        .options(
          selectinload(BoxGroup.categories).selectinload(BoxGroupCategory.category),
        )
        .where(BoxGroup.deleted_at.is_(None))
        .order_by(BoxGroup.display_order, BoxGroup.created_at, BoxGroup.id),
      ),
    )

  def create(self, payload: BoxGroupInput) -> BoxGroup:
    categories = self._build_categories(payload)
    group = BoxGroup(
      name_en=payload.name_en.strip(),
      name_vi=payload.name_vi.strip(),
      description_en=payload.description_en.strip(),
      description_vi=payload.description_vi.strip(),
      species=payload.species,
      is_active=payload.is_active,
      display_order=payload.display_order,
      categories=categories,
    )
    self.db.add(group)
    self.db.commit()
    self.db.refresh(group)
    return group

  def update(self, group_id: UUID, payload: BoxGroupInput) -> BoxGroup | None:
    categories = self._build_categories(payload)
    group = self.db.scalar(
      select(BoxGroup)
      .options(
        selectinload(BoxGroup.categories).selectinload(BoxGroupCategory.category),
      )
      .where(BoxGroup.id == group_id, BoxGroup.deleted_at.is_(None))
      .with_for_update(),
    )
    if group is None:
      return None

    group.name_en = payload.name_en.strip()
    group.name_vi = payload.name_vi.strip()
    group.description_en = payload.description_en.strip()
    group.description_vi = payload.description_vi.strip()
    group.species = payload.species
    group.is_active = payload.is_active
    group.display_order = payload.display_order
    group.categories = categories
    self.db.commit()
    self.db.refresh(group)
    return group

  def _build_categories(self, payload: BoxGroupInput) -> list[BoxGroupCategory]:
    categories = []
    mapped_slots: set[str] = set()
    for category_payload in payload.categories:
      category = self.db.scalar(
        select(ProductCategory).where(
          ProductCategory.id == category_payload.category_id,
          ProductCategory.deleted_at.is_(None),
          ProductCategory.is_active.is_(True),
        ),
      )
      if category is None:
        raise InvalidBoxGroupCategoryError("Choose an active shared category")
      if category.species not in ("ALL", payload.species):
        raise InvalidBoxGroupCategoryError(
          "The shared category is not available for this pet species",
        )
      if not category.slot_keys:
        raise InvalidBoxGroupCategoryError(
          "The shared category must map to at least one product type",
        )
      if mapped_slots.intersection(category.slot_keys):
        raise InvalidBoxGroupCategoryError(
          "Box categories cannot map to the same product type",
        )
      mapped_slots.update(category.slot_keys)
      categories.append(
        BoxGroupCategory(
          category_id=category.id,
          required=category_payload.required,
          display_order=category_payload.display_order,
        ),
      )
    return categories

  def delete(self, group_id: UUID) -> bool:
    group = self.db.scalar(
      select(BoxGroup)
      .where(BoxGroup.id == group_id, BoxGroup.deleted_at.is_(None))
      .with_for_update(),
    )
    if group is None:
      return False
    group.deleted_at = utc_now()
    self.db.commit()
    return True


def seed_default_box_groups(db: Session) -> None:
  if db.scalar(select(BoxGroup.id).limit(1)) is not None:
    return

  group_templates = [
    {
      "name_en": "Living the Good Life",
      "name_vi": "Ăn sung mặc sướng",
      "description_en": "A balanced selection of monthly essentials for your pet.",
      "description_vi": "Hộp cân bằng các nhu yếu phẩm hằng tháng cho thú cưng.",
      "categories": {
        "DOG": [
          ("dry-food", True),
          ("wet-food-pate", False),
          ("dog-pads-hygiene", True),
          ("toys-treats", False),
        ],
        "CAT": [
          ("dry-food", True),
          ("wet-food-pate", True),
          ("cat-litter-care", True),
          ("toys-treats", False),
        ],
      },
    },
    {
      "name_en": "Tight Budget",
      "name_vi": "Thắt lưng buộc bụng",
      "description_en": "A playful box of toys and treats.",
      "description_vi": "Hộp đồ chơi và bánh thưởng cho bé.",
      "categories": {
        "DOG": [("toys-treats", True)],
        "CAT": [("toys-treats", True)],
      },
    },
    {
      "name_en": "Pampered Royalty",
      "name_vi": "Lá ngọc cành vàng",
      "description_en": "Food and litter essentials for cats.",
      "description_vi": "Nhu yếu phẩm thức ăn và cát vệ sinh cho mèo.",
      "categories": {
        "DOG": [("dog-food", True), ("dog-pads-hygiene", True)],
        "CAT": [("cat-food", True), ("cat-litter-care", True)],
      },
    },
  ]

  groups = []
  for species in ("DOG", "CAT"):
    for display_order, template in enumerate(group_templates, start=1):
      description_en = template["description_en"]
      description_vi = template["description_vi"]
      if species == "DOG" and display_order == 3:
        description_en = "Food and hygiene essentials for dogs."
        description_vi = "Nhu yếu phẩm thức ăn và chăm sóc vệ sinh cho chó."
      elif species == "CAT" and display_order == 3:
        description_en = "Food and litter essentials for cats."
        description_vi = "Nhu yếu phẩm thức ăn và cát vệ sinh cho mèo."
      categories = []
      for category_order, (category_slug, required) in enumerate(
        template["categories"][species],
        start=1,
      ):
        category = db.scalar(
          select(ProductCategory).where(
            ProductCategory.slug == category_slug,
            ProductCategory.deleted_at.is_(None),
            ProductCategory.is_active.is_(True),
          ),
        )
        if category is None:
          raise RuntimeError(f"Default product category {category_slug!r} is missing")
        categories.append(
          BoxGroupCategory(
            category_id=category.id,
            required=required,
            display_order=category_order,
          ),
        )
      groups.append(
        BoxGroup(
          name_en=template["name_en"],
          name_vi=template["name_vi"],
          description_en=description_en,
          description_vi=description_vi,
          species=species,
          display_order=display_order,
          categories=categories,
        ),
      )

  db.add_all(groups)
  db.commit()
