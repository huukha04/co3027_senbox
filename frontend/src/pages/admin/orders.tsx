import { useEffect, useState, type FormEvent } from "react"
import { Link } from "react-router-dom"
import {
  getAdminOrderErrorMessage,
  getAdminOrders,
  type AdminOrderSortKey,
  type AdminOrder,
  type AdminOrderStatusFilter,
  type AdminOrderType,
  type AdminOrderTypeFilter,
} from "@/api/admin-orders"
import { formatVnd } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations, type TranslationKey } from "@/components/common/language-context"
import { SortableHead, type SortState } from "@/components/common/sortable-head"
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
    "+{count} more items": "+{count} more items",
    Prepaid: "Prepaid",
    "Cycle {number}": "Cycle {number}",
    "{count} prepaid cycles": "{count} prepaid cycles",
    "Order management": "Order management",
    "View and filter customer orders. Update payment, delivery, and Grooming status in their respective sections.": "View and filter customer orders. Update payment, delivery, and Grooming status in their respective sections.",
    Search: "Search",
    "Search order code, email, or phone": "Search order code, email, or phone",
    "Filter by order type": "Filter by order type",
    "All order types": "All order types",
    "Filter by status": "Filter by status",
    "All statuses": "All statuses",
    "Retail order": "Retail order",
    "Box subscription": "Box subscription",
    "Mixed order": "Mixed order",
    "Grooming booking": "Grooming booking",
    "Pending payment": "Pending payment",
    Confirmed: "Confirmed",
    Packing: "Packing",
    Shipping: "Shipping",
    "Delivery failed": "Delivery failed",
    Delivered: "Delivered",
    Cancelled: "Cancelled",
    "Order code": "Order code",
    Customer: "Customer",
    Type: "Type",
    Items: "Items",
    Status: "Status",
    Amount: "Amount",
    Created: "Created",
    Payment: "Payment",
    "Manage delivery": "Manage delivery",
    "Manage booking": "Manage booking",
    "No orders found.": "No orders found.",
    "Loading orders...": "Loading orders...",
    "Could not load orders.": "Could not load orders.",
    Previous: "Previous",
    Next: "Next",
    "Showing {start}–{end} of {total}": "Showing {start}–{end} of {total}",
    "No items": "No items",
  },
  vi: {
    "+{count} more items": "+{count} sản phẩm khác",
    Prepaid: "Đã trả trước",
    "Cycle {number}": "Kỳ {number}",
    "{count} prepaid cycles": "Trả trước {count} kỳ",
    "Order management": "Quản lý đơn hàng",
    "View and filter customer orders. Update payment, delivery, and Grooming status in their respective sections.": "Tra cứu và lọc đơn hàng. Cập nhật trạng thái thanh toán, giao hàng và Grooming tại từng mục quản lý tương ứng.",
    Search: "Tìm kiếm",
    "Search order code, email, or phone": "Tìm mã đơn, email hoặc số điện thoại",
    "Filter by order type": "Lọc theo loại đơn",
    "All order types": "Tất cả loại đơn",
    "Filter by status": "Lọc theo trạng thái",
    "All statuses": "Tất cả trạng thái",
    "Retail order": "Đơn bán lẻ",
    "Box subscription": "Đơn Box định kỳ",
    "Mixed order": "Đơn hỗn hợp",
    "Grooming booking": "Lịch Grooming",
    "Pending payment": "Chờ thanh toán",
    Confirmed: "Đã xác nhận",
    Packing: "Đang đóng gói",
    Shipping: "Đang giao",
    "Delivery failed": "Giao thất bại",
    Delivered: "Đã giao",
    Cancelled: "Đã hủy",
    "Order code": "Mã đơn hàng",
    Customer: "Khách hàng",
    Type: "Loại đơn",
    Items: "Sản phẩm/dịch vụ",
    Status: "Trạng thái",
    Amount: "Tổng tiền",
    Created: "Ngày tạo",
    Payment: "Thanh toán",
    "Manage delivery": "Quản lý giao hàng",
    "Manage booking": "Quản lý lịch hẹn",
    "No orders found.": "Không tìm thấy đơn hàng.",
    "Loading orders...": "Đang tải đơn hàng...",
    "Could not load orders.": "Không thể tải đơn hàng.",
    Previous: "Trước",
    Next: "Tiếp",
    "Showing {start}–{end} of {total}": "Hiển thị {start}–{end} trên {total}",
    "No items": "Không có sản phẩm/dịch vụ",
  },
}

