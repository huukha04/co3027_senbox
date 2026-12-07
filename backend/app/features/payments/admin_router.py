from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from typing import Literal
from app.core.database import get_db
from app.features.admins.dependencies import get_current_admin
from app.features.admins.models import Admin
from app.features.payments.repositories import AdminTransactionRepository
from app.features.payments.schemas import (
  AdminTransactionPageResponse,
  AdminTransactionResponse,
)


admin_router = APIRouter()


@admin_router.get("", response_model=AdminTransactionPageResponse)
def list_admin_transactions(
  limit: int = Query(default=20, ge=1, le=100),
  offset: int = Query(default=0, ge=0),
  q: str = Query(default="", max_length=100),
  status_filter: str = Query(
    default="all",
    pattern=r"^(all|PENDING|PAID|FAILED|REVIEW_REQUIRED)$",
  ),
  sort_by: Literal["created_at", "payment_code", "customer", "method", "status", "amount"] = Query(default="created_at"),
  sort_dir: Literal["asc", "desc"] = Query(default="desc"),
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  return AdminTransactionRepository(db).list_transactions(
    limit=limit,
    offset=offset,
    query=q.strip(),
    status_filter=status_filter,
    sort_by=sort_by,
    sort_dir=sort_dir,
  )


@admin_router.get("/{transaction_id}", response_model=AdminTransactionResponse)
def get_admin_transaction(
  transaction_id: UUID,
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  transaction = AdminTransactionRepository(db).get_transaction(transaction_id)
  if transaction is None:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Transaction not found",
    )
  return transaction
