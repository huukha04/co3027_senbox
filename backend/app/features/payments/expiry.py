import logging
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError

from app.core.database import SessionLocal
from app.features.orders.repositories import OrderError, OrderRepository
from app.features.payments.models import OrderPaymentState, Payment


logger = logging.getLogger(__name__)


def process_expired_payment_holds(limit: int = 100) -> int:
  now = datetime.now(timezone.utc)
  with SessionLocal() as db:
    payment_ids = list(db.scalars(
      select(OrderPaymentState.current_payment_id).join(Payment, Payment.id == OrderPaymentState.current_payment_id)
      .where(OrderPaymentState.expires_at <= now, OrderPaymentState.holds_expired_at.is_(None),
             OrderPaymentState.settled_payment_id.is_(None), Payment.status == "PENDING")
      .distinct().order_by(OrderPaymentState.current_payment_id).limit(limit),
    ))
  expired = 0
  for payment_id in payment_ids:
    with SessionLocal() as db:
      try:
        payment = db.get(Payment, payment_id)
        if payment is not None and OrderRepository(db).expire_payment_holds(payment, now=now):
          expired += 1
      except (OrderError, SQLAlchemyError):
        db.rollback()
        logger.error("Could not expire checkout holds for payment %s", payment_id)
  return expired
