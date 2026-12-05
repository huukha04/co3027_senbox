from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.database import get_db
from app.features.auth.dependencies import get_current_user
from app.features.auth.models import User
from app.features.pets.models import PetProfile
from app.features.pets.schemas import (
  PetCreateRequest,
  PetResponse,
  PetUpdateRequest,
  RecommendationRequest,
  RecommendationResponse,
)
from app.features.pets.recommendations import build_monthly_box_recommendations
from app.features.products.models import Product

customer_router = APIRouter()
recommendation_router = APIRouter()


@customer_router.get("", response_model=list[PetResponse])
def list_customer_pets(
  current_user: User = Depends(get_current_user),
  db: Session = Depends(get_db),
):
  return list(
    db.scalars(
      select(PetProfile)
      .where(PetProfile.customer_id == current_user.id)
      .order_by(PetProfile.created_at),
    ),
  )


@customer_router.post("", response_model=PetResponse, status_code=status.HTTP_201_CREATED)
def create_customer_pet(
  payload: PetCreateRequest,
  current_user: User = Depends(get_current_user),
  db: Session = Depends(get_db),
):
  pet = PetProfile(customer_id=current_user.id, **payload.model_dump())
  db.add(pet)
  db.commit()
  db.refresh(pet)
  return pet


@customer_router.get("/{pet_id}", response_model=PetResponse)
def get_customer_pet(
  pet_id: UUID,
  current_user: User = Depends(get_current_user),
  db: Session = Depends(get_db),
):
  pet = db.scalar(
    select(PetProfile).where(
      PetProfile.id == pet_id,
      PetProfile.customer_id == current_user.id,
    ),
  )
  if pet is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pet profile not found")
  return pet


@customer_router.patch("/{pet_id}", response_model=PetResponse)
def update_customer_pet(
  pet_id: UUID,
  payload: PetUpdateRequest,
  current_user: User = Depends(get_current_user),
  db: Session = Depends(get_db),
):
  pet = db.scalar(
    select(PetProfile)
    .where(PetProfile.id == pet_id, PetProfile.customer_id == current_user.id)
    .with_for_update(),
  )
  if pet is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pet profile not found")
  for field, value in payload.model_dump().items():
    setattr(pet, field, value)
  db.commit()
  db.refresh(pet)
  return pet


@recommendation_router.post("/box", response_model=RecommendationResponse)
def recommend_box(
  payload: RecommendationRequest,
  db: Session = Depends(get_db),
):
  candidates = _list_recommendation_products(db, payload.species)
  return build_monthly_box_recommendations(
    candidates,
    species=payload.species,
    age_months=payload.age_months,
    weight_kg=payload.weight_kg,
    coat_type=payload.coat_type,
    allergy_tags=payload.allergy_tags,
  )


def _list_recommendation_products(db: Session, species: str) -> list[Product]:
  return list(
    db.scalars(
      select(Product)
      .options(selectinload(Product.category_record))
      .where(
        Product.is_active.is_(True),
        Product.deleted_at.is_(None),
        Product.species.in_((species, "ALL")),
      ),
    ),
  )
