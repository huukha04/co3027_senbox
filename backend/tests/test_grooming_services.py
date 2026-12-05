from datetime import datetime, timezone
from uuid import uuid4

import pytest
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.features.admins.dependencies import get_current_admin
from app.features.grooming_services.models import GroomingService
from app.features.grooming_services.repositories import GroomingServiceRepository
from app.features.grooming_services.router import admin_router
from app.features.grooming_services.schemas import (
  GroomingServiceCreateRequest,
  GroomingServiceResponse,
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
    image_url="  https://images.example.com/nail-care.jpg  ",
    image_attribution="  Example author · CC0  ",
    image_source_url=" https://commons.wikimedia.org/wiki/File:Nail_care.jpg ",
  )

  assert payload.price_vnd == 0
  assert payload.image_url == "https://images.example.com/nail-care.jpg"
  assert payload.image_attribution == "Example author · CC0"
  assert payload.image_source_url == "https://commons.wikimedia.org/wiki/File:Nail_care.jpg"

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

  with pytest.raises(ValidationError):
    GroomingServiceCreateRequest(
      name="Nail care",
      duration_minutes=30,
      price_vnd=100_000,
      image_url="javascript:alert(1)",
    )

  with pytest.raises(ValidationError):
    GroomingServiceCreateRequest(
      name="Nail care",
      duration_minutes=30,
      price_vnd=100_000,
      image_source_url="javascript:alert(1)",
    )


def test_service_image_metadata_round_trips_through_repository() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  GroomingService.__table__.create(engine)
  try:
    with Session(engine) as db:
      payload = GroomingServiceCreateRequest(
        name="Nail care",
        duration_minutes=15,
        price_vnd=60_000,
        image_url="https://images.example.com/nail-care.jpg",
        image_attribution="Example author - CC0",
        image_source_url="https://commons.wikimedia.org/wiki/File:Nail_care.jpg",
      )

      service = GroomingServiceRepository(db).create(payload)
      response = GroomingServiceResponse.model_validate(service)

      assert response.image_url == payload.image_url
      assert response.image_attribution == payload.image_attribution
      assert response.image_source_url == payload.image_source_url
  finally:
    engine.dispose()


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


def test_delete_service_soft_deletes_and_hides_it_from_admin_list() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  GroomingService.__table__.create(engine)
  try:
    with Session(engine) as db:
      service = GroomingService(
        id=uuid4(),
        name="Nail care",
        description="",
        duration_minutes=15,
        price_vnd=60_000,
        branch_availability="All branches",
        status="active",
        display_order=0,
      )
      db.add(service)
      db.commit()

      deleted = GroomingServiceRepository(db).delete(service.id, uuid4())

      assert deleted is True
      assert service.deleted_at is not None
      assert service.status == "draft"
      assert GroomingServiceRepository(db).list_services(active_only=False) == []
  finally:
    engine.dispose()


def test_updated_by_is_a_nullable_admin_foreign_key() -> None:
  column = GroomingService.__table__.c.updated_by

  assert column.nullable
  assert next(iter(column.foreign_keys)).target_fullname == "admins.id"


def test_admin_service_page_returns_total_and_stable_order() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  GroomingService.__table__.create(engine)
  try:
    with Session(engine) as db:
      db.add_all(
        [
          GroomingService(
            id=uuid4(),
            name=f"Service {index:02}",
            description="",
            duration_minutes=30,
            price_vnd=100_000,
            branch_availability="",
            status="active",
            display_order=index,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
          )
          for index in range(23)
        ],
      )
      db.commit()

      repository = GroomingServiceRepository(db)
      first_page, total = repository.list_services_page(limit=20, offset=0)
      final_page, _ = repository.list_services_page(limit=20, offset=20)

      assert total == 23
      assert len(first_page) == 20
      assert len(final_page) == 3
      assert first_page[0].name == "Service 00"
      assert final_page[-1].name == "Service 22"
  finally:
    engine.dispose()
