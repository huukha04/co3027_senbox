from datetime import datetime, time, timedelta, timezone
from uuid import uuid4

import pytest
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.database import Base
from app.features.auth.models import User
from app.features.deliveries.models import ShippingCarrier
from app.features.deliveries.repositories import (
  DEFAULT_SHIPPING_CARRIERS,
  DeliveryRepository,
  ShippingCarrierNameConflictError,
  seed_default_shipping_carriers,
)
from app.features.deliveries.schemas import (
  AdminDeliveryUpdateRequest,
  DeliveryStatusConflictError,
  ShippingCarrierCreateRequest,
  ShippingCarrierUpdateRequest,
)
from app.features.grooming_bookings.models import GroomingBooking
from app.features.orders.models import Order, OrderDetail, payment_orders
from app.features.payments.models import Payment
from app.features.pets.models import PetProfile
from app.features.products.models import Product
from app.features.subscriptions.models import CustomerSubscription


@pytest.fixture
def delivery_session():
  engine = create_engine("sqlite+pysqlite:///:memory:")
  # Register foreign-key targets so SQLAlchemy can compile the SQLite test table.
  _ = (Base, User, GroomingBooking, PetProfile, Product, CustomerSubscription)
  Order.__table__.create(engine)
  OrderDetail.__table__.create(engine)
  Payment.__table__.create(engine)
  payment_orders.create(engine)
  ShippingCarrier.__table__.create(engine)
  try:
    with Session(engine) as session:
      yield session
  finally:
    engine.dispose()


def create_order(
  order_type: str,
  status: str,
  *,
  cycle_number: int | None = None,
  scheduled_delivery_at: datetime | None = None,
) -> Order:
  return Order(
    id=uuid4(),
    order_code=f"SB-{uuid4().hex[:8]}",
    order_type=order_type,
    customer_id=uuid4(),
    customer_email="senbox@example.com",
    status=status,
    amount_vnd=250_000,
    recipient_name="SenBox Customer",
    recipient_phone="0901234567",
    shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    subscription_cycle_number=cycle_number,
    scheduled_delivery_at=scheduled_delivery_at,
    created_at=datetime.now(timezone.utc),
  )


def test_delivery_list_includes_retail_and_subscription_cycle_orders_only(
  delivery_session: Session,
) -> None:
  delivery_session.add_all([
    create_order("RETAIL", "CONFIRMED"),
    create_order("SUBSCRIPTION", "PACKING", cycle_number=2),
    create_order("SUBSCRIPTION", "DELIVERY_FAILED", cycle_number=3),
    create_order("GROOMING", "CONFIRMED"),
    create_order("RETAIL", "PENDING_PAYMENT"),
  ])
  delivery_session.commit()

  page = DeliveryRepository(delivery_session).list_orders(
    limit=20,
    offset=0,
  )

  assert page["total"] == 3
  assert {order.order_type for order in page["items"]} == {"RETAIL", "SUBSCRIPTION"}
  assert {order.status for order in page["items"]} == {
    "CONFIRMED",
    "PACKING",
    "DELIVERY_FAILED",
  }


def test_delivery_status_transition_saves_tracking_details(
  delivery_session: Session,
) -> None:
  order = create_order("RETAIL", "PACKING")
  delivery_session.add(order)
  delivery_session.commit()

  updated = DeliveryRepository(delivery_session).update_order(
    order.id,
    AdminDeliveryUpdateRequest(
      status="SHIPPING",
      shipping_carrier="  Viettel Post  ",
      tracking_number="  VT-123  ",
    ),
  )

  assert updated.status == "SHIPPING"
  assert updated.shipping_carrier == "Viettel Post"
  assert updated.tracking_number == "VT-123"


def test_delivery_rejects_skipped_status_and_missing_tracking(
  delivery_session: Session,
) -> None:
  order = create_order("RETAIL", "CONFIRMED")
  delivery_session.add(order)
  delivery_session.commit()

  with pytest.raises(DeliveryStatusConflictError, match="Cannot move"):
    DeliveryRepository(delivery_session).update_order(
      order.id,
      AdminDeliveryUpdateRequest(status="DELIVERED", shipping_carrier="Carrier", tracking_number="T-1"),
    )

  with pytest.raises(ValidationError, match="Carrier and tracking number"):
    AdminDeliveryUpdateRequest(status="SHIPPING")

  with pytest.raises(ValidationError, match="reason is required"):
    AdminDeliveryUpdateRequest(
      status="DELIVERY_FAILED",
      shipping_carrier="Carrier",
      tracking_number="T-1",
    )


