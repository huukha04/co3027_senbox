import logging
from datetime import date
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from typing import Literal
from app.core.database import get_db
from app.core.config import settings
from app.features.admins.dependencies import get_current_admin
from app.features.admins.models import Admin
from app.features.auth.dependencies import get_current_user, get_optional_current_user
from app.features.auth.models import User
from app.features.grooming_bookings.errors import (
  BookingCapacityError,
  BookingStatusTransitionError,
  BookingUnavailableError,
  BranchNotFoundError,
  CustomerProfileRequiredError,
)
from app.features.grooming_bookings.email_service import (
  send_grooming_booking_email,
)
from app.features.grooming_bookings.models import GroomingBooking
from app.features.grooming_bookings.repositories import GroomingBookingRepository
from app.features.grooming_bookings.schemas import (
  AdminBookingPageResponse,
  AdminBookingStatusUpdateRequest,
  AdminScheduleResponse,
  AdminScheduleDayResponse,
  AvailableDateResponse,
  AvailableSlotResponse,
  BookingCreateRequest,
  BookingDayUpdateRequest,
  BookingResponse,
  BranchCreateRequest,
  BranchResponse,
  BranchUpdateRequest,
  GuestBookingLookupRequest,
  ServiceSlotUpdateRequest,
)
from app.features.grooming_bookings.usecases import GroomingBookingUseCases
from app.shared.pagination import PageResponse


customer_router = APIRouter()
admin_router = APIRouter()
logger = logging.getLogger(__name__)


def get_grooming_booking_usecases(
  db: Session = Depends(get_db),
) -> GroomingBookingUseCases:
  return GroomingBookingUseCases(GroomingBookingRepository(db))


def _schedule_cancellation_email(
  background_tasks: BackgroundTasks,
  booking: GroomingBooking,
) -> None:
  if booking.customer_email:
    background_tasks.add_task(
      send_grooming_booking_email,
      booking.customer_email,
      booking.customer_name,
      booking.pet_name,
      booking.service_name,
      booking.branch_name,
      booking.booking_date,
      booking.starts_at,
      "cancelled",
      settings.smtp,
      cancellation_reason=booking.cancellation_reason,
    )
  else:
    logger.warning(
      "Skipping grooming booking cancellation email for booking %s: customer email is missing",
      booking.id,
    )


