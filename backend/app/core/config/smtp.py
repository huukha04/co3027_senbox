from pydantic import SecretStr
from pydantic_settings import SettingsConfigDict

from app.core.config.base import CommonBaseSettings


class SMTPSetting(CommonBaseSettings):
  model_config = SettingsConfigDict(env_prefix="SMTP_")

  host: str = ""
  port: int = 587
  email: str = ""
  password: SecretStr | None = None
  timeout_seconds: int = 20
