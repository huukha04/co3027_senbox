from datetime import datetime, timezone
from uuid import uuid4

import pytest

from app.features.auth.models import User
from app.features.auth.router import get_session_status, router as auth_router
from app.features.auth.usecases import AuthUseCases
from app.features.admins.router import (
  auth_router as admin_auth_router,
  management_router as admins_router,
)
from app.features.admins.dependencies import get_current_root_admin
from app.features.addresses.router import router as addresses_router
from app.router import router


class FakeAuthRepository:
  def __init__(self) -> None:
    self.user: User | None = None

  def find_user_by_email(self, email: str) -> User | None:
    if self.user and self.user.email == email.strip().lower():
      return self.user
    return None

  def create_user(self, email: str, password_hash: str) -> User:
    self.user = User(
      id=uuid4(),
      email=email,
      password_hash=password_hash,
      active_at=datetime.now(timezone.utc),
    )
    return self.user


def test_register_normalizes_email_and_sets_active_at() -> None:
  repository = FakeAuthRepository()
  usecases = AuthUseCases(repository)

  user = usecases.register(" User@Example.com ", "strong-password")

  assert user.email == "user@example.com"
  assert user.active_at is not None
  assert user.password_hash != "strong-password"


def test_register_rejects_duplicate_email() -> None:
  repository = FakeAuthRepository()
  usecases = AuthUseCases(repository)
  usecases.register("user@example.com", "strong-password")

  with pytest.raises(ValueError, match="already registered"):
    usecases.register("USER@example.com", "another-password")


def test_login_returns_access_token_for_registered_user() -> None:
  repository = FakeAuthRepository()
  usecases = AuthUseCases(repository)
  user = usecases.register("user@example.com", "strong-password")

  logged_in_user, access_token = usecases.login(
    user.email,
    "strong-password",
  )

  assert logged_in_user.id == user.id
  assert usecases.access_tokens.decode(access_token) == user.id


def test_auth_routers_expose_login_and_root_admin_creation_routes() -> None:
  assert {route.path for route in auth_router.routes} == {
    "/register",
    "/login",
    "/session", "/options", "/otp/login/request", "/otp/verify", "/otp/resend",
    "/password-reset/request", "/password-reset/verify",
    "/google/start", "/google/callback", "/google/redeem",
  }
  assert {route.path for route in admin_auth_router.routes} == {"/login", "/otp/verify", "/otp/resend"}
  assert {route.path for route in admins_router.routes} == {""}
  assert {
    tuple(sorted(route.methods))
    for route in admins_router.routes
  } == {("GET",), ("POST",)}
  assert any(
    dependency.call is get_current_root_admin
    for dependency in admins_router.routes[0].dependant.dependencies
  )

  assert {route.path for route in addresses_router.routes} == {
    "",
    "/{address_id}",
    "/{address_id}/default",
  }
  assert len(router.routes) == 25


def test_session_status_reports_authentication_and_user() -> None:
  user = User(
    id=uuid4(),
    email="user@example.com",
    password_hash="hashed-password",
    active_at=datetime.now(timezone.utc),
  )

  authenticated = get_session_status(user)
  unauthenticated = get_session_status(None)

  assert authenticated.authenticated is True
  assert authenticated.user is not None
  assert authenticated.user.id == user.id
  assert unauthenticated.authenticated is False
  assert unauthenticated.user is None
