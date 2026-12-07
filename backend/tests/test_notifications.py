from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.database import Base
from app.features.auth.models import User
from app.features.notifications.repositories import (
  NotificationRepository,
  create_notification,
)


def test_generic_notifications_are_user_scoped_and_readable() -> None:
  engine = create_engine("sqlite+pysqlite:///:memory:")
  Base.metadata.create_all(engine)
  try:
    with Session(engine) as db:
      customer = User(
        id=uuid4(),
        email="customer@example.com",
        password_hash="hash",
        active_at=datetime.now(timezone.utc),
      )
      other_customer = User(
        id=uuid4(),
        email="other@example.com",
        password_hash="hash",
        active_at=datetime.now(timezone.utc),
      )
      db.add_all([customer, other_customer])
      db.commit()

      first = create_notification(
        db,
        customer.id,
        "orders.shipped",
        {"order_id": "order-1", "message": "Your order shipped"},
      )
      legacy_confirmed = create_notification(
        db,
        customer.id,
        "grooming.booking_confirmed",
        {"booking_id": "booking-1"},
      )
      second = create_notification(
        db,
        customer.id,
        "orders.delivered",
        {"order_id": "order-2"},
      )
      legacy_pending = create_notification(
        db,
        customer.id,
        "grooming.booking_created",
        {"booking_id": "pending-booking"},
      )
      db.commit()
      db.refresh(first)
      db.refresh(legacy_pending)

      repository = NotificationRepository(db)
      notifications = repository.list_for_user(customer.id)
      assert len(notifications) == 2
      notifications_by_type = {item.type: item for item in notifications}
      assert set(notifications_by_type) == {"orders.shipped", "orders.delivered"}
      order_notification = notifications_by_type["orders.shipped"]
      assert order_notification.payload == {
        "order_id": "order-1",
        "message": "Your order shipped",
      }
      assert order_notification.is_read is False

      assert repository.set_read_state(other_customer.id, first.id, True) is None
      assert repository.set_read_state(customer.id, first.id, True) is not None
      assert repository.set_read_state(customer.id, legacy_pending.id, True) is None
      assert repository.set_read_state(customer.id, legacy_confirmed.id, True) is None
      assert repository.mark_all_read(customer.id) == 1
      assert all(item.is_read for item in repository.list_for_user(customer.id))
  finally:
    Base.metadata.drop_all(engine)
    engine.dispose()
