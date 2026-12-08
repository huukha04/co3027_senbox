import hashlib
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from pydantic import ValidationError
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.features.admins.dependencies import get_current_admin
from app.features.admins.models import Admin
from app.features.auth.models import User
from app.features.inventory.errors import InventoryAdjustmentError
from app.features.inventory.models import InventoryMovement
from app.features.inventory.repositories import InventoryRepository
from app.features.inventory.router import admin_router
from app.features.inventory.schemas import (
  StockAdjustmentRequest,
)
from app.features.orders.models import Order, OrderDetail, OrderStockReservation, payment_orders
from app.features.orders.repositories import OrderRepository
from app.features.orders.schemas import (
  CheckoutCreateRequest,
  CheckoutResponse,
  OrderCreateRequest,
)
from app.features.payments.models import OrderPaymentState, Payment, PaymentReview
from app.features.pets.models import PetProfile
from app.features.products.models import Product
from app.features.products.repositories import ProductRepository
from app.features.products.schemas import ProductCreateRequest, ProductUpdateRequest
from app.features.subscriptions.models import CustomerSubscription
from app.features.subscriptions.delivery import _process_one_due_subscription


def create_product(
  name: str,
  *,
  stock: int,
  reserved: int = 0,
) -> Product:
  now = datetime.now(timezone.utc)
  return Product(
    id=uuid4(),
    name=name,
    slug=name.lower().replace(" ", "-"),
    category="Food",
    species="ALL",
    brand="SenBox",
    description="",
    allergen_tags=[],
    image_url="",
    price_vnd=100_000,
    stock_quantity=stock,
    reserved_quantity=reserved,
    is_active=True,
    created_at=now,
    updated_at=now,
  )


@pytest.fixture
def inventory_session():
  engine = create_engine("sqlite+pysqlite:///:memory:")
  Admin.__table__.create(engine)
  User.__table__.create(engine)
  Product.__table__.create(engine)
  InventoryMovement.__table__.create(engine)
  Order.__table__.create(engine)
  OrderDetail.__table__.create(engine)
  Payment.__table__.create(engine)
  payment_orders.create(engine)
  OrderPaymentState.__table__.create(engine)
  OrderStockReservation.__table__.create(engine)
  PaymentReview.__table__.create(engine)
  PetProfile.__table__.create(engine)
  CustomerSubscription.__table__.create(engine)
  try:
    with Session(engine) as session:
      yield session
  finally:
    engine.dispose()


def test_inventory_listing_filters_by_available_stock_and_returns_global_summary(
  inventory_session: Session,
) -> None:
  inventory_session.add_all(
    [
      create_product("Bulk food", stock=12, reserved=2),
      create_product("Low food", stock=5, reserved=1),
      create_product("Empty food", stock=0),
    ],
  )
  inventory_session.commit()

  page = InventoryRepository(inventory_session).list_inventory(
    limit=20,
    offset=0,
    stock_filter="low",
    low_stock_threshold=5,
  )

  assert page["total"] == 1
  assert [item["name"] for item in page["items"]] == ["Low food"]
  assert page["summary"].model_dump() == {
    "total_products": 3,
    "low_stock_products": 1,
    "out_of_stock_products": 1,
    "total_on_hand": 17,
    "total_reserved": 3,
    "total_available": 14,
  }


def test_stock_adjustment_is_audited_and_cannot_consume_reserved_units(
  inventory_session: Session,
) -> None:
  admin = Admin(username="ops", password_hash="hash")
  product = create_product("Dog food", stock=12, reserved=2)
  inventory_session.add_all([admin, product])
  inventory_session.commit()

  repository = InventoryRepository(inventory_session)
  with pytest.raises(InventoryAdjustmentError):
    repository.adjust_stock(
      product.id,
      StockAdjustmentRequest(quantity_delta=-11, reason="Damaged goods"),
      admin.id,
    )
  inventory_session.refresh(product)
  assert product.stock_quantity == 12

  movement = repository.adjust_stock(
    product.id,
    StockAdjustmentRequest(quantity_delta=-10, reason="Count correction"),
    admin.id,
  )

  assert movement is not None
  assert (movement.quantity_before, movement.quantity_delta, movement.quantity_after) == (
    12,
    -10,
    2,
  )
  assert movement.admin_id == admin.id
  inventory_session.refresh(product)
  assert product.stock_quantity == 2

  history = repository.list_movements(product.id, limit=20, offset=0)
  assert history is not None
  assert history["total"] == 1
  assert history["items"][0]["admin_username"] == "ops"


