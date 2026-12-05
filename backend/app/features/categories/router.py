from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.features.admins.dependencies import get_current_admin
from app.features.admins.models import Admin
from app.features.categories.repositories import (
  ProductCategoryInUseError,
  ProductCategoryRepository,
)
from app.features.categories.schemas import (
  ProductCategoryInput,
  ProductCategoryResponse,
  ProductCategorySpecies,
)

customer_router = APIRouter()
admin_router = APIRouter()


@customer_router.get("", response_model=list[ProductCategoryResponse])
def list_customer_categories(
  species: ProductCategorySpecies | None = Query(default=None),
  db: Session = Depends(get_db),
):
  return ProductCategoryRepository(db).list_active(species)


@admin_router.get("", response_model=list[ProductCategoryResponse])
def list_admin_categories(
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  return ProductCategoryRepository(db).list_admin()


@admin_router.post(
  "",
  response_model=ProductCategoryResponse,
  status_code=status.HTTP_201_CREATED,
)
def create_category(
  payload: ProductCategoryInput,
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  try:
    return ProductCategoryRepository(db).create(payload)
  except IntegrityError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Could not create product category",
    ) from exc


@admin_router.put("/{category_id}", response_model=ProductCategoryResponse)
def update_category(
  category_id: UUID,
  payload: ProductCategoryInput,
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  repository = ProductCategoryRepository(db)
  try:
    category = repository.update(category_id, payload)
  except ProductCategoryInUseError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  except IntegrityError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Could not update product category",
    ) from exc
  if category is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")
  return category


@admin_router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(
  category_id: UUID,
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  repository = ProductCategoryRepository(db)
  try:
    deleted = repository.delete(category_id)
  except ProductCategoryInUseError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  if not deleted:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")
  return Response(status_code=status.HTTP_204_NO_CONTENT)
