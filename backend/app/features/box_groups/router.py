from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.features.admins.dependencies import get_current_admin
from app.features.admins.models import Admin
from app.features.box_groups.repositories import (
  BoxGroupRepository,
  InvalidBoxGroupCategoryError,
)
from app.features.box_groups.schemas import BoxGroupInput, BoxGroupResponse, BoxGroupSpecies

customer_router = APIRouter()
admin_router = APIRouter()


@customer_router.get("", response_model=list[BoxGroupResponse])
def list_customer_box_groups(
  species: BoxGroupSpecies = Query(),
  db: Session = Depends(get_db),
):
  return BoxGroupRepository(db).list_active(species)


@admin_router.get("", response_model=list[BoxGroupResponse])
def list_admin_box_groups(
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  return BoxGroupRepository(db).list_admin()


@admin_router.post(
  "",
  response_model=BoxGroupResponse,
  status_code=status.HTTP_201_CREATED,
)
def create_box_group(
  payload: BoxGroupInput,
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  try:
    return BoxGroupRepository(db).create(payload)
  except InvalidBoxGroupCategoryError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
      detail=str(exc),
    ) from exc


@admin_router.put("/{group_id}", response_model=BoxGroupResponse)
def update_box_group(
  group_id: UUID,
  payload: BoxGroupInput,
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  try:
    group = BoxGroupRepository(db).update(group_id, payload)
  except InvalidBoxGroupCategoryError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
      detail=str(exc),
    ) from exc
  if group is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Box group not found")
  return group


@admin_router.delete("/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_box_group(
  group_id: UUID,
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  if not BoxGroupRepository(db).delete(group_id):
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Box group not found")
  return Response(status_code=status.HTTP_204_NO_CONTENT)
