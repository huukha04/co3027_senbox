import { act, useState } from "react"
import { createRoot, type Root } from "react-dom/client"
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  cancelCustomerOrderPayment,
  checkCustomerOrderPayment,
  getCustomerOrder,
  getCustomerOrderByCode,
  lookupPublicOrderStatus,
  retryCustomerOrderPayment,
  type Order,
} from "@/api/orders"
import { LanguageContext, type Language } from "@/components/common/language-context"
import PaymentProcessingPage from "@/pages/customer/payment-processing"
import PaymentReturnRedirect from "@/pages/customer/payment-return"
import OrderTrackingPage from "@/pages/customer/order-tracking"
import PublicOrderTrackingPage from "@/pages/customer/public-order-tracking"
import { apiError, NEXT_PAYMENT_ID, PAYMENT_ID, payment } from "./payment-fixtures"

vi.mock("@/components/common/customer-auth-context", () => ({
  useCustomerAuth: () => ({ user: null }),
}))

vi.mock("@/api/orders", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/api/orders")>(),
  getCustomerOrder: vi.fn(),
  getCustomerOrderByCode: vi.fn(),
  lookupPublicOrderStatus: vi.fn(),
  checkCustomerOrderPayment: vi.fn(),
  retryCustomerOrderPayment: vi.fn(),
  cancelCustomerOrderPayment: vi.fn(),
}))

const getPayment = vi.mocked(getCustomerOrder)
const checkPayment = vi.mocked(checkCustomerOrderPayment)
const retryPayment = vi.mocked(retryCustomerOrderPayment)
const cancelPayment = vi.mocked(cancelCustomerOrderPayment)
let container: HTMLDivElement
let root: Root

function LocationDisplay() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}{location.search}</output>
}

function TestPage({ entry, initialLanguage }: { entry: string; initialLanguage: Language }) {
  const [language, setLanguage] = useState(initialLanguage)
  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      <button onClick={() => setLanguage(language === "en" ? "vi" : "en")}>Switch language</button>
      <MemoryRouter initialEntries={[entry]}>
        <Link to={`/payment/${NEXT_PAYMENT_ID}`}>Other payment</Link>
        <Routes>
          <Route path="/payment/return" element={<PaymentReturnRedirect />} />
          <Route path="/payment/cancel" element={<PaymentReturnRedirect />} />
          <Route path="/payment/:orderId" element={<PaymentProcessingPage />} />
          <Route path="/track-order" element={<PublicOrderTrackingPage />} />
          <Route path="/account/orders/:orderCode" element={<OrderTrackingPage />} />
        </Routes>
        <LocationDisplay />
      </MemoryRouter>
    </LanguageContext.Provider>
  )
}

async function renderPage(entry = `/payment/${PAYMENT_ID}`, language: Language = "en") {
  await act(async () => {
    root.render(<TestPage entry={entry} initialLanguage={language} />)
  })
}

async function advance(milliseconds: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(milliseconds) })
}

function button(label: string): HTMLButtonElement {
  const match = Array.from(container.querySelectorAll("button"))
    .find((element) => element.textContent?.trim() === label)
  if (!match) throw new Error(`Button not found: ${label}`)
  return match
}

async function click(label: string) {
  await act(async () => { button(label).click() })
}

function text(): string {
  return container.textContent ?? ""
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-12-07T12:00:00Z"))
  vi.resetAllMocks()
  getPayment.mockResolvedValue(payment())
  checkPayment.mockResolvedValue(payment())
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => { root.unmount() })
  container.remove()
  vi.useRealTimers()
})

