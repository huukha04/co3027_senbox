from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.features.grooming_services.models import GroomingService
from app.features.grooming_services.schemas import (
  GroomingServiceCreateRequest,
  GroomingServiceUpdateRequest,
)


class GroomingServiceRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def list_services(self, *, active_only: bool) -> list[GroomingService]:
    statement = select(GroomingService).where(GroomingService.deleted_at.is_(None))
    if active_only:
      statement = statement.where(GroomingService.status == "active")
    return list(
      self.db.scalars(
        statement.order_by(
          GroomingService.display_order.asc(),
          GroomingService.created_at.asc(),
          GroomingService.id.asc(),
        ),
      ),
    )

  def find_by_id(self, service_id: UUID) -> GroomingService | None:
    return self.db.scalar(
      select(GroomingService).where(
        GroomingService.id == service_id,
        GroomingService.deleted_at.is_(None),
      ),
    )

  def create(self, payload: GroomingServiceCreateRequest) -> GroomingService:
    service = GroomingService(**payload.model_dump())
    self.db.add(service)
    self.db.commit()
    self.db.refresh(service)
    return service

  def update(
    self,
    service: GroomingService,
    payload: GroomingServiceUpdateRequest,
    updated_by: UUID,
  ) -> GroomingService:
    for field, value in payload.model_dump().items():
      setattr(service, field, value)
    service.updated_by = updated_by
    self.db.commit()
    self.db.refresh(service)
    return service
