from uuid import UUID

from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.sql.elements import ColumnElement

from app.shared.sorting import SortDirection, sort_clauses
from app.features.auth.models import User
from app.features.orders.models import Order
from app.features.payments.models import Payment
from app.features.payments.schemas import (
  AdminTransactionPageResponse,
  AdminTransactionResponse,
)


class AdminTransactionRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  @staticmethod
  def _filters(query: str, status_filter: str) -> list[ColumnElement[bool]]:
    filters: list[ColumnElement[bool]] = []
    if status_filter != "all":
      filters.append(Payment.status == status_filter)
    if query:
      search = f"%{query}%"
      filters.append(
        or_(
          Payment.payment_code.ilike(search),
          User.email.ilike(search),
          cast(Payment.payos_order_code, String).ilike(search),
          Payment.orders.any(Order.order_code.ilike(search)),
          Payment.orders.any(Order.customer_email.ilike(search)),
        ),
      )
    return filters

  def list_transactions(
    self,
    *,
    limit: int,
    offset: int,
    query: str = "",
    status_filter: str = "all",
    sort_by: str = "created_at",
    sort_dir: SortDirection = "desc",
  ) -> AdminTransactionPageResponse:
    sort_columns = {
      "created_at": Payment.created_at,
      "payment_code": Payment.payment_code,
      "customer": User.email,
      "method": Payment.payment_method,
      "status": Payment.status,
      "amount": Payment.amount_vnd,
    }
    filters = self._filters(query, status_filter)
    total = self.db.scalar(
      select(func.count(Payment.id))
      .outerjoin(User, User.id == Payment.customer_id)
      .where(*filters),
    ) or 0
    result = self.db.execute(
      select(Payment, User.email)
      .outerjoin(User, User.id == Payment.customer_id)
      .options(selectinload(Payment.orders), selectinload(Payment.review))
      .where(*filters)
      .order_by(*sort_clauses(
        sort_columns.get(sort_by, Payment.created_at),
        sort_dir,
        Payment.created_at.desc(),
        Payment.id.desc(),
      ))
      .offset(offset)
      .limit(limit),
    ).unique()
    items = [
      AdminTransactionResponse.from_payment(payment, customer_email)
      for payment, customer_email in result
    ]
    return AdminTransactionPageResponse(
      items=items,
      total=total,
      limit=limit,
      offset=offset,
    )

  def get_transaction(self, transaction_id: UUID) -> AdminTransactionResponse | None:
    result = self.db.execute(
      select(Payment, User.email)
      .outerjoin(User, User.id == Payment.customer_id)
      .options(selectinload(Payment.orders), selectinload(Payment.review))
      .where(Payment.id == transaction_id),
    ).unique().one_or_none()
    if result is None:
      return None
    payment, customer_email = result
    return AdminTransactionResponse.from_payment(payment, customer_email)
