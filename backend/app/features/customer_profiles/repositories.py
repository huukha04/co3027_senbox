from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.features.customer_profiles.models import CustomerProfile
from app.features.customer_profiles.schemas import CustomerProfileUpdateRequest


class CustomerProfileRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def find_by_user_id(self, user_id: UUID) -> CustomerProfile | None:
    return self.db.scalar(
      select(CustomerProfile).where(CustomerProfile.user_id == user_id),
    )

  def save(
    self,
    user_id: UUID,
    payload: CustomerProfileUpdateRequest,
  ) -> CustomerProfile:
    profile = self.find_by_user_id(user_id)
    if profile is None:
      profile = CustomerProfile(user_id=user_id, **payload.model_dump())
      self.db.add(profile)
    else:
      profile.full_name = payload.full_name
      profile.phone = payload.phone

    self.db.commit()
    self.db.refresh(profile)
    return profile
