from typing import Any
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.features.notifications.models import Notification

LEGACY_GROOMING_NOTIFICATION_TYPES = (
  "grooming.booking_created",
  "grooming.booking_status_changed",
  "grooming.booking_confirmed",
)


def create_notification(
  db: Session,
  user_id: UUID,
  notification_type: str,
  payload: dict[str, Any],
) -> Notification:
  notification = Notification(
    user_id=user_id,
    type=notification_type,
    payload=payload,
  )
  db.add(notification)
  return notification


class NotificationRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def list_for_user(self, user_id: UUID) -> list[Notification]:
    return list(
      self.db.scalars(
        select(Notification)
        .where(
          Notification.user_id == user_id,
          Notification.type.notin_(LEGACY_GROOMING_NOTIFICATION_TYPES),
        )
        .order_by(Notification.created_at.desc()),
      ),
    )

  def set_read_state(
    self,
    user_id: UUID,
    notification_id: UUID,
    is_read: bool,
  ) -> Notification | None:
    notification = self.db.scalar(
      select(Notification).where(
        Notification.id == notification_id,
        Notification.user_id == user_id,
        Notification.type.notin_(LEGACY_GROOMING_NOTIFICATION_TYPES),
      ),
    )
    if notification is None:
      return None

    notification.is_read = is_read
    self.db.commit()
    self.db.refresh(notification)
    return notification

  def mark_all_read(self, user_id: UUID) -> int:
    result = self.db.execute(
      update(Notification)
      .where(
        Notification.user_id == user_id,
        Notification.is_read.is_(False),
        Notification.type.notin_(LEGACY_GROOMING_NOTIFICATION_TYPES),
      )
      .values(is_read=True),
    )
    self.db.commit()
    return result.rowcount or 0
