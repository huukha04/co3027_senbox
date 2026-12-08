from fastapi import (
  APIRouter,
  Depends,
  HTTPException,
  Request,
  status,
)
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.features.auth.repositories import AuthRepository
from app.features.auth.dependencies import get_optional_current_user
from app.features.auth.models import User
from app.features.auth import email_otp, google_oauth
from app.features.auth.usecases import AuthUseCases
from app.features.auth.schemas import (
  AuthSessionResponse,
  EmailOTPRequest,
  LoginRequest,
  PasswordResetResponse,
  PasswordResetVerifyRequest,
  RegisterRequest,
  TokenResponse,
  UserResponse,
  OTPChallengeResponse, OTPResendRequest, OTPVerifyRequest,
)


router = APIRouter()


def get_auth_usecases(db: Session = Depends(get_db)) -> AuthUseCases:
  return AuthUseCases(AuthRepository(db))


def issue_customer_challenge(db: Session, email: str, purpose: str):
  normalized_email = email.strip().lower()
  user = AuthRepository(db).find_user_by_email(normalized_email)
  if user is not None and user.active_at is not None:
    return email_otp.issue(db, user.email, user.password_hash, purpose, user.id)
  return email_otp.issue(db, normalized_email, "unavailable", purpose, send_email=False)


@router.get("/session", response_model=AuthSessionResponse)
def get_session_status(
  current_user: User | None = Depends(get_optional_current_user),
):
  return AuthSessionResponse(
    authenticated=current_user is not None,
    user=current_user,
  )


@router.post(
  "/register",
  response_model=UserResponse | OTPChallengeResponse,
  status_code=status.HTTP_201_CREATED,
)
def register(
  payload: RegisterRequest,
  usecases: AuthUseCases = Depends(get_auth_usecases),
):
  try:
    if settings.app.email_otp_enabled:
      email = payload.email.strip().lower()
      if usecases.repository.find_user_by_email(email) is not None:
        raise ValueError("Email is already registered")
      return email_otp.issue(usecases.repository.db, email, usecases.passwords.hash(payload.password), "register")
    return usecases.register(payload.email, payload.password)
  except ValueError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  except IntegrityError:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Email is already registered",
    ) from None


@router.post("/login", response_model=TokenResponse | OTPChallengeResponse)
def login(
  payload: LoginRequest,
  usecases: AuthUseCases = Depends(get_auth_usecases),
):
  try:
    if settings.app.email_otp_enabled:
      user = usecases.verify_credentials(payload.email, payload.password)
      return email_otp.issue(usecases.repository.db, user.email, user.password_hash, "login", user.id)
    user, access_token = usecases.login(payload.email, payload.password)
  except ValueError as exc:
    raise HTTPException(
      status_code=status.HTTP_401_UNAUTHORIZED,
      detail=str(exc),
      headers={"WWW-Authenticate": "Bearer"},
    ) from exc

  return TokenResponse(
    access_token=access_token,
    expires_in=settings.app.access_token_expire_minutes * 60,
    user=user,
  )


@router.get("/options")
def auth_options():
  return {"email_otp_enabled": settings.app.email_otp_enabled, "google_enabled": google_oauth.enabled()}


@router.post("/otp/login/request", response_model=OTPChallengeResponse)
def request_passwordless_login(payload: EmailOTPRequest, db: Session = Depends(get_db)):
  if not settings.app.email_otp_enabled:
    raise HTTPException(503, "Email verification is not enabled")
  return issue_customer_challenge(db, str(payload.email), "otp_login")


@router.post("/otp/verify", response_model=TokenResponse)
def verify_email_otp(payload: OTPVerifyRequest, db: Session = Depends(get_db)):
  if not settings.app.email_otp_enabled:
    raise HTTPException(503, "Email verification is not enabled")
  return email_otp.verify(db, payload.challenge_id, payload.code)


@router.post("/otp/resend", response_model=OTPChallengeResponse)
def resend_email_otp(payload: OTPResendRequest, db: Session = Depends(get_db)):
  if not settings.app.email_otp_enabled:
    raise HTTPException(503, "Email verification is not enabled")
  return email_otp.resend(db, payload.challenge_id)


@router.post("/password-reset/request", response_model=OTPChallengeResponse)
def request_password_reset(payload: EmailOTPRequest, db: Session = Depends(get_db)):
  if not settings.app.email_otp_enabled:
    raise HTTPException(503, "Email verification is not enabled")
  return issue_customer_challenge(db, str(payload.email), "password_reset")


@router.post("/password-reset/verify", response_model=PasswordResetResponse)
def verify_password_reset(payload: PasswordResetVerifyRequest, db: Session = Depends(get_db)):
  if not settings.app.email_otp_enabled:
    raise HTTPException(503, "Email verification is not enabled")
  return email_otp.verify(
    db,
    payload.challenge_id,
    payload.code,
    new_password=payload.new_password,
  )


@router.post("/google/start")
def start_google(request: Request, db: Session = Depends(get_db)):
  return google_oauth.start(db, request)


@router.get("/google/callback")
def google_callback(request: Request, state: str | None = None, code: str | None = None,
                    error: str | None = None, db: Session = Depends(get_db)):
  return google_oauth.callback(db, request, state, code, error)


@router.post("/google/redeem")
def redeem_google(request: Request, db: Session = Depends(get_db)):
  return google_oauth.redeem(db, request)
