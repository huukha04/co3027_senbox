from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.features.orders.models import Order
from app.features.payments.models import Payment


class AdminTransactionOrderResponse(BaseModel):
  id: UUID
  order_code: str
  order_type: str
  status: str
  amount_vnd: int
  subscription_cycles: int | None = None
  subscription_cycle_number: int | None = None
  created_at: datetime

  @classmethod
  def from_order(cls, order: Order) -> "AdminTransactionOrderResponse":
    return cls(
      id=order.id,
      order_code=order.order_code,
      order_type=order.order_type,
      status=order.status,
      amount_vnd=order.amount_vnd,
      subscription_cycles=order.subscription_cycles,
      subscription_cycle_number=order.subscription_cycle_number,
      created_at=order.created_at,
    )


class AdminTransactionResponse(BaseModel):
  id: UUID
  payment_code: str
  customer_email: str
  payment_method: str
  status: str
  amount_vnd: int
  payos_order_code: int | None
  payos_payment_link_id: str | None
  failure_reason: str | None
  review_reason: str | None = None
  amount_received_vnd: int | None = None
  created_at: datetime
  orders: list[AdminTransactionOrderResponse]

  @classmethod
  def from_payment(
    cls,
    payment: Payment,
    customer_email: str | None,
  ) -> "AdminTransactionResponse":
    return cls(
      id=payment.id,
      payment_code=payment.payment_code,
      customer_email=customer_email or next(
        (order.customer_email for order in payment.orders if order.customer_email),
        "",
      ),
      payment_method=payment.payment_method,
      status=payment.status,
      amount_vnd=payment.amount_vnd,
      payos_order_code=payment.payos_order_code,
      payos_payment_link_id=payment.payos_payment_link_id,
      failure_reason=payment.failure_reason,
      review_reason=payment.review.reason if payment.review is not None else None,
      amount_received_vnd=payment.review.amount_received_vnd if payment.review is not None else None,
      created_at=payment.created_at,
      orders=[
        AdminTransactionOrderResponse.from_order(order)
        for order in sorted(payment.orders, key=lambda item: item.created_at)
      ],
    )


class AdminTransactionPageResponse(BaseModel):
  items: list[AdminTransactionResponse]
  total: int
  limit: int
  offset: int
