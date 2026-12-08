from pydantic import SecretStr
from pydantic_settings import SettingsConfigDict
from sqlalchemy import URL
from app.core.config.base import CommonBaseSettings


class DatabaseSetting(CommonBaseSettings):
  model_config = SettingsConfigDict(env_prefix="DB_")

  type: str
  user: str
  password: SecretStr
  host: str
  port: int
  name: str

  @property
  def url(self) -> URL:
    return URL.create(
      self.type, username=self.user, password=self.password.get_secret_value(),
      host=self.host, port=self.port, database=self.name,
    )
