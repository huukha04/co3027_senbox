from datetime import date, time, datetime, timedelta, timezone
from uuid import uuid4

import pytest
from fastapi import BackgroundTasks
from pydantic import ValidationError
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.core.database import Base
from app.features.admins.models import Admin
from app.features.auth.models import User
from app.features.customer_profiles.models import CustomerProfile
from app.features.grooming_bookings.errors import (
  BookingCapacityError,
  BookingStatusTransitionError,
  BookingUnavailableError,
)
from app.features.grooming_bookings.email_service import send_grooming_booking_email
from app.features.grooming_bookings.models import (
  GroomingBooking,
  GroomingBookingDay,
  GroomingBranch,
  GroomingServiceSlot,
)
from app.features.grooming_bookings.repositories import GroomingBookingRepository
from app.features.grooming_bookings import repositories as grooming_booking_repositories
from app.features.grooming_bookings.router import create_booking as create_booking_route
from app.features.grooming_bookings.schemas import (
  AdminBookingStatusUpdateRequest,
  BookingCreateRequest,
  BookingDayUpdateRequest,
  BookingStatusUpdateRequest,
)
from app.features.grooming_services.models import GroomingService
from app.features.notifications.models import Notification
from app.features.grooming_bookings.usecases import GroomingBookingUseCases
from app.features.orders.models import Order
from app.features.orders.repositories import OrderRepository
from app.features.orders.schemas import CheckoutCreateRequest
from app.features.payments.models import Payment


@pytest.fixture
def db_session():
  engine = create_engine("sqlite+pysqlite:///:memory:")
  Base.metadata.create_all(engine)
  with Session(engine) as session:
    yield session
  engine.dispose()


@pytest.fixture(autouse=True)
def set_booking_test_time(monkeypatch: pytest.MonkeyPatch) -> None:
  current = datetime.combine(
    date.today(),
    time(8, 0),
    tzinfo=timezone(timedelta(hours=7)),
  )
  monkeypatch.setattr(
    grooming_booking_repositories,
    "_vietnam_now",
    lambda: current,
  )


def make_slot(
  db: Session,
  *,
  capacity: int = 1,
  user: User | None = None,
) -> GroomingServiceSlot:
  if user is not None:
    db.add(user)
    db.flush()
    db.add(CustomerProfile(user_id=user.id, full_name="Saved Name", phone="0900000000"))

  branch = GroomingBranch(
    id=uuid4(),
    name="Real Branch",
    address="1 Main Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    phone="",
    is_active=True,
  )
  service = GroomingService(
    id=uuid4(),
    name="Bath",
    description="",
    duration_minutes=30,
    price_vnd=100_000,
    branch_availability="",
    status="active",
    display_order=0,
  )
  day = GroomingBookingDay(
    id=uuid4(),
    branch_id=branch.id,
    booking_date=date.today(),
  )
  slot = GroomingServiceSlot(
    id=uuid4(),
    booking_day_id=day.id,
    service_id=service.id,
    starts_at=time(9, 0),
    capacity=capacity,
  )
  db.add_all([branch, service, day, slot])
  db.commit()
  return slot


def test_booking_day_and_slot_are_closed_by_default(db_session: Session) -> None:
  slot = make_slot(db_session)

  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  assert day.is_open is False
  assert slot.is_enabled is False


def test_booking_create_requires_a_valid_email() -> None:
  with pytest.raises(ValidationError):
    BookingCreateRequest(slot_id=uuid4(), pet_name="Milo")
  with pytest.raises(ValidationError):
    BookingCreateRequest(
      slot_id=uuid4(),
      pet_name="Milo",
      customer_email="not-an-email",
    )


def test_admin_booking_page_filters_rows_and_returns_global_status_counts(
  db_session: Session,
) -> None:
  slot = make_slot(db_session)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  bookings = [
    GroomingBooking(
      slot_id=slot.id,
      customer_id=None,
      branch_id=day.branch_id,
      service_id=slot.service_id,
      booking_date=date.today(),
      starts_at=time(9, index),
      branch_name="Real Branch",
      service_name="Bath",
      customer_name=f"Customer {index}",
      customer_phone="0900000000",
      customer_email=None,
      price_vnd=100_000,
      pet_name="Milo",
      note="",
      cancellation_reason=None,
      status=status,
    )
    for index, status in enumerate(("pending", "pending", "cancelled"))
  ]
  db_session.add_all(bookings)
  db_session.commit()

  page = GroomingBookingRepository(db_session).list_admin_bookings_page(
    limit=1,
    offset=1,
    status="pending",
  )

  assert len(page["items"]) == 1
  assert page["total"] == 2
  assert page["counts"] == {
    "all": 3,
    "pending": 2,
    "accepted": 0,
    "completed": 0,
    "cancelled": 1,
  }


