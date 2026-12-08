import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.features.auth.models import User
from app.features.grooming_bookings.models import GroomingBooking
from app.features.grooming_bookings.repositories import GroomingBookingRepository
from app.features.grooming_bookings.errors import (
  BookingCapacityError,
  BookingUnavailableError,
  CustomerProfileRequiredError,
)
from app.features.grooming_bookings.schemas import BookingCreateRequest
from app.features.inventory.models import InventoryMovement
from app.features.notifications.repositories import create_notification
from app.features.orders.models import Order, OrderDetail
from app.features.orders.reservations import (
  ReservationError, add_order_holds, consume_holds, expected_quantities,
  held_reservations, lock_products, release_holds, verify_order_holds,
)
from app.features.orders.schemas import (
  CheckoutCreateRequest,
  OrderCreateRequest,
  OrderItemRequest,
)
from app.core.config import settings
from app.features.payments.models import OrderPaymentState, Payment, PaymentReview
from app.features.payments.obligations import (
  CHECKOUT_HOLD_TTL, LockedPaymentObligation, aware_utc, booking_starts_at,
  lock_payment_bookings, lock_payment_obligation,
)
from app.features.pets.models import PetProfile
from app.features.products.models import Product
from app.features.subscriptions.models import CustomerSubscription


from app.shared.sorting import SortDirection, sort_clauses


class OrderError(ValueError):
  pass


class AdminOrderRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def list_orders(
    self,
    *,
    limit: int,
    offset: int,
    query: str = "",
    order_type_filter: str = "all",
    status_filter: str = "all",
    sort_by: str = "created_at",
    sort_dir: SortDirection = "desc",
  ) -> dict[str, object]:
    sort_columns = {
      "created_at": Order.created_at,
      "order_code": Order.order_code,
      "customer": (Order.recipient_name, Order.customer_email),
      "type": Order.order_type,
      "status": Order.status,
      "amount": Order.amount_vnd,
    }
    statement = select(Order)
    if query:
      search = f"%{query}%"
      statement = statement.where(
        or_(
          Order.order_code.ilike(search),
          Order.customer_email.ilike(search),
          Order.recipient_name.ilike(search),
          Order.recipient_phone.ilike(search),
        ),
      )
    if order_type_filter != "all":
      statement = statement.where(Order.order_type == order_type_filter)
    if status_filter != "all":
      statement = statement.where(Order.status == status_filter)

    total = self.db.scalar(
      select(func.count()).select_from(statement.order_by(None).subquery()),
    ) or 0
    orders = list(
      self.db.scalars(
        statement
        .options(selectinload(Order.details), selectinload(Order.payments))
        .order_by(*sort_clauses(sort_columns.get(sort_by, Order.created_at), sort_dir, Order.created_at.desc(), Order.id.desc()))
        .offset(offset)
        .limit(limit),
      ),
    )
    return {
      "items": orders,
      "total": total,
      "limit": limit,
      "offset": offset,
    }


def _order_code() -> str:
  return f"SB-{secrets.randbelow(900_000_000) + 100_000_000}"


def _payment_code() -> str:
  return f"TX-{secrets.randbelow(900_000_000) + 100_000_000}"


def _payos_code() -> int:
  return secrets.randbelow(9_000_000_000_000) + 1_000_000_000_000


def _idempotent_guest_token(payment_id: UUID, key_hash: str) -> str:
  secret = settings.app.secret_key.get_secret_value().encode("utf-8")
  message = f"guest-payment:{payment_id}:{key_hash}".encode("utf-8")
  return hmac.new(secret, message, hashlib.sha256).hexdigest()


