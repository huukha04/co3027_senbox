from datetime import date, datetime, time, timedelta, timezone
from typing import Literal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.features.deliveries.repositories import DeliveryRepository
from app.features.grooming_bookings.models import (
  GroomingBooking,
  GroomingBookingDay,
  GroomingBranch,
)
from app.features.inventory.repositories import InventoryRepository
from app.features.orders.models import Order, OrderDetail, payment_orders
from app.features.payments.models import Payment
from app.features.payments.repositories import AdminTransactionRepository
from app.features.subscriptions.models import CustomerSubscription
from app.features.dashboard.schemas import (
  DashboardGroomingSummary,
  DashboardRevenueByTypeDay,
  DashboardRevenueDay,
  DashboardScheduleGap,
)


VIETNAM_TIMEZONE = timezone(timedelta(hours=7))
GROOMING_STATUSES = ("pending", "accepted", "completed", "cancelled")
ACTIVE_GROOMING_STATUSES = ("pending", "accepted")
SCHEDULE_LOOKAHEAD_DAYS = 3


def _utc_datetime(value: datetime) -> datetime:
  if value.tzinfo is None:
    return value.replace(tzinfo=timezone.utc)
  return value.astimezone(timezone.utc)


class AdminDashboardRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def list_grooming_schedule_gaps(self, today: date) -> list[DashboardScheduleGap]:
    """Active branches whose booking days in the next three days are not open yet."""
    branches = list(
      self.db.execute(
        select(GroomingBranch.id, GroomingBranch.name)
        .where(
          GroomingBranch.is_active.is_(True),
          GroomingBranch.deleted_at.is_(None),
        )
        .order_by(GroomingBranch.name.asc()),
      ),
    )
    if not branches:
      return []

    upcoming_dates = [today + timedelta(days=offset) for offset in range(SCHEDULE_LOOKAHEAD_DAYS)]
    open_schedule_days = {
      (branch_id, booking_date)
      for branch_id, booking_date in self.db.execute(
        select(GroomingBookingDay.branch_id, GroomingBookingDay.booking_date).where(
          GroomingBookingDay.branch_id.in_([branch_id for branch_id, _ in branches]),
          GroomingBookingDay.booking_date.between(upcoming_dates[0], upcoming_dates[-1]),
          GroomingBookingDay.is_open.is_(True),
        ),
      )
    }
    gaps: list[DashboardScheduleGap] = []
    for branch_id, branch_name in branches:
      closed_dates = [day for day in upcoming_dates if (branch_id, day) not in open_schedule_days]
      if closed_dates:
        gaps.append(
          DashboardScheduleGap(branch_id=branch_id, branch_name=branch_name, dates=closed_dates),
        )
    return gaps

  def count_grooming_schedule_days_to_open(self, today: date) -> int:
    return sum(len(gap.dates) for gap in self.list_grooming_schedule_gaps(today))

  def get_revenue_by_type(
    self,
    *,
    start_date: date,
    end_date: date,
  ) -> dict[str, object]:
    if end_date < start_date:
      raise ValueError("The end date must be on or after the start date")

    start_utc = datetime.combine(
      start_date,
      time.min,
      tzinfo=VIETNAM_TIMEZONE,
    ).astimezone(timezone.utc)
    end_utc = datetime.combine(
      end_date + timedelta(days=1),
      time.min,
      tzinfo=VIETNAM_TIMEZONE,
    ).astimezone(timezone.utc)
    category_by_item_type = {
      "SUBSCRIPTION": "box_vnd",
      "RETAIL": "retail_vnd",
      "GROOMING": "grooming_vnd",
    }
    revenue_by_day = {
      start_date + timedelta(days=offset): {
        "box_vnd": 0,
        "retail_vnd": 0,
        "grooming_vnd": 0,
      }
      for offset in range((end_date - start_date).days + 1)
    }
    paid_order_lines = self.db.execute(
      select(
        Payment.created_at,
        OrderDetail.item_type,
        OrderDetail.quantity,
        OrderDetail.unit_price_vnd,
        Order.subscription_cycles,
      )
      .join(payment_orders, payment_orders.c.payment_id == Payment.id)
      .join(Order, payment_orders.c.order_id == Order.id)
      .join(OrderDetail, OrderDetail.order_id == Order.id)
      .where(
        Payment.status == "PAID",
        Payment.created_at >= start_utc,
        Payment.created_at < end_utc,
      ),
    )
    for created_at, item_type, quantity, unit_price_vnd, subscription_cycles in paid_order_lines:
      category = category_by_item_type.get(item_type)
      if category is None:
        continue
      local_day = _utc_datetime(created_at).astimezone(VIETNAM_TIMEZONE).date()
      cycles = (
        subscription_cycles or 1
        if item_type == "SUBSCRIPTION"
        else 1
      )
      revenue_by_day[local_day][category] += quantity * unit_price_vnd * cycles

    return {
      "start_date": start_date,
      "end_date": end_date,
      "revenue_chart": [
        DashboardRevenueByTypeDay(date=day, **totals)
        for day, totals in revenue_by_day.items()
      ],
    }

  def get_summary(
    self,
    *,
    revenue_period: Literal["7d", "30d", "90d"] = "7d",
  ) -> dict[str, object]:
    now = datetime.now(VIETNAM_TIMEZONE)
    today = now.date()
    period_days = {"7d": 7, "30d": 30, "90d": 90}[revenue_period]
    bucket_days = 7 if revenue_period == "90d" else 1
    start_of_today = datetime.combine(
      today,
      time.min,
      tzinfo=VIETNAM_TIMEZONE,
    )
    start_of_tomorrow = start_of_today + timedelta(days=1)
    chart_start_day = today - timedelta(days=period_days - 1)
    chart_start = datetime.combine(
      chart_start_day,
      time.min,
      tzinfo=VIETNAM_TIMEZONE,
    ).astimezone(timezone.utc)
    chart_end = start_of_tomorrow.astimezone(timezone.utc)
    failed_payments_start = datetime.combine(
      today - timedelta(days=6),
      time.min,
      tzinfo=VIETNAM_TIMEZONE,
    ).astimezone(timezone.utc)

    revenue_by_day = {
      chart_start_day + timedelta(days=offset): {"amount_vnd": 0, "transactions": 0}
      for offset in range(0, period_days, bucket_days)
    }
    revenue_today = 0
    paid_transactions_today = 0
    paid_payments = self.db.scalars(
      select(Payment).where(
        Payment.status == "PAID",
        Payment.created_at >= chart_start,
        Payment.created_at < chart_end,
      ),
    )
    for payment in paid_payments:
      local_day = _utc_datetime(payment.created_at).astimezone(VIETNAM_TIMEZONE).date()
      if local_day == today:
        revenue_today += payment.amount_vnd
        paid_transactions_today += 1
      day_offset = (local_day - chart_start_day).days
      bucket_start = chart_start_day + timedelta(
        days=(day_offset // bucket_days) * bucket_days,
      )
      revenue_by_day[bucket_start]["amount_vnd"] += payment.amount_vnd
      revenue_by_day[bucket_start]["transactions"] += 1

    start_of_today_utc = start_of_today.astimezone(timezone.utc)
    start_of_tomorrow_utc = start_of_tomorrow.astimezone(timezone.utc)

    def count(query) -> int:
      return self.db.scalar(query) or 0

    orders_today = count(
      select(func.count(Order.id)).where(
        Order.created_at >= start_of_today_utc,
        Order.created_at < start_of_tomorrow_utc,
        Order.order_type != "GROOMING",
        Order.subscription_cycle_number.is_(None),
      ),
    )
    pending_payments = count(
      select(func.count(Payment.id)).where(Payment.status == "PENDING"),
    )
    failed_payments_7d = count(
      select(func.count(Payment.id)).where(
        Payment.status == "FAILED",
        Payment.created_at >= failed_payments_start,
        Payment.created_at < chart_end,
      ),
    )
    active_subscriptions = count(
      select(func.count(CustomerSubscription.id)).where(
        CustomerSubscription.status == "ACTIVE",
      ),
    )

    grooming_counts = {status: 0 for status in GROOMING_STATUSES}
    for booking_status, booking_count in self.db.execute(
      select(GroomingBooking.status, func.count()).group_by(GroomingBooking.status),
    ):
      if booking_status in grooming_counts:
        grooming_counts[booking_status] = booking_count
    today_appointments = count(
      select(func.count(GroomingBooking.id)).where(
        GroomingBooking.booking_date == today,
        GroomingBooking.status.in_(ACTIVE_GROOMING_STATUSES),
      ),
    )
    upcoming_appointments = count(
      select(func.count(GroomingBooking.id)).where(
        GroomingBooking.booking_date.between(today, today + timedelta(days=6)),
        GroomingBooking.status.in_(ACTIVE_GROOMING_STATUSES),
      ),
    )
    grooming = DashboardGroomingSummary(
      total=sum(grooming_counts.values()),
      **grooming_counts,
      appointments_today=today_appointments,
      upcoming_7_days=upcoming_appointments,
    )

    inventory_page = InventoryRepository(self.db).list_inventory(
      limit=1,
      offset=0,
    )
    recent_bookings = list(
      self.db.scalars(
        select(GroomingBooking)
        .order_by(GroomingBooking.created_at.desc(), GroomingBooking.id.desc())
        .limit(5),
      ),
    )
    recent_transactions = AdminTransactionRepository(self.db).list_transactions(
      limit=5,
      offset=0,
    )

    schedule_gaps = self.list_grooming_schedule_gaps(today)

    return {
      "generated_at": now,
      "today": today,
      "revenue_period": revenue_period,
      "revenue_today_vnd": revenue_today,
      "paid_transactions_today": paid_transactions_today,
      "orders_today": orders_today,
      "pending_payments": pending_payments,
      "failed_payments_7d": failed_payments_7d,
      "active_subscriptions": active_subscriptions,
      "grooming_schedule_days_to_open": sum(len(gap.dates) for gap in schedule_gaps),
      "grooming_schedule_gaps": schedule_gaps,
      "revenue_chart": [
        DashboardRevenueDay(
          date=day,
          end_date=min(day + timedelta(days=bucket_days - 1), today),
          amount_vnd=values["amount_vnd"],
          transactions=values["transactions"],
        )
        for day, values in revenue_by_day.items()
      ],
      "deliveries": DeliveryRepository(self.db).get_summary(),
      "inventory": inventory_page["summary"],
      "grooming": grooming,
      "recent_transactions": recent_transactions.items,
      "recent_grooming_bookings": recent_bookings,
    }