@customer_router.get("/branches", response_model=list[BranchResponse])
def list_customer_branches(
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  return usecases.list_customer_branches()


@customer_router.get("/availability/dates", response_model=list[AvailableDateResponse])
def list_available_dates(
  branch_id: UUID,
  service_id: UUID,
  start_date: date,
  end_date: date,
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  if end_date < start_date:
    raise HTTPException(
      status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
      detail="end_date must not be before start_date",
    )
  return [
    {"booking_date": booking_date}
    for booking_date in usecases.list_available_dates(
      branch_id,
      service_id,
      start_date,
      end_date,
    )
  ]


@customer_router.get("/availability/slots", response_model=list[AvailableSlotResponse])
def list_available_slots(
  branch_id: UUID,
  service_id: UUID,
  booking_date: date,
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  return usecases.list_available_slots(branch_id, service_id, booking_date)


@customer_router.post(
  "/bookings",
  response_model=BookingResponse,
  status_code=status.HTTP_201_CREATED,
)
def create_booking(
  payload: BookingCreateRequest,
  background_tasks: BackgroundTasks,
  current_user: User | None = Depends(get_optional_current_user),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  try:
    booking = usecases.create_booking(payload, current_user)
  except CustomerProfileRequiredError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  except (BookingCapacityError, BookingUnavailableError) as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  if booking.customer_email:
    background_tasks.add_task(
      send_grooming_booking_email,
      booking.customer_email,
      booking.customer_name,
      booking.pet_name,
      booking.service_name,
      booking.branch_name,
      booking.booking_date,
      booking.starts_at,
      "booking_received",
      settings.smtp,
    )
  else:
    logger.warning(
      "Skipping grooming booking receipt email for booking %s: customer email is missing",
      booking.id,
    )
  return booking


@customer_router.get("/bookings", response_model=list[BookingResponse])
def list_customer_bookings(
  current_user: User = Depends(get_current_user),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  return usecases.list_customer_bookings(current_user.id)


@customer_router.patch(
  "/bookings/{booking_id}/cancel",
  response_model=BookingResponse,
)
def cancel_customer_booking(
  booking_id: UUID,
  background_tasks: BackgroundTasks,
  current_user: User = Depends(get_current_user),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  try:
    booking, should_send_email = usecases.cancel_customer_booking(
      booking_id,
      current_user.id,
    )
  except BookingStatusTransitionError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  if booking is None:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Grooming booking not found",
    )
  if should_send_email:
    _schedule_cancellation_email(background_tasks, booking)
  return booking


@customer_router.post("/bookings/guest-lookup", response_model=BookingResponse)
def lookup_guest_booking(
  payload: GuestBookingLookupRequest,
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  booking = usecases.find_guest_booking(payload.booking_id, payload.customer_phone)
  if booking is None:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Booking not found",
    )
  return booking


@admin_router.get("/branches", response_model=list[BranchResponse])
def list_admin_branches(
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  return usecases.list_admin_branches()


@admin_router.get(
  "/branches/page",
  response_model=PageResponse[BranchResponse],
)
def list_admin_branches_page(
  limit: int = Query(default=20, ge=1, le=100),
  offset: int = Query(default=0, ge=0),
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  items, total = usecases.list_admin_branches_page(limit=limit, offset=offset)
  return {"items": items, "total": total, "limit": limit, "offset": offset}


@admin_router.post(
  "/branches",
  response_model=BranchResponse,
  status_code=status.HTTP_201_CREATED,
)
def create_branch(
  payload: BranchCreateRequest,
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  try:
    return usecases.create_branch(payload)
  except IntegrityError:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Branch name is already in use",
    ) from None


@admin_router.patch("/branches/{branch_id}", response_model=BranchResponse)
def update_branch(
  branch_id: UUID,
  payload: BranchUpdateRequest,
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  try:
    branch = usecases.update_branch(branch_id, payload)
  except IntegrityError:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail="Branch name is already in use",
    ) from None
  if branch is None:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Grooming branch not found",
    )
  return branch


@admin_router.delete(
  "/branches/{branch_id}",
  status_code=status.HTTP_204_NO_CONTENT,
)
def delete_branch(
  branch_id: UUID,
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  if not usecases.delete_branch(branch_id):
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Grooming branch not found",
    )
  return Response(status_code=status.HTTP_204_NO_CONTENT)


@admin_router.get("/schedule", response_model=AdminScheduleResponse)
def get_admin_schedule(
  branch_id: UUID,
  booking_date: date,
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  try:
    return usecases.get_admin_schedule(branch_id, booking_date)
  except BranchNotFoundError as exc:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail=str(exc),
    ) from exc


@admin_router.get(
  "/schedule/days",
  response_model=list[AdminScheduleDayResponse],
)
def list_admin_schedule_days(
  branch_id: UUID,
  start_date: date,
  end_date: date,
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  if end_date < start_date:
    raise HTTPException(
      status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
      detail="end_date must not be before start_date",
    )
  return usecases.list_admin_schedule_days(branch_id, start_date, end_date)


@admin_router.put("/schedule/day")
def update_booking_day(
  payload: BookingDayUpdateRequest,
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  try:
    return usecases.update_day(payload)
  except BranchNotFoundError as exc:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail=str(exc),
    ) from exc


@admin_router.patch("/schedule/slot/{slot_id}", response_model=AdminScheduleResponse)
def update_service_slot(
  slot_id: UUID,
  payload: ServiceSlotUpdateRequest,
  branch_id: UUID = Query(),
  booking_date: date = Query(),
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  try:
    slot = usecases.update_slot(slot_id, payload)
    if slot is None:
      raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Grooming service slot not found",
      )
    return usecases.get_admin_schedule(branch_id, booking_date)
  except (BookingCapacityError, BookingUnavailableError) as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  except BranchNotFoundError as exc:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail=str(exc),
    ) from exc


@admin_router.get("/bookings", response_model=list[BookingResponse])
def list_admin_bookings(
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  return usecases.list_admin_bookings()


@admin_router.get("/bookings/page", response_model=AdminBookingPageResponse)
def list_admin_bookings_page(
  limit: int = Query(default=20, ge=1, le=100),
  offset: int = Query(default=0, ge=0),
  search: str | None = Query(default=None, max_length=120),
  status_filter: str | None = Query(
    default=None,
    alias="status",
    pattern=r"^(pending|accepted|completed|cancelled)$",
  ),
  sort_by: Literal["appointment", "customer", "pet", "service", "branch", "status", "created_at"] = Query(default="appointment"),
  sort_dir: Literal["asc", "desc"] = Query(default="desc"),
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  return usecases.list_admin_bookings_page(
    limit=limit,
    offset=offset,
    status=status_filter,
    search=search,
    sort_by=sort_by,
    sort_dir=sort_dir,
  )


@admin_router.patch("/bookings/{booking_id}", response_model=BookingResponse)
def update_booking_status(
  booking_id: UUID,
  payload: AdminBookingStatusUpdateRequest,
  background_tasks: BackgroundTasks,
  _current_admin: Admin = Depends(get_current_admin),
  usecases: GroomingBookingUseCases = Depends(get_grooming_booking_usecases),
):
  try:
    booking, should_send_cancellation_email = usecases.update_booking_status(
      booking_id,
      payload,
    )
  except BookingCapacityError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  except BookingNotFoundError as exc:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail=str(exc),
    ) from exc
  except BookingStatusTransitionError as exc:
    raise HTTPException(
      status_code=status.HTTP_409_CONFLICT,
      detail=str(exc),
    ) from exc
  if booking is None:
    raise HTTPException(
      status_code=status.HTTP_404_NOT_FOUND,
      detail="Grooming booking not found",
    )
  if should_send_cancellation_email:
    _schedule_cancellation_email(background_tasks, booking)
  return booking
