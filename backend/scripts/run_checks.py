"""Run backend tests without loading the application's private environment file."""

import argparse
import os
from pathlib import Path
import subprocess
import sys
import tempfile


def main() -> int:
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument("--report", type=Path, help="Optional JUnit XML destination")
  args, pytest_args = parser.parse_known_args()
  backend = Path(__file__).resolve().parents[1]
  environment = {
    key: value for key, value in os.environ.items()
    if not key.startswith(("APP_", "DB_", "PAYOS_", "SMTP_", "PG", "RESTORE_PG"))
  }
  environment.update({
    "APP_NAME": "SenBoxChecks", "APP_ENV": "test", "APP_PORT": "8000",
    "APP_DEBUG": "false", "APP_SECRET_KEY": "senbox-test-only-secret-not-for-deployment",
    "APP_RATE_LIMIT_STORAGE_URI": "memory://",
    "DB_TYPE": "postgresql+psycopg", "DB_USER": "test", "DB_PASSWORD": "test-only",
    "DB_HOST": "127.0.0.1", "DB_PORT": "1", "DB_NAME": "senbox_tests",
    "PYTHONPATH": str(backend), "PYTHONDONTWRITEBYTECODE": "1",
  })
  command = [sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", str(backend / "tests")]
  if args.report:
    command.append(f"--junitxml={args.report.resolve()}")
  command.extend(pytest_args)
  # pydantic resolves .env against cwd. A fresh directory excludes deployment keys.
  with tempfile.TemporaryDirectory(prefix="senbox-checks-") as working_directory:
    return subprocess.run(command, cwd=working_directory, env=environment, check=False).returncode


if __name__ == "__main__":
  raise SystemExit(main())