def test_zero_adjustments_and_direct_product_stock_edits_are_rejected(
  inventory_session: Session,
) -> None:
  with pytest.raises(ValidationError):
    StockAdjustmentRequest(quantity_delta=0, reason="Invalid")

  with pytest.raises(ValidationError):
    ProductUpdateRequest(
      name="Dog food",
      slug="dog-food",
      price_vnd=100_000,
      stock_quantity=5,
    )


def test_all_inventory_routes_require_an_authenticated_admin() -> None:
  assert admin_router.routes
  for route in admin_router.routes:
    assert any(
      dependency.call is get_current_admin
      for dependency in route.dependant.dependencies
    )


def test_initial_stock_is_recorded_when_an_admin_creates_a_product(
  inventory_session: Session,
) -> None:
  admin = Admin(username="ops", password_hash="hash")
  inventory_session.add(admin)
  inventory_session.commit()

  product = ProductRepository(inventory_session).create(
    ProductCreateRequest(
      name="Starter food",
      slug="starter-food",
      price_vnd=100_000,
      stock_quantity=7,
    ),
    admin.id,
  )

  history = InventoryRepository(inventory_session).list_movements(
    product.id,
    limit=20,
    offset=0,
  )
  assert history is not None
  assert history["total"] == 1
  assert history["items"][0]["quantity_before"] == 0
  assert history["items"][0]["quantity_after"] == 7
  assert history["items"][0]["admin_username"] == "ops"


def test_cod_order_records_inventory_outflow(
  inventory_session: Session,
) -> None:
  user = User(id=uuid4(), email="cod-customer@example.com", password_hash="hash")
  product = create_product("Retail food", stock=10)
  inventory_session.add_all([user, product])
  inventory_session.commit()

  order = OrderRepository(inventory_session).create(
    OrderCreateRequest(
      order_type="RETAIL",
      payment_method="COD",
      items=[{"product_id": product.id, "quantity": 2}],
      recipient_name="SenBox Customer",
      recipient_phone="0901234567",
      shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    ),
    user.id,
  )

  history = InventoryRepository(inventory_session).list_movements(
    product.id,
    limit=20,
    offset=0,
  )
  assert history is not None
  movement = history["items"][0]
  assert movement["quantity_delta"] == -2
  assert movement["quantity_before"] == 10
  assert movement["quantity_after"] == 8
  assert order.order_code in movement["reason"]


def test_paying_reserved_order_records_inventory_outflow(
  inventory_session: Session,
) -> None:
  user = User(id=uuid4(), email="payos-customer@example.com", password_hash="hash")
  product = create_product("PayOS food", stock=10, reserved=2)
  inventory_session.add_all([user, product])
  inventory_session.commit()
  order = OrderRepository(inventory_session).create(
    OrderCreateRequest(
      order_type="RETAIL",
      payment_method="PAYOS",
      items=[{"product_id": product.id, "quantity": 2}],
      recipient_name="SenBox Customer",
      recipient_phone="0901234567",
      shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    ),
    user.id,
  )

  OrderRepository(inventory_session).settle_paid_payment(order.payments[0])

  history = InventoryRepository(inventory_session).list_movements(
    product.id,
    limit=20,
    offset=0,
  )
  assert history is not None
  movement = history["items"][0]
  assert movement["quantity_delta"] == -2
  assert movement["quantity_before"] == 10
  assert movement["quantity_after"] == 8
  assert order.order_code in movement["reason"]


