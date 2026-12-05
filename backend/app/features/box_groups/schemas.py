from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.features.categories.schemas import ProductCategoryResponse, ProductCategorySlotKey

BoxProductSlotKey = ProductCategorySlotKey
BoxGroupSpecies = Literal["DOG", "CAT"]


class BoxGroupCategoryInput(BaseModel):
  category_id: UUID
  required: bool = False
  display_order: int = Field(default=0, ge=0)


class BoxGroupInput(BaseModel):
  name_en: str = Field(min_length=1, max_length=120)
  name_vi: str = Field(min_length=1, max_length=120)
  description_en: str = Field(min_length=1, max_length=240)
  description_vi: str = Field(min_length=1, max_length=240)
  species: BoxGroupSpecies = "DOG"
  is_active: bool = True
  display_order: int = Field(default=0, ge=0)
  categories: list[BoxGroupCategoryInput] = Field(min_length=1, max_length=20)

  @field_validator("name_en", "name_vi")
  @classmethod
  def trim_group_names(cls, value: str) -> str:
    stripped = value.strip()
    if not stripped:
      raise ValueError("Box group name must not be blank")
    return stripped

  @field_validator("description_en", "description_vi")
  @classmethod
  def trim_group_descriptions(cls, value: str) -> str:
    stripped = value.strip()
    if not stripped:
      raise ValueError("Box group description must not be blank")
    return stripped

class BoxGroupCategoryResponse(BaseModel):
  id: UUID
  category_id: UUID
  category: ProductCategoryResponse
  required: bool
  display_order: int

  model_config = {"from_attributes": True}


class BoxGroupResponse(BaseModel):
  id: UUID
  name_en: str
  name_vi: str
  description_en: str
  description_vi: str
  species: BoxGroupSpecies
  is_active: bool
  display_order: int
  categories: list[BoxGroupCategoryResponse]
  created_at: datetime

  model_config = {"from_attributes": True}