def test_failed_delivery_can_be_retried_and_reason_is_cleared(
  delivery_session: Session,
) -> None:
  order = create_order(
    "RETAIL",
    "SHIPPING",
  )
  order.shipping_carrier = "Carrier"
  order.tracking_number = "T-1"
  delivery_session.add(order)
  delivery_session.commit()
  repository = DeliveryRepository(delivery_session)

  failed = repository.update_order(
    order.id,
    AdminDeliveryUpdateRequest(
      status="DELIVERY_FAILED",
      shipping_carrier="Carrier",
      tracking_number="T-1",
      delivery_failure_reason="Customer unavailable",
    ),
  )

  assert failed.status == "DELIVERY_FAILED"
  assert failed.delivery_failure_reason == "Customer unavailable"

  retried = repository.update_order(
    order.id,
    AdminDeliveryUpdateRequest(
      status="SHIPPING",
      shipping_carrier="Carrier",
      tracking_number="T-1",
    ),
  )

  assert retried.status == "SHIPPING"
  assert retried.delivery_failure_reason is None


def test_public_tracking_response_includes_delivery_failure_reason(
  delivery_session: Session,
) -> None:
  from app.features.orders.schemas import PublicOrderTrackingResponse

  order = create_order("RETAIL", "DELIVERY_FAILED")
  order.delivery_failure_reason = "Customer unavailable"
  delivery_session.add(order)
  delivery_session.commit()

  response = PublicOrderTrackingResponse.from_order(order)

  assert response.delivery_failure_reason == "Customer unavailable"


def test_delivery_summary_counts_processing_due_and_overdue_orders(
  delivery_session: Session,
) -> None:
  local_timezone = timezone(timedelta(hours=7))
  today = datetime.now(local_timezone).date()
  start_of_today_utc = datetime.combine(
    today,
    time.min,
    tzinfo=local_timezone,
  ).astimezone(timezone.utc)
  delivery_session.add_all([
    create_order(
      "RETAIL",
      "CONFIRMED",
      scheduled_delivery_at=start_of_today_utc + timedelta(hours=12),
    ),
    create_order(
      "RETAIL",
      "PACKING",
      scheduled_delivery_at=start_of_today_utc - timedelta(days=1) + timedelta(hours=12),
    ),
    create_order(
      "RETAIL",
      "SHIPPING",
      scheduled_delivery_at=start_of_today_utc + timedelta(days=1, hours=12),
    ),
    create_order(
      "RETAIL",
      "DELIVERY_FAILED",
      scheduled_delivery_at=start_of_today_utc + timedelta(days=1, hours=12),
    ),
    create_order(
      "RETAIL",
      "DELIVERED",
      scheduled_delivery_at=start_of_today_utc - timedelta(days=1),
    ),
  ])
  delivery_session.commit()

  assert DeliveryRepository(delivery_session).get_summary() == {
    "processing": 4,
    "failed": 1,
    "due": 1,
    "overdue": 1,
  }


def test_default_shipping_carriers_seed_once_and_can_be_managed(
  delivery_session: Session,
) -> None:
  seed_default_shipping_carriers(delivery_session)
  seed_default_shipping_carriers(delivery_session)

  repository = DeliveryRepository(delivery_session)
  carriers = repository.list_carriers()
  assert [carrier.name for carrier in carriers] == sorted(DEFAULT_SHIPPING_CARRIERS)

  created = repository.create_carrier(ShippingCarrierCreateRequest(name="  Local Express  "))
  assert created.name == "Local Express"
  with pytest.raises(ShippingCarrierNameConflictError, match="already in use"):
    repository.create_carrier(ShippingCarrierCreateRequest(name="local express"))

  updated = repository.update_carrier(
    created.id,
    ShippingCarrierUpdateRequest(name=created.name, is_active=False),
  )
  assert updated is not None
  assert updated.is_active is False
  assert repository.list_carriers(active_only=True) == carriers
