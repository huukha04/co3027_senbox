from functools import lru_cache
from urllib.parse import urlsplit
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.config.app import AppSetting, https_origin
from app.core.config.database import DatabaseSetting
from app.core.config.payos import PayOSSetting
from app.core.config.smtp import SMTPSetting


class Settings(BaseSettings):
  model_config = SettingsConfigDict(hide_input_in_errors=True)

  app: AppSetting = Field(default_factory=AppSetting)
  db: DatabaseSetting = Field(default_factory=DatabaseSetting)
  payos: PayOSSetting = Field(default_factory=PayOSSetting)
  smtp: SMTPSetting = Field(default_factory=SMTPSetting)

  @model_validator(mode="after")
  def validate_authentication(self):
    app = self.app
    if (app.email_otp_enabled or app.admin_email_otp_enabled) and not (self.smtp.host and self.smtp.email and self.smtp.password and self.smtp.password.get_secret_value()):
      raise ValueError("Email OTP requires SMTP_HOST, SMTP_EMAIL and SMTP_PASSWORD")
    if app.admin_email_otp_enabled and not app.root_admin_otp_email:
      raise ValueError("Admin email OTP requires APP_ROOT_ADMIN_OTP_EMAIL")
    values = (app.google_client_id, app.google_client_secret and app.google_client_secret.get_secret_value(), app.google_redirect_uri)
    if any(values) and not all(values):
      raise ValueError("Configure all three Google OAuth settings or leave them unset")
    if all(values):
      uri = urlsplit(app.google_redirect_uri)
      if uri.query or uri.fragment or uri.username or uri.password or not uri.hostname or uri.path not in {"/api/auth/google/callback", "/auth/google/callback"}:
        raise ValueError("Google redirect URI must point to the authentication callback")
      if app.is_production:
        if app.google_redirect_uri != app.public_url.rstrip("/") + "/api/auth/google/callback":
          raise ValueError("Production Google redirect URI must use APP_PUBLIC_URL/api/auth/google/callback")
      elif uri.scheme != "https" and not (uri.scheme == "http" and uri.hostname in {"localhost", "127.0.0.1"}):
        raise ValueError("Google redirect URI requires HTTPS outside loopback development")
    return self

  @model_validator(mode="after")
  def validate_production_payments(self):
    if not self.app.is_production:
      return self
    if self.payos.test_amount_vnd is not None:
      raise ValueError("PAYOS_TEST_AMOUNT_VND must be unset in production")
    credentials = (self.payos.client_id, self.payos.api_key, self.payos.checksum_key)
    if any(credentials) and not all(credentials):
      raise ValueError("Configure all three payOS credentials or leave all three unset")
    if not all(credentials):
      return self
    if any(any(character.isspace() for character in item.get_secret_value()) for item in credentials):
      raise ValueError("payOS credentials must not contain whitespace")
    origin = https_origin(self.app.public_url)
    for callback in (self.payos.return_url, self.payos.cancel_url, self.payos.webhook_url):
      if callback is not None and https_origin(callback) != origin:
        raise ValueError("Production payOS callbacks must use the APP_PUBLIC_URL HTTPS origin")
    return self

@lru_cache
def get_settings() -> Settings:
  return Settings()

# Export singleton để import dùng ở mọi nơi
settings = get_settings()

__all__ = ["settings", "get_settings", "Settings"]
