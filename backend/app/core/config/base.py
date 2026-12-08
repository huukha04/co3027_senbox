from pydantic_settings import BaseSettings, SettingsConfigDict

class CommonBaseSettings(BaseSettings):
  model_config = SettingsConfigDict(
    env_file=".env",
    env_file_encoding="utf-8",
    env_ignore_empty=True,
    extra="ignore",
    hide_input_in_errors=True,
  )
