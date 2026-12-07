from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


ProductCategorySlotKey = Literal[
  "DRY_FOOD",
  "WET_FOOD_PATE",
  "LITTER_HYGIENE",
  "TOY_TREAT",
]
ProductCategorySpecies = Literal["ALL", "DOG", "CAT"]


class ProductCategoryInput(BaseModel):
  name_en: str = Field(min_length=1, max_length=120)
  name_vi: str = Field(min_length=1, max_length=120)
  species: ProductCategorySpecies = "ALL"
  slot_keys: list[ProductCategorySlotKey] = Field(default_factory=list, max_length=4)
  is_active: bool = True
  display_order: int = Field(default=0, ge=0)

  @field_validator("name_en", "name_vi")
  @classmethod
  def trim_names(cls, value: str) -> str:
    stripped = value.strip()
    if not stripped:
      raise ValueError("Category name must not be blank")
    return stripped

  @field_validator("slot_keys")
  @classmethod
  def unique_slot_keys(
    cls,
    values: list[ProductCategorySlotKey],
  ) -> list[ProductCategorySlotKey]:
    return list(dict.fromkeys(values))


class ProductCategoryResponse(BaseModel):
  id: UUID
  slug: str
  name_en: str
  name_vi: str
  species: ProductCategorySpecies
  slot_keys: list[ProductCategorySlotKey]
  is_active: bool
  display_order: int
  created_at: datetime

  model_config = {"from_attributes": True}
