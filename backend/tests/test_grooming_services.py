from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.features.admins.dependencies import get_current_admin
from app.features.grooming_services.models import GroomingService
from app.features.grooming_services.router import admin_router
from app.features.grooming_services.schemas import (
  GroomingServiceCreateRequest,
  GroomingServiceUpdateRequest,
)
from app.features.grooming_services.usecases import GroomingServiceUseCases


class FakeGroomingServiceRepository:
  def __init__(self) -> None:
    self.active_only: bool | None = None

  def list_services(self, *, active_only: bool) -> list[GroomingService]:
    self.active_only = active_only
    return []


def test_customer_list_requests_active_services_only() -> None:
  repository = FakeGroomingServiceRepository()

  services = GroomingServiceUseCases(repository).list_customer_services()

  assert services == []
  assert repository.active_only is True


def test_admin_list_includes_draft_services() -> None:
  repository = FakeGroomingServiceRepository()

  services = GroomingServiceUseCases(repository).list_admin_services()

  assert services == []
  assert repository.active_only is False


def test_admin_grooming_routes_require_authenticated_user() -> None:
  assert admin_router.routes
  for route in admin_router.routes:
    assert any(
      dependency.call is get_current_admin
      for dependency in route.dependant.dependencies
    )


def test_service_fields_validate_fixed_price_and_positive_duration() -> None:
  payload = GroomingServiceCreateRequest(
    name="Nail care",
    duration_minutes=30,
    price_vnd=0,
  )

  assert payload.price_vnd == 0

  with pytest.raises(ValidationError):
    GroomingServiceCreateRequest(
      name="Nail care",
      duration_minutes=0,
      price_vnd=100_000,
    )

  with pytest.raises(ValidationError):
    GroomingServiceCreateRequest(
      name="   ",
      duration_minutes=30,
      price_vnd=100_000,
    )


def test_service_update_records_authenticated_admin_id() -> None:
  service = GroomingService(
    id=uuid4(),
    name="Nail care",
    description="",
    duration_minutes=30,
    price_vnd=100_000,
    branch_availability="All branches",
    status="active",
    display_order=0,
  )
  admin_id = uuid4()

  class UpdateRepository(FakeGroomingServiceRepository):
    def find_by_id(self, service_id):
      return service if service_id == service.id else None

    def update(self, record, payload, updated_by):
      record.updated_by = updated_by
      return record

  updated_service = GroomingServiceUseCases(UpdateRepository()).update(
    service.id,
    GroomingServiceUpdateRequest(
      name="Nail care",
      duration_minutes=30,
      price_vnd=100_000,
    ),
    admin_id,
  )

  assert updated_service is not None
  assert updated_service.updated_by == admin_id


def test_updated_by_is_a_nullable_admin_foreign_key() -> None:
  column = GroomingService.__table__.c.updated_by

  assert column.nullable
  assert next(iter(column.foreign_keys)).target_fullname == "admins.id"