def test_admin_booking_page_searches_across_booking_details(db_session: Session) -> None:
  slot = make_slot(db_session)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  db_session.add_all(
    [
      GroomingBooking(
        slot_id=slot.id,
        customer_id=None,
        branch_id=day.branch_id,
        service_id=slot.service_id,
        booking_date=date.today(),
        starts_at=time(9, 0),
        branch_name="Real Branch",
        service_name="Bath",
        customer_name="Linh Tran",
        customer_phone="0900000000",
        customer_email=None,
        price_vnd=100_000,
        pet_name="Milo",
        note="",
        cancellation_reason=None,
        status="pending",
      ),
      GroomingBooking(
        slot_id=slot.id,
        customer_id=None,
        branch_id=day.branch_id,
        service_id=slot.service_id,
        booking_date=date.today(),
        starts_at=time(10, 0),
        branch_name="Real Branch",
        service_name="Bath",
        customer_name="An Nguyen",
        customer_phone="0900000001",
        customer_email=None,
        price_vnd=100_000,
        pet_name="Mochi",
        note="",
        cancellation_reason=None,
        status="pending",
      ),
    ],
  )
  db_session.commit()

  page = GroomingBookingRepository(db_session).list_admin_bookings_page(
    limit=20,
    offset=0,
    search="mIlO",
  )

  assert page["total"] == 1
  assert page["items"][0].customer_name == "Linh Tran"


def test_admin_branch_page_returns_total_and_ordered_rows(db_session: Session) -> None:
  make_slot(db_session)
  db_session.add(
    GroomingBranch(
      name="Another Branch",
      address="2 Main Street, Phường Bến Thành, Thành phố Hồ Chí Minh",
      phone="",
      is_active=False,
    ),
  )
  db_session.commit()

  items, total = GroomingBookingUseCases(
    GroomingBookingRepository(db_session),
  ).list_admin_branches_page(limit=1, offset=0)

  assert total == 2
  assert len(items) == 1
  assert items[0].name == "Another Branch"


def test_delete_branch_soft_deletes_and_hides_it_from_lists(db_session: Session) -> None:
  slot = make_slot(db_session)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  branch = db_session.get(GroomingBranch, day.branch_id)
  assert branch is not None

  deleted = GroomingBookingRepository(db_session).delete_branch(branch.id)

  assert deleted is True
  assert branch.deleted_at is not None
  assert branch.is_active is False
  assert GroomingBookingRepository(db_session).list_branches(active_only=False) == []


def test_admin_schedule_days_include_persisted_open_state(db_session: Session) -> None:
  slot = make_slot(db_session)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  day.is_open = True
  db_session.commit()

  days = GroomingBookingRepository(db_session).list_admin_schedule_days(
    day.branch_id,
    date.today(),
    date.today(),
  )

  assert days == [{"booking_date": date.today(), "is_open": True}]


def test_opening_day_creates_fixed_enabled_slots_for_active_service(
  db_session: Session,
) -> None:
  branch = GroomingBranch(
    id=uuid4(),
    name="Fixed Schedule Branch",
    address="1 Main Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    phone="",
    is_active=True,
  )
  service = GroomingService(
    id=uuid4(),
    name="Bath",
    description="",
    duration_minutes=30,
    price_vnd=100_000,
    branch_availability="",
    status="active",
    display_order=0,
  )
  db_session.add_all([branch, service])
  db_session.commit()

  day = GroomingBookingRepository(db_session).update_day(
    BookingDayUpdateRequest(
      branch_id=branch.id,
      booking_date=date.today(),
      is_open=True,
    ),
  )

  slots = list(
    db_session.scalars(
      select(GroomingServiceSlot)
      .where(GroomingServiceSlot.booking_day_id == day.id)
      .order_by(GroomingServiceSlot.starts_at),
    ),
  )
  assert [slot.starts_at for slot in slots] == [
    time(8, 0),
    time(10, 0),
    time(12, 0),
    time(14, 0),
    time(16, 0),
  ]
  assert all(slot.is_enabled and slot.capacity == 10 for slot in slots)


