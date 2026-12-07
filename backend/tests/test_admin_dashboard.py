from datetime import datetime, time, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.database import Base
from app.features.auth.models import User
from app.features.categories.models import ProductCategory
from app.features.dashboard.repositories import AdminDashboardRepository, VIETNAM_TIMEZONE
from app.features.grooming_bookings.models import (
  GroomingBooking,
  GroomingBookingDay,
  GroomingBranch,
)
from app.features.inventory.models import InventoryMovement
from app.features.orders.models import Order, OrderDetail, payment_orders
from app.features.orders.repositories import AdminOrderRepository
from app.features.payments.models import Payment, PaymentReview
from app.features.products.models import Product
from app.features.subscriptions.models import CustomerSubscription


@pytest.fixture
def dashboard_session():
  engine = create_engine("sqlite+pysqlite:///:memory:")
  _ = (Base, InventoryMovement)
  for table in (
    User.__table__,
    ProductCategory.__table__,
    Product.__table__,
    GroomingBranch.__table__,
    GroomingBookingDay.__table__,
    Order.__table__,
    Payment.__table__,
    PaymentReview.__table__,
    payment_orders,
    OrderDetail.__table__,
    CustomerSubscription.__table__,
    GroomingBooking.__table__,
  ):
    table.create(engine)
  try:
    with Session(engine) as session:
      yield session
  finally:
    engine.dispose()


def test_dashboard_summary_aggregates_operations_and_sales(
  dashboard_session: Session,
) -> None:
  now = datetime.now(VIETNAM_TIMEZONE).astimezone(timezone.utc)
  today = datetime.now(VIETNAM_TIMEZONE).date()
  branch_id = uuid4()
  order = Order(
    id=uuid4(),
    order_code="SB-DASHBOARD",
    order_type="RETAIL",
    customer_id=None,
    customer_email="buyer@example.com",
    status="CONFIRMED",
    amount_vnd=100_000,
    created_at=now,
    scheduled_delivery_at=now,
  )
  paid_payment = Payment(
    id=uuid4(),
    payment_code="PAY-DASHBOARD",
    customer_id=None,
    amount_vnd=100_000,
    payment_method="PAYOS",
    status="PAID",
    created_at=now,
  )
  paid_payment.orders.append(order)
  dashboard_session.add_all([
    paid_payment,
    Payment(
      id=uuid4(),
      payment_code="PAY-PENDING",
      amount_vnd=50_000,
      payment_method="PAYOS",
      status="PENDING",
      created_at=now - timedelta(minutes=2),
    ),
    Payment(
      id=uuid4(),
      payment_code="PAY-FAILED",
      amount_vnd=25_000,
      payment_method="PAYOS",
      status="FAILED",
      created_at=now - timedelta(days=2),
    ),
    Payment(
      id=uuid4(),
      payment_code="PAY-OLD-FAILED",
      amount_vnd=25_000,
      payment_method="PAYOS",
      status="FAILED",
      created_at=now - timedelta(days=8),
    ),
    CustomerSubscription(
      id=uuid4(),
      customer_id=uuid4(),
      pet_id=uuid4(),
      initial_order_id=order.id,
      pet_name="Milo",
      frequency_days=30,
      cycles_purchased=3,
      cycles_remaining=2,
      cycles_delivered=1,
      status="ACTIVE",
      next_billing_at=now + timedelta(days=30),
      items=[],
      payment_method="PAYOS",
    ),
    GroomingBranch(
      id=branch_id,
      name="Dashboard branch",
      address="Test address, Thành phố Hồ Chí Minh",
      phone="0901234567",
      is_active=True,
    ),
    GroomingBookingDay(
      id=uuid4(),
      branch_id=branch_id,
      booking_date=today,
      is_open=True,
    ),
    GroomingBookingDay(
      id=uuid4(),
      branch_id=branch_id,
      booking_date=today + timedelta(days=1),
      is_open=False,
    ),
    Product(
      id=uuid4(),
      name="Low stock item",
      slug="low-stock-item",
      category="Food",
      brand="SenBox",
      price_vnd=100_000,
      stock_quantity=8,
      reserved_quantity=2,
    ),
    Product(
      id=uuid4(),
      name="Out of stock item",
      slug="out-of-stock-item",
      category="Food",
      brand="SenBox",
      price_vnd=100_000,
      stock_quantity=0,
      reserved_quantity=0,
    ),
    GroomingBooking(
      id=uuid4(),
      slot_id=uuid4(),
      customer_id=None,
      branch_id=branch_id,
      service_id=uuid4(),
      booking_date=today,
      starts_at=time(10, 0),
      branch_name="SenBox",
      service_name="Bath",
      customer_name="Buyer",
      customer_phone="0901234567",
      customer_email="buyer@example.com",
      price_vnd=150_000,
      pet_name="Milo",
      note="",
      status="pending",
      created_at=now,
    ),
  ])
  dashboard_session.commit()

  summary = AdminDashboardRepository(dashboard_session).get_summary()

  assert summary["revenue_today_vnd"] == 100_000
  assert summary["paid_transactions_today"] == 1
  assert summary["orders_today"] == 1
  assert summary["pending_payments"] == 1
  assert summary["failed_payments_7d"] == 1
  assert summary["active_subscriptions"] == 1
  assert summary["inventory"].low_stock_products == 1
  assert summary["inventory"].out_of_stock_products == 1
  assert summary["grooming"].appointments_today == 1
  assert summary["grooming"].pending == 1
  assert summary["grooming_schedule_days_to_open"] == 2
  assert summary["deliveries"]["due"] == 1
  assert summary["recent_transactions"][0].payment_code == "PAY-DASHBOARD"
  assert summary["revenue_chart"][-1].amount_vnd == 100_000

  quarterly_summary = AdminDashboardRepository(dashboard_session).get_summary(
    revenue_period="90d",
  )

  assert quarterly_summary["revenue_period"] == "90d"
  assert len(quarterly_summary["revenue_chart"]) == 13
  assert quarterly_summary["revenue_chart"][-1].amount_vnd == 100_000