class OrderRepository:
  def __init__(self, db: Session) -> None:
    self.db = db

  def get_checkout_by_idempotency_key(self, key_hash: str) -> Payment | None:
    return self.db.scalar(
      select(Payment).where(Payment.checkout_idempotency_key_hash == key_hash),
    )

  def restore_idempotent_guest_token(self, payment: Payment, key_hash: str) -> None:
    if payment.customer_id is not None:
      return
    token = _idempotent_guest_token(payment.id, key_hash)
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    if not hmac.compare_digest(payment.guest_access_token_hash or "", token_hash):
      raise OrderError("The saved guest payment token can no longer be recovered")
    payment.guest_access_token = token

  def create_checkout(
    self,
    payload: CheckoutCreateRequest,
    customer_id: UUID | None,
    current_user: User | None,
    *,
    checkout_idempotency_key_hash: str | None = None,
    checkout_payload_hash: str | None = None,
  ) -> Payment:
    has_subscription = any(item.order_type == "SUBSCRIPTION" for item in payload.items)
    if customer_id is None and has_subscription:
      raise OrderError("A customer account is required for subscription orders")
    payment = Payment(
      payment_code=_payment_code(),
      customer_id=customer_id,
      amount_vnd=0,
      payment_method=payload.payment_method,
      status="UNPAID" if payload.payment_method == "COD" else "PENDING",
      payos_order_code=_payos_code() if payload.payment_method == "PAYOS" else None,
      checkout_idempotency_key_hash=checkout_idempotency_key_hash,
      checkout_payload_hash=checkout_payload_hash,
    )
    self.db.add(payment)
    self.db.flush()
    guest_access_token = None
    if customer_id is None:
      guest_access_token = (
        _idempotent_guest_token(payment.id, checkout_idempotency_key_hash)
        if checkout_idempotency_key_hash is not None
        else secrets.token_urlsafe(32)
      )
      payment.guest_access_token_hash = hashlib.sha256(
        guest_access_token.encode("utf-8"),
      ).hexdigest()
    booking = None
    if payload.grooming is not None:
      try:
        booking = GroomingBookingRepository(self.db).create_checkout_booking(
          BookingCreateRequest(
            slot_id=payload.grooming.slot_id, pet_name=payload.grooming.pet_name,
            note=payload.grooming.note, customer_name=payload.grooming.customer_name,
            customer_phone=payload.grooming.customer_phone, customer_email=payload.grooming.customer_email,
          ), current_user,
        )
      except (BookingCapacityError, BookingUnavailableError, CustomerProfileRequiredError) as exc:
        raise OrderError(str(exc)) from exc
    checkout_products = lock_products(self.db, [item.product_id for item in payload.items])
    orders: list[Order] = []
    for order_type in ("RETAIL", "SUBSCRIPTION"):
      items = [item for item in payload.items if item.order_type == order_type]
      if not items:
        continue
      order_payload = OrderCreateRequest(
        order_type=order_type,
        payment_method=payload.payment_method,
        items=items,
        recipient_name=payload.recipient_name,
        recipient_phone=payload.recipient_phone,
        shipping_address=payload.shipping_address,
        pet_id=payload.pet_id if order_type == "SUBSCRIPTION" else None,
        pet_name=payload.pet_name if order_type == "SUBSCRIPTION" else None,
        subscription_frequency_days=(
          payload.subscription_frequency_days if order_type == "SUBSCRIPTION" else None
        ),
        subscription_cycles=(
          payload.subscription_cycles if order_type == "SUBSCRIPTION" else None
        ),
      )
      orders.append(
        self._build_product_order(
          order_payload,
          customer_id,
          payment,
          customer_email=str(payload.customer_email),
          locked_products=checkout_products,
        ),
      )

    if payload.grooming is not None:
      assert booking is not None
      grooming_order = Order(
        order_code=_order_code(),
        order_type="GROOMING",
        customer_id=customer_id,
        customer_email=str(payload.grooming.customer_email),
        status="PENDING_PAYMENT",
        amount_vnd=booking.price_vnd,
        grooming_booking_id=booking.id,
      )
      grooming_order.details.append(
        OrderDetail(
          line_number=1,
          item_type="GROOMING",
          item_name=f"{booking.service_name} - {booking.pet_name}",
          quantity=1,
          unit_price_vnd=booking.price_vnd,
        ),
      )
      payment.orders.append(grooming_order)
      orders.append(grooming_order)

    payment.amount_vnd = sum(order.amount_vnd for order in orders)
    self._register_payment_states(payment, orders, booking)
    self.db.commit()
    self.db.refresh(payment)
    if guest_access_token is not None:
      payment.guest_access_token = guest_access_token
    return payment

  def create(self, payload: OrderCreateRequest, customer_id: UUID) -> Order:
    customer = self.db.get(User, customer_id)
    if customer is None:
      raise OrderError("The customer account is unavailable")
    payment = Payment(
      payment_code=_payment_code(),
      customer_id=customer_id,
      amount_vnd=0,
      payment_method=payload.payment_method,
      status="UNPAID" if payload.payment_method == "COD" else "PENDING",
      payos_order_code=_payos_code() if payload.payment_method == "PAYOS" else None,
    )
    self.db.add(payment)
    self.db.flush()
    if payload.order_type == "GROOMING":
      booking = self.db.scalar(
        select(GroomingBooking)
        .where(
          GroomingBooking.id == payload.grooming_booking_id,
          GroomingBooking.customer_id == customer_id,
          GroomingBooking.status == "pending",
        )
        .with_for_update(),
      )
      if booking is None:
        raise OrderError("A pending booking owned by this account is required")
      already_ordered = self.db.scalar(
        select(Order.id).where(Order.grooming_booking_id == booking.id),
      )
      if already_ordered is not None:
        raise OrderError("This grooming booking already has an order")
      order = Order(
        order_code=_order_code(),
        order_type="GROOMING",
        customer_id=customer_id,
        customer_email=booking.customer_email or customer.email,
        status="PENDING_PAYMENT",
        amount_vnd=booking.price_vnd,
        grooming_booking_id=booking.id,
      )
      order.details.append(
        OrderDetail(
          line_number=1,
          item_type="GROOMING",
          item_name=f"{booking.service_name} - {booking.pet_name}",
          quantity=1,
          unit_price_vnd=booking.price_vnd,
        ),
      )
      payment.orders.append(order)
      payment.amount_vnd = order.amount_vnd
    else:
      order = self._build_product_order(
        payload,
        customer_id,
        payment,
        customer_email=customer.email,
      )
      payment.amount_vnd = order.amount_vnd
    self._register_payment_states(payment, [order])
    self.db.commit()
    self.db.refresh(order)
    return order

  def create_subscription_renewal(
    self,
    subscription: CustomerSubscription,
    customer_id: UUID,
    cycles: int,
  ) -> Payment:
    initial_order = self.db.get(Order, subscription.initial_order_id)
    if initial_order is None:
      raise OrderError("Initial order is unavailable")
    items = [
      OrderItemRequest(
        product_id=UUID(item["product_id"]),
        quantity=item["quantity"],
        order_type="SUBSCRIPTION",
      )
      for item in subscription.items
      if isinstance(item.get("product_id"), str)
      and isinstance(item.get("quantity"), int)
    ]
    if not items:
      raise OrderError("The subscription does not have any renewable items")
    # Renewals reuse contact details already accepted on the initial order, so they are
    # not re-validated (older orders may predate the current address format rules).
    payload = OrderCreateRequest.model_construct(
      order_type="SUBSCRIPTION",
      payment_method="PAYOS",
      items=items,
      recipient_name=initial_order.recipient_name,
      recipient_phone=initial_order.recipient_phone,
      shipping_address=initial_order.shipping_address,
      pet_id=subscription.pet_id,
      pet_name=subscription.pet_name,
      subscription_frequency_days=subscription.frequency_days,
      subscription_cycles=cycles,
    )
    payment = Payment(
      payment_code=_payment_code(),
      customer_id=customer_id,
      amount_vnd=0,
      payment_method="PAYOS",
      status="PENDING",
      payos_order_code=_payos_code(),
    )
    self.db.add(payment)
    self.db.flush()
    order = self._build_product_order(
      payload,
      customer_id,
      payment,
      customer_email=initial_order.customer_email,
      subscription_id=subscription.id,
    )
    payment.amount_vnd = order.amount_vnd
    self._register_payment_states(payment, [order])
    self.db.commit()
    self.db.refresh(payment)
    return payment

  def _register_payment_states(self, payment: Payment, orders: list[Order], booking: GroomingBooking | None = None) -> None:
    deadline = datetime.now(timezone.utc) + CHECKOUT_HOLD_TTL
    if booking is not None:
      deadline = min(deadline, booking_starts_at(booking))
    for order in orders:
      order.payment_state = OrderPaymentState(
        current_payment_id=payment.id,
        expires_at=deadline if payment.payment_method == "PAYOS" else None,
      )
      for reservation in order.stock_reservations:
        reservation.expires_at = deadline

  def _build_product_order(
    self,
    payload: OrderCreateRequest,
    customer_id: UUID | None,
    payment: Payment,
    *,
    customer_email: str,
    subscription_id: UUID | None = None,
    locked_products: dict[UUID, Product] | None = None,
  ) -> Order:
    subscription_items = [
      item for item in payload.items if item.order_type == "SUBSCRIPTION"
    ]
    pet: PetProfile | None = None
    if subscription_items:
      if customer_id is None:
        raise OrderError("A customer account is required for subscription orders")
      pet_id = payload.pet_id
      if subscription_id is not None:
        subscription = self.db.get(CustomerSubscription, subscription_id)
        if subscription is None or subscription.customer_id != customer_id:
          raise OrderError("The selected subscription does not belong to this account")
        pet_id = subscription.pet_id
      pet = self.db.scalar(
        select(PetProfile).where(
          PetProfile.id == pet_id,
          PetProfile.customer_id == customer_id,
        ),
      )
      if pet is None and subscription_id is None:
        raise OrderError("The selected pet profile does not belong to this account")
      if pet is None:
        raise OrderError("The pet profile for this subscription is unavailable")

    cycles = payload.subscription_cycles or 1
    order = Order(
      order_code=_order_code(),
      order_type=payload.order_type,
      customer_id=customer_id,
      customer_email=customer_email,
      status="CONFIRMED" if payload.payment_method == "COD" else "PENDING_PAYMENT",
      amount_vnd=0,
      recipient_name=payload.recipient_name,
      recipient_phone=payload.recipient_phone,
      shipping_address=payload.shipping_address,
      pet_name=payload.pet_name,
      subscription_frequency_days=payload.subscription_frequency_days,
      subscription_cycles=cycles if subscription_items else None,
      pet_id=payload.pet_id,
      subscription_id=subscription_id,
      scheduled_delivery_at=(
        datetime.now(timezone.utc) + timedelta(days=7)
        if payload.order_type == "RETAIL"
        else None
      ),
    )
    line_number = 0
    products = locked_products if locked_products is not None else lock_products(
      self.db, [item.product_id for item in payload.items],
    )
    for requested_item in payload.items:
      product = products.get(requested_item.product_id)
      if product is None or not product.is_active or product.deleted_at is not None:
        raise OrderError("One or more products are unavailable")
      if requested_item.order_type == "SUBSCRIPTION" and pet is not None:
        if product.species not in (pet.species, "ALL"):
          raise OrderError(f"{product.name} is not suitable for this pet species")
        if set(product.allergen_tags or []).intersection(pet.allergy_tags or []):
          raise OrderError(f"{product.name} contains an ingredient marked as an allergy")
      cycles_for_line = cycles if requested_item.order_type == "SUBSCRIPTION" else 1
      reserved_quantity = requested_item.quantity * cycles_for_line
      available = product.stock_quantity - product.reserved_quantity
      if available < reserved_quantity:
        raise OrderError(
          f"Insufficient stock for {product.name}; available: {available}, required: {reserved_quantity}",
        )
      if payload.payment_method == "COD":
        quantity_before = product.stock_quantity
        product.stock_quantity -= requested_item.quantity
        self.db.add(
          InventoryMovement(
            product_id=product.id,
            quantity_delta=-requested_item.quantity,
            quantity_before=quantity_before,
            quantity_after=product.stock_quantity,
            reason=f"COD order {order.order_code}",
          ),
        )

      unit_price = (
        product.price_vnd * 90 // 100
        if requested_item.order_type == "SUBSCRIPTION"
        else product.price_vnd
      )
      order.amount_vnd += unit_price * requested_item.quantity * cycles_for_line
      line_number += 1
      order.details.append(
        OrderDetail(
          line_number=line_number,
          product_id=product.id,
          item_type=requested_item.order_type,
          item_name=product.name,
          product_slug=product.slug,
          quantity=requested_item.quantity,
          unit_price_vnd=unit_price,
          retail_price_vnd=product.price_vnd,
        ),
      )
    payment.orders.append(order)
    if payload.payment_method == "PAYOS":
      try:
        add_order_holds(order, products, datetime.now(timezone.utc) + CHECKOUT_HOLD_TTL)
      except ReservationError as exc:
        raise OrderError(str(exc)) from exc
    return order

  def list_for_customer(self, customer_id: UUID) -> list[Order]:
    return list(
      self.db.scalars(
        select(Order)
        .where(Order.customer_id == customer_id)
        .order_by(Order.created_at.desc()),
      ),
    )

  def get_for_customer(self, order_id: UUID, customer_id: UUID) -> Order | None:
    return self.db.scalar(
      select(Order).where(
        Order.id == order_id,
        Order.customer_id == customer_id,
      ),
    )

  def get_for_public_tracking(self, order_code: str, customer_email: str) -> Order | None:
    return self.db.scalar(
      select(Order)
      .where(
        func.upper(Order.order_code) == order_code.strip().upper(),
        func.lower(Order.customer_email) == customer_email.strip().lower(),
      )
      .options(selectinload(Order.payments)),
    )

  def get_payment_for_customer(self, payment_id: UUID, customer_id: UUID) -> Payment | None:
    return self.db.scalar(
      select(Payment)
      .where(
        Payment.id == payment_id,
        Payment.customer_id == customer_id,
      ),
    )

  def get_payment_for_guest(self, payment_id: UUID, access_token: str) -> Payment | None:
    payment = self.db.scalar(
      select(Payment)
      .where(Payment.id == payment_id, Payment.customer_id.is_(None))
      .options(
        selectinload(Payment.orders).selectinload(Order.details),
      ),
    )
    if payment is None or payment.guest_access_token_hash is None:
      return None
    candidate_hash = hashlib.sha256(access_token.encode("utf-8")).hexdigest()
    if not hmac.compare_digest(payment.guest_access_token_hash, candidate_hash):
      return None
    return payment

  def get_by_payos_code(self, payos_order_code: int) -> Payment | None:
    return self.db.scalar(
      select(Payment)
      .where(Payment.payos_order_code == payos_order_code),
    )

  def get_latest_payment(self, order: Order) -> Payment | None:
    return max(order.payments, key=lambda payment: payment.created_at, default=None)

  def _create_subscription_delivery_orders(
    self,
    subscription: CustomerSubscription,
    source_order: Order,
    payment: Payment,
    *,
    first_cycle_number: int,
    cycle_count: int,
    first_scheduled_at: datetime,
  ) -> None:
    for cycle_offset in range(cycle_count):
      cycle_number = first_cycle_number + cycle_offset
      exists = self.db.scalar(
        select(Order.id).where(
          Order.subscription_id == subscription.id,
          Order.subscription_cycle_number == cycle_number,
        ),
      )
      if exists is not None:
        continue

      delivery_order = Order(
        order_code=_order_code(),
        order_type="SUBSCRIPTION",
        customer_id=subscription.customer_id,
        customer_email=source_order.customer_email,
        status="CONFIRMED",
        amount_vnd=0,
        recipient_name=source_order.recipient_name,
        recipient_phone=source_order.recipient_phone,
        shipping_address=source_order.shipping_address,
        pet_name=subscription.pet_name,
        subscription_frequency_days=subscription.frequency_days,
        pet_id=subscription.pet_id,
        subscription_id=subscription.id,
        subscription_cycle_number=cycle_number,
        scheduled_delivery_at=first_scheduled_at + timedelta(
          days=subscription.frequency_days * cycle_offset,
        ),
      )
      for line_number, detail in enumerate(
        (item for item in source_order.details if item.item_type == "SUBSCRIPTION"),
        start=1,
      ):
        delivery_order.details.append(
          OrderDetail(
            line_number=line_number,
            product_id=detail.product_id,
            item_type="SUBSCRIPTION",
            item_name=detail.item_name,
            product_slug=detail.product_slug,
            quantity=detail.quantity,
            unit_price_vnd=0,
            retail_price_vnd=detail.retail_price_vnd or detail.unit_price_vnd,
          ),
        )
      if not delivery_order.details:
        raise OrderError("A prepaid cycle has no items to ship")
      payment.orders.append(delivery_order)

  def settle_paid_payment(self, payment: Payment, *, commit: bool = True) -> bool:
    locked = lock_payment_obligation(self.db, payment)
    payment = locked.payment
    if payment.status in {"PAID", "REVIEW_REQUIRED"}:
      return False
    now = datetime.now(timezone.utc)
    reason = None
    if not locked.orders or len(locked.states) != len(locked.orders):
      reason = "LEGACY_RESERVATION_UNKNOWN"
    elif any(state.current_payment_id != payment.id or state.settled_payment_id is not None
             for state in locked.states.values()):
      reason = "SUPERSEDED_OR_ALREADY_SETTLED"
    elif any(state.holds_expired_at is not None or (state.expires_at is not None and aware_utc(state.expires_at) <= now)
             for state in locked.states.values()):
      self._release_locked_holds(locked, "PAYMENT_HOLD_EXPIRED", now, expired=True)
      self.db.flush()
      reason = "PAYMENT_AFTER_HOLD_EXPIRED"
    bookings = lock_payment_bookings(self.db, locked.orders)
    if reason is None and (
      any(order.order_type == "GROOMING" and order.id not in bookings for order in locked.orders)
      or any(booking.status != "pending" or booking_starts_at(booking) <= now for booking in bookings.values())
    ):
      reason = "BOOKING_NO_LONGER_AVAILABLE"
    rows = held_reservations(self.db, [order.id for order in locked.orders])
    products = lock_products(self.db, [row.product_id for row in rows])
    if reason is None:
      try:
        for order in locked.orders:
          verify_order_holds(order, rows, products)
      except ReservationError:
        reason = "OWNED_STOCK_UNAVAILABLE"
    if reason is not None:
      payment.status = "REVIEW_REQUIRED"
      payment.failure_reason = "Payment was received; fulfillment requires reconciliation"
      if payment.review is None:
        payment.review = PaymentReview(reason=reason, amount_received_vnd=payment.amount_vnd)
      if commit:
        self.db.commit()
      return False
    for order in locked.orders:
      if order.order_type == "RETAIL":
        consume_holds(self.db, [row for row in rows if row.order_id == order.id], products,
                      expected_quantities(order), f"Paid order {order.order_code}")
      elif order.order_type == "SUBSCRIPTION":
        subscription = (
          self.db.get(CustomerSubscription, order.subscription_id)
          if order.subscription_id is not None
          else None
        )
        subscription_items = [
          {
            "product_id": str(detail.product_id),
            "name": detail.item_name,
            "slug": detail.product_slug or "",
            "quantity": detail.quantity,
            "unit_price_vnd": detail.unit_price_vnd,
            "order_type": "SUBSCRIPTION",
          }
          for detail in order.details
          if detail.item_type == "SUBSCRIPTION" and detail.product_id is not None
        ]
        purchased_cycles = order.subscription_cycles or 1
        if subscription is not None:
          previous_cycles_remaining = subscription.cycles_remaining
          first_cycle_number = subscription.cycles_purchased + 1
          schedule_anchor = subscription.next_billing_at
          if schedule_anchor.tzinfo is None:
            schedule_anchor = schedule_anchor.replace(tzinfo=timezone.utc)
          first_scheduled_at = max(schedule_anchor, now) + timedelta(
            days=subscription.frequency_days * previous_cycles_remaining,
          )
          if previous_cycles_remaining == 0:
            first_scheduled_at += timedelta(days=7)
          subscription.cycles_purchased += purchased_cycles
          subscription.cycles_remaining += purchased_cycles
          subscription.status = "ACTIVE"
          if previous_cycles_remaining == 0:
            subscription.next_billing_at = first_scheduled_at
        elif order.pet_id is not None:
          first_scheduled_at = now + timedelta(days=7)
          subscription = CustomerSubscription(
            customer_id=order.customer_id,
            pet_id=order.pet_id,
            initial_order_id=order.id,
            pet_name=order.pet_name or "Pet",
            frequency_days=order.subscription_frequency_days or 30,
            cycles_purchased=purchased_cycles,
            cycles_remaining=purchased_cycles,
            cycles_delivered=0,
            status="ACTIVE",
            next_billing_at=first_scheduled_at,
            items=subscription_items,
          )
          self.db.add(subscription)
          self.db.flush()
          first_cycle_number = 1
        else:
          raise OrderError("A subscription order requires a linked pet profile")
        self._create_subscription_delivery_orders(
          subscription,
          order,
          payment,
          first_cycle_number=first_cycle_number,
          cycle_count=purchased_cycles,
          first_scheduled_at=first_scheduled_at,
        )
        for reservation in rows:
          if reservation.order_id == order.id:
            reservation.expires_at = None
      elif order.order_type == "GROOMING":
        if order.id not in bookings:
          raise OrderError("The paid booking is unavailable")
        booking = bookings[order.id]
        booking.status = "accepted"
        if booking.customer_id is not None:
          create_notification(self.db, booking.customer_id, "grooming.booking_accepted", {
            "booking_id": str(booking.id), "service_name": booking.service_name,
            "pet_name": booking.pet_name, "booking_date": booking.booking_date.isoformat(),
            "starts_at": booking.starts_at.isoformat(), "status": booking.status,
          })
      order.status = "CONFIRMED"
      locked.states[order.id].settled_payment_id = payment.id
      locked.states[order.id].expires_at = None
    payment.status = "PAID"
    payment.failure_reason = None
    if commit:
      self.db.commit()
      self.db.refresh(payment)
    return True

  def fail_payment(self, payment: Payment, reason: str, *, commit: bool = True) -> bool:
    locked = lock_payment_obligation(self.db, payment)
    payment = locked.payment
    if payment.status in {"PAID", "FAILED", "REVIEW_REQUIRED"}:
      return False
    self._release_locked_holds(locked, "PAYMENT_FAILED", datetime.now(timezone.utc))
    payment.status = "FAILED"
    payment.failure_reason = reason[:500]
    for order in locked.orders:
      state = locked.states.get(order.id)
      if state is None or state.current_payment_id != payment.id or state.settled_payment_id is not None:
        continue
      if order.subscription_id is not None:
        subscription = self.db.get(CustomerSubscription, order.subscription_id)
        if subscription is not None and subscription.cycles_remaining == 0:
          subscription.status = "PAYMENT_FAILED"
    if commit:
      self.db.commit()
    return True

  def _release_locked_holds(self, locked: LockedPaymentObligation, reason: str, now: datetime, *, expired: bool = False) -> bool:
    orders = [order for order in locked.orders if order.id in locked.states
              and locked.states[order.id].current_payment_id == locked.payment.id
              and locked.states[order.id].settled_payment_id is None]
    bookings = lock_payment_bookings(self.db, orders)
    rows = held_reservations(self.db, [order.id for order in orders])
    products = lock_products(self.db, [row.product_id for row in rows])
    try:
      release_holds(rows, products, reason)
    except ReservationError as exc:
      raise OrderError(str(exc)) from exc
    for order in orders:
      order.status = "CANCELLED"
      state = locked.states[order.id]
      if expired:
        state.holds_expired_at = now
      else:
        state.expires_at = None
      booking = bookings.get(order.id)
      if booking is not None and booking.status == "pending":
        booking.status = "cancelled"
        booking.cancellation_reason = reason
    return bool(orders)

  def expire_payment_holds(self, payment: Payment, *, now: datetime | None = None, commit: bool = True) -> bool:
    now = now or datetime.now(timezone.utc)
    locked = lock_payment_obligation(self.db, payment)
    if locked.payment.status != "PENDING" or not any(
      state.current_payment_id == payment.id and state.settled_payment_id is None
      and state.holds_expired_at is None and state.expires_at is not None
      and aware_utc(state.expires_at) <= now for state in locked.states.values()
    ):
      return False
    changed = self._release_locked_holds(locked, "PAYMENT_HOLD_EXPIRED", now, expired=True)
    if commit:
      self.db.commit()
    return changed

  def reopen_payment(self, payment: Payment, *, guest_access_token: str | None = None) -> Payment:
    original_guest_token = guest_access_token or getattr(payment, "guest_access_token", None)
    locked = lock_payment_obligation(self.db, payment)
    payment = locked.payment
    if not locked.orders or len(locked.states) != len(locked.orders):
      raise OrderError("Legacy payment holds need reconciliation before retry")
    current_ids = {state.current_payment_id for state in locked.states.values()}
    if len(current_ids) != 1 or any(state.settled_payment_id is not None for state in locked.states.values()):
      raise OrderError("The orders have already been settled or need reconciliation")
    current = self.db.get(Payment, next(iter(current_ids)))
    if current is not None and current.status == "PENDING":
      if payment.customer_id is None:
        if not original_guest_token:
          raise OrderError("The guest payment credential is required")
        current.guest_access_token_hash = hashlib.sha256(original_guest_token.encode()).hexdigest()
        current.guest_access_token = original_guest_token
      self.db.commit()
      return current
    if payment.payment_method != "PAYOS" or payment.status != "FAILED":
      raise OrderError("Only failed PayOS payments can be retried")
    if current is None or current.status != "FAILED":
      raise OrderError("Verify the current payment before creating another attempt")
    orders = locked.orders
    bookings = lock_payment_bookings(self.db, orders)
    deadline = datetime.now(timezone.utc) + CHECKOUT_HOLD_TTL
    for booking in bookings.values():
      try:
        GroomingBookingRepository(self.db).reopen_checkout_booking(booking)
      except (BookingCapacityError, BookingUnavailableError) as exc:
        raise OrderError(str(exc)) from exc
      deadline = min(deadline, booking_starts_at(booking))
    products = lock_products(self.db, [product_id for order in orders for product_id in expected_quantities(order)])
    try:
      for order in orders:
        add_order_holds(order, products, deadline)
        order.status = "PENDING_PAYMENT"
    except ReservationError as exc:
      raise OrderError(str(exc)) from exc

    retry = Payment(
      payment_code=_payment_code(),
      customer_id=payment.customer_id,
      amount_vnd=sum(order.amount_vnd for order in orders),
      payment_method="PAYOS",
      status="PENDING",
      payos_order_code=_payos_code(),
      orders=orders,
    )
    guest_access_token = None
    if payment.customer_id is None:
      if not original_guest_token:
        raise OrderError("The guest payment credential is required")
      guest_access_token = original_guest_token
      retry.guest_access_token_hash = hashlib.sha256(
        guest_access_token.encode("utf-8"),
      ).hexdigest()
    self.db.add(retry)
    self.db.flush()
    for state in locked.states.values():
      state.current_payment_id = retry.id
      state.expires_at = deadline
      state.holds_expired_at = None
    self.db.commit()
    self.db.refresh(retry)
    if guest_access_token is not None:
      retry.guest_access_token = guest_access_token
    return retry
