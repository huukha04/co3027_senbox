from pydantic import Field, SecretStr, field_validator
from pydantic_settings import SettingsConfigDict

from app.core.config.base import CommonBaseSettings


class PayOSSetting(CommonBaseSettings):
  model_config = SettingsConfigDict(env_prefix="PAYOS_")

  client_id: SecretStr | None = None
  api_key: SecretStr | None = None
  checksum_key: SecretStr | None = None
  return_url: str = "http://localhost:5173/payment/return"
  cancel_url: str = "http://localhost:5173/payment/return"
  webhook_url: str | None = None
  test_amount_vnd: int | None = Field(default=None, ge=1000)

  @field_validator("client_id", "api_key", "checksum_key", "webhook_url", "test_amount_vnd", mode="before")
  @classmethod
  def empty_optional_value(cls, value):
    return None if isinstance(value, str) and not value.strip() else value
