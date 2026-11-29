from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.features.auth.dependencies import get_current_user
from app.features.auth.models import User
from app.features.notifications.repositories import NotificationRepository
from app.features.notifications.schemas import (
  NotificationReadAllResponse,
  NotificationReadUpdate,
  NotificationResponse,
)


router = APIRouter()


def get_notification_repository(
  db: Session = Depends(get_db),
) -> NotificationRepository:
  return NotificationRepository(db)


@router.get("", response_model=list[NotificationResponse])
def list_customer_notifications(
  current_user: User = Depends(get_current_user),
  repository: NotificationRepository = Depends(get_notification_repository),
):
  return repository.list_for_user(current_user.id)


@router.patch("/read-all", response_model=NotificationReadAllResponse)
def mark_all_customer_notifications_read(
  current_user: User = Depends(get_current_user),
  repository: NotificationRepository = Depends(get_notification_repository),
):
  return {"updated_count": repository.mark_all_read(current_user.id)}


@router.patch("/{notification_id}", response_model=NotificationResponse)
def update_customer_notification_read_state(
  notification_id: UUID,
  payload: NotificationReadUpdate,
  current_user: User = Depends(get_current_user),
  repository: NotificationRepository = Depends(get_notification_repository),
):
  notification = repository.set_read_state(
    current_user.id,
    notification_id,
    payload.is_read,
  )
  if notification is None:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Notification not found",
    )
  return notification
