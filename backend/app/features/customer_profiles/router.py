from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.features.auth.dependencies import get_current_user
from app.features.auth.models import User
from app.features.customer_profiles.repositories import CustomerProfileRepository
from app.features.customer_profiles.schemas import (
  CustomerProfileResponse,
  CustomerProfileUpdateRequest,
)


router = APIRouter()


def get_customer_profile_repository(
  db: Session = Depends(get_db),
) -> CustomerProfileRepository:
  return CustomerProfileRepository(db)


@router.get("", response_model=CustomerProfileResponse | None)
def get_customer_profile(
  current_user: User = Depends(get_current_user),
  repository: CustomerProfileRepository = Depends(get_customer_profile_repository),
):
  return repository.find_by_user_id(current_user.id)


@router.put("", response_model=CustomerProfileResponse)
def save_customer_profile(
  payload: CustomerProfileUpdateRequest,
  current_user: User = Depends(get_current_user),
  repository: CustomerProfileRepository = Depends(get_customer_profile_repository),
):
  return repository.save(current_user.id, payload)
