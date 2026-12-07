from uuid import UUID
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.features.admins.dependencies import get_current_admin
from app.features.admins.models import Admin
from app.features.products.repositories import InvalidProductCategoryError
from app.features.products.models import Product
from app.features.products.repositories import ProductRepository
from app.features.products.schemas import (
  ProductCreateRequest,
  ProductFilterOptionsResponse,
  ProductResponse,
  ProductUpdateRequest,
)
from app.shared.pagination import PageResponse

customer_router = APIRouter()
admin_router = APIRouter()


@customer_router.get("", response_model=list[ProductResponse])
def list_products(
  q: str = Query(default="", max_length=100),
  category: list[str] = Query(default_factory=list, max_length=20),
  species: str = Query(default="", pattern=r"^(|DOG|CAT)$"),
  brand: str = Query(default="", max_length=120),
  min_price: int | None = Query(default=None, ge=0, le=2_000_000_000),
  max_price: int | None = Query(default=None, ge=0, le=2_000_000_000),
  in_stock: bool = Query(default=False),
  sort: Literal["name", "price_asc", "price_desc", "newest", "best_selling"] = Query(default="name"),
  limit: int = Query(default=20, ge=1, le=100),
  offset: int = Query(default=0, ge=0),
  db: Session = Depends(get_db),
):
  if min_price is not None and max_price is not None and min_price > max_price:
    raise HTTPException(
      status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
      detail="Minimum price must not exceed maximum price",
    )
  return ProductRepository(db).list_active(
    query=q.strip(),
    categories=[value.strip() for value in category if value.strip()],
    species=species,
    brand=brand.strip(),
    min_price=min_price,
    max_price=max_price,
    in_stock=in_stock,
    sort=sort,
    limit=limit,
    offset=offset,
  )


@customer_router.get("/filters", response_model=ProductFilterOptionsResponse)
def get_product_filters(db: Session = Depends(get_db)):
  return ProductRepository(db).list_filter_options()


@customer_router.get("/{slug}", response_model=ProductResponse)
def get_product(slug: str, db: Session = Depends(get_db)):
  product = ProductRepository(db).find_active_by_slug(slug)
  if product is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
  return product


@admin_router.get("", response_model=list[ProductResponse])
def list_admin_products(
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  return ProductRepository(db).list_all()


@admin_router.get("/page", response_model=PageResponse[ProductResponse])
def list_admin_products_page(
  limit: int = Query(default=20, ge=1, le=100),
  offset: int = Query(default=0, ge=0),
  sort: Literal["newest", "name_asc", "name_desc"] = Query(default="newest"),
  sort_by: Literal["created_at", "name", "category", "price", "stock", "status"] | None = Query(default=None),
  sort_dir: Literal["asc", "desc"] = Query(default="asc"),
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  items, total = ProductRepository(db).list_all_page(
    limit=limit,
    offset=offset,
    sort=sort,
    sort_by=sort_by,
    sort_dir=sort_dir,
  )
  return {"items": items, "total": total, "limit": limit, "offset": offset}


@admin_router.get("/{product_id}", response_model=ProductResponse)
def get_admin_product(
  product_id: UUID,
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  product = ProductRepository(db).find_by_id(product_id)
  if product is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
  return product


@admin_router.post("", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
def create_product(
  payload: ProductCreateRequest,
  current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  try:
    return ProductRepository(db).create(payload, current_admin.id)
  except InvalidProductCategoryError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
      detail=str(exc),
    ) from exc
  except IntegrityError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Product slug is already in use",
    ) from exc


@admin_router.patch("/{product_id}", response_model=ProductResponse)
def update_product(
  product_id: UUID,
  payload: ProductUpdateRequest,
  _admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  try:
    product: Product | None = ProductRepository(db).update(product_id, payload)
  except InvalidProductCategoryError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
      detail=str(exc),
    ) from exc
  except IntegrityError as exc:
    db.rollback()
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Product slug is already in use",
    ) from exc
  if product is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
  return product
