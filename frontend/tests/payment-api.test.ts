import { beforeEach, describe, expect, it, vi } from "vitest"
import axiosInstance from "@/api/axiosInstance"
import {
  cancelCustomerOrderPayment,
  checkCustomerOrderPayment,
  createCheckout,
  getCustomerOrder,
  getSavedPaymentIdFromError,
  retryCustomerOrderPayment,
  saveGuestPaymentToken,
  type CheckoutRequest,
} from "@/api/orders"
import { apiError, NEXT_PAYMENT_ID, PAYMENT_ID, payment } from "./payment-fixtures"

vi.mock("@/api/axiosInstance", () => ({ default: { post: vi.fn(), get: vi.fn() } }))

const post = vi.mocked(axiosInstance.post)
const get = vi.mocked(axiosInstance.get)
const tokenKey = (id: string) => `senbox_guest_payment_token:${id}`
const checkoutOptions = expect.objectContaining({
  timeout: 40000,
  headers: expect.objectContaining({ "Idempotency-Key": expect.any(String) }),
})
const checkout: CheckoutRequest = {
  payment_method: "PAYOS",
  customer_email: "guest@example.test",
  items: [{ product_id: "product-test", quantity: 1, order_type: "RETAIL" }],
}

beforeEach(() => {
  vi.resetAllMocks()
  sessionStorage.clear()
})

