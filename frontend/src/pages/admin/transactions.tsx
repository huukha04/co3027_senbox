import { useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import {
  getAdminTransactionErrorMessage,
  getAdminTransactions,
  type AdminTransaction,
  type AdminTransactionStatus,
  type AdminTransactionStatusFilter,
} from "@/api/admin-transactions"
import { formatVnd } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { SortableHead, type SortState } from "@/components/common/sortable-head"
import type { AdminTransactionSortKey } from "@/api/admin-transactions"
import { StatusBadge } from "@/components/common/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const translations: PageTranslations = {
  en: {
    "+{count} orders": "+{count} orders",
    "Transaction management": "Transaction management",
    "Review payment confirmations and orders that need a manual check. Status is updated by the server and cannot be changed here.": "Review payment confirmations and orders that need a manual check. Status is updated by the server and cannot be changed here.",
    Search: "Search",
    "Search payment, order, or customer email": "Search payment, order, or customer email",
    "Filter by status": "Filter by status",
    "All statuses": "All statuses",
    Pending: "Pending",
    Paid: "Paid",
    Failed: "Failed",
    "Review required": "Review required",
    "Payment code": "Payment code",
    Customer: "Customer",
    Orders: "Orders",
    Method: "Method",
    Amount: "Amount",
    Status: "Status",
    Created: "Created",
    View: "View",
    "No transactions found.": "No transactions found.",
    "Loading transactions...": "Loading transactions...",
    "Could not load transactions.": "Could not load transactions.",
    Previous: "Previous",
    Next: "Next",
    "Showing {start}–{end} of {total}": "Showing {start}–{end} of {total}",
    "Cash on delivery": "Cash on delivery",
  },
  vi: {
    "+{count} orders": "+{count} đơn",
    "Transaction management": "Quản lý giao dịch",
    "Review payment confirmations and orders that need a manual check. Status is updated by the server and cannot be changed here.": "Theo dõi xác nhận thanh toán và các đơn cần kiểm tra. Trạng thái được máy chủ cập nhật và không thể sửa tại đây.",
    Search: "Tìm kiếm",
    "Search payment, order, or customer email": "Tìm mã thanh toán, mã đơn hoặc email khách hàng",
    "Filter by status": "Lọc theo trạng thái",
    "All statuses": "Tất cả trạng thái",
    Pending: "Đang chờ",
    Paid: "Đã thanh toán",
    Failed: "Thất bại",
    "Review required": "Cần kiểm tra",
    "Payment code": "Mã thanh toán",
    Customer: "Khách hàng",
    Orders: "Đơn hàng",
    Method: "Phương thức",
    Amount: "Số tiền",
    Status: "Trạng thái",
    Created: "Thời gian tạo",
    View: "Chi tiết",
    "No transactions found.": "Không tìm thấy giao dịch.",
    "Loading transactions...": "Đang tải giao dịch...",
    "Could not load transactions.": "Không thể tải giao dịch.",
    Previous: "Trước",
    Next: "Tiếp",
    "Showing {start}–{end} of {total}": "Hiển thị {start}–{end} trên {total}",
    "Cash on delivery": "Thanh toán khi nhận hàng",
  },
}

const pageSize = 20
const statusLabels: Record<AdminTransactionStatus, string> = {
  PENDING: "Pending",
  PAID: "Paid",
  FAILED: "Failed",
  REVIEW_REQUIRED: "Review required",
}

