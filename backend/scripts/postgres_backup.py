"""Create PostgreSQL backups and verify them in a new, isolated database."""

import argparse
from collections.abc import Iterator
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from uuid import uuid4

import psycopg
from psycopg import sql


class BackupError(RuntimeError):
  pass


def utc_now() -> str:
  return datetime.now(timezone.utc).isoformat()


def checksum(path: Path) -> str:
  with path.open("rb") as stream:
    return hashlib.file_digest(stream, "sha256").hexdigest()


def run_postgres(command: list[str], environment: dict[str, str]) -> str:
  result = subprocess.run(
    command,
    env=environment,
    check=False,
    capture_output=True,
    text=True,
  )
  if result.returncode:
    raise BackupError(f"{command[0]} failed with exit code {result.returncode}")
  return result.stdout.strip()


def connection_options(environment: dict[str, str]) -> dict[str, str]:
  mapping = {
    "PGHOST": "host", "PGPORT": "port", "PGUSER": "user",
    "PGDATABASE": "dbname", "PGPASSWORD": "password",
    "PGPASSFILE": "passfile", "PGSSLMODE": "sslmode",
    "PGSSLROOTCERT": "sslrootcert", "PGSSLCERT": "sslcert",
    "PGSSLKEY": "sslkey", "PGOPTIONS": "options",
  }
  options = {target: environment[key] for key, target in mapping.items() if environment.get(key)}
  options["connect_timeout"] = "10"
  return options


@contextmanager
def postgres_environment(environment: dict[str, str]) -> Iterator[None]:
  original = {key: value for key, value in os.environ.items() if key.startswith("PG")}
  try:
    for key in original:
      del os.environ[key]
    os.environ.update({key: value for key, value in environment.items() if key.startswith("PG")})
    yield
  finally:
    for key in list(os.environ):
      if key.startswith("PG"):
        del os.environ[key]
    os.environ.update(original)


def connect_postgres(environment: dict[str, str], *, autocommit: bool = False) -> psycopg.Connection:
  # libpq also reads PG* options that were not passed as keyword arguments.
  with postgres_environment(environment):
    return psycopg.connect(**connection_options(environment), autocommit=autocommit)


def fingerprints(connection: psycopg.Connection) -> list[dict[str, object]]:
  tables = connection.execute(
    "SELECT n.nspname, c.relname FROM pg_class c "
    "JOIN pg_namespace n ON n.oid = c.relnamespace "
    "WHERE c.relkind IN ('r', 'p') AND NOT c.relispartition "
    "AND n.nspname <> 'information_schema' AND n.nspname NOT LIKE 'pg_%' "
    "ORDER BY n.nspname, c.relname",
  ).fetchall()
  results = []
  for schema, table in tables:
    digest = hashlib.sha256()
    rows = 0
    query = sql.SQL(
      'COPY (SELECT row_to_json(t)::text FROM {} AS t '
      'ORDER BY row_to_json(t)::text COLLATE "C") TO STDOUT',
    ).format(sql.Identifier(schema, table))
    with connection.cursor().copy(query) as stream:
      for block in stream:
        data = bytes(block)
        digest.update(data)
        rows += data.count(b"\n")
    results.append({"schema": schema, "table": table, "rows": rows, "sha256": digest.hexdigest()})
  return results


def write_json(path: Path, value: dict[str, object]) -> None:
  with path.open("x", encoding="utf-8") as stream:
    json.dump(value, stream, ensure_ascii=False, indent=2)
    stream.write("\n")


def backup(output_dir: Path) -> dict[str, object]:
  environment = os.environ.copy()
  if not environment.get("PGDATABASE"):
    raise BackupError("Set PGDATABASE explicitly before creating a backup")
  output_dir.mkdir(parents=True, exist_ok=True, mode=0o700)
  timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
  name = f"senbox_{timestamp}_{uuid4().hex[:8]}.dump"
  destination = output_dir / name
  manifest_path = destination.with_suffix(".json")
  version = run_postgres(["pg_dump", "--version"], environment)
  with tempfile.TemporaryDirectory(prefix=".senbox-backup-", dir=output_dir) as temporary:
    dump = Path(temporary) / name
    with connect_postgres(environment) as connection:
      connection.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
      connection.execute("SET LOCAL TIME ZONE 'UTC'")
      connection.execute("SET LOCAL DateStyle = 'ISO, YMD'")
      snapshot = connection.execute("SELECT pg_export_snapshot()").fetchone()[0]
      # The manifest and dump must describe the same database snapshot.
      run_postgres([
        "pg_dump", "--format=custom", "--no-owner", "--no-acl",
        f"--snapshot={snapshot}", f"--file={dump}",
      ], environment)
      tables = fingerprints(connection)
      server_version = connection.info.server_version
    manifest = {
      "format_version": 1,
      "created_at": utc_now(),
      "database": environment["PGDATABASE"],
      "pg_dump_version": version,
      "server_version": server_version,
      "archive": name,
      "archive_sha256": checksum(dump),
      "tables": tables,
    }
    pending_manifest = Path(temporary) / manifest_path.name
    write_json(pending_manifest, manifest)
    dump.rename(destination)
    try:
      pending_manifest.rename(manifest_path)
    except OSError:
      destination.unlink()
      raise
  return {"status": "backed_up", "archive": str(destination), "manifest": str(manifest_path)}


