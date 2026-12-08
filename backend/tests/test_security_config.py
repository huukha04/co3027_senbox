import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.core.config.app import AppSetting
from app.core.config.database import DatabaseSetting
from app.core.config.payos import PayOSSetting
from app.core.config.smtp import SMTPSetting


def production_app(**changes):
  values = {
    "name": "Security test", "env": "production", "port": 8000, "debug": False,
    "secret_key": "test-only-07fba6c51ed84929a30408db1c78239e",
    "public_url": "https://senbox.example", "cors_origins": "https://senbox.example",
    "allowed_hosts": "senbox.example", "rate_limit_storage_uri": "redis://localhost:6379/0",
  }
  values.update(changes)
  return AppSetting(_env_file=None, **values)


def database_settings():
  return DatabaseSetting(_env_file=None, type="postgresql+psycopg", user="test",
                         password="test-only:@/%pass", host="localhost", port=5432, name="test")


@pytest.mark.parametrize("changes", [
  {"debug": True}, {"secret_key": "short"}, {"secret_key": "x" * 64},
  {"secret_key": "replace-with-a-long-random-secret-for-production"},
  {"public_url": "http://senbox.example"}, {"public_url": "https://senbox.example/path"},
  {"public_url": "https://user:pass@senbox.example"},
  {"cors_origins": "*"}, {"cors_origins": "https://*.example"},
  {"cors_origins": "http://senbox.example"}, {"cors_origins": "https://other.example"},
  {"cors_origins": "https://senbox.example/path"},
  {"allowed_hosts": "*"}, {"allowed_hosts": "other.example"},
  {"rate_limit_storage_uri": "memory://"}, {"rate_limit_storage_uri": "file:///tmp/limits"},
  {"rate_limit_storage_uri": "redis://localhost:6379/0?ssl_cert_reqs=none"},
  {"env": "production-typo"},
])
def test_production_rejects_unsafe_configuration(changes):
  with pytest.raises(ValidationError):
    production_app(**changes)


def test_production_accepts_explicit_https_origins_and_shared_storage():
  app = production_app(cors_origins="https://senbox.example,https://admin.example")
  assert app.is_production
  assert app.allowed_host_list == ["senbox.example"]


def test_settings_do_not_expose_secrets_in_repr_or_validation_errors():
  app = production_app()
  database = database_settings()
  assert app.secret_key.get_secret_value() not in repr(app)
  assert database.password.get_secret_value() not in repr(database)
  assert database.password.get_secret_value() not in repr(database.url)
  assert database.url.password == database.password.get_secret_value()
  with pytest.raises(ValidationError) as error:
    production_app(debug=True)
  assert app.secret_key.get_secret_value() not in str(error.value)


def build_settings(payos):
  return Settings(app=production_app(), db=database_settings(), payos=payos, smtp=SMTPSetting(_env_file=None))


def configured_payos(**changes):
  values = {"client_id": "test-client", "api_key": "test-api", "checksum_key": "test-checksum",
            "return_url": "https://senbox.example/payment/return",
            "cancel_url": "https://senbox.example/payment/return",
            "webhook_url": "https://senbox.example/api/payments/payos/webhook"}
  values.update(changes)
  return PayOSSetting(_env_file=None, **values)


def test_production_can_start_without_payos_credentials():
  result = build_settings(PayOSSetting(_env_file=None, client_id="", api_key="", checksum_key=""))
  assert result.payos.client_id is None


@pytest.mark.parametrize("changes", [
  {"api_key": None}, {"client_id": "test client"}, {"test_amount_vnd": 1000},
  {"return_url": "http://senbox.example/payment/return"},
  {"cancel_url": "https://other.example/payment/return"},
  {"webhook_url": "https://other.example/api/payments/payos/webhook"},
])
def test_production_rejects_partial_credentials_and_unsafe_payments(changes):
  with pytest.raises(ValidationError):
    build_settings(configured_payos(**changes))


def test_blank_optional_environment_values_remain_unconfigured(monkeypatch):
  for name in ("PAYOS_CLIENT_ID", "PAYOS_API_KEY", "PAYOS_CHECKSUM_KEY", "PAYOS_TEST_AMOUNT_VND"):
    monkeypatch.setenv(name, "")
  result = PayOSSetting(_env_file=None)
  assert result.client_id is None
  assert result.test_amount_vnd is None


def test_configured_production_payments_keep_real_amounts():
  assert build_settings(configured_payos()).payos.test_amount_vnd is None
