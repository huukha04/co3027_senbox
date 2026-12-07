import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { getAdminTransaction, getAdminTransactions, type AdminTransaction } from "@/api/admin-transactions"
import { LanguageContext, type Language } from "@/components/common/language-context"
import TransactionsPage from "@/pages/admin/transactions"
import TransactionDetailPage from "@/pages/admin/transaction-detail"
import { PAYMENT_ID } from "./payment-fixtures"

vi.mock("@/api/admin-transactions", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/api/admin-transactions")>(),
  getAdminTransaction: vi.fn(),
  getAdminTransactions: vi.fn(),
}))

const transaction: AdminTransaction = {
  id: PAYMENT_ID,
  payment_code: "PAY-REVIEW-001",
  customer_email: "guest@example.test",
  payment_method: "PAYOS",
  status: "REVIEW_REQUIRED",
  amount_vnd: 150000,
  payos_order_code: 123456,
  payos_payment_link_id: "test-provider-link",
  failure_reason: "The previous attempt failed",
  review_reason: "PAYMENT_AFTER_HOLD_EXPIRED",
  amount_received_vnd: 150000,
  created_at: "2026-12-07T12:00:00Z",
  orders: [],
}
let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  vi.resetAllMocks()
  vi.mocked(getAdminTransactions).mockResolvedValue({ items: [transaction], total: 1, limit: 20, offset: 0 })
  vi.mocked(getAdminTransaction).mockResolvedValue(transaction)
  container = document.createElement("div")
  document.body.append(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => { root.unmount() })
  container.remove()
})

async function renderPage(path: string, language: Language) {
  await act(async () => {
    root.render(
      <LanguageContext.Provider value={{ language, setLanguage: vi.fn() }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/admin/transactions" element={<TransactionsPage />} />
            <Route path="/admin/transactions/:transactionId" element={<TransactionDetailPage />} />
          </Routes>
        </MemoryRouter>
      </LanguageContext.Provider>,
    )
  })
}

it.each(["en", "vi"] as const)("shows and filters REVIEW_REQUIRED distinctly in the %s admin list", async (language) => {
  await renderPage("/admin/transactions", language)
  const row = container.querySelector("tbody tr")
  expect(row?.textContent).toContain(language === "vi" ? "Cần kiểm tra" : "Review required")
  expect(row?.textContent).not.toContain("REVIEW_REQUIRED")
  const filter = container.querySelector("select")
  expect(filter?.querySelector('option[value="REVIEW_REQUIRED"]')).not.toBeNull()

  await act(async () => {
    if (!filter) throw new Error("Status filter is missing")
    filter.value = "REVIEW_REQUIRED"
    filter.dispatchEvent(new Event("change", { bubbles: true }))
  })

  expect(getAdminTransactions).toHaveBeenLastCalledWith(expect.objectContaining({ status_filter: "REVIEW_REQUIRED" }))
})

it.each(["en", "vi"] as const)("explains received money and unconfirmed fulfilment in the %s transaction detail", async (language) => {
  await renderPage(`/admin/transactions/${PAYMENT_ID}`, language)
  const content = container.textContent ?? ""
  expect(content).toContain(language === "vi" ? "Cần kiểm tra" : "Review required")
  expect(content).toContain(language === "vi" ? "Số tiền đã nhận" : "Amount received")
  expect(content).toContain(language === "vi" ? "Lý do cần kiểm tra" : "Review reason")
  expect(content).toContain(language === "vi"
    ? "Tiền được chuyển sau khi hết thời gian giữ hàng hoặc lịch hẹn."
    : "The transfer arrived after the stock or appointment reservation expired.")
  expect(content).not.toContain(transaction.review_reason)
  expect(content).not.toContain(transaction.failure_reason)
  expect(container.querySelector('[role="status"]')?.textContent).toContain(language === "vi"
    ? "đơn hàng chưa được xác nhận thực hiện"
    : "the order is not confirmed for fulfilment")
})

it.each(["UNKNOWN_INTERNAL_REASON", "constructor"])("uses general review guidance for unknown reason %s", async (reason) => {
  vi.mocked(getAdminTransaction).mockResolvedValueOnce({ ...transaction, review_reason: reason })
  await renderPage(`/admin/transactions/${PAYMENT_ID}`, "vi")
  expect(container.textContent).toContain("Cần đối soát khoản tiền đã nhận với đơn hàng trước khi xử lý tiếp.")
  expect(container.textContent).not.toContain(reason)
})
