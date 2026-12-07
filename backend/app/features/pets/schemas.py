from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


Species = Literal["DOG", "CAT"]
CoatType = Literal["SHORT", "MEDIUM", "LONG", "DOUBLE_COAT", "CURLY", "HAIRLESS"]
ALLERGY_TAGS = {
  "CHICKEN",
  "BEEF",
  "FISH_SEAFOOD",
  "GRAIN_GLUTEN",
  "DAIRY",
  "SOY",
  "CORN",
  "EGG",
  "ARTIFICIAL_COLOR",
  "NONE",
}


class PetFields(BaseModel):
  name: str = Field(min_length=1, max_length=50)
  species: Species
  breed: str = Field(default="", max_length=100)
  age_months: int = Field(ge=1, le=300)
  weight_kg: float = Field(gt=0, le=90)
  coat_type: CoatType
  allergy_tags: list[str] = Field(default_factory=list, max_length=10)
  health_notes: str = Field(default="", max_length=300)
  is_neutered: bool = False

  @field_validator("name", "breed", "health_notes")
  @classmethod
  def trim_values(cls, value: str) -> str:
    return value.strip()

  @field_validator("allergy_tags")
  @classmethod
  def validate_allergies(cls, values: list[str]) -> list[str]:
    normalized = list(dict.fromkeys(value.strip().upper() for value in values))
    invalid = set(normalized) - ALLERGY_TAGS
    if invalid:
      raise ValueError(f"Unknown allergy tags: {', '.join(sorted(invalid))}")
    if "NONE" in normalized:
      return ["NONE"]
    return normalized


class PetCreateRequest(PetFields):
  pass


class PetUpdateRequest(PetFields):
  pass


class PetResponse(PetFields):
  id: UUID
  customer_id: UUID
  created_at: datetime

  model_config = {"from_attributes": True}


class RecommendationRequest(BaseModel):
  species: Species
  allergy_tags: list[str] = Field(default_factory=list, max_length=10)
  age_months: int = Field(default=12, ge=1, le=300)
  weight_kg: float = Field(default=5, gt=0, le=90)
  coat_type: CoatType = "SHORT"

  @field_validator("allergy_tags")
  @classmethod
  def validate_allergies(cls, values: list[str]) -> list[str]:
    normalized = {value.strip().upper() for value in values}
    invalid = normalized - ALLERGY_TAGS
    if invalid:
      raise ValueError(f"Unknown allergy tags: {', '.join(sorted(invalid))}")
    return [] if "NONE" in normalized else list(normalized)


class RecommendationResponse(BaseModel):
  products: list[dict[str, object]]
  slots: list[dict[str, object]]
  monthly_cycle_days: int
  excluded_product_count: int
  out_of_stock_count: int
