import re
import unicodedata
from dataclasses import dataclass
from typing import Literal, Sequence

from app.features.products.models import Product


SlotKey = Literal["DRY_FOOD", "WET_FOOD_PATE", "LITTER_HYGIENE", "TOY_TREAT"]


@dataclass(frozen=True)
class SlotDefinition:
  key: SlotKey
  required: bool


def _normalized(value: str) -> str:
  decomposed = unicodedata.normalize("NFKD", value.replace("Đ", "D").replace("đ", "d"))
  ascii_text = decomposed.encode("ascii", "ignore").decode("ascii").casefold()
  return re.sub(r"[^a-z0-9]+", " ", ascii_text).strip()


def _slot_for_product(product: Product) -> SlotKey | None:
  category = _normalized(product.category or "")
  text = _normalized(" ".join((product.name or "", product.description or "", category)))
  category_record = getattr(product, "category_record", None)
  mapped_slots = getattr(category_record, "slot_keys", None) or []
  if mapped_slots:
    if "WET_FOOD_PATE" in mapped_slots and any(
      term in text for term in ("pate", "wet food", "thuc an uot")
    ):
      return "WET_FOOD_PATE"
    if "DRY_FOOD" in mapped_slots and any(
      term in text for term in ("hat", "dry food", "kibble")
    ):
      return "DRY_FOOD"
    return mapped_slots[0]

  if "cat meo" in category or "litter" in text or "cat litter" in text:
    return "LITTER_HYGIENE"
  if any(term in text for term in ("sua tam", "ve sinh", "cham soc", "ta lot", "hygiene")):
    return "LITTER_HYGIENE"
  if any(term in text for term in ("pate", "wet food", "sua cho", "milk")):
    return "WET_FOOD_PATE"
  if any(term in text for term in ("hat cho", "dinh duong", "dry food", "kibble", "thuc an")):
    return "DRY_FOOD"
  if any(term in text for term in (
    "banh thuong",
    "snack",
    "do choi",
    "catnip",
    "toy",
    "day xich",
    "nem cho",
    "dem cho",
    "bat an",
    "binh nuoc",
    "chew",
  )):
    return "TOY_TREAT"
  return None


def _relevance_score(
  product: Product,
  *,
  species: str,
  age_months: int,
  weight_kg: float,
  coat_type: str,
  slot: SlotKey,
) -> int:
  text = _normalized(" ".join((product.name or "", product.description or "", product.category or "")))
  score = 10 if product.species == species else 0

  is_young = age_months < 12
  is_senior = age_months >= (84 if species == "DOG" else 120)
  young_terms = ("puppy", "kitten", "junior", "cho con", "meo con")
  senior_terms = ("senior", "aged", "cao tuoi")
  adult_terms = ("adult", "truong thanh")

  if is_young:
    score += 8 if any(term in text for term in young_terms) else 0
    score -= 5 if any(term in text for term in senior_terms + adult_terms) else 0
  elif is_senior:
    score += 8 if any(term in text for term in senior_terms) else 0
    score -= 5 if any(term in text for term in young_terms) else 0
  else:
    score += 4 if any(term in text for term in adult_terms) else 0
    score -= 3 if any(term in text for term in young_terms + senior_terms) else 0

  size_terms = {
    "small": ("small", "mini", "toy breed", "nho"),
    "medium": ("medium", "vua"),
    "large": ("large", "maxi", "lon"),
  }
  size = "small" if weight_kg <= 10 else "medium" if weight_kg <= 25 else "large"
  if any(term in text for term in size_terms[size]):
    score += 5
  elif any(term in text for terms in size_terms.values() for term in terms):
    score -= 2

  if slot == "LITTER_HYGIENE" and coat_type in {"LONG", "DOUBLE_COAT", "CURLY"}:
    if any(term in text for term in ("long", "skin", "groom", "cham soc", "sua tam")):
      score += 3

  available = max(0, product.stock_quantity - product.reserved_quantity)
  return score + (100 if available > 0 else 0)


def _slot_definitions(species: str) -> tuple[SlotDefinition, ...]:
  if species == "CAT":
    return (
      SlotDefinition("DRY_FOOD", True),
      SlotDefinition("WET_FOOD_PATE", True),
      SlotDefinition("LITTER_HYGIENE", True),
      SlotDefinition("TOY_TREAT", False),
    )
  return (
    SlotDefinition("DRY_FOOD", True),
    SlotDefinition("WET_FOOD_PATE", False),
    SlotDefinition("LITTER_HYGIENE", True),
    SlotDefinition("TOY_TREAT", False),
  )


def build_monthly_box_recommendations(
  products: Sequence[Product],
  *,
  species: str,
  age_months: int,
  weight_kg: float,
  coat_type: str,
  allergy_tags: Sequence[str],
) -> dict[str, object]:
  allergies = {tag.upper() for tag in allergy_tags if tag.upper() != "NONE"}
  safe_products = [
    product
    for product in products
    if not allergies.intersection(tag.upper() for tag in (product.allergen_tags or []))
  ]
  slot_definitions = _slot_definitions(species)
  grouped: dict[SlotKey, list[Product]] = {definition.key: [] for definition in slot_definitions}

  for product in safe_products:
    slot = _slot_for_product(product)
    if slot in grouped:
      grouped[slot].append(product)

  def sort_key(product: Product, slot: SlotKey) -> tuple[int, int, int, str]:
    available = max(0, product.stock_quantity - product.reserved_quantity)
    return (
      0 if available > 0 else 1,
      -_relevance_score(
        product,
        species=species,
        age_months=age_months,
        weight_kg=weight_kg,
        coat_type=coat_type,
        slot=slot,
      ),
      product.price_vnd,
      product.name.casefold(),
    )

  def product_payload(product: Product) -> dict[str, object]:
    return {
      "id": product.id,
      "name": product.name,
      "slug": product.slug,
      "category": product.category,
      "species": product.species,
      "brand": product.brand,
      "description": product.description,
      "image_url": product.image_url,
      "price_vnd": product.price_vnd,
      "stock_quantity": max(0, product.stock_quantity - product.reserved_quantity),
      "allergen_tags": product.allergen_tags or [],
      "is_active": product.is_active,
      "created_at": product.created_at,
    }

  slots: list[dict[str, object]] = []
  ordered_products: list[Product] = []
  for definition in slot_definitions:
    ranked = sorted(grouped[definition.key], key=lambda product: sort_key(product, definition.key))
    ordered_products.extend(ranked)
    selected = ranked[0] if ranked else None
    slots.append({
      "key": definition.key,
      "required": definition.required,
      "quantity_per_cycle": 1,
      "recommended_product": product_payload(selected) if selected else None,
      "alternatives": [product_payload(product) for product in ranked[1:6]],
    })

  return {
    "products": [product_payload(product) for product in ordered_products],
    "slots": slots,
    "monthly_cycle_days": 30,
    "excluded_product_count": len(products) - len(safe_products),
    "out_of_stock_count": sum(
      1
      for product in safe_products
      if product.stock_quantity <= product.reserved_quantity
    ),
  }