def test_pending_guest_booking_reserves_capacity(db_session: Session) -> None:
  slot = make_slot(db_session)
  repository = GroomingBookingRepository(db_session)
  payload = BookingCreateRequest(
    slot_id=slot.id,
    pet_name="Milo",
    customer_name="Guest",
    customer_phone="0900000001",
    customer_email="guest@example.com",
  )
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  day.is_open = True
  slot.is_enabled = True
  db_session.commit()

  booking = repository.create_booking(payload, None)

  assert booking.status == "pending"
  assert booking.customer_id is None
  with pytest.raises(BookingCapacityError, match="fully booked"):
    repository.create_booking(payload, None)


def test_grooming_checkout_creates_order_payment_and_booking_together(
  db_session: Session,
) -> None:
  user = User(id=uuid4(), email="grooming-customer@example.com", password_hash="hash")
  slot = make_slot(db_session, user=user)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  day.is_open = True
  slot.is_enabled = True
  db_session.commit()

  payment = OrderRepository(db_session).create_checkout(
    CheckoutCreateRequest(
      payment_method="PAYOS",
      customer_email=user.email,
      grooming={
        "slot_id": slot.id,
        "pet_name": "Milo",
        "customer_name": "Checkout Customer",
        "customer_phone": "0900000000",
        "customer_email": user.email,
      },
    ),
    user.id,
    user,
  )

  assert payment.amount_vnd == 100_000
  assert payment.status == "PENDING"
  assert len(payment.orders) == 1
  order = payment.orders[0]
  assert isinstance(order, Order)
  assert order.order_type == "GROOMING"
  assert order.grooming_booking_id is not None
  booking = db_session.get(GroomingBooking, order.grooming_booking_id)
  assert booking is not None
  assert booking.status == "pending"
  assert booking.customer_id == user.id
  assert db_session.scalar(
    select(Payment).where(Payment.id == payment.id),
  ) is not None
  with pytest.raises(BookingCapacityError, match="fully booked"):
    GroomingBookingRepository(db_session).create_booking(
      BookingCreateRequest(
        slot_id=slot.id,
        pet_name="Milo",
        customer_name="Another Customer",
        customer_phone="0900000001",
        customer_email="guest@example.com",
      ),
      None,
    )


def test_locked_slot_rejects_new_booking(db_session: Session) -> None:
  slot = make_slot(db_session)

  with pytest.raises(BookingUnavailableError, match="no longer available"):
    GroomingBookingRepository(db_session).create_booking(
      BookingCreateRequest(
        slot_id=slot.id,
        pet_name="Milo",
        customer_name="Guest",
        customer_phone="0900000001",
        customer_email="guest@example.com",
      ),
      None,
    )


def test_available_dates_include_fully_booked_open_day(db_session: Session) -> None:
  slot = make_slot(db_session)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  day.is_open = True
  slot.is_enabled = True
  db_session.commit()

  repository = GroomingBookingRepository(db_session)
  repository.create_booking(
    BookingCreateRequest(
      slot_id=slot.id,
      pet_name="Milo",
      customer_name="Guest",
      customer_phone="0900000001",
      customer_email="guest@example.com",
    ),
    None,
  )

  dates = repository.list_available_dates(
    day.branch_id,
    slot.service_id,
    day.booking_date,
    day.booking_date,
  )

  assert dates == [day.booking_date]


def test_available_slots_omit_times_before_now(
  db_session: Session,
  monkeypatch: pytest.MonkeyPatch,
) -> None:
  current = datetime(2030, 11, 28, 16, 0, tzinfo=timezone(timedelta(hours=7)))
  monkeypatch.setattr(
    grooming_booking_repositories,
    "_vietnam_now",
    lambda: current,
  )
  slot = make_slot(db_session)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  day.booking_date = current.date()
  day.is_open = True
  slot.starts_at = time(14, 0)
  slot.is_enabled = True
  db_session.add_all([
    GroomingServiceSlot(
      id=uuid4(),
      booking_day_id=day.id,
      service_id=slot.service_id,
      starts_at=time(16, 0),
      capacity=1,
      is_enabled=True,
    ),
    GroomingServiceSlot(
      id=uuid4(),
      booking_day_id=day.id,
      service_id=slot.service_id,
      starts_at=time(18, 0),
      capacity=1,
      is_enabled=True,
    ),
  ])
  db_session.commit()

  available = GroomingBookingRepository(db_session).list_available_slots(
    day.branch_id,
    slot.service_id,
    day.booking_date,
  )

  assert [item["starts_at"] for item in available] == [time(16, 0), time(18, 0)]


