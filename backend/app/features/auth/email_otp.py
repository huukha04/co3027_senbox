"""Password-bound, single-use email verification; OTPs are never persisted raw."""
import hashlib
import hmac
import secrets
import smtplib
import ssl
import time
from datetime import datetime, timezone
from email.message import EmailMessage
from sqlalchemy import delete, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.core.config import settings
from app.features.auth.advanced_models import EmailChallenge
from app.features.auth.models import User
from app.features.admins.models import Admin
from app.features.admins.repositories import AdminRepository
from app.features.admins.schemas import AdminTokenResponse
from app.features.auth.repositories import AuthRepository
from app.shared.services.password import PasswordService
from app.shared.services.tokens import AccessTokenService
from app.features.auth.schemas import PasswordResetResponse, TokenResponse

TTL = 300
MAX_ATTEMPTS = 5
RESEND_SECONDS = 60


def key_for(value: str) -> str:
  return hashlib.sha256(value.encode()).hexdigest()


def otp_digest(key: str, otp: str) -> str:
  return hmac.new(settings.app.secret_key.get_secret_value().encode(),
                  f"email-otp:{key}:{otp}".encode(), hashlib.sha256).hexdigest()


def credential_fingerprint(password_hash: str) -> str:
  return hmac.new(settings.app.secret_key.get_secret_value().encode(),
                  ("credential:" + password_hash).encode(), hashlib.sha256).hexdigest()


def invalid() -> HTTPException:
  return HTTPException(401, "OTP invalid, expired or already used")


def send_otp(email: str, otp: str) -> None:
  cfg = settings.smtp
  if not cfg.host or not cfg.email or not cfg.password:
    raise HTTPException(503, "Email verification temporarily unavailable")
  msg = EmailMessage()
  msg["Subject"] = "SenBox – mã xác minh / verification code"
  msg["From"] = cfg.email
  msg["To"] = email
  msg.set_content(f"Mã xác minh SenBox: {otp}\nCó hiệu lực tối đa 5 phút. Không chia sẻ mã.\n\nSenBox verification code: {otp}\nValid for up to 5 minutes. Never share this code.")
  try:
    context = ssl.create_default_context()
    if cfg.port == 465:
      with smtplib.SMTP_SSL(cfg.host, cfg.port, timeout=cfg.timeout_seconds, context=context) as server:
        server.login(cfg.email, cfg.password.get_secret_value())
        server.send_message(msg)
    else:
      with smtplib.SMTP(cfg.host, cfg.port, timeout=cfg.timeout_seconds) as server:
        server.ehlo()
        server.starttls(context=context)
        server.ehlo()
        server.login(cfg.email, cfg.password.get_secret_value())
        server.send_message(msg)
  except (OSError, smtplib.SMTPException, ValueError):
    raise HTTPException(503, "Email verification temporarily unavailable") from None


def token_response(user: User) -> TokenResponse:
  svc = AccessTokenService()
  return TokenResponse(access_token=svc.create(user.id, user.email), expires_in=svc.expires_in, user=user)


def admin_email(admin: Admin) -> str:
  email = settings.app.root_admin_otp_email if admin.username == "root" else admin.email
  if not email:
    raise HTTPException(503, "Admin email verification is not configured")
  return str(email).strip().lower()


def issue(
  db: Session,
  email: str,
  password_hash: str,
  purpose: str,
  user_id=None,
  admin_id=None,
  *,
  send_email: bool = True,
):
  # A random bearer challenge is bound to the password-verified user/purpose.
  now = int(time.time())
  challenge = secrets.token_urlsafe(32)
  key = key_for(challenge)
  code = f"{secrets.randbelow(1_000_000):06d}"
  db.execute(delete(EmailChallenge).where(EmailChallenge.expires_at <= now))
  db.add(EmailChallenge(key=key, purpose=purpose, email=email, user_id=user_id, admin_id=admin_id,
                        password_hash=credential_fingerprint(password_hash) if purpose != "register" else password_hash, digest=otp_digest(key, code),
                        expires_at=now + TTL, sent_at=now, attempts=0, used=0))
  db.commit()
  if send_email:
    try:
      send_otp(email, code)
    except HTTPException:
      db.execute(delete(EmailChallenge).where(EmailChallenge.key == key))
      db.commit()
      raise
  return {"otp_required": True, "challenge_id": challenge, "expires_in": max(0, now + TTL - int(time.time())), "resend_after": RESEND_SECONDS}