def test_checkout_creates_typed_orders_and_one_payment_with_prepaid_stock(
  inventory_session: Session,
) -> None:
  user = User(id=uuid4(), email="customer@example.com", password_hash="hash")
  pet = PetProfile(
    id=uuid4(),
    customer_id=user.id,
    name="Milo",
    species="DOG",
    breed="",
    age_months=24,
    weight_kg=10,
    coat_type="SHORT",
    allergy_tags=[],
    health_notes="",
    is_neutered=False,
  )
  retail_product = create_product("Retail food", stock=10)
  subscription_product = create_product("Box food", stock=10)
  inventory_session.add_all([user, pet, retail_product, subscription_product])
  inventory_session.commit()

  payment = OrderRepository(inventory_session).create_checkout(
    CheckoutCreateRequest(
      payment_method="PAYOS",
      customer_email=user.email,
      items=[
        {"product_id": retail_product.id, "quantity": 2, "order_type": "RETAIL"},
        {"product_id": subscription_product.id, "quantity": 1, "order_type": "SUBSCRIPTION"},
      ],
      recipient_name="SenBox Customer",
      recipient_phone="0901234567",
      shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
      pet_id=pet.id,
      pet_name=pet.name,
      subscription_frequency_days=30,
      subscription_cycles=3,
    ),
    user.id,
    user,
  )

  assert payment.amount_vnd == 470_000
  assert {order.order_type for order in payment.orders} == {"RETAIL", "SUBSCRIPTION"}
  assert all(len(order.details) == 1 for order in payment.orders)
  retail_order = next(order for order in payment.orders if order.order_type == "RETAIL")
  assert retail_order.scheduled_delivery_at is not None
  assert abs(
    retail_order.scheduled_delivery_at - retail_order.created_at - timedelta(days=7),
  ) < timedelta(seconds=2)
  inventory_session.refresh(retail_product)
  inventory_session.refresh(subscription_product)
  assert retail_product.reserved_quantity == 2
  assert subscription_product.reserved_quantity == 3

  settlement_started = datetime.now(timezone.utc)
  OrderRepository(inventory_session).settle_paid_payment(payment)

  inventory_session.refresh(retail_product)
  inventory_session.refresh(subscription_product)
  assert (retail_product.stock_quantity, retail_product.reserved_quantity) == (8, 0)
  assert (subscription_product.stock_quantity, subscription_product.reserved_quantity) == (10, 3)
  subscription = inventory_session.scalar(
    select(CustomerSubscription).where(CustomerSubscription.pet_id == pet.id),
  )
  assert subscription is not None
  assert (
    subscription.cycles_purchased,
    subscription.cycles_remaining,
    subscription.cycles_delivered,
  ) == (3, 3, 0)
  delivery_orders = list(
    inventory_session.scalars(
      select(Order)
      .where(Order.subscription_id == subscription.id)
      .order_by(Order.subscription_cycle_number),
    ),
  )
  assert [order.subscription_cycle_number for order in delivery_orders] == [1, 2, 3]
  assert all(order.status == "CONFIRMED" for order in delivery_orders)
  assert all(order.scheduled_delivery_at is not None for order in delivery_orders)
  assert all(len(order.details) == 1 for order in delivery_orders)
  scheduled_dates = [order.scheduled_delivery_at for order in delivery_orders]
  first_delivery = scheduled_dates[0]
  if first_delivery.tzinfo is None:
    first_delivery = first_delivery.replace(tzinfo=timezone.utc)
  assert abs(
    first_delivery - settlement_started - timedelta(days=7),
  ) < timedelta(seconds=2)
  assert scheduled_dates[1] - scheduled_dates[0] == timedelta(days=30)
  assert scheduled_dates[2] - scheduled_dates[1] == timedelta(days=30)
  checkout_response = CheckoutResponse.from_payment(payment)
  assert len(checkout_response.orders) == 2
  assert len(checkout_response.items) == 2

  OrderRepository(inventory_session).settle_paid_payment(payment)
  assert len(list(inventory_session.scalars(
    select(Order).where(Order.subscription_id == subscription.id),
  ))) == 3


