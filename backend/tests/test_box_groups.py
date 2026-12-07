from datetime import datetime
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session, sessionmaker

from app import main as app_main
from app.features.box_groups.models import BoxGroup, BoxGroupCategory
from app.features.box_groups.repositories import (
  BoxGroupRepository,
  InvalidBoxGroupCategoryError,
  seed_default_box_groups,
)
from app.features.box_groups.schemas import (
  BoxGroupCategoryInput,
  BoxGroupCategoryResponse,
  BoxGroupInput,
)
from app.features.categories.models import ProductCategory
from app.features.categories.repositories import seed_default_product_categories


def _payload(food_category_id, litter_category_id) -> BoxGroupInput:
  return BoxGroupInput.model_validate(
    {
      "name_en": "Custom group",
      "name_vi": "Nhóm tùy chỉnh",
      "description_en": "A custom selection for pets.",
      "description_vi": "Hộp tùy chỉnh cho thú cưng.",
      "species": "CAT",
      "is_active": True,
      "display_order": 5,
      "categories": [
        {
          "category_id": str(food_category_id),
          "required": True,
          "display_order": 1,
        },
        {
          "category_id": str(litter_category_id),
          "required": True,
          "display_order": 2,
        },
      ],
    },
  )


def _create_tables(engine) -> None:
  ProductCategory.__table__.create(engine)
  BoxGroup.__table__.create(engine)
  BoxGroupCategory.__table__.create(engine)


def _cat_category_ids(db: Session):
  seed_default_product_categories(db)
  categories = {
    category.slug: category
    for category in db.query(ProductCategory).all()
  }
  return categories["cat-food"].id, categories["cat-litter-care"].id


def test_box_group_create_update_delete_and_public_filtering() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  _create_tables(engine)
  try:
    with Session(engine) as db:
      food_category_id, litter_category_id = _cat_category_ids(db)
      repository = BoxGroupRepository(db)
      created = repository.create(_payload(food_category_id, litter_category_id))
      assert created.name_vi == "Nhóm tùy chỉnh"
      assert created.description_vi == "Hộp tùy chỉnh cho thú cưng."
      assert created.species == "CAT"
      assert [category.category.name_vi for category in created.categories] == [
        "Đồ ăn",
        "Cát vệ sinh",
      ]
      assert [group.species for group in repository.list_active("CAT")] == ["CAT"]
      assert repository.list_active("DOG") == []

      payload = _payload(food_category_id, litter_category_id)
      updated_payload = payload.model_copy(
        update={
          "is_active": False,
          "categories": [payload.categories[0]],
        },
      )
      updated = repository.update(created.id, updated_payload)
      assert updated is not None
      assert len(updated.categories) == 1
      assert repository.list_active("CAT") == []
      assert len(repository.list_admin()) == 1

      assert repository.delete(created.id)
      assert repository.list_admin() == []
      assert repository.update(
        created.id,
        _payload(food_category_id, litter_category_id),
      ) is None
      assert not repository.delete(created.id)
  finally:
    engine.dispose()

def test_box_group_rejects_categories_with_overlapping_product_types() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  _create_tables(engine)
  try:
    with Session(engine) as db:
      seed_default_product_categories(db)
      categories = {
        category.slug: category
        for category in db.query(ProductCategory).all()
      }
      payload = _payload(
        categories["dry-food"].id,
        categories["cat-litter-care"].id,
      ).model_copy(
        update={
          "categories": [
            BoxGroupCategoryInput(
              category_id=categories["dry-food"].id,
              required=True,
              display_order=1,
            ),
            BoxGroupCategoryInput(
              category_id=categories["cat-food"].id,
              required=True,
              display_order=2,
            ),
          ],
        },
      )

      with pytest.raises(InvalidBoxGroupCategoryError, match="same product type"):
        BoxGroupRepository(db).create(payload)
  finally:
    engine.dispose()


def test_box_group_payload_and_response_do_not_expose_category_ratios() -> None:
  payload = _payload(uuid4(), uuid4())
  assert all(
    "ratio_percent" not in category.model_dump()
    for category in payload.categories
  )
  assert "ratio_percent" not in BoxGroupCategoryInput.model_fields
  assert "ratio_percent" not in BoxGroupCategoryResponse.model_fields


