from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

from app.features.pets.recommendations import build_monthly_box_recommendations


def product(
  name: str,
  category: str,
  species: str,
  *,
  stock: int = 0,
  reserved: int = 0,
  allergens: list[str] | None = None,
  category_record=None,
) -> SimpleNamespace:
  return SimpleNamespace(
    id=uuid4(),
    name=name,
    slug=name.lower().replace(" ", "-"),
    category=category,
    category_record=category_record,
    species=species,
    brand="",
    description="",
    image_url="",
    price_vnd=100_000,
    stock_quantity=stock,
    reserved_quantity=reserved,
    allergen_tags=allergens or [],
    is_active=True,
    created_at=datetime.now(timezone.utc),
  )


def test_cat_box_selects_safe_monthly_essentials_and_reports_stock() -> None:
  products = [
    product("Hạt cho mèo con", "Hạt cho mèo", "CAT", stock=4),
    product("Hạt cho mèo trưởng thành", "Hạt cho mèo", "CAT", stock=4),
    product("Pate cho mèo cá", "Pate cho mèo", "CAT", stock=2),
    product("Cát vệ sinh mèo", "Cát mèo", "CAT", stock=3),
    product("Đồ chơi cho mèo", "Đồ chơi cho mèo", "CAT", stock=0),
    product("Pate cho mèo gà", "Pate cho mèo", "CAT", stock=5, allergens=["CHICKEN"]),
  ]

  result = build_monthly_box_recommendations(
    products,
    species="CAT",
    age_months=8,
    weight_kg=3.5,
    coat_type="SHORT",
    allergy_tags=["CHICKEN"],
  )

  slots = {slot["key"]: slot for slot in result["slots"]}
  assert result["monthly_cycle_days"] == 30
  assert result["excluded_product_count"] == 1
  assert all("ratio_percent" not in slot for slot in result["slots"])
  assert slots["DRY_FOOD"]["recommended_product"]["name"] == "Hạt cho mèo con"
  assert slots["WET_FOOD_PATE"]["required"] is True
  assert slots["LITTER_HYGIENE"]["recommended_product"]["name"] == "Cát vệ sinh mèo"
  assert slots["TOY_TREAT"]["recommended_product"]["stock_quantity"] == 0
  assert all(
    "CHICKEN" not in candidate["allergen_tags"]
    for slot in result["slots"]
    for candidate in (
      [slot["recommended_product"]] if slot["recommended_product"] else []
    ) + slot["alternatives"]
  )


def test_dog_ranking_prefers_matching_life_stage_and_size() -> None:
  products = [
    product("Hạt cho chó trưởng thành size lớn", "Hạt cho chó", "DOG", stock=4),
    product("Hạt cho chó con size nhỏ", "Hạt cho chó", "DOG", stock=4),
    product("Sữa tắm cho chó", "Vật dụng chăm sóc chó", "DOG", stock=2),
  ]

  result = build_monthly_box_recommendations(
    products,
    species="DOG",
    age_months=6,
    weight_kg=4,
    coat_type="SHORT",
    allergy_tags=[],
  )
  slots = {slot["key"]: slot for slot in result["slots"]}

  assert slots["DRY_FOOD"]["recommended_product"]["name"] == "Hạt cho chó con size nhỏ"
  assert slots["DRY_FOOD"]["required"] is True
  assert slots["LITTER_HYGIENE"]["recommended_product"]["name"] == "Sữa tắm cho chó"
  assert slots["LITTER_HYGIENE"]["required"] is True


def test_shared_category_mapping_controls_recommendation_slot() -> None:
  mapped_product = product(
    "Unclassified item",
    "Miscellaneous",
    "DOG",
    stock=1,
    category_record=SimpleNamespace(slot_keys=["TOY_TREAT"]),
  )

  result = build_monthly_box_recommendations(
    [mapped_product],
    species="DOG",
    age_months=24,
    weight_kg=10,
    coat_type="SHORT",
    allergy_tags=[],
  )
  slots = {slot["key"]: slot for slot in result["slots"]}

  assert slots["TOY_TREAT"]["recommended_product"]["name"] == "Unclassified item"
  assert slots["DRY_FOOD"]["recommended_product"] is None
