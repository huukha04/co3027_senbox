import axios from "axios"
import axiosInstance from "@/api/axiosInstance"
import type { CartLine } from "@/api/products"

const CHECKOUT_REQUEST_TIMEOUT_MS = 40_000
const PAYMENT_CHECK_TIMEOUT_MS = 20_000
const PAYMENT_CANCEL_TIMEOUT_MS = 60_000
const GUEST_PAYMENT_TOKEN_PREFIX = "senbox_guest_payment_token:"
const CHECKOUT_IDEMPOTENCY_KEY = "senbox_checkout_idempotency_key"

export type Order = {
  id: string
  guest_access_token?: string | null
  order_code: string
  order_type: "RETAIL" | "SUBSCRIPTION" | "MIXED" | "GROOMING"
  status: string
  payment_status: string
  payment_method: "PAYOS" | "COD"
  amount_vnd: number
  items: OrderItem[]
  recipient_name: string | null
  recipient_phone: string | null
  shipping_address: string | null
  shipping_carrier: string | null
  tracking_number: string | null
  delivery_failure_reason: string | null
  pet_name: string | null
  subscription_frequency_days: 30 | 45 | 60 | null
  subscription_cycles: number | null
  subscription_cycle_number?: number | null
  scheduled_delivery_at?: string | null
  grooming_booking_id: string | null
  payment_id?: string | null
  checkout_url: string | null
  qr_code: string | null
  expires_at?: string | null
  holds_expired?: boolean
  failure_reason: string | null
  created_at: string
  orders?: Order[]
}

export type OrderItem = {
  product_id?: string | null
  name: string
  slug?: string | null
  quantity: number
  unit_price_vnd: number
  retail_price_vnd?: number | null
  order_type?: "RETAIL" | "SUBSCRIPTION" | "GROOMING"
}

export type PublicOrderTracking = {
  order_code: string
  order_type: "RETAIL" | "SUBSCRIPTION" | "MIXED" | "GROOMING"
  status: string
  payment_status: string
  payment_method: "PAYOS" | "COD"
  amount_vnd: number
  shipping_carrier: string | null
  tracking_number: string | null
  delivery_failure_reason: string | null
  scheduled_delivery_at: string | null
  created_at: string
}

export type CheckoutDetails = {
  payment_method: "PAYOS" | "COD"
  customer_email: string
  recipient_name?: string
  recipient_phone?: string
  shipping_address?: string
}

export type CheckoutRequest = CheckoutDetails & {
  items?: Array<{
    product_id: string
    quantity: number
    order_type: "RETAIL" | "SUBSCRIPTION"
  }>
  pet_id?: string
  pet_name?: string
  subscription_frequency_days?: 30
  subscription_cycles?: 1 | 3 | 6 | 12
  grooming?: {
    slot_id: string
    pet_name: string
    note?: string
    customer_name: string
    customer_phone: string
    customer_email: string
  }
}

export async function createCheckout(payload: CheckoutRequest): Promise<Order> {
  const { key, fingerprint } = await getCheckoutIdempotencyKey(payload)
  try {
    const { data } = await axiosInstance.post<Order>(
      "/checkout/orders",
      payload,
      {
        timeout: CHECKOUT_REQUEST_TIMEOUT_MS,
        headers: { "Idempotency-Key": key },
      },
    )
    rememberGuestPayment(data)
    clearCheckoutIdempotencyKey(key, fingerprint)
    return data
  } catch (error: unknown) {
    rememberSavedGuestPayment(error)
    throw error
  }
}

function clearCheckoutIdempotencyKey(key: string, fingerprint: string): void {
  const stored = sessionStorage.getItem(CHECKOUT_IDEMPOTENCY_KEY)
  if (!stored) return
  try {
    const current = JSON.parse(stored) as { key?: unknown; fingerprint?: unknown }
    if (current.key === key && current.fingerprint === fingerprint) {
      sessionStorage.removeItem(CHECKOUT_IDEMPOTENCY_KEY)
    }
  } catch {
    sessionStorage.removeItem(CHECKOUT_IDEMPOTENCY_KEY)
  }
}

async function getCheckoutIdempotencyKey(
  payload: CheckoutRequest,
): Promise<{ key: string; fingerprint: string }> {
  if (!globalThis.crypto?.subtle || !globalThis.crypto.randomUUID) {
    throw new Error("Secure browser cryptography is required to start checkout.")
  }
  const serialized = JSON.stringify(payload)
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(serialized),
  )
  const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("")
  const stored = sessionStorage.getItem(CHECKOUT_IDEMPOTENCY_KEY)
  if (stored) {
    try {
      const parsed = JSON.parse(stored) as { key?: unknown; fingerprint?: unknown }
      if (parsed.fingerprint === fingerprint && typeof parsed.key === "string") {
        return { key: parsed.key, fingerprint }
      }
    } catch {
      sessionStorage.removeItem(CHECKOUT_IDEMPOTENCY_KEY)
    }
  }
  const key = globalThis.crypto.randomUUID()
  sessionStorage.setItem(CHECKOUT_IDEMPOTENCY_KEY, JSON.stringify({ key, fingerprint }))
  return { key, fingerprint }
}

