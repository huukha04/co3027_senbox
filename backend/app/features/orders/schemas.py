from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.shared.delivery_area import require_supported_delivery_address


OrderType = Literal["RETAIL", "SUBSCRIPTION", "MIXED", "GROOMING"]
PaymentMethod = Literal["PAYOS", "COD"]
SubscriptionFrequency = Literal[30, 45, 60]
SubscriptionFrequencyRequest = Literal[30]
SubscriptionCycles = Literal[1, 3, 6, 12]


class OrderItemRequest(BaseModel):
  product_id: UUID
  quantity: int = Field(ge=1, le=99)
  order_type: Literal["RETAIL", "SUBSCRIPTION"] = "RETAIL"


class GroomingCheckoutRequest(BaseModel):
  slot_id: UUID
  pet_name: str = Field(min_length=1, max_length=120)
  note: str = Field(default="", max_length=2000)
  customer_name: str = Field(min_length=2, max_length=120)
  customer_phone: str = Field(min_length=6, max_length=32)
  customer_email: EmailStr


class CheckoutCreateRequest(BaseModel):
  payment_method: PaymentMethod = "PAYOS"
  customer_email: EmailStr
  items: list[OrderItemRequest] = Field(default_factory=list, max_length=50)
  recipient_name: str | None = Field(default=None, min_length=2, max_length=120)
  recipient_phone: str | None = Field(default=None, min_length=9, max_length=32)
  shipping_address: str | None = Field(default=None, min_length=5, max_length=1000)

  @field_validator("shipping_address")
  @classmethod
  def require_delivery_area(cls, value: str | None) -> str | None:
    return require_supported_delivery_address(value)
  pet_id: UUID | None = None
  pet_name: str | None = Field(default=None, min_length=1, max_length=50)
  subscription_frequency_days: SubscriptionFrequencyRequest | None = None
  subscription_cycles: SubscriptionCycles | None = None
  grooming: GroomingCheckoutRequest | None = None

  @model_validator(mode="after")
  def validate_checkout(self) -> "CheckoutCreateRequest":
    if not self.items and self.grooming is None:
      raise ValueError("Checkout must contain at least one item or grooming appointment")
    item_types = {item.order_type for item in self.items}
    has_subscription = "SUBSCRIPTION" in item_types
    has_shipping_items = bool(self.items)

    if has_shipping_items and not all(
      (self.recipient_name, self.recipient_phone, self.shipping_address),
    ):
      raise ValueError("Shipping contact and address are required for product orders")
    if has_subscription:
      if (
        self.pet_id is None
        or not self.pet_name
        or self.subscription_frequency_days is None
        or self.subscription_cycles is None
      ):
        raise ValueError("Subscription orders require pet details, frequency, and a prepaid cycle package")
    elif any((
      self.pet_id is not None,
      self.pet_name is not None,
      self.subscription_frequency_days is not None,
      self.subscription_cycles is not None,
    )):
      raise ValueError("Subscription details are only valid when the cart contains a subscription box")
    if self.payment_method == "COD" and (has_subscription or self.grooming is not None):
      raise ValueError("COD is only available for retail orders")
    return self


class OrderCreateRequest(BaseModel):
  order_type: OrderType = "RETAIL"
  payment_method: PaymentMethod = "PAYOS"
  items: list[OrderItemRequest] = Field(default_factory=list, max_length=50)
  recipient_name: str | None = Field(default=None, min_length=2, max_length=120)
  recipient_phone: str | None = Field(default=None, min_length=9, max_length=32)
  shipping_address: str | None = Field(default=None, min_length=5, max_length=1000)

  @field_validator("shipping_address")
  @classmethod
  def require_delivery_area(cls, value: str | None) -> str | None:
    return require_supported_delivery_address(value)
  grooming_booking_id: UUID | None = None
  pet_id: UUID | None = None
  pet_name: str | None = Field(default=None, min_length=1, max_length=50)
  subscription_frequency_days: SubscriptionFrequencyRequest | None = None
  subscription_cycles: SubscriptionCycles | None = None

  @model_validator(mode="after")
  def validate_order_payload(self) -> "OrderCreateRequest":
    if self.order_type == "GROOMING":
      if self.grooming_booking_id is None or self.items or self.pet_id or self.pet_name or self.subscription_frequency_days:
        raise ValueError("Grooming orders require a booking and cannot contain product items")
      if self.payment_method != "PAYOS":
        raise ValueError("Grooming orders must use PayOS")
      return self
    if not self.items or self.grooming_booking_id is not None:
      raise ValueError("Product orders require items and cannot include a grooming booking")
    line_types = {item.order_type for item in self.items}
    expected_type = (
      "MIXED" if len(line_types) > 1
      else "SUBSCRIPTION" if "SUBSCRIPTION" in line_types
      else "RETAIL"
    )
    if self.order_type != expected_type:
      raise ValueError("Order type must match the types of its product items")
    if "SUBSCRIPTION" in line_types:
      if (
        not self.pet_name
        or self.subscription_frequency_days is None
        or self.pet_id is None
        or self.subscription_cycles is None
      ):
        raise ValueError("Subscription orders require a pet profile, pet name, frequency, and prepaid cycles")
    elif any((self.pet_id is not None, self.pet_name is not None, self.subscription_frequency_days is not None)):
      raise ValueError("Subscription details are only valid for subscription orders")
    if self.payment_method == "COD" and "SUBSCRIPTION" in line_types:
      raise ValueError("COD is only available for retail orders")
    if not self.recipient_name or not self.recipient_phone or not self.shipping_address:
      raise ValueError("Shipping contact and address are required")
    return self


