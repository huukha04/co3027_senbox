# SenBox Windows demo deployment

This guide deploys the current `deploy` branch to Docker Desktop on Windows and exposes it through a Cloudflare Quick Tunnel. It does not require a purchased domain, but the temporary hostname makes this suitable for demos and integration tests only—not reliable production hosting.

The Quick Tunnel hostname changes when the tunnel is recreated. Google OAuth, PayOS webhooks, and the application URLs must all be updated when that happens. Cloudflare does not promise uptime for Quick Tunnels; do not use them for real customer payments or as a permanent service.

## 1. Windows prerequisites

Install:

- Git for Windows.
- Docker Desktop for Windows, using its WSL 2 backend and Linux containers.
- Python 3.12 (the backend Docker image uses Python 3.12).
- Node.js 22 (the frontend Docker image uses Node 22).
- `cloudflared` from Cloudflare's official Windows installation instructions.

Open a new PowerShell window and confirm:

```powershell
git --version
py -3.12 --version
node --version
npm.cmd --version
docker compose version
cloudflared --version
```

Start Docker Desktop and wait for its engine to become ready before continuing. Do not install dependencies or run scripts from an untrusted ZIP.

## 2. Check out and inspect the deployment branch

From PowerShell:

```powershell
Set-Location C:\Users\<your-user>\Downloads\co3027_senbox
git status --short
git fetch origin
git switch deploy
git pull --ff-only origin deploy
git rev-parse --short HEAD
```

Review `git status --short` before changing branches or pulling. Preserve local changes; do not use `git reset --hard`, `git clean`, or overwrite existing configuration to resolve conflicts.

The supplied ZIP's changes have already been applied to the current worktree. Do not apply it a second time. For a future package, first confirm its stated base commit matches the checked-out branch and inspect its file list and hashes. The ZIP helper assumes Python 3.12 or newer; on Windows, CRLF checkout bytes can also differ from Git blob hashes even when the file content is unchanged.

## 3. Run local checks

Create an isolated Python environment outside the repository and install the development dependencies:

```powershell
$venv = Join-Path $env:LOCALAPPDATA 'SenBox\venv312'
py -3.12 -m venv $venv
& "$venv\Scripts\python.exe" -m pip install --upgrade pip
& "$venv\Scripts\python.exe" -m pip install -r backend\requirements-dev.txt
& "$venv\Scripts\python.exe" backend\scripts\run_checks.py --report backend-checks.xml
```

Install and run the frontend checks:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd test
npm.cmd run build
Set-Location ..
```

The ZIP's earlier validation results are not a substitute for running these commands against the current worktree. Do not run test fixtures or payment simulations against a real customer database or a live PayOS account.

## 4. Start a Quick Tunnel and create private settings

In a dedicated PowerShell window, start the tunnel and leave it running:

```powershell
cloudflared tunnel --url http://127.0.0.1:4173
```

Copy the `https://....trycloudflare.com` origin printed by `cloudflared`. The application may return an error until the containers are running.

In a second PowerShell window at the repository root, generate private settings once:

```powershell
& "$venv\Scripts\python.exe" deploy\prepare_production.py --public-url https://<your-hostname>.trycloudflare.com
```

The script refuses to overwrite existing files. It creates `deploy\private\app.env`, `postgres.env`, and `redis.conf`, with fresh application, database, and Redis credentials, and restricts the Windows ACLs. If these files already exist, do not delete or regenerate them: preserve the database credentials and `APP_SECRET_KEY`, then update only the tunnel URLs using the script in section 7.

Add credentials privately to `deploy\private\app.env` as needed; do not put real values in `backend\.env.example`, source code, screenshots, command history, or this guide:

- For customer email OTP, set `APP_EMAIL_OTP_ENABLED=true` and configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_EMAIL`, and `SMTP_PASSWORD`.
- For admin email OTP, set `APP_ADMIN_EMAIL_OTP_ENABLED=true` and `APP_ROOT_ADMIN_OTP_EMAIL`. Configure SMTP first.
- For Google sign-in, set all three `APP_GOOGLE_CLIENT_ID`, `APP_GOOGLE_CLIENT_SECRET`, and `APP_GOOGLE_REDIRECT_URI`. The tunnel script sets the callback URI when both credentials are present.
- For PayOS, set `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, and `PAYOS_CHECKSUM_KEY`. The script sets the return, cancel, and webhook URLs.
- Set `APP_ROOT_ADMIN_PASSWORD` privately if this installation needs to create its initial root administrator.

Keep the generated `DB_*`, `APP_SECRET_KEY`, Redis URI, and PostgreSQL/Redis passwords unchanged. Production Compose loads only `deploy\private\app.env`; it does not inject `backend\.env` into the production container. If you already have provider settings in `backend\.env`, copy only the required values into the private file without printing them or committing either file. Local development continues to use `backend\.env`.

### Google OAuth setup

In Google Cloud Console, create a Web application OAuth client and add this exact authorized redirect URI:

```text
https://<your-hostname>.trycloudflare.com/api/auth/google/callback
```

Do not add a trailing slash. The app uses the server-side authorization-code flow and does not need a Google API key in the frontend. Google requires HTTPS for non-localhost redirects and exact URI matching; acceptance of a shared `trycloudflare.com` hostname is not guaranteed. If Google requires domain ownership or rejects the temporary hostname, do not weaken the OAuth checks. Use a localhost development flow or a stable domain you control.

See [Google OAuth and Email OTP setup](./auth-google-otp.txt) for scopes, OTP behavior, limitations, and local-development settings.

### PayOS and SMTP

Use provider credentials only in the private settings file. Configure the exact PayOS webhook URL shown in section 7 in the merchant console. Do not use a live transaction to test an unverified flow. Quick Tunnels can change hostname and are not an appropriate endpoint for dependable payment processing.

## 5. Validate and start the Compose stack

From the repository root, validate the merged Compose configuration before starting services:

```powershell
docker compose --env-file deploy\private\app.env -f docker-compose.yml -f compose.production.yml config --quiet
```

Start or rebuild the stack:

```powershell
docker compose --env-file deploy\private\app.env -f docker-compose.yml -f compose.production.yml up -d --build
docker compose --env-file deploy\private\app.env -f docker-compose.yml -f compose.production.yml ps
```

The frontend is published to `127.0.0.1:4173`; the backend is published to `127.0.0.1:8001`. PostgreSQL and Redis are not published to Windows host ports and share only the private Compose data network. The frontend Nginx removes the public `/api/` prefix before forwarding to FastAPI. Cloudflare terminates public HTTPS; the tunnel-to-Nginx connection is local HTTP, not end-to-end TLS.

Check service health and logs without printing environment values:

```powershell
docker compose --env-file deploy\private\app.env -f docker-compose.yml -f compose.production.yml ps
docker compose --env-file deploy\private\app.env -f docker-compose.yml -f compose.production.yml logs --tail 100 backend frontend postgres rate-limiter
curl.exe -fsS https://<your-hostname>.trycloudflare.com/api/health
curl.exe -fsS https://<your-hostname>.trycloudflare.com/api/auth/options
```

Confirm the auth options match the features configured. Do not paste raw logs, OTPs, access tokens, guest payment tokens, or provider credentials into an issue or report.

## 6. Google, OTP, and payment smoke checks

Use dedicated test accounts and non-production data:

1. Verify the app loads over HTTPS and `/api/auth/options` reports the expected feature flags.
2. With SMTP configured, register a test customer, verify the emailed OTP, sign in, and test an invalid/replayed code. Do not log or retain the OTP.
3. If Google is enabled, use a Google test user. Confirm consent returns to the application, the confirmation step completes, and cancel/state errors do not authenticate a user.
4. If PayOS is configured, first verify merchant setup, callback URLs, and the provider's permitted test process. Never simulate signed money events against production.
5. Confirm a checkout retry after a lost response reuses the same browser session's idempotency key and does not create another payment/order. A changed payload must not reuse the previous key.

