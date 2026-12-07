from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


SubscriptionAction = Literal["skip", "pause", "resume", "cancel"]


class SubscriptionActionRequest(BaseModel):
  action: SubscriptionAction


class SubscriptionRenewRequest(BaseModel):
  cycles: Literal[1, 3, 6, 12] = Field(default=1)


class SubscriptionResponse(BaseModel):
  id: UUID
  pet_id: UUID
  initial_order_id: UUID
  pet_name: str
  frequency_days: int
  status: str
  cycles_purchased: int
  cycles_remaining: int
  cycles_delivered: int
  next_billing_at: datetime
  items: list[dict[str, object]]
  payment_method: str
  created_at: datetime

  model_config = {"from_attributes": True}
