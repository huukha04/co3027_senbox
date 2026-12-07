from datetime import datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.features.box_groups.models import BoxGroup, BoxGroupCategory
from app.features.categories.models import ProductCategory
from app.features.categories.repositories import (
  ProductCategoryInUseError,
  ProductCategoryRepository,
)
from app.features.categories.schemas import ProductCategoryInput
from app.features.products.models import Product
from app.features.products.repositories import (
  InvalidProductCategoryError,
  ProductRepository,
)
from app.features.products.schemas import ProductCreateRequest


def test_category_rename_synchronizes_product_label_and_protects_references() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  ProductCategory.__table__.create(engine)
  Product.__table__.create(engine)
  BoxGroup.__table__.create(engine)
  BoxGroupCategory.__table__.create(engine)
  try:
    with Session(engine) as db:
      repository = ProductCategoryRepository(db)
      category = repository.create(
        ProductCategoryInput(
          name_en="Dog grooming",
          name_vi="Chăm sóc chó",
          species="DOG",
          slot_keys=["LITTER_HYGIENE"],
        ),
      )
      product = ProductRepository(db).create(
        ProductCreateRequest(
          name="Dog shampoo",
          slug="dog-shampoo",
          category="old label",
          category_id=category.id,
          species="DOG",
          price_vnd=10_000,
        ),
      )
      assert product.category == "Chăm sóc chó"

      updated = repository.update(
        category.id,
        ProductCategoryInput(
          name_en="Dog care",
          name_vi="Vệ sinh chó",
          species="DOG",
          slot_keys=["LITTER_HYGIENE"],
        ),
      )
      assert updated is not None
      db.refresh(product)
      assert product.category == "Vệ sinh chó"
      assert updated.slug == "dog-care"

      with pytest.raises(ProductCategoryInUseError):
        repository.delete(category.id)
      with pytest.raises(ProductCategoryInUseError):
        repository.update(
          category.id,
          ProductCategoryInput(
            name_en="Dog care",
            name_vi="Vệ sinh chó",
            species="DOG",
            slot_keys=["LITTER_HYGIENE"],
            is_active=False,
          ),
        )
      db.rollback()
      assert repository.find_active(category.id) is not None
  finally:
    engine.dispose()


def test_product_category_must_match_product_species() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  ProductCategory.__table__.create(engine)
  Product.__table__.create(engine)
  try:
    with Session(engine) as db:
      category = ProductCategory(
        id=uuid4(),
        slug="cat-litter",
        name_en="Cat litter",
        name_vi="Cát mèo",
        species="CAT",
        slot_keys=["LITTER_HYGIENE"],
        is_active=True,
        display_order=1,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
      )
      db.add(category)
      db.commit()
      with pytest.raises(InvalidProductCategoryError, match="not available"):
        ProductRepository(db).create(
          ProductCreateRequest(
            name="Dog food",
            slug="dog-food",
            category_id=category.id,
            species="DOG",
            price_vnd=1,
          ),
        )
      db.rollback()
  finally:
    engine.dispose()