def test_revenue_by_type_groups_paid_lines_by_local_date(
  dashboard_session: Session,
) -> None:
  today = datetime.now(VIETNAM_TIMEZONE).date()
  paid_at = datetime.combine(
    today,
    time(10, 0),
    tzinfo=VIETNAM_TIMEZONE,
  ).astimezone(timezone.utc)
  orders = [
    Order(
      id=uuid4(),
      order_code="SB-BOX-CHART",
      order_type="SUBSCRIPTION",
      customer_id=None,
      customer_email="buyer@example.com",
      status="CONFIRMED",
      amount_vnd=270_000,
      subscription_cycles=3,
      created_at=paid_at,
      details=[
        OrderDetail(
          id=uuid4(),
          line_number=1,
          item_type="SUBSCRIPTION",
          item_name="Box item",
          quantity=1,
          unit_price_vnd=90_000,
        ),
      ],
    ),
    Order(
      id=uuid4(),
      order_code="SB-RETAIL-CHART",
      order_type="RETAIL",
      customer_id=None,
      customer_email="buyer@example.com",
      status="CONFIRMED",
      amount_vnd=100_000,
      created_at=paid_at,
      details=[
        OrderDetail(
          id=uuid4(),
          line_number=1,
          item_type="RETAIL",
          item_name="Retail item",
          quantity=1,
          unit_price_vnd=100_000,
        ),
      ],
    ),
    Order(
      id=uuid4(),
      order_code="SB-GROOMING-CHART",
      order_type="GROOMING",
      customer_id=None,
      customer_email="buyer@example.com",
      status="CONFIRMED",
      amount_vnd=150_000,
      created_at=paid_at,
      details=[
        OrderDetail(
          id=uuid4(),
          line_number=1,
          item_type="GROOMING",
          item_name="Bath",
          quantity=1,
          unit_price_vnd=150_000,
        ),
      ],
    ),
  ]
  orders.append(
    Order(
      id=uuid4(),
      order_code="SB-MIXED-CHART",
      order_type="MIXED",
      customer_id=None,
      customer_email="buyer@example.com",
      status="CONFIRMED",
      amount_vnd=60_000,
      subscription_cycles=2,
      created_at=paid_at,
      details=[
        OrderDetail(
          id=uuid4(),
          line_number=1,
          item_type="SUBSCRIPTION",
          item_name="Mixed Box item",
          quantity=1,
          unit_price_vnd=20_000,
        ),
        OrderDetail(
          id=uuid4(),
          line_number=2,
          item_type="RETAIL",
          item_name="Mixed retail item",
          quantity=1,
          unit_price_vnd=20_000,
        ),
      ],
    ),
  )
  payments = [
    Payment(
      id=uuid4(),
      payment_code=f"PAY-CHART-{index}",
      customer_id=None,
      amount_vnd=order.amount_vnd,
      payment_method="PAYOS",
      status="PAID",
      created_at=paid_at,
      orders=[order],
    )
    for index, order in enumerate(orders)
  ]
  dashboard_session.add_all(payments)
  dashboard_session.commit()

  result = AdminDashboardRepository(dashboard_session).get_revenue_by_type(
    start_date=today,
    end_date=today,
  )

  assert result["start_date"] == today
  assert result["end_date"] == today
  assert len(result["revenue_chart"]) == 1
  assert result["revenue_chart"][0].box_vnd == 310_000
  assert result["revenue_chart"][0].retail_vnd == 120_000
  assert result["revenue_chart"][0].grooming_vnd == 150_000


def test_admin_order_list_filters_by_type_status_and_customer(
  dashboard_session: Session,
) -> None:
  dashboard_session.add_all([
    Order(
      id=uuid4(),
      order_code="SB-ADMIN-RETAIL",
      order_type="RETAIL",
      customer_id=None,
      customer_email="retail@example.com",
      status="CONFIRMED",
      amount_vnd=100_000,
    ),
    Order(
      id=uuid4(),
      order_code="SB-ADMIN-GROOMING",
      order_type="GROOMING",
      customer_id=None,
      customer_email="grooming@example.com",
      status="PENDING_PAYMENT",
      amount_vnd=150_000,
    ),
  ])
  dashboard_session.commit()

  result = AdminOrderRepository(dashboard_session).list_orders(
    limit=20,
    offset=0,
    query="retail@example.com",
    order_type_filter="RETAIL",
    status_filter="CONFIRMED",
  )

  assert result["total"] == 1
  assert [order.order_code for order in result["items"]] == ["SB-ADMIN-RETAIL"]
