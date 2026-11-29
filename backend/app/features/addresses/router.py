from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.features.addresses.errors import AddressDefaultConflictError
from app.features.addresses.repositories import AddressRepository
from app.features.addresses.schemas import (
  AddressCreateRequest,
  AddressResponse,
  AddressUpdateRequest,
)
from app.features.addresses.usecases import AddressUseCases
from app.features.auth.dependencies import get_current_user
from app.features.auth.models import User


router = APIRouter()


def get_address_usecases(db: Session = Depends(get_db)) -> AddressUseCases:
  return AddressUseCases(AddressRepository(db))


@router.get("", response_model=list[AddressResponse])
def list_addresses(
  current_user: User = Depends(get_current_user),
  usecases: AddressUseCases = Depends(get_address_usecases),
):
  return usecases.list_for_user(current_user.id)


@router.post(
  "",
  response_model=AddressResponse,
  status_code=status.HTTP_201_CREATED,
)
def create_address(
  payload: AddressCreateRequest,
  current_user: User = Depends(get_current_user),
  usecases: AddressUseCases = Depends(get_address_usecases),
):
  try:
    return usecases.create(current_user.id, payload)
  except AddressDefaultConflictError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc


@router.put("/{address_id}", response_model=AddressResponse)
def update_address(
  address_id: UUID,
  payload: AddressUpdateRequest,
  current_user: User = Depends(get_current_user),
  usecases: AddressUseCases = Depends(get_address_usecases),
):
  try:
    saved_address = usecases.update(current_user.id, address_id, payload)
  except AddressDefaultConflictError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  if saved_address is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found")
  return saved_address


@router.patch("/{address_id}/default", response_model=AddressResponse)
def set_default_address(
  address_id: UUID,
  current_user: User = Depends(get_current_user),
  usecases: AddressUseCases = Depends(get_address_usecases),
):
  try:
    saved_address = usecases.set_default(current_user.id, address_id)
  except AddressDefaultConflictError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  if saved_address is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found")
  return saved_address


@router.delete("/{address_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_address(
  address_id: UUID,
  current_user: User = Depends(get_current_user),
  usecases: AddressUseCases = Depends(get_address_usecases),
) -> Response:
  try:
    was_deleted = usecases.delete(current_user.id, address_id)
  except AddressDefaultConflictError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  if not was_deleted:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found")
  return Response(status_code=status.HTTP_204_NO_CONTENT)
