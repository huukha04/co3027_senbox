from datetime import date, datetime, time, timedelta, timezone
from uuid import UUID

from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session

from app.shared.sorting import SortDirection, sort_clauses
from app.core.database.mixins import utc_now
from app.features.auth.models import User
from app.features.customer_profiles.models import CustomerProfile
from app.features.grooming_bookings.errors import (
  BookingCapacityError,
  BookingNotFoundError,
  BookingStatusTransitionError,
  BookingUnavailableError,
  BranchNotFoundError,
  CustomerProfileRequiredError,
)
from app.features.grooming_bookings.models import (
  GroomingBooking,
  GroomingBookingDay,
  GroomingBranch,
  GroomingServiceSlot,
)
from app.features.grooming_bookings.schemas import (
  BookingCreateRequest,
  BookingStatus,
  BookingStatusUpdateRequest,
  BookingDayUpdateRequest,
  BranchCreateRequest,
  BranchUpdateRequest,
  ServiceSlotUpdateRequest,
)
from app.features.grooming_services.models import GroomingService
from app.features.notifications.repositories import create_notification


RESERVING_STATUSES = ("pending", "accepted")
ALLOWED_STATUS_TRANSITIONS = {
  "pending": ("accepted", "cancelled"),
  "accepted": ("completed", "cancelled"),
  "completed": (),
  "cancelled": (),
}
DEFAULT_SLOT_TIMES = (
  time(8, 0),
  time(10, 0),
  time(12, 0),
  time(14, 0),
  time(16, 0),
)
DEFAULT_SLOT_CAPACITY = 10
VIETNAM_TIMEZONE = timezone(timedelta(hours=7))


def _vietnam_now() -> datetime:
  return datetime.now(VIETNAM_TIMEZONE)


def _is_slot_not_in_past(
  booking_date: date,
  starts_at: time,
  now: datetime | None = None,
) -> bool:
  current = now or _vietnam_now()
  if booking_date != current.date():
    return booking_date > current.date()
  return starts_at >= current.time().replace(tzinfo=None)


class GroomingBookingRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def list_branches(
    self,
    *,
    active_only: bool,
    limit: int | None = None,
    offset: int = 0,
  ) -> list[GroomingBranch]:
    statement = select(GroomingBranch).where(GroomingBranch.deleted_at.is_(None))
    if active_only:
      statement = statement.where(GroomingBranch.is_active.is_(True))
    statement = statement.order_by(GroomingBranch.name, GroomingBranch.id)
    if limit is not None:
      statement = statement.offset(offset).limit(limit)
    return list(self.db.scalars(statement))

  def count_branches(self, *, active_only: bool = False) -> int:
    statement = select(func.count()).select_from(GroomingBranch).where(
      GroomingBranch.deleted_at.is_(None),
    )
    if active_only:
      statement = statement.where(GroomingBranch.is_active.is_(True))
    return self.db.scalar(statement) or 0

  def create_branch(self, payload: BranchCreateRequest) -> GroomingBranch:
    branch = GroomingBranch(**payload.model_dump())
    self.db.add(branch)
    self.db.commit()
    self.db.refresh(branch)
    return branch

  def update_branch(
    self,
    branch_id: UUID,
    payload: BranchUpdateRequest,
  ) -> GroomingBranch | None:
    branch = self._find_branch(branch_id)
    if branch is None:
      return None
    previous_name = branch.name
    for field, value in payload.model_dump().items():
      setattr(branch, field, value)
    if branch.name != previous_name:
      # Bookings keep a name snapshot for display; keep it in step with a renamed branch.
      self.db.execute(
        update(GroomingBooking)
        .where(GroomingBooking.branch_id == branch.id)
        .values(branch_name=branch.name),
      )
    self.db.commit()
    self.db.refresh(branch)
    return branch

  def delete_branch(self, branch_id: UUID) -> bool:
    branch = self.db.scalar(
      select(GroomingBranch)
      .where(
        GroomingBranch.id == branch_id,
        GroomingBranch.deleted_at.is_(None),
      )
      .with_for_update(),
    )
    if branch is None:
      return False
    branch.deleted_at = utc_now()
    branch.is_active = False
    self.db.commit()
    return True

  def update_day(self, payload: BookingDayUpdateRequest) -> GroomingBookingDay:
    branch = self._find_branch(payload.branch_id)
    if branch is None or not branch.is_active:
      raise BranchNotFoundError("Active grooming branch not found")

    day = self.db.scalar(
      select(GroomingBookingDay)
      .where(
        GroomingBookingDay.branch_id == payload.branch_id,
        GroomingBookingDay.booking_date == payload.booking_date,
      )
      .with_for_update(),
    )
    if day is None:
      day = GroomingBookingDay(
        branch_id=payload.branch_id,
        booking_date=payload.booking_date,
        is_open=payload.is_open,
      )
      self.db.add(day)
      self.db.flush()
    else:
      day.is_open = payload.is_open
    if payload.is_open:
      self._ensure_default_slots(day)
    self.db.commit()
    self.db.refresh(day)
    return day

  def get_admin_schedule(
    self,
    branch_id: UUID,
    booking_date: date,
  ) -> dict[str, object]:
    branch = self._find_branch(branch_id)
    if branch is None:
      raise BranchNotFoundError("Grooming branch not found")

    day = self.db.scalar(
      select(GroomingBookingDay).where(
        GroomingBookingDay.branch_id == branch_id,
        GroomingBookingDay.booking_date == booking_date,
      ),
    )
    if day is None:
      return {
        "branch_id": branch_id,
        "booking_date": booking_date,
        "is_open": False,
        "slots": [],
      }

    booked_counts = (
      select(
        GroomingBooking.slot_id.label("slot_id"),
        func.count(GroomingBooking.id).label("booked_count"),
      )
      .where(GroomingBooking.status.in_(RESERVING_STATUSES))
      .group_by(GroomingBooking.slot_id)
      .subquery()
    )
    rows = self.db.execute(
      select(
        GroomingServiceSlot,
        GroomingService.name,
        func.coalesce(booked_counts.c.booked_count, 0),
      )
      .join(GroomingService, GroomingService.id == GroomingServiceSlot.service_id)
      .outerjoin(booked_counts, booked_counts.c.slot_id == GroomingServiceSlot.id)
      .where(GroomingServiceSlot.booking_day_id == day.id)
      .order_by(GroomingServiceSlot.starts_at, GroomingService.name),
    ).all()
    return {
      "branch_id": branch_id,
      "booking_date": booking_date,
      "is_open": day.is_open,
      "slots": [
        {
          "id": slot.id,
          "service_id": slot.service_id,
          "service_name": service_name,
          "starts_at": slot.starts_at,
          "capacity": slot.capacity,
          "booked_count": booked_count,
          "is_enabled": slot.is_enabled,
        }
        for slot, service_name, booked_count in rows
      ],
    }

  def list_admin_schedule_days(
    self,
    branch_id: UUID,
    start_date: date,
    end_date: date,
  ) -> list[dict[str, object]]:
    rows = self.db.execute(
      select(GroomingBookingDay.booking_date, GroomingBookingDay.is_open)
      .where(
        GroomingBookingDay.branch_id == branch_id,
        GroomingBookingDay.booking_date.between(start_date, end_date),
      )
      .order_by(GroomingBookingDay.booking_date),
    ).all()
    return [
      {"booking_date": booking_date, "is_open": is_open}
      for booking_date, is_open in rows
    ]

  def update_slot(
    self,
    slot_id: UUID,
    payload: ServiceSlotUpdateRequest,
  ) -> GroomingServiceSlot | None:
    slot = self.db.scalar(
      select(GroomingServiceSlot)
      .where(GroomingServiceSlot.id == slot_id)
      .with_for_update(),
    )
    if slot is None:
      return None

    day = self.db.get(GroomingBookingDay, slot.booking_day_id)
    service = self.db.get(GroomingService, slot.service_id)
    booked_count = self._count_reservations(slot.id)
    if payload.capacity < booked_count:
      raise BookingCapacityError(
        "Capacity cannot be lower than the number of pending bookings",
      )
    if payload.is_enabled and (
      day is None
      or not day.is_open
      or service is None
      or service.status != "active"
      or service.deleted_at is not None
    ):
      raise BookingUnavailableError(
        "Open the booking day and activate the service before enabling this slot",
      )
    slot.capacity = payload.capacity
    slot.is_enabled = payload.is_enabled
    self.db.commit()
    self.db.refresh(slot)
    return slot

  def list_available_dates(
    self,
    branch_id: UUID,
    service_id: UUID,
    start_date: date,
    end_date: date,
  ) -> list[date]:
    statement = (
      select(GroomingBookingDay.booking_date)
      .join(
        GroomingServiceSlot,
        GroomingServiceSlot.booking_day_id == GroomingBookingDay.id,
      )
      .join(GroomingBranch, GroomingBranch.id == GroomingBookingDay.branch_id)
      .join(GroomingService, GroomingService.id == GroomingServiceSlot.service_id)
      .where(
        GroomingBookingDay.branch_id == branch_id,
        GroomingBookingDay.booking_date.between(start_date, end_date),
        GroomingBookingDay.is_open.is_(True),
        GroomingBranch.is_active.is_(True),
        GroomingBranch.deleted_at.is_(None),
        GroomingServiceSlot.service_id == service_id,
        GroomingService.status == "active",
        GroomingService.deleted_at.is_(None),
      )
      .distinct()
      .order_by(GroomingBookingDay.booking_date)
    )
    return list(self.db.scalars(statement))

  def list_available_slots(
    self,
    branch_id: UUID,
    service_id: UUID,
    booking_date: date,
  ) -> list[dict[str, object]]:
    booked_counts = self._reservation_counts_query()
    rows = self.db.execute(
      select(
        GroomingServiceSlot,
        func.coalesce(booked_counts.c.booked_count, 0),
      )
      .join(
        GroomingBookingDay,
        GroomingBookingDay.id == GroomingServiceSlot.booking_day_id,
      )
      .join(GroomingBranch, GroomingBranch.id == GroomingBookingDay.branch_id)
      .join(GroomingService, GroomingService.id == GroomingServiceSlot.service_id)
      .outerjoin(booked_counts, booked_counts.c.slot_id == GroomingServiceSlot.id)
      .where(
        GroomingBookingDay.branch_id == branch_id,
        GroomingBookingDay.booking_date == booking_date,
        GroomingBookingDay.is_open.is_(True),
        GroomingBranch.is_active.is_(True),
        GroomingBranch.deleted_at.is_(None),
        GroomingServiceSlot.service_id == service_id,
        GroomingServiceSlot.is_enabled.is_(True),
        GroomingService.status == "active",
        GroomingService.deleted_at.is_(None),
        GroomingServiceSlot.capacity > func.coalesce(booked_counts.c.booked_count, 0),
      )
      .order_by(GroomingServiceSlot.starts_at)
    ).all()
    now = _vietnam_now()
    return [
      {
        "id": slot.id,
        "starts_at": slot.starts_at,
        "capacity": slot.capacity,
        "remaining": slot.capacity - booked_count,
      }
      for slot, booked_count in rows
      if _is_slot_not_in_past(booking_date, slot.starts_at, now)
    ]

  def create_booking(
    self,
    payload: BookingCreateRequest,
    current_user: User | None,
    *,
    commit: bool = True,
  ) -> GroomingBooking:
    slot = self.db.scalar(
      select(GroomingServiceSlot)
      .where(GroomingServiceSlot.id == payload.slot_id)
      .with_for_update(),
    )
    if slot is None or not slot.is_enabled:
      raise BookingUnavailableError("The selected time is no longer available")

    day = self.db.get(GroomingBookingDay, slot.booking_day_id)
    service = self.db.get(GroomingService, slot.service_id)
    branch = None if day is None else self._find_branch(day.branch_id)
    if (
      day is None
      or not day.is_open
      or not _is_slot_not_in_past(day.booking_date, slot.starts_at)
      or branch is None
      or not branch.is_active
      or service is None
      or service.status != "active"
      or service.deleted_at is not None
    ):
      raise BookingUnavailableError("The selected time is no longer available")

    if current_user is None:
      customer_name = (payload.customer_name or "").strip()
      customer_phone = (payload.customer_phone or "").strip()
      customer_email = (payload.customer_email or "").strip() or None
      if not customer_name or not customer_phone:
        raise BookingUnavailableError("Name and phone are required for guest bookings")
      customer_id = None
    else:
      profile = self.db.get(CustomerProfile, current_user.id)
      if profile is None and (not payload.customer_name or not payload.customer_phone):
        raise CustomerProfileRequiredError(
          "Save your name and phone in Account Overview before booking",
        )
      customer_name = profile.full_name if profile else payload.customer_name or ""
      customer_phone = profile.phone if profile else payload.customer_phone or ""
      customer_email = current_user.email if profile else payload.customer_email or current_user.email
      customer_id = current_user.id

    if self._count_reservations(slot.id) >= slot.capacity:
      raise BookingCapacityError("This time is fully booked")

    booking = GroomingBooking(
      slot_id=slot.id,
      customer_id=customer_id,
      branch_id=branch.id,
      service_id=service.id,
      booking_date=day.booking_date,
      starts_at=slot.starts_at,
      branch_name=branch.name,
      service_name=service.name,
      customer_name=customer_name,
      customer_phone=customer_phone,
      customer_email=customer_email,
      price_vnd=service.price_vnd,
      pet_name=payload.pet_name.strip(),
      note=payload.note.strip(),
      status="pending",
    )
    self.db.add(booking)
    if commit:
      self.db.commit()
      self.db.refresh(booking)
    else:
      self.db.flush()
    return booking

  def list_customer_bookings(self, customer_id: UUID) -> list[GroomingBooking]:
    return list(
      self.db.scalars(
        select(GroomingBooking)
        .where(GroomingBooking.customer_id == customer_id)
        .order_by(
          GroomingBooking.booking_date.desc(),
          GroomingBooking.starts_at.desc(),
          GroomingBooking.created_at.desc(),
        ),
      ),
    )

  def list_admin_bookings(self) -> list[GroomingBooking]:
    return list(
      self.db.scalars(
        select(GroomingBooking).order_by(
          GroomingBooking.booking_date.desc(),
          GroomingBooking.starts_at.desc(),
          GroomingBooking.created_at.desc(),
        ),
      ),
    )

  def list_admin_bookings_page(
    self,
    *,
    limit: int,
    offset: int,
    status: str | None = None,
    search: str | None = None,
    sort_by: str = "appointment",
    sort_dir: SortDirection = "desc",
  ) -> dict[str, object]:
    sort_columns = {
      "appointment": (GroomingBooking.booking_date, GroomingBooking.starts_at),
      "customer": GroomingBooking.customer_name,
      "pet": GroomingBooking.pet_name,
      "service": GroomingBooking.service_name,
      "branch": GroomingBooking.branch_name,
      "status": GroomingBooking.status,
      "created_at": GroomingBooking.created_at,
    }
    statement = select(GroomingBooking)
    count_statement = select(func.count()).select_from(GroomingBooking)
    filters = []
    if status is not None:
      filters.append(GroomingBooking.status == status)
    if search and search.strip():
      pattern = f"%{search.strip()}%"
      filters.append(
        or_(
          GroomingBooking.customer_name.ilike(pattern),
          GroomingBooking.customer_phone.ilike(pattern),
          GroomingBooking.customer_email.ilike(pattern),
          GroomingBooking.pet_name.ilike(pattern),
          GroomingBooking.service_name.ilike(pattern),
          GroomingBooking.branch_name.ilike(pattern),
        ),
      )
    if filters:
      statement = statement.where(*filters)
      count_statement = count_statement.where(*filters)
    total = self.db.scalar(count_statement) or 0
    items = list(
      self.db.scalars(
        statement.order_by(*sort_clauses(
          sort_columns.get(sort_by, sort_columns["appointment"]),
          sort_dir,
          GroomingBooking.booking_date.desc(),
          GroomingBooking.starts_at.desc(),
          GroomingBooking.created_at.desc(),
          GroomingBooking.id.desc(),
        ))
        .offset(offset)
        .limit(limit),
      ),
    )
    counts = {
      booking_status: 0
      for booking_status in ("pending", "accepted", "completed", "cancelled")
    }
    for booking_status, count in self.db.execute(
      select(GroomingBooking.status, func.count()).group_by(GroomingBooking.status),
    ):
      if booking_status in counts:
        counts[booking_status] = count
    counts["all"] = sum(counts.values())
    return {
      "items": items,
      "total": total,
      "limit": limit,
      "offset": offset,
      "counts": counts,
    }

  def find_guest_booking(
    self,
    booking_id: UUID,
    customer_phone: str,
  ) -> GroomingBooking | None:
    return self.db.scalar(
      select(GroomingBooking).where(
        GroomingBooking.id == booking_id,
        GroomingBooking.customer_id.is_(None),
        GroomingBooking.customer_phone == customer_phone,
      ),
    )

  def update_booking_status(
    self,
    booking_id: UUID,
    payload: BookingStatusUpdateRequest,
    *,
    customer_id: UUID | None = None,
  ) -> tuple[GroomingBooking | None, bool]:
    statement = select(GroomingBooking).where(GroomingBooking.id == booking_id)
    if customer_id is not None:
      statement = statement.where(GroomingBooking.customer_id == customer_id)
    booking = self.db.scalar(statement.with_for_update())
    if booking is None:
      return None, False
    previous_status = booking.status
    if payload.status == previous_status:
      return booking, False
    if payload.status not in ALLOWED_STATUS_TRANSITIONS.get(previous_status, ()):
      raise BookingStatusTransitionError(
        f"Cannot change booking status from {previous_status} to {payload.status}",
      )
    should_send_cancellation_email = (
      previous_status in RESERVING_STATUSES and payload.status == "cancelled"
    )
    booking.status = payload.status
    if payload.status == "cancelled":
      booking.cancellation_reason = payload.cancellation_reason
    if booking.customer_id is not None and payload.status == "accepted":
      create_notification(
        self.db,
        booking.customer_id,
        "grooming.booking_accepted",
        {
          "booking_id": str(booking.id),
          "service_name": booking.service_name,
          "pet_name": booking.pet_name,
          "booking_date": booking.booking_date.isoformat(),
          "starts_at": booking.starts_at.isoformat(),
          "status": booking.status,
        },
      )
    self.db.commit()
    self.db.refresh(booking)
    return booking, should_send_cancellation_email

  def _find_branch(self, branch_id: UUID) -> GroomingBranch | None:
    return self.db.scalar(
      select(GroomingBranch).where(
        GroomingBranch.id == branch_id,
        GroomingBranch.deleted_at.is_(None),
      ),
    )

  def _ensure_default_slots(self, day: GroomingBookingDay) -> None:
    services = self.db.scalars(
      select(GroomingService).where(
        GroomingService.status == "active",
        GroomingService.deleted_at.is_(None),
      ),
    ).all()
    existing_slots = self.db.execute(
      select(GroomingServiceSlot.service_id, GroomingServiceSlot.starts_at).where(
        GroomingServiceSlot.booking_day_id == day.id,
      ),
    ).all()
    existing = {
      (service_id, starts_at)
      for service_id, starts_at in existing_slots
    }
    for service in services:
      for starts_at in DEFAULT_SLOT_TIMES:
        if (service.id, starts_at) in existing:
          continue
        self.db.add(
          GroomingServiceSlot(
            booking_day_id=day.id,
            service_id=service.id,
            starts_at=starts_at,
            capacity=DEFAULT_SLOT_CAPACITY,
            is_enabled=True,
          ),
        )

  def _count_reservations(self, slot_id: UUID) -> int:
    return self.db.scalar(
      select(func.count(GroomingBooking.id)).where(
        GroomingBooking.slot_id == slot_id,
        GroomingBooking.status.in_(RESERVING_STATUSES),
      ),
    ) or 0

  @staticmethod
  def _reservation_counts_query():
    return (
      select(
        GroomingBooking.slot_id.label("slot_id"),
        func.count(GroomingBooking.id).label("booked_count"),
      )
      .where(GroomingBooking.status.in_(RESERVING_STATUSES))
      .group_by(GroomingBooking.slot_id)
      .subquery()
    )