def test_booking_rejects_today_slot_before_current_time(
  db_session: Session,
  monkeypatch: pytest.MonkeyPatch,
) -> None:
  current = datetime(2030, 11, 28, 16, 0, tzinfo=timezone(timedelta(hours=7)))
  monkeypatch.setattr(
    grooming_booking_repositories,
    "_vietnam_now",
    lambda: current,
  )
  slot = make_slot(db_session)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  day.booking_date = current.date()
  day.is_open = True
  slot.starts_at = time(14, 0)
  slot.is_enabled = True
  db_session.commit()

  with pytest.raises(BookingUnavailableError, match="no longer available"):
    GroomingBookingRepository(db_session).create_booking(
      BookingCreateRequest(
        slot_id=slot.id,
        pet_name="Milo",
        customer_name="Guest",
        customer_phone="0900000001",
        customer_email="guest@example.com",
      ),
      None,
    )


def test_signed_in_booking_uses_saved_profile_contact(db_session: Session) -> None:
  user = User(
    id=uuid4(),
    email="customer@example.com",
    password_hash="hash",
    active_at=datetime.now(timezone.utc),
  )
  slot = make_slot(db_session, capacity=2, user=user)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  day.is_open = True
  slot.is_enabled = True
  db_session.commit()

  booking = GroomingBookingRepository(db_session).create_booking(
    BookingCreateRequest(
      slot_id=slot.id,
      pet_name="Milo",
      customer_name="Ignored Name",
      customer_phone="0900000099",
      customer_email=user.email,
    ),
    user,
  )

  assert booking.customer_id == user.id
  assert booking.customer_name == "Saved Name"
  assert booking.customer_phone == "0900000000"
  assert booking.customer_email == "customer@example.com"
  notifications = list(db_session.query(Notification).all())
  assert notifications == []


def test_booking_creation_queues_immediate_confirmation_email(
  db_session: Session,
) -> None:
  user = User(
    id=uuid4(),
    email="customer@example.com",
    password_hash="hash",
    active_at=datetime.now(timezone.utc),
  )
  slot = make_slot(db_session, capacity=2, user=user)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  day.is_open = True
  slot.is_enabled = True
  db_session.commit()

  background_tasks = BackgroundTasks()
  booking = create_booking_route(
    BookingCreateRequest(
      slot_id=slot.id,
      pet_name="Milo",
      customer_email=user.email,
    ),
    background_tasks,
    user,
    GroomingBookingUseCases(GroomingBookingRepository(db_session)),
  )

  assert booking.status == "pending"
  assert len(background_tasks.tasks) == 1
  email_task = background_tasks.tasks[0]
  assert email_task.func is send_grooming_booking_email
  assert email_task.args[0] == user.email
  assert email_task.args[7] == "booking_received"


def test_removed_statuses_are_not_valid() -> None:
  with pytest.raises(ValidationError):
    BookingStatusUpdateRequest(status="confirmed")
  with pytest.raises(ValidationError):
    BookingStatusUpdateRequest(status="no_show")


def test_cancellation_requires_a_non_blank_reason() -> None:
  with pytest.raises(ValidationError):
    AdminBookingStatusUpdateRequest(status="cancelled")
  with pytest.raises(ValidationError):
    AdminBookingStatusUpdateRequest(
      status="cancelled",
      cancellation_reason="   ",
    )

  request = AdminBookingStatusUpdateRequest(
    status="cancelled",
    cancellation_reason="  Staff unavailable  ",
  )
  assert request.cancellation_reason == "Staff unavailable"