def verify(
  db: Session,
  challenge: str,
  code: str,
  *,
  admin: bool = False,
  new_password: str | None = None,
) -> TokenResponse | AdminTokenResponse | PasswordResetResponse:
  now = int(time.time())
  key = key_for(challenge)
  row = db.get(EmailChallenge, key)
  if row is None:
    raise invalid()
  if admin:
    purpose_matches = row.purpose == "admin_login" and new_password is None
  elif new_password is not None:
    purpose_matches = row.purpose == "password_reset"
  else:
    purpose_matches = row.purpose in {"register", "login", "otp_login"}
  if not purpose_matches or row.used or row.expires_at <= now or row.attempts >= MAX_ATTEMPTS:
    raise invalid()
  good = hmac.compare_digest(row.digest, otp_digest(key, code))
  # Compare-and-swap prevents concurrent verification/resend or two successes,
  # including when running on SQLite in tests (PostgreSQL in deployment).
  count = db.execute(update(EmailChallenge).where(
    EmailChallenge.key == key, EmailChallenge.used == 0,
    EmailChallenge.expires_at > now, EmailChallenge.attempts == row.attempts,
    EmailChallenge.digest == row.digest,
  ).values(attempts=row.attempts + 1, used=1 if good else 0),
    execution_options={"synchronize_session": False}).rowcount
  if count != 1:
    db.rollback()
    raise invalid()
  if not good:
    db.commit()
    raise invalid()
  repo = AuthRepository(db)
  try:
    if admin:
      account = AdminRepository(db).find_by_id(row.admin_id)
      if account is None or account.active_at is None or admin_email(account) != row.email or not hmac.compare_digest(credential_fingerprint(account.password_hash), row.password_hash):
        raise invalid()
      svc = AccessTokenService()
      response = AdminTokenResponse(access_token=svc.create(account.id, account.username, principal_type="admin"), expires_in=svc.expires_in, admin=account)
      db.execute(delete(EmailChallenge).where(EmailChallenge.key == key))
      db.commit()
      return response
    if row.purpose == "register":
      if repo.find_user_by_email(row.email) is not None:
        raise HTTPException(409, "Email is already registered")
      user = User(email=row.email, password_hash=row.password_hash,
                  active_at=datetime.now(timezone.utc))
      db.add(user)
      db.flush()
    elif row.purpose == "login":
      user = repo.find_user_by_id(row.user_id)
      if user is None or user.active_at is None or user.email != row.email or not hmac.compare_digest(credential_fingerprint(user.password_hash), row.password_hash):
        raise invalid()
    elif row.purpose == "otp_login":
      user = repo.find_user_by_id(row.user_id)
      if user is None or user.active_at is None or user.email != row.email or not hmac.compare_digest(credential_fingerprint(user.password_hash), row.password_hash):
        raise invalid()
    elif row.purpose == "password_reset":
      user = repo.find_user_by_id(row.user_id)
      if user is None or user.active_at is None or user.email != row.email or not hmac.compare_digest(credential_fingerprint(user.password_hash), row.password_hash):
        raise invalid()
      if new_password is None:
        raise invalid()
      user.password_hash = PasswordService().hash(new_password)
      response = PasswordResetResponse(password_reset=True)
      db.execute(delete(EmailChallenge).where(EmailChallenge.key == key))
      db.commit()
      return response
    else:
      raise invalid()
    response = token_response(user)
    db.execute(delete(EmailChallenge).where(EmailChallenge.key == key))
    db.commit()
    return response
  except IntegrityError:
    db.rollback()
    raise HTTPException(409, "Email is already registered") from None
  except HTTPException:
    db.commit()  # consume an otherwise valid code even if the account changed
    raise


def resend(db: Session, challenge: str, *, admin: bool = False):
  now = int(time.time())
  key = key_for(challenge)
  row = db.get(EmailChallenge, key)
  if row is None or (row.purpose == "admin_login") != admin or row.used or row.expires_at <= now or row.attempts >= MAX_ATTEMPTS:
    raise invalid()
  remaining = RESEND_SECONDS - (now - row.sent_at)
  if remaining > 0:
    raise HTTPException(429, "Please wait before requesting another OTP", headers={"Retry-After": str(remaining)})
  code = f"{secrets.randbelow(1_000_000):06d}"
  # Rotate code, not challenge lifetime or remaining attempts.
  old_digest = row.digest
  new_digest = otp_digest(key, code)
  while new_digest == old_digest:
    code = f"{secrets.randbelow(1_000_000):06d}"
    new_digest = otp_digest(key, code)
  email, expires_at = row.email, row.expires_at
  changed = db.execute(update(EmailChallenge).where(
    EmailChallenge.key == key, EmailChallenge.used == 0, EmailChallenge.expires_at > now,
    EmailChallenge.attempts == row.attempts, EmailChallenge.sent_at == row.sent_at,
    EmailChallenge.digest == old_digest,
  ).values(digest=new_digest, sent_at=now), execution_options={"synchronize_session": False}).rowcount
  if changed != 1:
    db.rollback()
    raise invalid()
  db.commit()
  should_send = admin or row.purpose == "register" or row.user_id is not None
  if should_send:
    try:
      send_otp(email, code)
    except HTTPException:
      db.execute(delete(EmailChallenge).where(EmailChallenge.key == key, EmailChallenge.digest == new_digest))
      db.commit()
      raise
  return {"otp_required": True, "challenge_id": challenge, "expires_in": max(0, expires_at - int(time.time())), "resend_after": RESEND_SECONDS}
