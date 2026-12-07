from uuid import UUID

from app.features.grooming_services.models import GroomingService
from app.features.grooming_services.repositories import GroomingServiceRepository
from app.features.grooming_services.schemas import (
  GroomingServiceCreateRequest,
  GroomingServiceUpdateRequest,
)


class GroomingServiceUseCases:
  def __init__(self, repository: GroomingServiceRepository) -> None:
    self.repository = repository

  def list_customer_services(self) -> list[GroomingService]:
    return self.repository.list_services(active_only=True)

  def list_admin_services(self) -> list[GroomingService]:
    return self.repository.list_services(active_only=False)

  def list_admin_services_page(
    self,
    *,
    limit: int,
    offset: int,
  ) -> tuple[list[GroomingService], int]:
    return self.repository.list_services_page(limit=limit, offset=offset)

  def create(self, payload: GroomingServiceCreateRequest) -> GroomingService:
    return self.repository.create(payload)

  def update(
    self,
    service_id: UUID,
    payload: GroomingServiceUpdateRequest,
    updated_by: UUID,
  ) -> GroomingService | None:
    service = self.repository.find_by_id(service_id)
    if service is None:
      return None
    return self.repository.update(service, payload, updated_by)

  def delete(self, service_id: UUID, deleted_by: UUID) -> bool:
    return self.repository.delete(service_id, deleted_by)
