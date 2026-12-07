from pydantic import Field, SecretStr
from pydantic_settings import SettingsConfigDict

from app.core.config.base import CommonBaseSettings


class PayOSSetting(CommonBaseSettings):
  model_config = SettingsConfigDict(env_prefix="PAYOS_")

  client_id: SecretStr | None = None
  api_key: SecretStr | None = None
  checksum_key: SecretStr | None = None
  return_url: str = "http://localhost:5173/payment/return"
  cancel_url: str = "http://localhost:5173/checkout"
  test_amount_vnd: int | None = Field(default=None, ge=1000)
