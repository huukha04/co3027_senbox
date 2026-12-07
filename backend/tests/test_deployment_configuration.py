import importlib.util
import os
from pathlib import Path

import pytest

from app.core.config.app import AppSetting


MODULE_PATH = Path(__file__).resolve().parents[2] / "deploy" / "prepare_production.py"
SPEC = importlib.util.spec_from_file_location("prepare_production", MODULE_PATH)
prepare_production = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(prepare_production)


def test_generated_configuration_passes_production_guards_and_keeps_secrets_private(tmp_path):
  private = tmp_path / "private"
  prepare_production.prepare(private, public_url="https://shop.trycloudflare.com", proxy_ips="172.30.250.2")
  values = dict(line.split("=", 1) for line in (private / "app.env").read_text().splitlines())
  fields = {name.removeprefix("APP_").lower(): value for name, value in values.items()
            if name.startswith("APP_")}
  app = AppSetting(_env_file=None, port=8000, **fields)
  assert app.env == "production"
  assert not app.debug
  assert app.public_url == "https://shop.trycloudflare.com"
  assert values["PAYOS_TEST_AMOUNT_VND"] == ""
  assert values["PAYOS_WEBHOOK_URL"] == "https://shop.trycloudflare.com/api/payments/payos/webhook"
  postgres_values = dict(line.split("=", 1) for line in (private / "postgres.env").read_text().splitlines())
  assert postgres_values["POSTGRES_USER"] == values["DB_USER"]
  assert postgres_values["POSTGRES_PASSWORD"] == values["DB_PASSWORD"]
  assert postgres_values["POSTGRES_DB"] == values["DB_NAME"]
  if os.name != "nt":
    assert (private.stat().st_mode & 0o777) == 0o700
    assert ((private / "app.env").stat().st_mode & 0o777) == 0o600
  assert "PGPASSWORD" not in values
  assert "PAYOS_CHECKSUM_KEY" not in values


def test_configuration_generation_never_replaces_existing_secrets(tmp_path):
  kwargs = dict(public_url="https://shop.trycloudflare.com", proxy_ips="172.30.250.2")
  prepare_production.prepare(tmp_path, **kwargs)
  original = (tmp_path / "app.env").read_bytes()
  original_postgres = (tmp_path / "postgres.env").read_bytes()
  with pytest.raises(FileExistsError):
    prepare_production.prepare(tmp_path, **kwargs)
  assert (tmp_path / "app.env").read_bytes() == original
  assert (tmp_path / "postgres.env").read_bytes() == original_postgres


@pytest.mark.parametrize("public_url,proxy_ips", [
  ("http://shop.trycloudflare.com", "172.30.250.2"),
  ("https://shop.trycloudflare.com\nAPP_DEBUG=true", "172.30.250.2"),
  ("https://shop.trycloudflare.com", "*"),
  ("https://shop.trycloudflare.com", "0.0.0.0/0"),
  ("https://shop.trycloudflare.com", "::/0"),
])
def test_unsafe_production_origins_or_proxy_trust_are_rejected(tmp_path, public_url, proxy_ips):
  with pytest.raises(ValueError):
    prepare_production.prepare(tmp_path / "private", public_url=public_url, proxy_ips=proxy_ips)
  assert not (tmp_path / "private" / "app.env").exists()


def test_generated_quick_tunnel_origin_and_proxy_are_exact(tmp_path):
  private = tmp_path / "private"
  prepare_production.prepare(
    private,
    public_url="https://random-word.trycloudflare.com",
    proxy_ips=prepare_production.FRONTEND_PROXY_IP,
  )
  values = dict(line.split("=", 1) for line in (private / "app.env").read_text().splitlines())
  assert values["APP_ALLOWED_HOSTS"].startswith("random-word.trycloudflare.com,")
  assert values["FORWARDED_ALLOW_IPS"] == "172.30.250.2"