class OrderResponse(BaseModel):
  id: UUID
  order_code: str
  order_type: OrderType
  status: str
  payment_status: str
  payment_method: PaymentMethod
  amount_vnd: int
  items: list[dict[str, object]]
  recipient_name: str | None
  recipient_phone: str | None
  shipping_address: str | None
  shipping_carrier: str | None
  tracking_number: str | None
  delivery_failure_reason: str | None = None
  pet_id: UUID | None
  pet_name: str | None
  subscription_frequency_days: SubscriptionFrequency | None
  subscription_cycles: int | None
  subscription_cycle_number: int | None
  scheduled_delivery_at: datetime | None
  grooming_booking_id: UUID | None
  payment_id: UUID | None = None
  checkout_url: str | None = None
  qr_code: str | None = None
  failure_reason: str | None
  created_at: datetime

  @classmethod
  def from_order(cls, order, payment=None) -> "OrderResponse":
    latest_payment = payment or max(
      order.payments,
      key=lambda item: item.created_at,
      default=None,
    )
    return cls(
      id=order.id,
      order_code=order.order_code,
      order_type=order.order_type,
      status=order.status,
      payment_status="UNPAID" if latest_payment is None and order.status == "CONFIRMED"
      else "PENDING" if latest_payment is None
      else latest_payment.status,
      payment_method="COD" if latest_payment is None else latest_payment.payment_method,
      amount_vnd=order.amount_vnd,
      items=[
        {
          "product_id": detail.product_id,
          "name": detail.item_name,
          "slug": detail.product_slug,
          "quantity": detail.quantity,
          "unit_price_vnd": detail.unit_price_vnd,
          "retail_price_vnd": detail.retail_price_vnd,
          "order_type": detail.item_type,
        }
        for detail in order.details
      ],
      recipient_name=order.recipient_name,
      recipient_phone=order.recipient_phone,
      shipping_address=order.shipping_address,
      shipping_carrier=order.shipping_carrier,
      tracking_number=order.tracking_number,
      delivery_failure_reason=order.delivery_failure_reason,
      pet_id=order.pet_id,
      pet_name=order.pet_name,
      subscription_frequency_days=order.subscription_frequency_days,
      subscription_cycles=order.subscription_cycles,
      subscription_cycle_number=order.subscription_cycle_number,
      scheduled_delivery_at=order.scheduled_delivery_at,
      grooming_booking_id=order.grooming_booking_id,
      payment_id=None if latest_payment is None else latest_payment.id,
      checkout_url=None if latest_payment is None else latest_payment.payos_checkout_url,
      qr_code=None if latest_payment is None else latest_payment.payos_qr_code,
      failure_reason=None if latest_payment is None else latest_payment.failure_reason,
      created_at=order.created_at,
    )


class AdminOrderResponse(OrderResponse):
  customer_email: str

  @classmethod
  def from_order(cls, order) -> "AdminOrderResponse":
    response = OrderResponse.from_order(order)
    return cls(customer_email=order.customer_email, **response.model_dump())


class AdminOrderPageResponse(BaseModel):
  items: list[AdminOrderResponse]
  total: int
  limit: int
  offset: int


class PublicOrderTrackingRequest(BaseModel):
  order_code: str = Field(min_length=8, max_length=32)
  customer_email: EmailStr

  @field_validator("order_code")
  @classmethod
  def normalize_order_code(cls, value: str) -> str:
    return value.strip().upper()


