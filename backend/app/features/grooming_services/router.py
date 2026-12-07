from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.features.admins.dependencies import get_current_admin
from app.features.admins.models import Admin
from app.features.grooming_services.repositories import GroomingServiceRepository
from app.features.grooming_services.schemas import (
  GroomingServiceCreateRequest,
  GroomingServiceResponse,
  GroomingServiceUpdateRequest,
)
from app.features.grooming_services.usecases import GroomingServiceUseCases
from app.shared.pagination import PageResponse


customer_router = APIRouter()
admin_router = APIRouter()


def get_grooming_service_usecases(
  db: Session = Depends(get_db),
) -> GroomingServiceUseCases:
  return GroomingServiceUseCases(GroomingServiceRepository(db))


@customer_router.get("", response_model=list[GroomingServiceResponse])
def list_customer_services(
  usecases: GroomingServiceUseCases = Depends(get_grooming_service_usecases),
):
  return usecases.list_customer_services()


@admin_router.get("", response_model=list[GroomingServiceResponse])
def list_admin_services(
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingServiceUseCases = Depends(get_grooming_service_usecases),
):
  return usecases.list_admin_services()


@admin_router.get("/page", response_model=PageResponse[GroomingServiceResponse])
def list_admin_services_page(
  limit: int = Query(default=20, ge=1, le=100),
  offset: int = Query(default=0, ge=0),
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingServiceUseCases = Depends(get_grooming_service_usecases),
):
  items, total = usecases.list_admin_services_page(limit=limit, offset=offset)
  return {"items": items, "total": total, "limit": limit, "offset": offset}


@admin_router.post(
  "",
  response_model=GroomingServiceResponse,
  status_code=status.HTTP_201_CREATED,
)
def create_service(
  payload: GroomingServiceCreateRequest,
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingServiceUseCases = Depends(get_grooming_service_usecases),
):
  return usecases.create(payload)


@admin_router.put("/{service_id}", response_model=GroomingServiceResponse)
def update_service(
  service_id: UUID,
  payload: GroomingServiceUpdateRequest,
  current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingServiceUseCases = Depends(get_grooming_service_usecases),
):
  service = usecases.update(service_id, payload, current_admin.id)
  if service is None:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Grooming service not found",
    )
  return service


@admin_router.delete("/{service_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_service(
  service_id: UUID,
  current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingServiceUseCases = Depends(get_grooming_service_usecases),
):
  if not usecases.delete(service_id, current_admin.id):
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Grooming service not found",
    )
  return Response(status_code=status.HTTP_204_NO_CONTENT)
