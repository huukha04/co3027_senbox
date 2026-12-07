from datetime import date, datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.features.admins.dependencies import get_current_admin
from app.features.admins.models import Admin
from app.features.dashboard.repositories import AdminDashboardRepository, VIETNAM_TIMEZONE
from app.features.dashboard.schemas import (
  AdminDashboardRevenueByTypeResponse,
  AdminDashboardSummaryResponse,
)


admin_router = APIRouter()


@admin_router.get(
  "/revenue-by-type",
  response_model=AdminDashboardRevenueByTypeResponse,
)
def get_admin_dashboard_revenue_by_type(
  start_date: date | None = Query(default=None),
  end_date: date | None = Query(default=None),
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  today = datetime.now(VIETNAM_TIMEZONE).date()
  resolved_start_date = start_date or today
  resolved_end_date = end_date or today
  if resolved_end_date < resolved_start_date:
    raise HTTPException(
      status_code=422,
      detail="The end date must be on or after the start date",
    )
  return AdminDashboardRepository(db).get_revenue_by_type(
    start_date=resolved_start_date,
    end_date=resolved_end_date,
  )


@admin_router.get("/summary", response_model=AdminDashboardSummaryResponse)
def get_admin_dashboard_summary(
  revenue_period: Literal["7d", "30d", "90d"] = Query(default="7d"),
  _current_admin: Admin = Depends(get_current_admin),
  db: Session = Depends(get_db),
):
  return AdminDashboardRepository(db).get_summary(
    revenue_period=revenue_period,
  )