describe("payment recovery page", () => {
  it("pauses offline and automatically verifies the same payment after the initial polling window", async () => {
    await renderPage()
    await advance(0)
    const calls = checkPayment.mock.calls.length
    await act(async () => { window.dispatchEvent(new Event("offline")) })
    expect(text()).toContain("Connection lost.")
    await advance(65_000)
    expect(checkPayment).toHaveBeenCalledTimes(calls)
    checkPayment.mockResolvedValue(payment({ payment_status: "PAID", status: "CONFIRMED" }))
    await act(async () => { window.dispatchEvent(new Event("online")) })
    await advance(0)
    expect(checkPayment).toHaveBeenLastCalledWith(PAYMENT_ID)
    expect(text()).toContain("The payment was successful.")
    expect(retryPayment).not.toHaveBeenCalled()
  })

  it("reloads a saved payment after the initial load failed and connectivity returns", async () => {
    getPayment.mockRejectedValueOnce(new Error("network unavailable"))
    await renderPage()
    await act(async () => { window.dispatchEvent(new Event("offline")) })
    expect(button("Reload payment").disabled).toBe(true)
    await act(async () => { window.dispatchEvent(new Event("online")) })
    expect(getPayment).toHaveBeenCalledTimes(2)
    expect(text()).toContain("PAY-TEST-001")
  })

  it("renders the saved payment before a provider check completes and retains it when the check fails", async () => {
    const provider = deferred<Order>()
    checkPayment.mockReturnValueOnce(provider.promise)

    await renderPage()

    expect(text()).toContain("PAY-TEST-001")
    expect(text()).not.toContain("Loading order...")
    expect(checkPayment).not.toHaveBeenCalled()
    await advance(0)
    expect(checkPayment).toHaveBeenCalledWith(PAYMENT_ID)
    expect(text()).toContain("PAY-TEST-001")
    expect(container.querySelector('a[href="https://pay.payos.vn/web/test-payment"]')?.getAttribute("aria-disabled")).not.toBe("true")

    await act(async () => { provider.reject(apiError(502)) })

    expect(text()).toContain("PAY-TEST-001")
    expect(text()).toContain("Your saved payment is still available")
    expect(container.querySelector('a[href="https://pay.payos.vn/web/test-payment"]')).not.toBeNull()
  })

  it("offers recovery for a saved payment without a provider link", async () => {
    getPayment.mockResolvedValueOnce(payment({ checkout_url: null, qr_code: null }))
    await renderPage()
    expect(button("Try payment again").disabled).toBe(false)
    expect(button("Check transaction status").disabled).toBe(false)
    expect(checkPayment).not.toHaveBeenCalled()
  })

  it("moves to the retried payment ID and checks that payment rather than the failed one", async () => {
    getPayment.mockImplementation(async (id) => id === PAYMENT_ID
      ? payment({ payment_status: "FAILED", checkout_url: null })
      : payment({ id: NEXT_PAYMENT_ID, order_code: "PAY-TEST-002" }))
    retryPayment.mockResolvedValueOnce(payment({ id: NEXT_PAYMENT_ID }))
    checkPayment.mockResolvedValue(payment({ id: NEXT_PAYMENT_ID, order_code: "PAY-TEST-002" }))
    await renderPage()

    await click("Try payment again")
    await advance(0)

    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe(`/payment/${NEXT_PAYMENT_ID}`)
    expect(getPayment).toHaveBeenLastCalledWith(NEXT_PAYMENT_ID)
    expect(checkPayment).toHaveBeenCalledWith(NEXT_PAYMENT_ID)
    expect(checkPayment).not.toHaveBeenCalledWith(PAYMENT_ID)
    expect(text()).toContain("PAY-TEST-002")
  })

  it("restarts polling when a retry reuses the same payment ID", async () => {
    getPayment.mockResolvedValueOnce(payment({ payment_status: "FAILED", checkout_url: null }))
    retryPayment.mockResolvedValueOnce(payment())
    await renderPage()
    expect(checkPayment).not.toHaveBeenCalled()

    await click("Try payment again")
    await advance(3000)

    expect(checkPayment).toHaveBeenCalledTimes(2)
    expect(text()).toContain("Waiting for payment")
  })

  it("navigates to a saved new attempt even when its provider link creation returns 502", async () => {
    getPayment.mockImplementation(async (id) => id === PAYMENT_ID
      ? payment({ payment_status: "FAILED", checkout_url: null })
      : payment({ id: NEXT_PAYMENT_ID, order_code: "PAY-TEST-002", checkout_url: null, qr_code: null }))
    retryPayment.mockRejectedValueOnce(apiError(502, {
      payment_id: NEXT_PAYMENT_ID,
      guest_access_token: "test-retry-token",
    }))
    await renderPage()

    await click("Try payment again")

    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe(`/payment/${NEXT_PAYMENT_ID}`)
    expect(text()).toContain("PAY-TEST-002")
    expect(button("Try payment again").disabled).toBe(false)
  })

  it("opens the vetted provider checkout in the same tab so session storage survives the return", async () => {
    await renderPage()
    const link = container.querySelector<HTMLAnchorElement>('a[href="https://pay.payos.vn/web/test-payment"]')
    expect(link?.textContent).toContain("Open payOS")
    expect(link?.getAttribute("target")).toBeNull()
    expect(link?.rel).toContain("noreferrer")
  })

  it("does not render a checkout link to an untrusted host", async () => {
    getPayment.mockResolvedValueOnce(payment({ checkout_url: "https://pay.payos.vn.evil.test/web/test" }))
    await renderPage()
    expect(container.querySelector('a[href*="evil.test"]')).toBeNull()
    expect(text()).not.toContain("Open payOS")
    expect(text()).toContain("The payment link could not be verified")
  })

  it.each(["return", "cancel"])("uses backend state after /payment/%s and ignores claimed PAID or cancel flags", async (route) => {
    await renderPage(`/payment/${route}?paymentId=${PAYMENT_ID}&status=PAID&cancel=true&code=00`)
    await advance(0)

    expect(getPayment).toHaveBeenCalledWith(PAYMENT_ID)
    expect(checkPayment).toHaveBeenCalledWith(PAYMENT_ID)
    expect(cancelPayment).not.toHaveBeenCalled()
    expect(text()).toContain("Waiting for payment")
    expect(text()).not.toContain("The payment was successful.")
    expect(container.querySelector('[data-testid="location"]')?.textContent).toBe(`/payment/${PAYMENT_ID}`)
  })

  it("keeps a terminal payment visible when the language changes", async () => {
    getPayment.mockResolvedValueOnce(payment({ payment_status: "PAID" }))
    await renderPage()
    await click("Switch language")

    expect(text()).toContain("Thanh toán thành công.")
    expect(text()).not.toContain("Đang tải đơn hàng...")
    expect(getPayment).toHaveBeenCalledTimes(1)
    expect(checkPayment).not.toHaveBeenCalled()
  })

  it("keeps the one-minute polling deadline across language changes and then permits a manual check", async () => {
    await renderPage()
    await advance(30000)
    await click("Switch language")
    await advance(30000)
    const automaticChecks = checkPayment.mock.calls.length
    expect(automaticChecks).toBe(20)
    await advance(30000)
    expect(checkPayment).toHaveBeenCalledTimes(automaticChecks)
    expect(button("Kiểm tra giao dịch").disabled).toBe(false)

    await click("Kiểm tra giao dịch")

    expect(checkPayment).toHaveBeenCalledTimes(automaticChecks + 1)
  })

  it("blocks further payment on REVIEW_REQUIRED and directs the customer to support", async () => {
    getPayment.mockResolvedValueOnce(payment({ payment_status: "REVIEW_REQUIRED" }))
    await renderPage()

    expect(text()).toContain("Your transfer was received")
    expect(text()).toContain("Do not pay again")
    expect(text()).not.toContain("Try payment again")
    expect(text()).not.toContain("Open payOS")
    expect(text()).not.toContain("Cancel payment")
    expect(container.querySelector('a[href="/support#contact"]')).not.toBeNull()
    expect(checkPayment).not.toHaveBeenCalled()
  })

  it("hides payment actions when the hold expires and displays the server result after cancellation", async () => {
    const expiring = payment({ expires_at: "2026-12-07T12:00:01Z" })
    getPayment.mockResolvedValueOnce(expiring)
    checkPayment.mockResolvedValue(expiring)
    cancelPayment.mockResolvedValueOnce(payment({ payment_status: "PAID" }))
    await renderPage()
    expect(text()).toContain("Open payOS")

    await advance(1000)

    expect(text()).toContain("Reservation expired")
    expect(text()).not.toContain("Open payOS")
    expect(text()).not.toContain("Try payment again")
    await click("Cancel payment")
    expect(cancelPayment).toHaveBeenCalledWith(PAYMENT_ID)
    expect(text()).toContain("The payment was successful.")
    expect(text()).not.toContain("Reservation expired")
  })

  it("can reload a saved payment after the initial database read fails", async () => {
    getPayment.mockRejectedValueOnce(apiError(503))
    await renderPage()
    expect(button("Reload payment")).toBeDefined()

    await click("Reload payment")

    expect(getPayment).toHaveBeenCalledTimes(2)
    expect(text()).toContain("PAY-TEST-001")
  })

  it("shows a Vietnamese rate-limit message without dropping the saved payment", async () => {
    checkPayment.mockRejectedValueOnce(apiError(429, "Internal rate limiter detail"))
    await renderPage(`/payment/${PAYMENT_ID}`, "vi")
    await advance(0)
    expect(text()).toContain("Bạn đã gửi nhiều yêu cầu liên tiếp")
    expect(text()).toContain("PAY-TEST-001")
    expect(text()).not.toContain("Internal rate limiter detail")
  })

  it("does not let an old provider response overwrite a different payment route", async () => {
    const oldCheck = deferred<Order>()
    checkPayment.mockReturnValueOnce(oldCheck.promise)
    getPayment.mockImplementation(async (id) => id === PAYMENT_ID ? payment() : payment({
      id: NEXT_PAYMENT_ID,
      order_code: "PAY-TEST-002",
      payment_status: "PAID",
    }))
    await renderPage()
    await advance(0)

    await act(async () => {
      container.querySelector<HTMLAnchorElement>(`a[href="/payment/${NEXT_PAYMENT_ID}"]`)?.click()
    })
    await act(async () => { oldCheck.resolve(payment()) })

    expect(text()).toContain("PAY-TEST-002")
    expect(text()).not.toContain("PAY-TEST-001")
    expect(text()).toContain("The payment was successful.")
  })

  it.each(["en", "vi"] as const)("shows review guidance instead of unpaid on the %s account order page", async (language) => {
    vi.mocked(getCustomerOrderByCode).mockResolvedValueOnce(payment({ payment_status: "REVIEW_REQUIRED", status: "CANCELLED" }))
    await renderPage("/account/orders/PAY-TEST-001", language)
    await advance(0)
    expect(text()).toContain(language === "vi" ? "Thanh toán cần kiểm tra" : "Payment needs review")
    expect(text()).toContain(language === "vi" ? "Bạn đừng thanh toán thêm" : "Do not pay again")
    expect(text()).not.toContain(language === "vi" ? "Chưa thanh toán" : "Unpaid")
  })

  it.each(["en", "vi"] as const)("shows review guidance after a public order lookup in %s", async (language) => {
    vi.mocked(lookupPublicOrderStatus).mockResolvedValueOnce({
      ...payment({ payment_status: "REVIEW_REQUIRED", status: "CANCELLED" }),
      scheduled_delivery_at: null,
    })
    await renderPage("/track-order?orderCode=PAY-TEST-001&email=guest%40example.test", language)
    expect(text()).toContain(language === "vi" ? "Thanh toán cần kiểm tra" : "Payment needs review")
    expect(text()).toContain(language === "vi" ? "Bạn đừng thanh toán thêm" : "Do not pay again")
    expect(text()).not.toContain(language === "vi" ? "Chưa thanh toán" : "Unpaid")
  })
})
