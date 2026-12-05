from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database.mixins import utc_now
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

  def list_services_page(
    self,
    *,
    limit: int,
    offset: int,
  ) -> tuple[list[GroomingService], int]:
    statement = select(GroomingService).where(GroomingService.deleted_at.is_(None))
    total = self.db.scalar(
      select(func.count()).select_from(GroomingService).where(
        GroomingService.deleted_at.is_(None),
      ),
    ) or 0
    items = list(
      self.db.scalars(
        statement.order_by(
          GroomingService.display_order.asc(),
          GroomingService.created_at.asc(),
          GroomingService.id.asc(),
        )
        .offset(offset)
        .limit(limit),
      ),
    )
    return items, total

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

  def delete(self, service_id: UUID, deleted_by: UUID) -> bool:
    service = self.db.scalar(
      select(GroomingService)
      .where(
        GroomingService.id == service_id,
        GroomingService.deleted_at.is_(None),
      )
      .with_for_update(),
    )
    if service is None:
      return False
    service.deleted_at = utc_now()
    service.status = "draft"
    service.updated_by = deleted_by
    self.db.commit()
    return True
