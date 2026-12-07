from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class NotificationResponse(BaseModel):
  id: UUID
  type: str
  payload: dict[str, Any]
  is_read: bool
  created_at: datetime

  model_config = {"from_attributes": True}


class NotificationReadUpdate(BaseModel):
  is_read: bool


class NotificationReadAllResponse(BaseModel):
  updated_count: int