const pageSize = 20
const orderTypeLabels: Record<AdminOrderType, TranslationKey> = {
  RETAIL: "Retail order",
  SUBSCRIPTION: "Box subscription",
  MIXED: "Mixed order",
  GROOMING: "Grooming booking",
}
const statusLabels: Record<string, TranslationKey> = {
  PENDING_PAYMENT: "Pending payment",
  CONFIRMED: "Confirmed",
  PACKING: "Packing",
  SHIPPING: "Shipping",
  DELIVERY_FAILED: "Delivery failed",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
}

export default function OrdersPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [orderTypeFilter, setOrderTypeFilter] = useState<AdminOrderTypeFilter>("all")
  const [statusFilter, setStatusFilter] = useState<AdminOrderStatusFilter>("all")
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [offset, setOffset] = useState(0)
  const [sort, setSort] = useState<SortState<AdminOrderSortKey>>({ by: "created_at", dir: "desc" })
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    getAdminOrders({
      limit: pageSize,
      offset,
      q: search,
      order_type_filter: orderTypeFilter,
      status_filter: statusFilter,
      sort_by: sort.by,
      sort_dir: sort.dir,
    })
      .then((page) => {
        if (!active) return
        setOrders(page.items)
        setTotal(page.total)
        setError("")
      })
      .catch((cause: unknown) => {
        if (active) setError(getAdminOrderErrorMessage(cause, "Could not load orders."))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [language, offset, orderTypeFilter, search, sort, statusFilter])

  function changeSort(next: SortState<AdminOrderSortKey>) {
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

  function updateOrderType(value: AdminOrderTypeFilter) {
    if (value === orderTypeFilter) return
    setLoading(true)
    setOffset(0)
    setOrderTypeFilter(value)
  }

  function updateStatus(value: AdminOrderStatusFilter) {
    if (value === statusFilter) return
    setLoading(true)
    setOffset(0)
    setStatusFilter(value)
  }

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value))

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">{t("Order management")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("View and filter customer orders. Update payment, delivery, and Grooming status in their respective sections.")}
        </p>
      </header>

      <Card className="border-border shadow-none">
        <CardContent className="space-y-4 pt-5">
          <form onSubmit={submitSearch} className="grid gap-3 md:grid-cols-[1fr_auto_auto_auto]">
            <Input
              aria-label={t("Search")}
              placeholder={t("Search order code, email, or phone")}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
            <select
              aria-label={t("Filter by order type")}
              value={orderTypeFilter}
              onChange={(event) => updateOrderType(event.target.value as AdminOrderTypeFilter)}
              className="h-10 border border-input bg-background px-3 text-sm text-foreground"
            >
              <option value="all">{t("All order types")}</option>
              <option value="RETAIL">{t("Retail order")}</option>
              <option value="SUBSCRIPTION">{t("Box subscription")}</option>
              <option value="MIXED">{t("Mixed order")}</option>
              <option value="GROOMING">{t("Grooming booking")}</option>
            </select>
            <select
              aria-label={t("Filter by status")}
              value={statusFilter}
              onChange={(event) => updateStatus(event.target.value as AdminOrderStatusFilter)}
              className="h-10 border border-input bg-background px-3 text-sm text-foreground"
            >
              <option value="all">{t("All statuses")}</option>
              {Object.entries(statusLabels).map(([status, label]) => (
                <option key={status} value={status}>{t(label)}</option>
              ))}
            </select>
            <Button type="submit">{t("Search")}</Button>
          </form>

          {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
          <Table className="min-w-[1120px]">
            <TableHeader>
              <TableRow>
                <SortableHead className="w-36 whitespace-nowrap" label={t("Order code")} sortKey="order_code" sort={sort} onSort={changeSort} />
                <SortableHead className="w-52" label={t("Customer")} sortKey="customer" sort={sort} onSort={changeSort} />
                <SortableHead className="w-36" label={t("Type")} sortKey="type" sort={sort} onSort={changeSort} />
                <TableHead className="min-w-64">{t("Items")}</TableHead>
                <SortableHead className="w-40" label={t("Status")} sortKey="status" sort={sort} onSort={changeSort} />
                <SortableHead className="w-32 whitespace-nowrap" label={t("Amount")} sortKey="amount" sort={sort} onSort={changeSort} firstDir="desc" />
                <SortableHead className="w-44 whitespace-nowrap" label={t("Created")} sortKey="created_at" sort={sort} onSort={changeSort} firstDir="desc" />
                <TableHead className="w-36">{t("Payment")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={8}>{t("Loading orders...")}</TableCell></TableRow>
              ) : orders.length === 0 ? (
                <TableRow><TableCell colSpan={8}>{t("No orders found.")}</TableCell></TableRow>
              ) : orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="whitespace-nowrap font-medium">{order.order_code}</TableCell>
                  <TableCell>
                    <p className="break-words">{order.recipient_name || order.customer_email}</p>
                    {order.recipient_phone && (
                      <p className="whitespace-nowrap text-xs text-muted-foreground">{order.recipient_phone}</p>
                    )}
                    {order.recipient_name && (
                      <p className="break-all text-xs text-muted-foreground">{order.customer_email}</p>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal">{t(orderTypeLabels[order.order_type])}</TableCell>
                  <TableCell
                    className="max-w-72 whitespace-normal text-xs"
                    title={order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}
                  >
                    {order.items.length === 0 ? t("No items") : (
                      <>
                        <p className="line-clamp-2 break-words">{order.items[0].name} × {order.items[0].quantity}</p>
                        {order.items.length > 1 && (
                          <p className="mt-0.5 text-muted-foreground">{t("+{count} more items", { count: order.items.length - 1 })}</p>
                        )}
                      </>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={order.status}>
                      {t(statusLabels[order.status] ?? "Pending payment")}
                    </StatusBadge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {order.subscription_cycle_number != null ? (
                      <>
                        <span className="font-medium text-ink-leaf">{t("Prepaid")}</span>
                        <p className="text-xs text-muted-foreground">{t("Cycle {number}", { number: order.subscription_cycle_number })}</p>
                      </>
                    ) : (
                      <>
                        {formatVnd(order.amount_vnd)}
                        {(order.subscription_cycles ?? 0) > 1 && (
                          <p className="text-xs text-muted-foreground">{t("{count} prepaid cycles", { count: order.subscription_cycles ?? 0 })}</p>
                        )}
                      </>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(order.created_at)}</TableCell>
                  <TableCell>
                    {order.payment_id ? (
                      <Link
                        to={`/admin/transactions/${encodeURIComponent(order.payment_id)}`}
                        className="whitespace-nowrap text-sm font-medium text-ink-sky hover:underline "
                      >
                        {t("Payment")}
                      </Link>
                    ) : order.order_type === "GROOMING" ? (
                      <Link to="/admin/grooming" className="whitespace-nowrap text-sm font-medium text-ink-sky hover:underline ">
                        {t("Manage booking")}
                      </Link>
                    ) : (
                      <Link to="/admin/deliveries" className="whitespace-nowrap text-sm font-medium text-ink-sky hover:underline ">
                        {t("Manage delivery")}
                      </Link>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
            <span>
              {t("Showing {start}–{end} of {total}", {
                start: total === 0 ? 0 : offset + 1,
                end: Math.min(offset + pageSize, total),
                total,
              })}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={loading || offset === 0}
                onClick={() => {
                  setLoading(true)
                  setOffset(Math.max(0, offset - pageSize))
                }}
              >
                {t("Previous")}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={loading || offset + pageSize >= total}
                onClick={() => {
                  setLoading(true)
                  setOffset(offset + pageSize)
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