export default function TransactionsPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [transactions, setTransactions] = useState<AdminTransaction[]>([])
  const [statusFilter, setStatusFilter] = useState<AdminTransactionStatusFilter>("all")
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [offset, setOffset] = useState(0)
  const [sort, setSort] = useState<SortState<AdminTransactionSortKey>>({ by: "created_at", dir: "desc" })
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    getAdminTransactions({
      limit: pageSize,
      offset,
      q: search,
      status_filter: statusFilter,
      sort_by: sort.by,
      sort_dir: sort.dir,
    })
      .then((page) => {
        if (!active) return
        setTransactions(page.items)
        setTotal(page.total)
        setError("")
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(getAdminTransactionErrorMessage(cause, "Could not load transactions."))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [language, offset, search, sort, statusFilter])

  function changeSort(next: SortState<AdminTransactionSortKey>) {
    setLoading(true)
    setOffset(0)
    setSort(next)
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextSearch = searchInput.trim()
    if (nextSearch !== search || offset !== 0) setLoading(true)
    setOffset(0)
    setSearch(nextSearch)
  }

  function changeStatus(value: AdminTransactionStatusFilter) {
    if (value === statusFilter) return
    setOffset(0)
    setStatusFilter(value)
    setLoading(true)
  }

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value))

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">{t("Transaction management")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Review payment confirmations and orders that need a manual check. Status is updated by the server and cannot be changed here.")}
        </p>
      </header>

      <Card className="border-border shadow-none">
        <CardContent className="space-y-4 pt-5">
          <form onSubmit={submitSearch} className="flex flex-col gap-3 sm:flex-row">
            <Input
              aria-label={t("Search")}
              placeholder={t("Search payment, order, or customer email")}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
             
            />
            <select
              aria-label={t("Filter by status")}
              value={statusFilter}
              onChange={(event) => changeStatus(event.target.value as AdminTransactionStatusFilter)}
              className="h-10 border border-input bg-background px-3 text-sm text-foreground"
            >
              <option value="all">{t("All statuses")}</option>
              <option value="PENDING">{t("Pending")}</option>
              <option value="PAID">{t("Paid")}</option>
              <option value="FAILED">{t("Failed")}</option>
              <option value="REVIEW_REQUIRED">{t("Review required")}</option>
            </select>
            <Button type="submit" className="rounded-lg">{t("Search")}</Button>
          </form>

          {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
          <Table className="min-w-[1080px] table-fixed">
            <colgroup>
              <col className="w-[130px]" />
              <col className="w-[210px]" />
              <col className="w-[200px]" />
              <col className="w-[110px]" />
              <col className="w-[120px]" />
              <col className="w-[140px]" />
              <col className="w-[110px]" />
              <col className="w-[60px]" />
            </colgroup>
            <TableHeader>
              <TableRow>
                <SortableHead label={t("Payment code")} sortKey="payment_code" sort={sort} onSort={changeSort} />
                <SortableHead label={t("Customer")} sortKey="customer" sort={sort} onSort={changeSort} />
                <TableHead>{t("Orders")}</TableHead>
                <SortableHead label={t("Method")} sortKey="method" sort={sort} onSort={changeSort} />
                <SortableHead label={t("Amount")} sortKey="amount" sort={sort} onSort={changeSort} firstDir="desc" />
                <SortableHead label={t("Status")} sortKey="status" sort={sort} onSort={changeSort} />
                <SortableHead label={t("Created")} sortKey="created_at" sort={sort} onSort={changeSort} firstDir="desc" />
                <TableHead>{t("View")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={8}>{t("Loading transactions...")}</TableCell></TableRow>
              ) : transactions.length === 0 ? (
                <TableRow><TableCell colSpan={8}>{t("No transactions found.")}</TableCell></TableRow>
              ) : transactions.map((transaction) => (
                <TableRow key={transaction.id}>
                  <TableCell className="font-medium">{transaction.payment_code}</TableCell>
                  <TableCell className="truncate" title={transaction.customer_email}>{transaction.customer_email}</TableCell>
                  <TableCell title={transaction.orders.map((order) => order.order_code).join(", ")}>
                    {transaction.orders.length === 0 ? "—" : (
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate">{transaction.orders[0].order_code}</span>
                        {transaction.orders.length > 1 && (
                          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                            {t("+{count} orders", { count: transaction.orders.length - 1 })}
                          </span>
                        )}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>{transaction.payment_method === "COD" ? t("Cash on delivery") : "PayOS"}</TableCell>
                  <TableCell>{formatVnd(transaction.amount_vnd)}</TableCell>
                  <TableCell>
                    <StatusBadge status={transaction.status}>
                      {t(statusLabels[transaction.status as AdminTransactionStatus] ?? transaction.status)}
                    </StatusBadge>
                  </TableCell>
                  <TableCell className="whitespace-normal text-xs">{formatDate(transaction.created_at)}</TableCell>
                  <TableCell>
                    <Link
                      to={`/admin/transactions/${encodeURIComponent(transaction.id)}`}
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {t("View")}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex items-center justify-between gap-3 text-sm">
            <p className="text-muted-foreground">
              {t("Showing {start}–{end} of {total}", {
                start: total === 0 ? 0 : offset + 1,
                end: Math.min(offset + pageSize, total),
                total,
              })}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-lg"
                disabled={offset === 0 || loading}
                onClick={() => {
                  setOffset(Math.max(0, offset - pageSize))
                  setLoading(true)
                }}
              >
                {t("Previous")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-lg"
                disabled={offset + pageSize >= total || loading}
                onClick={() => {
                  setOffset(offset + pageSize)
                  setLoading(true)
                }}
              >
                {t("Next")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
