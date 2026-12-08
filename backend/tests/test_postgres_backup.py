import os
from pathlib import Path
from unittest.mock import MagicMock

import psycopg
import pytest

from scripts import postgres_backup


@pytest.fixture
def isolated_pg_environment(monkeypatch):
  for key in list(os.environ):
    if key.startswith(("PG", "RESTORE_PG")):
      monkeypatch.delenv(key)


def test_restore_environment_does_not_inherit_source_settings(
  monkeypatch, isolated_pg_environment,
) -> None:
  monkeypatch.setenv("PGHOST", "source.example")
  monkeypatch.setenv("PGHOSTADDR", "192.0.2.10")
  monkeypatch.setenv("PGUSER", "source_user")
  monkeypatch.setenv("PGPASSWORD", "source-test-password")
  monkeypatch.setenv("PGSERVICE", "source-service")
  monkeypatch.setenv("RESTORE_PGHOST", "verification.example")
  monkeypatch.setenv("RESTORE_PGUSER", "verification_user")

  environment = postgres_backup.restore_environment()

  assert environment["PGHOST"] == "verification.example"
  assert environment["PGUSER"] == "verification_user"
  assert environment["PGDATABASE"] == "postgres"
  assert environment["PGPASSFILE"] == os.devnull
  assert not {"PGPASSWORD", "PGHOSTADDR", "PGSERVICE"}.intersection(environment)
  assert not any(key.startswith("RESTORE_PG") for key in environment)

  monkeypatch.setenv("RESTORE_PGPASSFILE", "/private/verification.pgpass")
  assert postgres_backup.restore_environment()["PGPASSFILE"] == "/private/verification.pgpass"


def test_psycopg_connection_uses_only_target_pg_environment(
  monkeypatch, isolated_pg_environment,
) -> None:
  original = {
    "PGHOST": "source.example",
    "PGHOSTADDR": "192.0.2.10",
    "PGPASSWORD": "source-test-password",
    "PGOPTIONS": "-c search_path=source_schema",
    "PGSERVICE": "source-service",
  }
  for key, value in original.items():
    monkeypatch.setenv(key, value)
  target = {
    "PGHOST": "verification.example",
    "PGUSER": "verification_user",
    "PGDATABASE": "postgres",
    "PGPASSFILE": os.devnull,
  }
  connection = MagicMock()

  def connect(**options):
    actual = {key: value for key, value in os.environ.items() if key.startswith("PG")}
    assert actual == target
    assert options["host"] == target["PGHOST"]
    assert options["passfile"] == os.devnull
    assert options["autocommit"] is True
    return connection

  monkeypatch.setattr(postgres_backup.psycopg, "connect", connect)
  assert postgres_backup.connect_postgres(target, autocommit=True) is connection
  assert {key: value for key, value in os.environ.items() if key.startswith("PG")} == original


def test_connection_failure_restores_the_original_environment(
  monkeypatch, isolated_pg_environment,
) -> None:
  monkeypatch.setenv("PGPASSWORD", "source-test-password")

  def reject_connection(**_options):
    assert "PGPASSWORD" not in os.environ
    raise psycopg.OperationalError("Verification instance unavailable")

  monkeypatch.setattr(postgres_backup.psycopg, "connect", reject_connection)
  with pytest.raises(psycopg.OperationalError):
    postgres_backup.connect_postgres({"PGHOST": "verification.example", "PGUSER": "verify"})
  assert os.environ["PGPASSWORD"] == "source-test-password"
  assert "PGHOST" not in os.environ


@pytest.fixture
def backup_archive(tmp_path, monkeypatch) -> Path:
  archive = tmp_path / "test.dump"
  archive.write_bytes(b"isolated test archive")
  postgres_backup.write_json(archive.with_suffix(".json"), {
    "format_version": 1,
    "archive_sha256": postgres_backup.checksum(archive),
    "database": "source_database",
    "tables": [],
  })
  monkeypatch.setattr(postgres_backup, "restore_environment", lambda: {
    "PGHOST": "verification.example", "PGUSER": "verify", "PGDATABASE": "postgres",
  })
  return archive


def test_database_creation_failure_never_drops_an_existing_database(
  tmp_path, monkeypatch, backup_archive,
) -> None:
  connection = MagicMock()
  connection.__enter__.return_value = connection
  connection.execute.side_effect = psycopg.errors.DuplicateDatabase("Database already exists")
  monkeypatch.setattr(postgres_backup, "connect_postgres", lambda *_args, **_kwargs: connection)
  report = tmp_path / "report.json"

  with pytest.raises(psycopg.errors.DuplicateDatabase):
    postgres_backup.restore_check(backup_archive, report)

  statements = [call.args[0].as_string() for call in connection.execute.call_args_list]
  assert len(statements) == 1
  assert statements[0].startswith('CREATE DATABASE "senbox_restorecheck_')
  assert not report.exists()


def test_restore_failure_removes_only_its_new_database_and_never_reports_success(
  tmp_path, monkeypatch, backup_archive,
) -> None:
  connection = MagicMock()
  connection.__enter__.return_value = connection
  monkeypatch.setattr(postgres_backup, "connect_postgres", lambda *_args, **_kwargs: connection)

  def reject_restore(_command, _environment):
    raise postgres_backup.BackupError("pg_restore failed with exit code 1")

  monkeypatch.setattr(postgres_backup, "run_postgres", reject_restore)
  report = tmp_path / "report.json"
  with pytest.raises(postgres_backup.BackupError, match="pg_restore failed"):
    postgres_backup.restore_check(backup_archive, report)

  statements = [call.args[0].as_string() for call in connection.execute.call_args_list]
  assert len(statements) == 2
  created_name = statements[0].split('"')[1]
  assert created_name.startswith("senbox_restorecheck_")
  assert statements[1] == f'DROP DATABASE "{created_name}" WITH (FORCE)'
  assert not report.exists()


def test_cleanup_failure_does_not_write_a_success_report(
  tmp_path, monkeypatch, backup_archive,
) -> None:
  maintenance = MagicMock()
  maintenance.__enter__.return_value = maintenance
  maintenance.execute.side_effect = [None, psycopg.OperationalError("Cleanup failed")]
  restored = MagicMock()
  restored.__enter__.return_value = restored
  connections = iter([maintenance, restored])
  monkeypatch.setattr(postgres_backup, "connect_postgres", lambda *_args, **_kwargs: next(connections))
  monkeypatch.setattr(postgres_backup, "run_postgres", lambda *_args: "")
  monkeypatch.setattr(postgres_backup, "fingerprints", lambda _connection: [])
  report = tmp_path / "report.json"

  with pytest.raises(psycopg.OperationalError, match="Cleanup failed"):
    postgres_backup.restore_check(backup_archive, report)
  assert not report.exists()