def restore_environment() -> dict[str, str]:
  environment = {
    key: value for key, value in os.environ.items()
    if not key.startswith(("PG", "RESTORE_PG"))
  }
  for key, value in os.environ.items():
    if key.startswith("RESTORE_PG"):
      environment[key.removeprefix("RESTORE_")] = value
  if not environment.get("PGHOST") or not environment.get("PGUSER"):
    raise BackupError("Set RESTORE_PGHOST and RESTORE_PGUSER for a separate verification instance")
  if not environment.get("PGDATABASE"):
    environment["PGDATABASE"] = "postgres"
  if not environment.get("PGPASSFILE"):
    environment["PGPASSFILE"] = os.devnull
  return environment


def restore_check(archive: Path, report_path: Path) -> dict[str, object]:
  if report_path.exists():
    raise BackupError("The report path already exists; choose a new path")
  manifest_path = archive.with_suffix(".json")
  manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
  if manifest.get("format_version") != 1:
    raise BackupError("Unsupported backup manifest format")
  if checksum(archive) != manifest["archive_sha256"]:
    raise BackupError("Archive checksum does not match the manifest")
  environment = restore_environment()
  name = f"senbox_restorecheck_{uuid4().hex}"
  started_at = utc_now()
  result = None
  with connect_postgres(environment, autocommit=True) as maintenance:
    maintenance.execute(sql.SQL("CREATE DATABASE {} TEMPLATE template0").format(sql.Identifier(name)))
    try:
      target_environment = {**environment, "PGDATABASE": name}
      run_postgres([
        "pg_restore", "--exit-on-error", "--single-transaction", "--no-owner",
        "--no-acl", f"--dbname={name}", str(archive.resolve()),
      ], target_environment)
      with connect_postgres(target_environment) as restored:
        restored.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        restored.execute("SET LOCAL TIME ZONE 'UTC'")
        restored.execute("SET LOCAL DateStyle = 'ISO, YMD'")
        actual = fingerprints(restored)
      if actual != manifest["tables"]:
        raise BackupError("Restored table counts or content hashes differ from the backup snapshot")
      result = {
        "status": "restore_verified",
        "started_at": started_at,
        "finished_at": utc_now(),
        "archive_sha256": manifest["archive_sha256"],
        "source_database": manifest["database"],
        "verification_database": name,
        "target_host": environment["PGHOST"],
        "table_count": len(actual),
        "total_rows": sum(table["rows"] for table in actual),
        "tables": actual,
      }
    finally:
      # Only this invocation's newly created database is ever removed.
      maintenance.execute(sql.SQL("DROP DATABASE {} WITH (FORCE)").format(sql.Identifier(name)))
  result["verification_database_removed"] = True
  report_path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
  write_json(report_path, result)
  return {"status": "restore_verified", "report": str(report_path), "table_count": result["table_count"]}


def main() -> int:
  os.umask(0o077)
  parser = argparse.ArgumentParser(description=__doc__)
  commands = parser.add_subparsers(dest="command", required=True)
  dump_parser = commands.add_parser("backup", help="Use PG* variables and pg_dump to create a private archive")
  dump_parser.add_argument("--output-dir", type=Path, required=True)
  verify_parser = commands.add_parser("restore-check", help="Use RESTORE_PG* variables to verify a trusted archive")
  verify_parser.add_argument("archive", type=Path)
  verify_parser.add_argument("--report", type=Path, required=True)
  args = parser.parse_args()
  try:
    result = (
      backup(args.output_dir)
      if args.command == "backup"
      else restore_check(args.archive, args.report)
    )
  except (BackupError, OSError, ValueError, KeyError, psycopg.Error) as exc:
    message = str(exc) if isinstance(exc, BackupError) else type(exc).__name__
    print(f"Backup operation failed: {message}", file=sys.stderr)
    return 1
  print(json.dumps(result, ensure_ascii=False))
  return 0


if __name__ == "__main__":
  raise SystemExit(main())
