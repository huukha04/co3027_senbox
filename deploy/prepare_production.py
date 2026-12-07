"""Create private application, PostgreSQL, and Redis settings for production Compose."""

import argparse
import ipaddress
import os
from pathlib import Path
import secrets
import subprocess
from urllib.parse import urlsplit

FRONTEND_PROXY_IP = "172.30.250.2"


def prepare(directory: Path, *, public_url: str, proxy_ips: str) -> None:
  if any(character.isspace() for character in public_url):
    raise ValueError("The site origin cannot contain whitespace")
  parsed = urlsplit(public_url)
  if (parsed.scheme != "https" or not parsed.hostname or parsed.username
      or parsed.password or parsed.query or parsed.fragment or parsed.path not in {"", "/"}):
    raise ValueError("Use an HTTPS site origin, such as https://example.trycloudflare.com")
  trusted = [value.strip() for value in proxy_ips.split(",") if value.strip()]
  if not trusted:
    raise ValueError("Supply the IP addresses of the reverse proxy")
  for value in trusted:
    network = ipaddress.ip_network(value, strict=False)
    if network.prefixlen == 0 or network.network_address.is_unspecified:
      raise ValueError("Trust only the reverse proxy, not every IP address")
  if directory.is_symlink():
    raise ValueError("The private directory must not be a symlink")
  directory.mkdir(parents=True, exist_ok=True, mode=0o700)
  paths = (directory / "app.env", directory / "postgres.env", directory / "redis.conf")
  if any(path.exists() or path.is_symlink() for path in paths):
    raise FileExistsError("Private configuration already exists; it was not overwritten")
  os.chmod(directory, 0o700)
  restrict_windows_acl(directory)
  origin = public_url.rstrip("/")
  redis_password = secrets.token_urlsafe(48)
  postgres_password = secrets.token_urlsafe(48)
  database_user = "senbox_app"
  database_name = "senbox"
  values = {
    "APP_NAME": "SenBox", "APP_ENV": "production", "APP_DEBUG": "false",
    "APP_PUBLIC_URL": origin, "APP_CORS_ORIGINS": origin,
    "APP_ALLOWED_HOSTS": f"{parsed.hostname},127.0.0.1,localhost",
    "APP_SECRET_KEY": secrets.token_urlsafe(48),
    "APP_RATE_LIMIT_STORAGE_URI": f"redis://:{redis_password}@rate-limiter:6379/0",
    "FORWARDED_ALLOW_IPS": ",".join(trusted),
    "DB_TYPE": "postgresql+psycopg", "DB_USER": database_user,
    "DB_PASSWORD": postgres_password, "DB_HOST": "postgres",
    "DB_PORT": "5432", "DB_NAME": database_name,
    "PAYOS_RETURN_URL": f"{origin}/payment/return",
    "PAYOS_CANCEL_URL": f"{origin}/payment/return",
    "PAYOS_WEBHOOK_URL": f"{origin}/api/payments/payos/webhook",
    "PAYOS_TEST_AMOUNT_VND": "",
  }
  app_content = "".join(f"{name}={value}\n" for name, value in values.items())
  postgres_content = (
    f"POSTGRES_USER={database_user}\n"
    f"POSTGRES_PASSWORD={postgres_password}\n"
    f"POSTGRES_DB={database_name}\n"
  )
  redis_content = (
    "bind 0.0.0.0\nprotected-mode yes\nport 6379\n"
    f"requirepass {redis_password}\n"
    "save \"\"\nappendonly no\ndir /tmp\nlogfile \"\"\n"
    "maxmemory 128mb\nmaxmemory-policy noeviction\n"
  )
  written = []
  try:
    for path, content in zip(paths, (app_content, postgres_content, redis_content)):
      with path.open("x", encoding="utf-8") as stream:
        written.append(path)
        stream.write(content)
      os.chmod(path, 0o600 if path.name == "app.env" else 0o444)
  except OSError:
    for path in written:
      path.unlink(missing_ok=True)
    raise


def restrict_windows_acl(directory: Path) -> None:
  if os.name != "nt":
    return
  username = os.environ.get("USERNAME")
  if not username:
    raise ValueError("Could not determine the Windows account for private file permissions")
  domain = os.environ.get("USERDOMAIN")
  account = f"{domain}\\{username}" if domain else username
  subprocess.run(
    [
      "icacls", str(directory), "/inheritance:r", "/grant:r",
      f"{account}:(OI)(CI)F", "/grant:r", "*S-1-5-18:(OI)(CI)F",
      "/grant:r", "*S-1-5-32-544:(OI)(CI)F",
    ],
    check=True, capture_output=True, text=True,
  )


def main() -> int:
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument("--directory", type=Path, default=Path("deploy/private"))
  parser.add_argument("--public-url", required=True, help="Current HTTPS origin from the Quick Tunnel")
  parser.add_argument("--proxy-ips", default=FRONTEND_PROXY_IP,
                      help="Trusted Nginx container IP from compose.production.yml")
  args = parser.parse_args()
  os.umask(0o077)
  try:
    prepare(args.directory, public_url=args.public_url, proxy_ips=args.proxy_ips)
  except (ValueError, OSError, subprocess.SubprocessError) as exc:
    parser.exit(1, f"Could not prepare production configuration: {exc}\n")
  print(f"Created private configuration in {args.directory}.")
  print("Database credentials are shared only between the backend and its private PostgreSQL container.")
  print("Add SMTP, Google, PayOS and root-admin credentials to app.env without replacing generated values.")
  print("A new signing key invalidates existing JWTs; preserve an existing key if sessions must remain valid.")
  return 0


if __name__ == "__main__":
  raise SystemExit(main())