def test_guest_checkout_requires_email_and_uses_a_private_payment_token(
  inventory_session: Session,
) -> None:
  product = create_product("Guest checkout food", stock=5)
  inventory_session.add(product)
  inventory_session.commit()

  with pytest.raises(ValidationError):
    CheckoutCreateRequest(
      payment_method="PAYOS",
      items=[{"product_id": product.id, "quantity": 1}],
      recipient_name="Guest Customer",
      recipient_phone="0901234567",
      shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    )

  payment = OrderRepository(inventory_session).create_checkout(
    CheckoutCreateRequest(
      payment_method="PAYOS",
      customer_email="guest@example.com",
      items=[{"product_id": product.id, "quantity": 1}],
      recipient_name="Guest Customer",
      recipient_phone="0901234567",
      shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    ),
    None,
    None,
  )

  assert payment.customer_id is None
  assert payment.guest_access_token
  assert payment.guest_access_token_hash == hashlib.sha256(
    payment.guest_access_token.encode("utf-8"),
  ).hexdigest()
  assert payment.orders[0].customer_id is None
  assert payment.orders[0].customer_email == "guest@example.com"
  repository = OrderRepository(inventory_session)
  assert repository.get_for_public_tracking(
    payment.orders[0].order_code,
    "GUEST@example.com",
  ) is not None
  assert repository.get_for_public_tracking(
    payment.orders[0].order_code,
    "wrong@example.com",
  ) is None


def test_due_prepaid_cycle_creates_zero_value_order_and_consumes_reserved_stock(
  inventory_session: Session,
) -> None:
  now = datetime.now(timezone.utc)
  user = User(id=uuid4(), email="cycle-customer@example.com", password_hash="hash")
  pet = PetProfile(
    id=uuid4(),
    customer_id=user.id,
    name="Milo",
    species="DOG",
    breed="",
    age_months=24,
    weight_kg=10,
    coat_type="SHORT",
    allergy_tags=[],
    health_notes="",
    is_neutered=False,
  )
  product = create_product("Prepaid food", stock=10, reserved=3)
  initial_order = Order(
    id=uuid4(),
    order_code="SB-INITIAL",
    order_type="SUBSCRIPTION",
    customer_id=user.id,
    customer_email=user.email,
    status="CONFIRMED",
    amount_vnd=270_000,
    recipient_name="SenBox Customer",
    recipient_phone="0901234567",
    shipping_address="1 Pet Street, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    pet_name="Milo",
    subscription_frequency_days=30,
    subscription_cycles=3,
    pet_id=pet.id,
  )
  initial_order.details.append(
    OrderDetail(
      line_number=1,
      product_id=product.id,
      item_type="SUBSCRIPTION",
      item_name=product.name,
      product_slug=product.slug,
      quantity=1,
      unit_price_vnd=90_000,
      retail_price_vnd=100_000,
    ),
  )
  payment = Payment(
    payment_code="TX-INITIAL",
    customer_id=user.id,
    amount_vnd=270_000,
    payment_method="PAYOS",
    status="PAID",
    orders=[initial_order],
  )
  subscription = CustomerSubscription(
    id=uuid4(),
    customer_id=user.id,
    pet_id=pet.id,
    initial_order_id=initial_order.id,
    pet_name="Milo",
    frequency_days=30,
    cycles_purchased=3,
    cycles_remaining=3,
    cycles_delivered=0,
    status="ACTIVE",
    next_billing_at=now - timedelta(seconds=1),
    items=[{
      "product_id": str(product.id),
      "name": product.name,
      "slug": product.slug,
      "quantity": 1,
      "order_type": "SUBSCRIPTION",
    }],
  )
  inventory_session.add_all([user, pet, product, payment, subscription])
  inventory_session.commit()

  from app.features.payments.migrations import migrate_payment_reservations
  migrate_payment_reservations(inventory_session.get_bind())
  inventory_session.expire_all()

  assert _process_one_due_subscription(inventory_session, now)
  inventory_session.commit()
  inventory_session.refresh(product)
  inventory_session.refresh(subscription)
  inventory_session.refresh(payment)

  delivery_order = inventory_session.scalar(
    select(Order).where(
      Order.subscription_id == subscription.id,
      Order.subscription_cycle_number == 1,
    ),
  )
  assert delivery_order is not None
  assert delivery_order.amount_vnd == 0
  assert delivery_order.status == "CONFIRMED"
  assert delivery_order.details[0].quantity == 1
  assert (product.stock_quantity, product.reserved_quantity) == (9, 2)
  assert (subscription.cycles_remaining, subscription.cycles_delivered) == (2, 1)
  assert delivery_order in payment.orders
  assert payment.amount_vnd == 270_000
  assert not _process_one_due_subscription(inventory_session, now)