def test_default_box_groups_are_seeded_once() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  _create_tables(engine)
  try:
    with Session(engine) as db:
      seed_default_product_categories(db)
      seed_default_box_groups(db)
      groups = BoxGroupRepository(db).list_admin()
      assert len(groups) == 6
      assert {group.species for group in groups} == {"DOG", "CAT"}
      for species in ("DOG", "CAT"):
        species_groups = sorted(
          (group for group in groups if group.species == species),
          key=lambda group: group.display_order,
        )
        assert [group.name_vi for group in species_groups] == [
          "Ăn sung mặc sướng",
          "Thắt lưng buộc bụng",
          "Lá ngọc cành vàng",
        ]
      assert all(group.description_vi for group in groups)
      dog_groups = [group for group in groups if group.species == "DOG"]
      assert [category.required for category in dog_groups[0].categories] == [True, False, True, False]
      assert [category.category.name_vi for category in dog_groups[1].categories] == [
        "Đồ chơi & bánh thưởng",
      ]
      dog_litter_category = next(
        category
        for category in dog_groups[0].categories
        if "LITTER_HYGIENE" in category.category.slot_keys
      )
      cat_groups = [group for group in groups if group.species == "CAT"]
      cat_litter_category = next(
        category
        for category in cat_groups[0].categories
        if "LITTER_HYGIENE" in category.category.slot_keys
      )
      assert dog_litter_category.category.name_vi == "Tã lót & vệ sinh"
      assert cat_litter_category.category.name_vi == "Cát vệ sinh"
      assert [category.required for category in cat_groups[0].categories] == [True, True, True, False]

      seed_default_box_groups(db)
      assert len(BoxGroupRepository(db).list_admin()) == 6
  finally:
    engine.dispose()


def test_legacy_box_groups_are_split_by_species_during_migration(monkeypatch) -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  ProductCategory.__table__.create(engine)
  from app.features.products.models import Product
  Product.__table__.create(engine)
  group_id = uuid4().hex
  category_id = uuid4().hex
  litter_category_id = uuid4().hex
  now = datetime.utcnow().isoformat()
  with engine.begin() as connection:
    connection.execute(
      text(
        "CREATE TABLE box_groups ("
        "id VARCHAR(32) PRIMARY KEY NOT NULL, "
        "created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, "
        "deleted_at DATETIME, name_en VARCHAR(120) NOT NULL, "
        "name_vi VARCHAR(120) NOT NULL, is_active BOOLEAN NOT NULL DEFAULT 1, "
        "display_order INTEGER NOT NULL DEFAULT 0)",
      ),
    )
  with engine.begin() as connection:
    connection.execute(
      text(
        "CREATE TABLE box_group_categories ("
        "id VARCHAR(32) PRIMARY KEY NOT NULL, group_id VARCHAR(32) NOT NULL, "
        "created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, "
        "name_en VARCHAR(120) NOT NULL, name_vi VARCHAR(120) NOT NULL, "
        "slot_keys JSON NOT NULL, ratio_percent INTEGER NOT NULL, "
        "required BOOLEAN NOT NULL DEFAULT 0, display_order INTEGER NOT NULL DEFAULT 0)",
      ),
    )
    connection.execute(
      text(
        "INSERT INTO box_groups "
        "(id, created_at, updated_at, name_en, name_vi, is_active, display_order) "
        "VALUES (:id, :created_at, :updated_at, 'Group 1', 'Nhóm 1', 1, 1)",
      ),
      {"id": group_id, "created_at": now, "updated_at": now},
    )
    connection.execute(
      text(
        "INSERT INTO box_group_categories "
        "(id, group_id, created_at, updated_at, name_en, name_vi, slot_keys, "
        "ratio_percent, required, display_order) "
        "VALUES (:id, :group_id, :created_at, :updated_at, 'Dry food', 'Hạt khô', "
        "'[\"DRY_FOOD\"]', 70, 1, 1)",
      ),
      {
        "id": category_id,
        "group_id": group_id,
        "created_at": now,
        "updated_at": now,
      },
    )
    connection.execute(
      text(
        "INSERT INTO box_group_categories "
        "(id, group_id, created_at, updated_at, name_en, name_vi, slot_keys, "
        "ratio_percent, required, display_order) "
        "VALUES (:id, :group_id, :created_at, :updated_at, 'Litter & care', "
        "'Cát vệ sinh & chăm sóc', '[\"LITTER_HYGIENE\"]', 30, 1, 2)",
      ),
      {
        "id": litter_category_id,
        "group_id": group_id,
        "created_at": now,
        "updated_at": now,
      },
    )

  monkeypatch.setattr(app_main, "engine", engine)
  monkeypatch.setattr(app_main, "SessionLocal", sessionmaker(bind=engine))
  try:
    with Session(engine) as db:
      seed_default_product_categories(db)
    app_main.migrate_shared_product_categories()
    app_main.migrate_box_group_content()
    app_main.migrate_box_group_category_schema()
    with Session(engine) as db:
      groups = BoxGroupRepository(db).list_admin()
      assert len(groups) == 2
      assert {group.species for group in groups} == {"DOG", "CAT"}
      assert {group.name_vi for group in groups} == {"Ăn sung mặc sướng"}
      assert "ratio_percent" not in {
        column["name"]
        for column in inspect(engine).get_columns("box_group_categories")
      }
      assert not {
        "name_en",
        "name_vi",
        "slot_keys",
      }.intersection(
        column["name"]
        for column in inspect(engine).get_columns("box_group_categories")
      )
      assert not next(
        column
        for column in inspect(engine).get_columns("box_group_categories")
        if column["name"] == "category_id"
      )["nullable"]
      assert all(group.description_vi for group in groups)
      dog_group = next(group for group in groups if group.species == "DOG")
      cat_group = next(group for group in groups if group.species == "CAT")
      assert [category.category.name_vi for category in dog_group.categories] == [
        "Hạt khô",
        "Tã lót & vệ sinh",
      ]
      assert [category.category.name_vi for category in cat_group.categories] == [
        "Hạt khô",
        "Cát vệ sinh",
      ]
    app_main.migrate_box_group_content()
    with Session(engine) as db:
      assert len(BoxGroupRepository(db).list_admin()) == 2
  finally:
    engine.dispose()