describe("guest payment recovery", () => {
  it("keeps the successful checkout token for the return page GET and check", async () => {
    post.mockResolvedValueOnce({ data: payment({ guest_access_token: "test-guest-token" }) })
    await createCheckout(checkout)
    get.mockResolvedValueOnce({ data: payment() })
    post.mockResolvedValueOnce({ data: payment() })

    await getCustomerOrder(PAYMENT_ID)
    await checkCustomerOrderPayment(PAYMENT_ID)

    const headers = { "X-Guest-Payment-Token": "test-guest-token" }
    expect(get).toHaveBeenCalledWith(`/payments/${PAYMENT_ID}`, { headers })
    expect(post).toHaveBeenLastCalledWith(`/payments/${PAYMENT_ID}/check`, undefined, expect.objectContaining({ headers, timeout: 20000 }))
  })

  it.each(["retail", "grooming"])("preserves the saved %s payment capability before rethrowing a provider 502", async (kind) => {
    const cause = apiError(502, {
      message: "Payment is saved; provider unavailable",
      payment_id: PAYMENT_ID,
      guest_access_token: "test-recovery-token",
    })
    post.mockRejectedValueOnce(cause)
    const payload = kind === "retail" ? checkout : {
      payment_method: "PAYOS" as const,
      customer_email: "guest@example.test",
      grooming: {
        slot_id: "slot-test",
        pet_name: "Mochi",
        customer_name: "Test guest",
        customer_phone: "0900000000",
        customer_email: "guest@example.test",
      },
    }

    await expect(createCheckout(payload)).rejects.toBe(cause)

    expect(getSavedPaymentIdFromError(cause)).toBe(PAYMENT_ID)
    expect(post).toHaveBeenCalledWith("/checkout/orders", payload, checkoutOptions)
    expect(sessionStorage.getItem(tokenKey(PAYMENT_ID))).toBe("test-recovery-token")
    get.mockResolvedValueOnce({ data: payment({ checkout_url: null, qr_code: null }) })
    await getCustomerOrder(PAYMENT_ID)
    expect(get).toHaveBeenLastCalledWith(`/payments/${PAYMENT_ID}`, { headers: { "X-Guest-Payment-Token": "test-recovery-token" } })
  })

  it("reuses the initial checkout key after a lost response and clears it after success", async () => {
    post.mockRejectedValueOnce(new Error("connection lost"))
    await expect(createCheckout(checkout)).rejects.toThrow("connection lost")
    const firstKey = vi.mocked(axiosInstance.post).mock.calls[0][2]?.headers?.["Idempotency-Key"]

    post.mockResolvedValueOnce({ data: payment() })
    await createCheckout(checkout)
    const retryKey = vi.mocked(axiosInstance.post).mock.calls[1][2]?.headers?.["Idempotency-Key"]

    expect(firstKey).toEqual(expect.any(String))
    expect(retryKey).toBe(firstKey)
    expect(sessionStorage.getItem("senbox_checkout_idempotency_key")).toBeNull()
  })

  it("starts a separate idempotency attempt when the checkout payload changes", async () => {
    post.mockRejectedValueOnce(new Error("connection lost"))
    await expect(createCheckout(checkout)).rejects.toThrow("connection lost")
    const firstKey = vi.mocked(axiosInstance.post).mock.calls[0][2]?.headers?.["Idempotency-Key"]

    post.mockRejectedValueOnce(new Error("connection lost"))
    await expect(createCheckout({
      ...checkout,
      items: [{ product_id: "product-test", quantity: 2, order_type: "RETAIL" }],
    })).rejects.toThrow("connection lost")
    const nextKey = vi.mocked(axiosInstance.post).mock.calls[1][2]?.headers?.["Idempotency-Key"]

    expect(nextKey).not.toBe(firstKey)
  })

  it("authorizes a retry with the old token and binds the returned token to the new ID", async () => {
    saveGuestPaymentToken(PAYMENT_ID, "test-old-token")
    post.mockResolvedValueOnce({ data: payment({ id: NEXT_PAYMENT_ID, guest_access_token: "test-next-token" }) })

    const retried = await retryCustomerOrderPayment(PAYMENT_ID)

    expect(retried.id).toBe(NEXT_PAYMENT_ID)
    expect(post).toHaveBeenCalledWith(`/payments/${PAYMENT_ID}/retry`, undefined, expect.objectContaining({ headers: { "X-Guest-Payment-Token": "test-old-token" }, timeout: 40000 }))
    expect(sessionStorage.getItem(tokenKey(NEXT_PAYMENT_ID))).toBe("test-next-token")
    expect(sessionStorage.getItem(tokenKey(PAYMENT_ID))).toBe("test-old-token")
    post.mockResolvedValueOnce({ data: payment({ id: NEXT_PAYMENT_ID }) })
    await checkCustomerOrderPayment(NEXT_PAYMENT_ID)
    expect(post).toHaveBeenLastCalledWith(`/payments/${NEXT_PAYMENT_ID}/check`, undefined, expect.objectContaining({ headers: { "X-Guest-Payment-Token": "test-next-token" } }))
  })

  it("keeps a new retry capability even when the provider cannot create its link", async () => {
    saveGuestPaymentToken(PAYMENT_ID, "test-old-token")
    const cause = apiError(502, { payment_id: NEXT_PAYMENT_ID, guest_access_token: "test-new-recovery-token" })
    post.mockRejectedValueOnce(cause)

    await expect(retryCustomerOrderPayment(PAYMENT_ID)).rejects.toBe(cause)

    expect(sessionStorage.getItem(tokenKey(NEXT_PAYMENT_ID))).toBe("test-new-recovery-token")
    expect(getSavedPaymentIdFromError(cause)).toBe(NEXT_PAYMENT_ID)
  })

  it("does not remove an existing same-ID capability when a response omits it", async () => {
    saveGuestPaymentToken(PAYMENT_ID, "test-current-token")
    post.mockResolvedValueOnce({ data: payment() })
    await retryCustomerOrderPayment(PAYMENT_ID)
    expect(sessionStorage.getItem(tokenKey(PAYMENT_ID))).toBe("test-current-token")
  })

  it("does not copy an old capability to a new ID without a server-issued token", async () => {
    saveGuestPaymentToken(PAYMENT_ID, "test-current-token")
    post.mockResolvedValueOnce({ data: payment({ id: NEXT_PAYMENT_ID }) })
    await retryCustomerOrderPayment(PAYMENT_ID)
    expect(sessionStorage.getItem(tokenKey(NEXT_PAYMENT_ID))).toBeNull()
  })

  it("sends guest ownership to the server when cancelling and uses its returned status", async () => {
    saveGuestPaymentToken(PAYMENT_ID, "test-current-token")
    post.mockResolvedValueOnce({ data: payment({ payment_status: "PAID" }) })

    const result = await cancelCustomerOrderPayment(PAYMENT_ID)

    expect(result.payment_status).toBe("PAID")
    expect(post).toHaveBeenCalledWith(`/payments/${PAYMENT_ID}/cancel`, undefined, expect.objectContaining({ headers: { "X-Guest-Payment-Token": "test-current-token" }, timeout: 60000 }))
  })
})
