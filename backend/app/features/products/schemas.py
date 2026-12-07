from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class ProductFields(BaseModel):
  name: str = Field(min_length=1, max_length=180)
  slug: str = Field(min_length=1, max_length=200, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
  category: str = Field(default="", max_length=120)
  category_id: UUID | None = None
  species: str = Field(default="ALL", pattern=r"^(ALL|DOG|CAT)$")
  brand: str = Field(default="", max_length=120)
  description: str = Field(default="", max_length=10000)
  allergen_tags: list[str] = Field(default_factory=list, max_length=20)
  image_url: str = Field(default="", max_length=1000)
  price_vnd: int = Field(ge=0, le=2_000_000_000)
  stock_quantity: int = Field(default=0, ge=0, le=1_000_000)
  is_active: bool = True

  @field_validator("name", "slug")
  @classmethod
  def strip_required_text(cls, value: str) -> str:
    stripped = value.strip()
    if not stripped:
      raise ValueError("This field must not be blank")
    return stripped


class ProductCreateRequest(ProductFields):
  pass


class ProductUpdateRequest(ProductFields):
  stock_quantity: None = None


class ProductResponse(ProductFields):
  id: UUID
  created_at: datetime

  model_config = {"from_attributes": True}


class ProductFilterOptionsResponse(BaseModel):
  categories: list[str]
  brands: list[str]