def test_legacy_box_category_columns_are_removed_without_ratio(monkeypatch) -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  ProductCategory.__table__.create(engine)
  BoxGroup.__table__.create(engine)
  try:
    with Session(engine) as db:
      food_category_id, litter_category_id = _cat_category_ids(db)
      group = BoxGroup(
        name_en="Custom group",
        name_vi="Nhóm tùy chỉnh",
        description_en="A custom selection for pets.",
        description_vi="Hộp tùy chỉnh cho thú cưng.",
        species="CAT",
        is_active=True,
        display_order=1,
      )
      db.add(group)
      db.commit()
      group_id = group.id

    with engine.begin() as connection:
      connection.execute(
        text(
          "CREATE TABLE box_group_categories ("
          "id VARCHAR(32) PRIMARY KEY NOT NULL, "
          "group_id VARCHAR(32) NOT NULL, "
          "created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, "
          "name_en VARCHAR(120) NOT NULL, name_vi VARCHAR(120) NOT NULL, "
          "slot_keys JSON NOT NULL, required BOOLEAN NOT NULL DEFAULT 0, "
          "display_order INTEGER NOT NULL DEFAULT 0, "
          "category_id CHAR(32))",
        ),
      )

    monkeypatch.setattr(app_main, "engine", engine)
    app_main.migrate_box_group_category_schema()

    columns = inspect(engine).get_columns("box_group_categories")
    assert not {
      "name_en",
      "name_vi",
      "slot_keys",
      "ratio_percent",
    }.intersection(column["name"] for column in columns)
    assert not next(
      column for column in columns if column["name"] == "category_id"
    )["nullable"]

    with Session(engine) as db:
      saved = BoxGroupRepository(db).update(
        group_id,
        _payload(food_category_id, litter_category_id),
      )
      assert saved is not None
      assert len(saved.categories) == 2
  finally:
    engine.dispose()