export function saveGuestPaymentToken(paymentId: string, token: string): void {
  sessionStorage.setItem(`${GUEST_PAYMENT_TOKEN_PREFIX}${paymentId}`, token)
}

function rememberGuestPayment(payment: Order): void {
  if (payment.guest_access_token) {
    saveGuestPaymentToken(payment.id, payment.guest_access_token)
  }
}

function rememberSavedGuestPayment(error: unknown): void {
  const paymentId = getSavedPaymentIdFromError(error)
  const token = getGuestPaymentTokenFromError(error)
  if (paymentId && token) saveGuestPaymentToken(paymentId, token)
}

function getGuestPaymentConfig(paymentId: string): { headers?: Record<string, string> } {
  const token = sessionStorage.getItem(`${GUEST_PAYMENT_TOKEN_PREFIX}${paymentId}`)
  return token ? { headers: { "X-Guest-Payment-Token": token } } : {}
}

export function getOrderErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) return fallback
  const detail = error.response?.data?.detail
  if (typeof detail === "string") return detail
  if (typeof detail === "object" && detail !== null && "message" in detail) {
    const message = (detail as { message?: unknown }).message
    if (typeof message === "string") return message
  }
  return fallback
}

export function getSavedPaymentIdFromError(error: unknown): string | null {
  if (axios.isAxiosError<{ detail?: unknown }>(error)) {
    const detail = error.response?.data?.detail
    if (
      typeof detail === "object"
      && detail !== null
      && "payment_id" in detail
      && typeof detail.payment_id === "string"
    ) return detail.payment_id
  }
  const detail = getOrderErrorMessage(error, "")
  const match = detail.match(
    /\bPayment\s+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\s+is saved and can be retried\b/i,
  )
  return match?.[1] ?? null
}

export function getGuestPaymentTokenFromError(error: unknown): string | null {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) return null
  const detail = error.response?.data?.detail
  if (
    typeof detail === "object"
    && detail !== null
    && "guest_access_token" in detail
    && typeof detail.guest_access_token === "string"
  ) return detail.guest_access_token
  return null
}

export async function createCheckoutFromCart(
  cart: CartLine[],
  details: CheckoutDetails,
): Promise<Order> {
  return createCheckout({
    ...details,
    items: cart.map((line) => ({
      product_id: line.productId,
      quantity: line.quantity,
      order_type: "RETAIL",
    })),
  })
}

export async function getCustomerOrder(orderId: string): Promise<Order> {
  const { data } = await axiosInstance.get<Order>(
    `/payments/${encodeURIComponent(orderId)}`,
    getGuestPaymentConfig(orderId),
  )
  return data
}

export async function checkCustomerOrderPayment(paymentId: string): Promise<Order> {
  const { data } = await axiosInstance.post<Order>(
    `/payments/${encodeURIComponent(paymentId)}/check`,
    undefined,
    { timeout: PAYMENT_CHECK_TIMEOUT_MS, ...getGuestPaymentConfig(paymentId) },
  )
  return data
}

export async function getCustomerOrderByCode(orderCode: string): Promise<Order> {
  const { data } = await axiosInstance.get<Order>(
    `/orders/by-code/${encodeURIComponent(orderCode)}`,
  )
  return data
}

export async function lookupPublicOrderStatus(
  orderCode: string,
  customerEmail: string,
): Promise<PublicOrderTracking> {
  const { data } = await axiosInstance.post<PublicOrderTracking>("/orders/track", {
    order_code: orderCode,
    customer_email: customerEmail,
  })
  return data
}

export async function retryCustomerOrderPayment(paymentId: string): Promise<Order> {
  try {
    const { data } = await axiosInstance.post<Order>(
      `/payments/${encodeURIComponent(paymentId)}/retry`,
      undefined,
      { timeout: CHECKOUT_REQUEST_TIMEOUT_MS, ...getGuestPaymentConfig(paymentId) },
    )
    rememberGuestPayment(data)
    return data
  } catch (error: unknown) {
    // The payment can be saved before the provider fails to create its link.
    rememberSavedGuestPayment(error)
    throw error
  }
}

export async function cancelCustomerOrderPayment(paymentId: string): Promise<Order> {
  const { data } = await axiosInstance.post<Order>(
    `/payments/${encodeURIComponent(paymentId)}/cancel`,
    undefined,
    { timeout: PAYMENT_CANCEL_TIMEOUT_MS, ...getGuestPaymentConfig(paymentId) },
  )
  return data
}
