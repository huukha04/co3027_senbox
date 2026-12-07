from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

from app.features.deliveries.schemas import DeliverySummaryResponse
from app.features.grooming_bookings.schemas import BookingResponse
from app.features.inventory.schemas import InventorySummaryResponse
from app.features.payments.schemas import AdminTransactionResponse


class DashboardRevenueDay(BaseModel):
  date: date
  end_date: date
  amount_vnd: int
  transactions: int


class DashboardRevenueByTypeDay(BaseModel):
  date: date
  box_vnd: int
  retail_vnd: int
  grooming_vnd: int


class AdminDashboardRevenueByTypeResponse(BaseModel):
  start_date: date
  end_date: date
  revenue_chart: list[DashboardRevenueByTypeDay]


class DashboardGroomingSummary(BaseModel):
  total: int
  pending: int
  accepted: int
  completed: int
  cancelled: int
  appointments_today: int
  upcoming_7_days: int


class DashboardScheduleGap(BaseModel):
  branch_id: UUID
  branch_name: str
  dates: list[date]


class AdminDashboardSummaryResponse(BaseModel):
  generated_at: datetime
  today: date
  revenue_period: Literal["7d", "30d", "90d"]
  revenue_today_vnd: int
  paid_transactions_today: int
  orders_today: int
  pending_payments: int
  failed_payments_7d: int
  active_subscriptions: int
  grooming_schedule_days_to_open: int
  grooming_schedule_gaps: list[DashboardScheduleGap]
  revenue_chart: list[DashboardRevenueDay]
  deliveries: DeliverySummaryResponse
  inventory: InventorySummaryResponse
  grooming: DashboardGroomingSummary
  recent_transactions: list[AdminTransactionResponse]
  recent_grooming_bookings: list[BookingResponse]
