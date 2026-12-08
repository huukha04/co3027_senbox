from typing import Literal
from urllib.parse import urlsplit

from pydantic import EmailStr, Field, SecretStr, field_validator, model_validator
from pydantic_settings import SettingsConfigDict
from app.core.config.base import CommonBaseSettings

def https_origin(value: str) -> str:
  parsed = urlsplit(value)
  if (
    parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password
    or parsed.query or parsed.fragment or any(character.isspace() for character in value)
  ):
    raise ValueError("An HTTPS URL without credentials, query, or fragment is required")
  try:
    port = parsed.port
  except ValueError:
    raise ValueError("The HTTPS URL has an invalid port") from None
  authority = parsed.hostname.lower()
  if ":" in authority:
    authority = f"[{authority}]"
  if port is not None and port != 443:
    authority = f"{authority}:{port}"
  return f"https://{authority}"


class AppSetting(CommonBaseSettings):
  model_config = SettingsConfigDict(env_prefix="APP_")

  name: str
  env: Literal["local", "development", "test", "demo", "staging", "prod", "production"]
  port: int = Field(ge=1, le=65535)
  debug: bool
  secret_key: SecretStr
  cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
  # Public customer site origin, used for links in emails (e.g. https://senbox.vn).
  public_url: str = "http://localhost:5173"
  access_token_expire_minutes: int = Field(default=30, ge=1, le=1440)
  root_admin_password: SecretStr | None = None
  allowed_hosts: str = "localhost,127.0.0.1"
  rate_limit_storage_uri: SecretStr = SecretStr("memory://")
  login_ip_limit: int = Field(default=10, ge=1, le=100)
  login_account_limit: int = Field(default=5, ge=1, le=100)
  login_window_seconds: int = Field(default=60, ge=1, le=3600)
  email_otp_enabled: bool = False
  admin_email_otp_enabled: bool = False
  root_admin_otp_email: EmailStr | None = None
  google_client_id: str = ""
  google_client_secret: SecretStr | None = None
  google_redirect_uri: str = ""
  payment_reconciliation_enabled: bool = True
  payment_reconciliation_interval_seconds: int = Field(default=60, ge=30, le=3600)

  @field_validator("env", mode="before")
  @classmethod
  def normalize_environment(cls, value):
    return value.strip().lower() if isinstance(value, str) else value

  @property
  def is_production(self) -> bool:
    return self.env in {"staging", "prod", "production"}

  @property
  def cors_origin_list(self) -> list[str]:
    return [value.strip().rstrip("/") for value in self.cors_origins.split(",") if value.strip()]

  @property
  def allowed_host_list(self) -> list[str]:
    return [value.strip().lower() for value in self.allowed_hosts.split(",") if value.strip()]

  @model_validator(mode="after")
  def validate_runtime_security(self):
    storage_uri = self.rate_limit_storage_uri.get_secret_value()
    if storage_uri != "memory://":
      parsed_storage = urlsplit(storage_uri)
      if parsed_storage.scheme not in {"redis", "rediss"} or not parsed_storage.hostname:
        raise ValueError("Rate limit storage must use memory://, redis://, or rediss://")
      if parsed_storage.query or parsed_storage.fragment:
        raise ValueError("Rate limit storage options must not be supplied in the URL query")
      try:
        parsed_storage.port
      except ValueError:
        raise ValueError("Rate limit storage has an invalid port") from None
    if not self.is_production:
      return self
    if self.debug:
      raise ValueError("APP_DEBUG must be false in production")
    secret = self.secret_key.get_secret_value()
    if (
      len(secret.encode("utf-8")) < 32 or len(set(secret)) < 12
      or any(marker in secret.lower() for marker in ("replace-with", "change-me", "changeme", "your-secret"))
    ):
      raise ValueError("APP_SECRET_KEY must be a strong random secret of at least 32 bytes")
    origin = https_origin(self.public_url)
    if urlsplit(self.public_url).path not in {"", "/"}:
      raise ValueError("APP_PUBLIC_URL must be an HTTPS origin without a path")
    if not self.cors_origin_list:
      raise ValueError("APP_CORS_ORIGINS must explicitly list the frontend origin")
    for allowed in self.cors_origin_list:
      if "*" in allowed or urlsplit(allowed).path:
        raise ValueError("APP_CORS_ORIGINS must contain exact HTTPS origins")
      https_origin(allowed)
    if origin not in {https_origin(value) for value in self.cors_origin_list}:
      raise ValueError("APP_CORS_ORIGINS must include APP_PUBLIC_URL")
    if (
      not self.allowed_host_list
      or any("*" in host or "/" in host or ":" in host for host in self.allowed_host_list)
      or urlsplit(self.public_url).hostname.lower() not in self.allowed_host_list
    ):
      raise ValueError("APP_ALLOWED_HOSTS must list exact hosts including APP_PUBLIC_URL's hostname")
    if storage_uri == "memory://":
      raise ValueError("Production rate limiting requires shared Redis storage")
    return self

  @field_validator("root_admin_password")
  @classmethod
  def validate_root_admin_password(
    cls,
    value: SecretStr | None,
  ) -> SecretStr | None:
    if value is not None and len(value.get_secret_value()) < 8:
      raise ValueError("Root admin password must be at least 8 characters")
    return value
