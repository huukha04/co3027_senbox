from datetime import datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.core.database import Base
from app.features.auth.models import User
from app.features.grooming_bookings.models import GroomingBooking
from app.features.orders.models import Order, payment_orders
from app.features.payments.models import Payment, PaymentReview
from app.features.payments.repositories import AdminTransactionRepository
from app.features.pets.models import PetProfile
from app.features.products.models import Product
from app.features.subscriptions.models import CustomerSubscription


@pytest.fixture
def transaction_session():
  engine = create_engine("sqlite+pysqlite:///:memory:")
  _ = (Base, GroomingBooking, PetProfile, Product, CustomerSubscription)
  User.__table__.create(engine)
  Payment.__table__.create(engine)
  PaymentReview.__table__.create(engine)
  Order.__table__.create(engine)
  payment_orders.create(engine)
  try:
    with Session(engine) as session:
      yield session
  finally:
    engine.dispose()


def create_transaction(
  session: Session,
  *,
  email: str,
  status: str,
  order_code: str,
) -> Payment:
  now = datetime.now(timezone.utc)
  customer_id = uuid4()
  customer = User(
    id=customer_id,
    email=email,
    password_hash="test-password-hash",
  )
  order = Order(
    id=uuid4(),
    order_code=order_code,
    order_type="RETAIL",
    customer_id=customer_id,
    customer_email=email,
    status="PENDING_PAYMENT",
    amount_vnd=100_000,
    created_at=now,
  )
  payment = Payment(
    id=uuid4(),
    payment_code=f"PAY-{uuid4().hex[:8]}",
    customer_id=customer_id,
    amount_vnd=100_000,
    payment_method="PAYOS",
    status=status,
    payos_order_code=uuid4().int % 9_000_000_000_000,
    created_at=now,
  )
  payment.orders.append(order)
  session.add_all([customer, payment])
  session.commit()
  return payment


def test_admin_transaction_search_filters_status_and_related_order(
  transaction_session: Session,
) -> None:
  pending = create_transaction(
    transaction_session,
    email="buyer@example.com",
    status="PENDING",
    order_code="SB-ORDER-ALPHA",
  )
  create_transaction(
    transaction_session,
    email="other@example.com",
    status="PAID",
    order_code="SB-ORDER-BETA",
  )

  page = AdminTransactionRepository(transaction_session).list_transactions(
    limit=20,
    offset=0,
    query="SB-ORDER-ALPHA",
    status_filter="PENDING",
  )

  assert page.total == 1
  assert page.items[0].id == pending.id
  assert page.items[0].customer_email == "buyer@example.com"
  assert page.items[0].orders[0].order_code == "SB-ORDER-ALPHA"


def test_admin_transaction_detail_returns_payment_and_orders(
  transaction_session: Session,
) -> None:
  payment = create_transaction(
    transaction_session,
    email="buyer@example.com",
    status="PAID",
    order_code="SB-ORDER-DETAIL",
  )

  transaction = AdminTransactionRepository(transaction_session).get_transaction(payment.id)

  assert transaction is not None
  assert transaction.payment_code == payment.payment_code
  assert transaction.status == "PAID"
  assert transaction.orders[0].order_code == "SB-ORDER-DETAIL"
  assert AdminTransactionRepository(transaction_session).get_transaction(uuid4()) is None


def test_admin_transaction_search_includes_guest_checkout(
  transaction_session: Session,
) -> None:
  order = Order(
    id=uuid4(),
    order_code="SB-GUEST-ORDER",
    order_type="RETAIL",
    customer_id=None,
    customer_email="guest@example.com",
    status="PENDING_PAYMENT",
    amount_vnd=100_000,
  )
  payment = Payment(
    id=uuid4(),
    payment_code=f"PAY-{uuid4().hex[:8]}",
    customer_id=None,
    amount_vnd=100_000,
    payment_method="PAYOS",
    status="PENDING",
    payos_order_code=uuid4().int % 9_000_000_000_000,
  )
  payment.orders.append(order)
  transaction_session.add(payment)
  transaction_session.commit()

  page = AdminTransactionRepository(transaction_session).list_transactions(
    limit=20,
    offset=0,
    query="guest@example.com",
  )

  assert page.total == 1
  assert page.items[0].customer_email == "guest@example.com"
  assert page.items[0].orders[0].order_code == "SB-GUEST-ORDER"


def test_reviewed_payment_is_visible_with_received_amount_and_reason(transaction_session):
  payment = create_transaction(transaction_session, email="review@example.com",
                               status="REVIEW_REQUIRED", order_code="SB-REVIEW-ORDER")
  payment.review = PaymentReview(reason="PAYMENT_AFTER_HOLD_EXPIRED", amount_received_vnd=100_000)
  transaction_session.commit()
  repository = AdminTransactionRepository(transaction_session)
  page = repository.list_transactions(limit=20, offset=0, status_filter="REVIEW_REQUIRED")
  assert page.total == 1 and page.items[0].id == payment.id
  detail = repository.get_transaction(payment.id)
  assert detail.review_reason == "PAYMENT_AFTER_HOLD_EXPIRED"
  assert detail.amount_received_vnd == 100_000
