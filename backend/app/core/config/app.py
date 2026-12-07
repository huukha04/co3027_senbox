from pydantic import SecretStr, field_validator
from pydantic_settings import SettingsConfigDict
from app.core.config.base import CommonBaseSettings

class AppSetting(CommonBaseSettings):
  model_config = SettingsConfigDict(env_prefix="APP_")

  name: str
  env: str
  port: int
  debug: bool
  secret_key: str
  cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
  # Public customer site origin, used for links in emails (e.g. https://senbox.vn).
  public_url: str = "http://localhost:5173"
  access_token_expire_minutes: int = 30
  root_admin_password: SecretStr | None = None

  @field_validator("root_admin_password")
  @classmethod
  def validate_root_admin_password(
    cls,
    value: SecretStr | None,
  ) -> SecretStr | None:
    if value is not None and len(value.get_secret_value()) < 8:
      raise ValueError("Root admin password must be at least 8 characters")
    return value