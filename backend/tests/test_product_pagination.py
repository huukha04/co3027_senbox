from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.features.products.models import Product
from app.features.products.repositories import ProductRepository


def test_list_active_returns_stable_pages_of_filtered_products() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  Product.__table__.create(engine)
  try:
    with Session(engine) as db:
      db.add_all(
        [
          Product(
            id=uuid4(),
            name=f"Product {index:03}",
            slug=f"product-{index:03}",
            category="food",
            species="DOG",
            brand="",
            description="",
            allergen_tags=[],
            image_url="",
            price_vnd=100_000,
            stock_quantity=0,
            reserved_quantity=0,
            is_active=True,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
          )
          for index in range(45)
        ]
      )
      db.add(
        Product(
          id=uuid4(),
          name="Inactive Product",
          slug="inactive-product",
          category="food",
          species="DOG",
          brand="",
          description="",
          allergen_tags=[],
          image_url="",
          price_vnd=100_000,
          stock_quantity=0,
          reserved_quantity=0,
          is_active=False,
          created_at=datetime.now(timezone.utc),
          updated_at=datetime.now(timezone.utc),
        )
      )
      db.commit()

      repository = ProductRepository(db)
      admin_page, admin_total = repository.list_all_page(limit=20, offset=20)
      assert len(admin_page) == 20
      assert admin_total == 46

      first_page = repository.list_active(
        categories=["food"],
        species="DOG",
        limit=20,
      )
      second_page = repository.list_active(
        categories=["food"],
        species="DOG",
        limit=20,
        offset=20,
      )
      final_page = repository.list_active(
        categories=["food"],
        species="DOG",
        limit=20,
        offset=40,
      )

      assert len(first_page) == 20
      assert len(second_page) == 20
      assert len(final_page) == 5
      assert [product.name for product in first_page] == [
        f"Product {index:03}" for index in range(20)
      ]
      assert len(
        {
          product.id
          for product in first_page + second_page + final_page
        }
      ) == 45
  finally:
    engine.dispose()


def test_list_active_applies_filters_and_supports_price_ordering() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  Product.__table__.create(engine)
  try:
    with Session(engine) as db:
      db.add_all(
        [
          Product(
            id=uuid4(),
            name=f"Food {index}",
            slug=f"food-{index}",
            category="Dry food",
            species="DOG",
            brand="BOWWOW",
            description="",
            allergen_tags=[],
            image_url="",
            price_vnd=price,
            stock_quantity=stock,
            reserved_quantity=reserved,
            is_active=True,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
          )
          for index, price, stock, reserved in (
            (1, 50_000, 10, 2),
            (2, 100_000, 5, 5),
            (3, 150_000, 4, 0),
          )
        ]
      )
      db.commit()

      repository = ProductRepository(db)
      matches = repository.list_active(
        categories=["Dry food"],
        species="DOG",
        brand="BOWWOW",
        min_price=50_000,
        max_price=150_000,
        in_stock=True,
        sort="price_desc",
      )

      assert [product.price_vnd for product in matches] == [150_000, 50_000]
      assert repository.list_active(in_stock=True, limit=1)[0].slug == "food-1"
      assert repository.list_filter_options() == {
        "categories": ["Dry food"],
        "brands": ["BOWWOW"],
      }
  finally:
    engine.dispose()


def test_admin_product_pages_support_stable_name_sorting() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  Product.__table__.create(engine)
  try:
    with Session(engine) as db:
      db.add_all(
        [
          Product(
            id=uuid4(),
            name=name,
            slug=name.lower(),
            category="",
            species="ALL",
            brand="",
            description="",
            allergen_tags=[],
            image_url="",
            price_vnd=0,
            stock_quantity=0,
            reserved_quantity=0,
            is_active=True,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
          )
          for name in ("Beta", "Alpha", "Charlie")
        ],
      )
      db.commit()

      repository = ProductRepository(db)
      ascending, total = repository.list_all_page(
        limit=2,
        offset=0,
        sort="name_asc",
      )
      descending, _ = repository.list_all_page(
        limit=2,
        offset=0,
        sort="name_desc",
      )

      assert total == 3
      assert [product.name for product in ascending] == ["Alpha", "Beta"]
      assert [product.name for product in descending] == ["Charlie", "Beta"]
  finally:
    engine.dispose()


def test_find_by_id_returns_active_record_and_ignores_soft_deleted_products() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  Product.__table__.create(engine)
  try:
    product = Product(
      id=uuid4(),
      name="Inactive product",
      slug="inactive-product",
      category="",
      species="ALL",
      brand="",
      description="",
      allergen_tags=[],
      image_url="",
      price_vnd=0,
      stock_quantity=0,
      reserved_quantity=0,
      is_active=False,
      created_at=datetime.now(timezone.utc),
      updated_at=datetime.now(timezone.utc),
    )
    deleted_product = Product(
      id=uuid4(),
      name="Deleted product",
      slug="deleted-product",
      category="",
      species="ALL",
      brand="",
      description="",
      allergen_tags=[],
      image_url="",
      price_vnd=0,
      stock_quantity=0,
      reserved_quantity=0,
      is_active=True,
      deleted_at=datetime.now(timezone.utc),
      created_at=datetime.now(timezone.utc),
      updated_at=datetime.now(timezone.utc),
    )
    with Session(engine) as db:
      db.add_all([product, deleted_product])
      db.commit()

      repository = ProductRepository(db)
      assert repository.find_by_id(product.id) is not None
      assert repository.find_by_id(deleted_product.id) is None
      assert repository.find_by_id(uuid4()) is None
  finally:
    engine.dispose()
