import { AxiosError, AxiosHeaders } from "axios"
import type { Order } from "@/api/orders"

export const PAYMENT_ID = "f75e42d2-699b-4dd0-b58d-8a7ea87e2ec1"
export const NEXT_PAYMENT_ID = "f75e42d2-699b-4dd0-b58d-8a7ea87e2ec2"

export function payment(overrides: Partial<Order> = {}): Order {
  return {
    id: PAYMENT_ID,
    order_code: "PAY-TEST-001",
    order_type: "RETAIL",
    status: "PENDING",
    payment_status: "PENDING",
    payment_method: "PAYOS",
    amount_vnd: 150000,
    items: [],
    recipient_name: null,
    recipient_phone: null,
    shipping_address: null,
    shipping_carrier: null,
    tracking_number: null,
    delivery_failure_reason: null,
    pet_name: null,
    subscription_frequency_days: null,
    subscription_cycles: null,
    grooming_booking_id: null,
    checkout_url: "https://pay.payos.vn/web/test-payment",
    qr_code: "test-bank-transfer-qr",
    failure_reason: null,
    expires_at: "2026-12-07T12:30:00Z",
    holds_expired: false,
    created_at: "2026-12-07T12:00:00Z",
    ...overrides,
  }
}

export function apiError(status: number, detail: unknown = "Unavailable"): AxiosError {
  return new AxiosError("Request failed", AxiosError.ERR_BAD_RESPONSE, undefined, undefined, {
    status,
    statusText: "Error",
    data: { detail },
    headers: {},
    config: { headers: new AxiosHeaders() },
  })
}
