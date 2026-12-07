from app.features.grooming_bookings.errors import BookingUnavailableError
from datetime import date
from uuid import UUID

from app.features.auth.models import User
from app.features.grooming_bookings.repositories import GroomingBookingRepository
from app.features.grooming_bookings.schemas import (
  BookingCreateRequest,
  BookingStatusUpdateRequest,
  BookingDayUpdateRequest,
  BranchCreateRequest,
  BranchUpdateRequest,
  ServiceSlotUpdateRequest,
)


class GroomingBookingUseCases:
  def __init__(self, repository: GroomingBookingRepository) -> None:
    self.repository = repository

  def list_customer_branches(self):
    return self.repository.list_branches(active_only=True)

  def list_admin_branches(self):
    return self.repository.list_branches(active_only=False)

  def list_admin_branches_page(self, *, limit: int, offset: int):
    return (
      self.repository.list_branches(
        active_only=False,
        limit=limit,
        offset=offset,
      ),
      self.repository.count_branches(),
    )

  def create_branch(self, payload: BranchCreateRequest):
    return self.repository.create_branch(payload)

  def update_branch(self, branch_id: UUID, payload: BranchUpdateRequest):
    return self.repository.update_branch(branch_id, payload)

  def delete_branch(self, branch_id: UUID) -> bool:
    return self.repository.delete_branch(branch_id)

  def update_day(self, payload: BookingDayUpdateRequest):
    return self.repository.update_day(payload)

  def get_admin_schedule(self, branch_id: UUID, booking_date: date):
    return self.repository.get_admin_schedule(branch_id, booking_date)

  def list_admin_schedule_days(
    self,
    branch_id: UUID,
    start_date: date,
    end_date: date,
  ):
    return self.repository.list_admin_schedule_days(
      branch_id,
      start_date,
      end_date,
    )

  def update_slot(self, slot_id: UUID, payload: ServiceSlotUpdateRequest):
    return self.repository.update_slot(slot_id, payload)

  def list_available_dates(
    self,
    branch_id: UUID,
    service_id: UUID,
    start_date: date,
    end_date: date,
  ):
    return self.repository.list_available_dates(
      branch_id,
      service_id,
      start_date,
      end_date,
    )

  def list_available_slots(
    self,
    branch_id: UUID,
    service_id: UUID,
    booking_date: date,
  ):
    return self.repository.list_available_slots(
      branch_id,
      service_id,
      booking_date,
    )

  def create_booking(
    self,
    payload: BookingCreateRequest,
    current_user: User | None,
  ):
    raise BookingUnavailableError("Create grooming appointments through checkout")

  def list_customer_bookings(self, customer_id: UUID):
    return self.repository.list_customer_bookings(customer_id)

  def find_guest_booking(self, booking_id: UUID, customer_phone: str):
    return self.repository.find_guest_booking(booking_id, customer_phone)

  def list_admin_bookings(self):
    return self.repository.list_admin_bookings()

  def list_admin_bookings_page(
    self,
    *,
    limit: int,
    offset: int,
    status: str | None = None,
    search: str | None = None,
    sort_by: str = "appointment",
    sort_dir: str = "desc",
  ):
    return self.repository.list_admin_bookings_page(
      limit=limit,
      offset=offset,
      status=status,
      search=search,
      sort_by=sort_by,
      sort_dir=sort_dir,
    )

  def update_booking_status(
    self,
    booking_id: UUID,
    payload: BookingStatusUpdateRequest,
  ):
    return self.repository.update_booking_status(booking_id, payload)

  def cancel_customer_booking(self, booking_id: UUID, customer_id: UUID):
    return self.repository.update_booking_status(
      booking_id,
      BookingStatusUpdateRequest(status="cancelled"),
      customer_id=customer_id,
    )