The checkout API requires an `Idempotency-Key` header. The web client generates and retains a random key and payload fingerprint in tab-scoped `sessionStorage` until the request succeeds or the payload changes. Keep the same tab open when recovering a lost response. This does not make Quick Tunnel, SMTP, Google, or provider availability reliable.

## 7. Updating a changed Quick Tunnel hostname

When `cloudflared` prints a new hostname, keep the tunnel running and update the private config:

```powershell
.\deploy\set-quick-tunnel.ps1 -PublicUrl https://<new-hostname>.trycloudflare.com
docker compose --env-file deploy\private\app.env -f docker-compose.yml -f compose.production.yml config --quiet
docker compose --env-file deploy\private\app.env -f docker-compose.yml -f compose.production.yml up -d --build
```

Or use `-Rebuild` on the script to update the URLs and rebuild/restart in one step:

```powershell
.\deploy\set-quick-tunnel.ps1 -PublicUrl https://<new-hostname>.trycloudflare.com -Rebuild
```

If local PowerShell policy blocks this repository script, do not change the machine-wide policy. If your device policy permits a one-process exception, run the reviewed script with `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\deploy\set-quick-tunnel.ps1 -PublicUrl https://<new-hostname>.trycloudflare.com`; otherwise follow your organization's approved script-signing process.

The script updates only origin/callback settings and preserves secret values. After any hostname change, also update the exact Google authorized redirect URI and PayOS webhook URL in their provider consoles. Verify that the new origin is reflected in the app, then test the endpoints again. The old hostname stops working when its tunnel ends.

## 8. PostgreSQL backup and restore verification

The Compose stack keeps PostgreSQL private. Do not publish port 5432 to the internet or expose it on the Windows host to simplify backup. The repository provides `deploy\backup.Dockerfile`, `deploy\backup.env.example`, and `backend\scripts\postgres_backup.py`; the utility creates a custom-format dump and a manifest containing its SHA-256 and per-table row/hash fingerprints.

Before automating backups:

1. Create a private backup settings file and a separate `PGPASSFILE` for a least-privilege read-only backup role. Never use the application password as the backup credential if a separate role is available.
   Start with the template, then edit only the private copy:

   ```powershell
   Copy-Item deploy\backup.env.example deploy\private\backup.env
   New-Item -ItemType Directory -Force backups | Out-Null
   $network = '<compose-project>_data'
   $backupEnv = (Resolve-Path .\deploy\private\backup.env).Path
   $passFile = (Resolve-Path .\deploy\private\source.pgpass).Path
   $backupDir = (Resolve-Path .\backups).Path
   ```

   Replace `$network` with the network selected in the next step. Each passfile uses PostgreSQL's `host:port:database:user:password` format; keep it private and escape special characters as required by the PostgreSQL passfile format.

2. Build the utility image from the repository root:

   ```powershell
   docker build -f deploy\backup.Dockerfile -t senbox-backup:local .
   ```

3. Find the `data` network for this Compose project:

   ```powershell
   docker network ls --filter label=com.docker.compose.network=data
   ```

   Select the network belonging to this stack; its name is normally `<compose-project>_data`.
