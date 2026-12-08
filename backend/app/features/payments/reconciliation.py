"""Bounded, resumable PayOS reconciliation; no new payment attempts are created."""
import logging
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import BackgroundTasks, HTTPException
from sqlalchemy import and_, or_, select
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings
from app.core.database import SessionLocal
from app.features.orders.repositories import OrderRepository
from app.features.orders.router import refresh_saved_payment
from app.features.payments.models import Payment

logger = logging.getLogger(__name__)


def reconcile_payment_batch(cursor: UUID | None = None, *, limit: int = 10) -> tuple[UUID | None, BackgroundTasks]:
  """Rotate through pending and recently failed attempts (7 days).

  The expiry worker remains responsible for releasing holds. The existing
  locked transitions decide PAID, FAILED or REVIEW_REQUIRED; a provider
  outage never proves that payment failed. Old failed attempts remain
  eligible for webhook/manual review. A cursor avoids starving later rows.
  """
  tasks = BackgroundTasks()
  if not settings.app.payment_reconciliation_enabled or not all(
    value is not None and value.get_secret_value().strip()
    for value in (settings.payos.client_id, settings.payos.api_key, settings.payos.checksum_key)
  ):
    return None, tasks
  cutoff = datetime.now(timezone.utc) - timedelta(days=7)
  query = select(Payment.id).where(
    Payment.payment_method == "PAYOS", Payment.payos_order_code.is_not(None),
    or_(Payment.status == "PENDING", and_(Payment.status == "FAILED", Payment.updated_at >= cutoff)),
  ).order_by(Payment.id).limit(max(1, min(limit, 100)))
  if cursor is not None:
    query = query.where(Payment.id > cursor)
  with SessionLocal() as db:
    ids = list(db.scalars(query))
  if not ids:
    return None, tasks
  for payment_id in ids:
    # Independent transaction per attempt; provider errors must not abort the batch.
    with SessionLocal() as db:
      try:
        payment = db.get(Payment, payment_id)
        if payment is None or payment.status not in {"PENDING", "FAILED"}:
          continue
        refresh_saved_payment(payment, OrderRepository(db), tasks, db)
        db.commit()
      except (HTTPException, SQLAlchemyError) as exc:
        db.rollback()
        logger.warning("Payment reconciliation deferred for %s (%s)", payment_id, getattr(exc, "status_code", type(exc).__name__))
  return ids[-1], tasks