class PublicOrderTrackingResponse(BaseModel):
  order_code: str
  order_type: OrderType
  status: str
  payment_status: str
  payment_method: PaymentMethod
  amount_vnd: int
  shipping_carrier: str | None
  tracking_number: str | None
  delivery_failure_reason: str | None = None
  scheduled_delivery_at: datetime | None
  created_at: datetime

  @classmethod
  def from_order(cls, order) -> "PublicOrderTrackingResponse":
    latest_payment = max(
      order.payments,
      key=lambda item: item.created_at,
      default=None,
    )
    return cls(
      order_code=order.order_code,
      order_type=order.order_type,
      status=order.status,
      payment_status=(
        "UNPAID" if latest_payment is None and order.status == "CONFIRMED"
        else "PENDING" if latest_payment is None
        else latest_payment.status
      ),
      payment_method="COD" if latest_payment is None else latest_payment.payment_method,
      amount_vnd=order.amount_vnd,
      shipping_carrier=order.shipping_carrier,
      tracking_number=order.tracking_number,
      delivery_failure_reason=order.delivery_failure_reason,
      scheduled_delivery_at=order.scheduled_delivery_at,
      created_at=order.created_at,
    )


class CheckoutResponse(BaseModel):
  id: UUID
  guest_access_token: str | None = None
  order_code: str
  order_type: OrderType
  status: str
  payment_status: str
  payment_method: PaymentMethod
  amount_vnd: int
  items: list[dict[str, object]]
  recipient_name: str | None
  recipient_phone: str | None
  shipping_address: str | None
  pet_id: UUID | None
  pet_name: str | None
  subscription_frequency_days: SubscriptionFrequency | None
  subscription_cycles: int | None
  grooming_booking_id: UUID | None
  checkout_url: str | None = None
  qr_code: str | None = None
  failure_reason: str | None
  created_at: datetime
  orders: list[OrderResponse]
  expires_at: datetime | None = None
  holds_expired: bool = False
  review_reason: str | None = None

  @classmethod
  def from_payment(cls, payment) -> "CheckoutResponse":
    purchase_orders = [
      order for order in payment.orders
      if order.subscription_cycle_number is None
    ]
    orders = [
      OrderResponse.from_order(order, payment)
      for order in sorted(purchase_orders, key=lambda item: item.created_at)
    ]
    order_types = {order.order_type for order in orders}
    first_shipping_order = next(
      (order for order in orders if order.shipping_address),
      None,
    )
    subscription_order = next(
      (order for order in orders if order.order_type == "SUBSCRIPTION"),
      None,
    )
    grooming_order = next(
      (order for order in orders if order.order_type == "GROOMING"),
      None,
    )
    states = [order.payment_state for order in purchase_orders if order.payment_state is not None]
    deadlines = [state.expires_at for state in states if state.expires_at is not None]
    return cls(
      id=payment.id,
      guest_access_token=getattr(payment, "guest_access_token", None),
      order_code=payment.payment_code,
      order_type=next(iter(order_types)) if len(order_types) == 1 else "MIXED",
      status="CONFIRMED" if payment.status == "PAID" else "CANCELLED" if payment.status == "FAILED" else "PENDING_PAYMENT",
      payment_status=payment.status,
      payment_method=payment.payment_method,
      amount_vnd=payment.amount_vnd,
      items=[item for order in orders for item in order.items],
      recipient_name=None if first_shipping_order is None else first_shipping_order.recipient_name,
      recipient_phone=None if first_shipping_order is None else first_shipping_order.recipient_phone,
      shipping_address=None if first_shipping_order is None else first_shipping_order.shipping_address,
      pet_id=None if subscription_order is None else subscription_order.pet_id,
      pet_name=None if subscription_order is None else subscription_order.pet_name,
      subscription_frequency_days=None if subscription_order is None else subscription_order.subscription_frequency_days,
      subscription_cycles=None if subscription_order is None else subscription_order.subscription_cycles,
      grooming_booking_id=None if grooming_order is None else grooming_order.grooming_booking_id,
      checkout_url=payment.payos_checkout_url,
      qr_code=payment.payos_qr_code,
      failure_reason=payment.failure_reason,
      created_at=payment.created_at,
      orders=orders,
      expires_at=payment.expires_at,
      holds_expired=payment.holds_expired,
      review_reason=payment.review.reason if payment.review is not None else None,
    )