4. Run `backup` from a one-off container attached to that private network, passing the private backup env file and mounting a restricted backup directory at `/backups`. On Docker Desktop for Windows, do not mount a Windows passfile directly at `PGPASSFILE`: its Unix permissions may be too broad for libpq, which then ignores it. Mount the host file read-only elsewhere, copy it into a private container tmpfs, and set mode `0600`. For example, with `$network`, `$backupEnv`, `$passFile`, and `$backupDir` set to the chosen existing paths:

   ```powershell
   docker run --rm --entrypoint /bin/sh --network $network --env-file $backupEnv `
     --tmpfs /run/secrets:rw,noexec,nosuid,size=64k,mode=700,uid=65532,gid=65532 `
     --mount "type=bind,source=$passFile,target=/tmp/input-source.pgpass,readonly" `
     --mount "type=bind,source=$backupDir,target=/backups" `
     senbox-backup:local -c "cp /tmp/input-source.pgpass /run/secrets/source.pgpass && chmod 600 /run/secrets/source.pgpass && exec python3 /opt/senbox/postgres_backup.py backup --output-dir /backups"
   ```

   `PGHOST` in the backup env file should be `postgres` for this Compose network. The `senbox_backup` role in `backup.env.example` is a placeholder: provision it with only the permissions needed to dump the database before using it. Keep dumps and manifests private and encrypted at rest/off-host; both contain sensitive operational/database information.
5. For `restore-check`, provide a separate, isolated verification PostgreSQL instance reachable from the same maintenance network, with a distinct `RESTORE_PG*` credential and PGPASSFILE. Set `$restorePassFile` to that private passfile, mount it at `/run/secrets/restore.pgpass`, and run:

   ```powershell
   $restorePassFile = (Resolve-Path .\deploy\private\restore.pgpass).Path
   docker run --rm --entrypoint /bin/sh --network $network --env-file $backupEnv `
     --tmpfs /run/secrets:rw,noexec,nosuid,size=64k,mode=700,uid=65532,gid=65532 `
     --mount "type=bind,source=$passFile,target=/tmp/input-source.pgpass,readonly" `
     --mount "type=bind,source=$restorePassFile,target=/tmp/input-restore.pgpass,readonly" `
     --mount "type=bind,source=$backupDir,target=/backups" `
     senbox-backup:local -c "cp /tmp/input-source.pgpass /run/secrets/source.pgpass && chmod 600 /run/secrets/source.pgpass && cp /tmp/input-restore.pgpass /run/secrets/restore.pgpass && chmod 600 /run/secrets/restore.pgpass && exec python3 /opt/senbox/postgres_backup.py restore-check /backups/<archive>.dump --report /backups/<report>.json"
   ```

   The tool verifies the archive checksum, restores into a newly named temporary database, compares table row counts and hashes, then drops only that temporary database. Never point `RESTORE_PGHOST` at production; the restore role must be able to create and drop its verification database.
6. Store the report with restricted access and record the verification date, result, and operator. Exercise actual disaster-recovery procedures in an isolated environment before claiming an RPO/RTO.

The backup scripts have automated tests, but a real backup, isolated restore, and recovery-time measurement have not been performed as part of this source change.

## 9. Stop, update, and data preservation

Stop the stack without removing its persistent database volume:

```powershell
docker compose --env-file deploy\private\app.env -f docker-compose.yml -f compose.production.yml stop
```

Start it again with the `up -d` command above. Do not use `docker compose down -v`, delete `senbox-postgres-data`, regenerate private settings over existing files, or change database credentials on a running installation. Back up and verify recovery before any planned database replacement or destructive maintenance.

## 10. Known limitations and acceptance evidence

- Quick Tunnel hostnames are temporary, have no uptime SLA, and are not a stable production URL. Google verification of a shared temporary domain may be rejected.
- Google OAuth and real SMTP delivery need provider-side setup and live smoke testing. Do not claim either was verified merely because mock tests pass.
- JWT logout is client-side; server-side token revocation is not implemented. Email OTP is not phishing-resistant MFA.
- PayOS production credentials, signed live webhook delivery, and actual money movement were not tested. No automatic refunds are implemented.
- Checkout idempotency protects retries that reuse the same key and payload. PostgreSQL concurrency behavior still needs validation against PostgreSQL, not just SQLite tests.
- No production deployment, real Google sign-in, real email delivery, PayOS transaction, production backup/restore, or disaster-recovery test is claimed by this guide.

For evidence, record test command and timestamp, masked request/response identifiers, relevant state transitions, and backup/restore outcomes. Never include secret values, OTPs, JWTs, guest tokens, full customer contact data, or payment instrument data.