def test_customer_can_only_cancel_their_own_booking(
  db_session: Session,
) -> None:
  owner = User(
    id=uuid4(),
    email="owner@example.com",
    password_hash="hash",
    active_at=datetime.now(timezone.utc),
  )
  other_user = User(
    id=uuid4(),
    email="other@example.com",
    password_hash="hash",
    active_at=datetime.now(timezone.utc),
  )
  slot = make_slot(db_session, capacity=2, user=owner)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  day.is_open = True
  slot.is_enabled = True
  db_session.add(other_user)
  db_session.commit()

  repository = GroomingBookingRepository(db_session)
  booking = repository.create_booking(
    BookingCreateRequest(
      slot_id=slot.id,
      pet_name="Milo",
      customer_email=owner.email,
    ),
    owner,
  )
  missing_booking, should_send_email = repository.update_booking_status(
    booking.id,
    BookingStatusUpdateRequest(status="cancelled"),
    customer_id=other_user.id,
  )
  assert missing_booking is None
  assert should_send_email is False
  assert booking.status == "pending"

  cancelled_booking, should_send_email = repository.update_booking_status(
    booking.id,
    BookingStatusUpdateRequest(status="cancelled"),
    customer_id=owner.id,
  )
  assert cancelled_booking is not None
  assert cancelled_booking.status == "cancelled"
  assert cancelled_booking.cancellation_reason is None
  assert should_send_email is True


def test_accept_booking_then_complete_and_reject_invalid_transition(
  db_session: Session,
) -> None:
  user = User(
    id=uuid4(),
    email="accepted@example.com",
    password_hash="hash",
    active_at=datetime.now(timezone.utc),
  )
  slot = make_slot(db_session, capacity=2, user=user)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  day.is_open = True
  slot.is_enabled = True
  db_session.commit()

  repository = GroomingBookingRepository(db_session)
  booking = repository.create_booking(
    BookingCreateRequest(
      slot_id=slot.id,
      pet_name="Milo",
      customer_email=user.email,
    ),
    user,
  )
  with pytest.raises(BookingStatusTransitionError):
    repository.update_booking_status(
      booking.id,
      BookingStatusUpdateRequest(status="completed"),
    )

  accepted_booking, should_send_email = repository.update_booking_status(
    booking.id,
    BookingStatusUpdateRequest(status="accepted"),
  )
  assert accepted_booking is not None
  assert accepted_booking.status == "accepted"
  assert should_send_email is False
  notifications = list(
    db_session.scalars(
      select(Notification).where(Notification.user_id == user.id),
    ),
  )
  assert [notification.type for notification in notifications] == [
    "grooming.booking_accepted",
  ]

  completed_booking, should_send_email = repository.update_booking_status(
    booking.id,
    BookingStatusUpdateRequest(status="completed"),
  )
  assert completed_booking is not None
  assert completed_booking.status == "completed"
  assert should_send_email is False
  with pytest.raises(BookingStatusTransitionError):
    repository.update_booking_status(
      booking.id,
      BookingStatusUpdateRequest(
        status="cancelled",
        cancellation_reason="Not available",
      ),
    )


@pytest.mark.parametrize("initial_status", ["pending", "accepted"])
def test_cancelling_booking_sends_email_without_duplicates(
  db_session: Session,
  initial_status: str,
) -> None:
  user = User(
    id=uuid4(),
    email="status@example.com",
    password_hash="hash",
    active_at=datetime.now(timezone.utc),
  )
  slot = make_slot(db_session, capacity=2, user=user)
  day = db_session.get(GroomingBookingDay, slot.booking_day_id)
  assert day is not None
  day.is_open = True
  slot.is_enabled = True
  db_session.commit()

  repository = GroomingBookingRepository(db_session)
  booking = repository.create_booking(
    BookingCreateRequest(
      slot_id=slot.id,
      pet_name="Milo",
      customer_email=user.email,
    ),
    user,
  )
  if initial_status == "accepted":
    accepted_booking, should_send_email = repository.update_booking_status(
      booking.id,
      BookingStatusUpdateRequest(status="accepted"),
    )
    assert accepted_booking is not None
    assert should_send_email is False
  cancelled_booking, should_send_email = repository.update_booking_status(
    booking.id,
    BookingStatusUpdateRequest(
      status="cancelled",
      cancellation_reason="Staff unavailable",
    ),
  )
  assert cancelled_booking is not None
  assert cancelled_booking.cancellation_reason == "Staff unavailable"
  assert should_send_email is True
  _, should_send_email = repository.update_booking_status(
    booking.id,
    BookingStatusUpdateRequest(
      status="cancelled",
      cancellation_reason="Staff unavailable",
    ),
  )
  assert should_send_email is False

  notifications = list(
    db_session.scalars(
      select(Notification).where(Notification.user_id == user.id),
    ),
  )
  expected_types = ["grooming.booking_accepted"] if initial_status == "accepted" else []
  assert [notification.type for notification in notifications] == expected_types


