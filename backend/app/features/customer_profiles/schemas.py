from pydantic import BaseModel, Field, field_validator


class CustomerProfileResponse(BaseModel):
  full_name: str
  phone: str

  model_config = {"from_attributes": True}


class CustomerProfileUpdateRequest(BaseModel):
  full_name: str = Field(min_length=1, max_length=120)
  phone: str = Field(min_length=6, max_length=32)

  @field_validator("full_name", "phone")
  @classmethod
  def strip_values(cls, value: str) -> str:
    stripped = value.strip()
    if not stripped:
      raise ValueError("This field must not be blank")
    return stripped
