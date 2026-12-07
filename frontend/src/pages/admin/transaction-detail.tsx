import { useEffect, useState } from "react"
import { ArrowLeft } from "lucide-react"
import { Link, useParams } from "react-router-dom"
import {
  getAdminTransaction,
  getAdminTransactionErrorMessage,
  type AdminTransaction,
  type AdminTransactionStatus,
} from "@/api/admin-transactions"
import { formatVnd } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { StatusBadge } from "@/components/common/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
    Prepaid: "Prepaid",
    "Cycle {number}": "Cycle {number}",
    "{count} prepaid cycles": "{count} prepaid cycles",
    Confirmed: "Confirmed",
    Packing: "Packing",
    Shipping: "Shipping",
    Delivered: "Delivered",
    "Delivery failed": "Delivery failed",
    Cancelled: "Cancelled",
    "Pending payment": "Pending payment",
    "Payment failed": "Payment failed",
    "Transaction details": "Transaction details",
    "Back to transactions": "Back to transactions",
    "Loading transaction...": "Loading transaction...",
    "Could not load transaction.": "Could not load transaction.",
    "Payment information": "Payment information",
    "Payment code": "Payment code",
    "Payment ID": "Payment ID",
    Customer: "Customer",
    "Payment method": "Payment method",
    Amount: "Amount",
    Status: "Status",
    "Created at": "Created at",
    "PayOS order code": "PayOS order code",
    "PayOS link ID": "PayOS link ID",
    "Failure reason": "Failure reason",
    "Related orders": "Related orders",
    Order: "Order",
    "Order type": "Order type",
    "Order status": "Order status",
    "Order amount": "Order amount",
    "No linked orders.": "No linked orders.",
    "Payment status is synchronized from PayOS and cannot be changed here.": "Payment status is synchronized from PayOS and cannot be changed here.",
    Pending: "Pending",
    Paid: "Paid",
    Failed: "Failed",
    Retail: "Retail",
    Box: "Box",
    Grooming: "Grooming",
    "Cash on delivery": "Cash on delivery",
  },
  vi: {
    Prepaid: "Đã trả trước",
    "Cycle {number}": "Kỳ {number}",
    "{count} prepaid cycles": "Trả trước {count} kỳ",
    Confirmed: "Đã xác nhận",
    Packing: "Đang đóng gói",
    Shipping: "Đang giao",
    Delivered: "Đã giao",
    "Delivery failed": "Giao thất bại",
    Cancelled: "Đã hủy",
    "Pending payment": "Chờ thanh toán",
    "Payment failed": "Thanh toán lỗi",
    "Transaction details": "Chi tiết giao dịch",
    "Back to transactions": "Quay lại giao dịch",
    "Loading transaction...": "Đang tải giao dịch...",
    "Could not load transaction.": "Không thể tải giao dịch.",
    "Payment information": "Thông tin thanh toán",
    "Payment code": "Mã thanh toán",
    "Payment ID": "ID thanh toán",
    Customer: "Khách hàng",
    "Payment method": "Phương thức thanh toán",
    Amount: "Số tiền",
    Status: "Trạng thái",
    "Created at": "Thời gian tạo",
    "PayOS order code": "Mã đơn PayOS",
    "PayOS link ID": "ID liên kết PayOS",
    "Failure reason": "Lý do thất bại",
    "Related orders": "Đơn hàng liên quan",
    Order: "Đơn hàng",
    "Order type": "Loại đơn",
    "Order status": "Trạng thái đơn",
    "Order amount": "Giá trị đơn",
    "No linked orders.": "Không có đơn hàng liên kết.",
    "Payment status is synchronized from PayOS and cannot be changed here.": "Trạng thái thanh toán được đồng bộ từ PayOS và không thể sửa tại đây.",
    Pending: "Đang chờ",
    Paid: "Đã thanh toán",
    Failed: "Thất bại",
    Retail: "Sản phẩm lẻ",
    Box: "Box",
    Grooming: "Chăm sóc",
    "Cash on delivery": "Thanh toán khi nhận hàng",
  },
}

const orderStatusLabels: Record<string, string> = {
  PENDING_PAYMENT: "Pending payment",
  CONFIRMED: "Confirmed",
  PACKING: "Packing",
  SHIPPING: "Shipping",
  DELIVERED: "Delivered",
  DELIVERY_FAILED: "Delivery failed",
  CANCELLED: "Cancelled",
  PAYMENT_FAILED: "Payment failed",
}

const statusLabels: Record<AdminTransactionStatus, string> = {
  PENDING: "Pending",
  PAID: "Paid",
  FAILED: "Failed",
}

export default function TransactionDetailPage() {
  const { transactionId = "" } = useParams()
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [transaction, setTransaction] = useState<AdminTransaction | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    getAdminTransaction(transactionId)
      .then((result) => {
        if (!active) return
        setTransaction(result)
        setError("")
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(getAdminTransactionErrorMessage(cause, "Could not load transaction."))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [language, transactionId])

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value))

  if (loading) return <p className="px-4 py-8 text-sm text-muted-foreground">{t("Loading transaction...")}</p>
  if (!transaction) {
    return (
      <Card className="border-border p-8 text-center shadow-none">
        <p role="alert" className="text-sm text-destructive">
          {error ? t(error) : t("Could not load transaction.")}
        </p>
        <Button render={<Link to="/admin/transactions" />} variant="outline" className="mt-5 rounded-lg">
          {t("Back to transactions")}
        </Button>
      </Card>
    )
  }

  const paymentType = transaction.payment_method === "COD"
    ? t("Cash on delivery")
    : "PayOS"
  const paymentStatus = statusLabels[transaction.status as AdminTransactionStatus] ?? transaction.status

  function orderTypeLabel(type: string): string {
    if (type === "RETAIL") return t("Retail")
    if (type === "SUBSCRIPTION") return t("Box")
    if (type === "GROOMING") return t("Grooming")
    return type
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button render={<Link to="/admin/transactions" />} variant="outline" className="mb-3 rounded-lg">
            <ArrowLeft aria-hidden="true" />
            {t("Back to transactions")}
          </Button>
          <h1 className="text-2xl font-bold">{t("Transaction details")}</h1>
        </div>
        <StatusBadge status={transaction.status}>{t(paymentStatus)}</StatusBadge>
      </header>

      <p className="text-sm text-muted-foreground">
        {t("Payment status is synchronized from PayOS and cannot be changed here.")}
      </p>

      <Card className="border-border shadow-none">
        <CardHeader><CardTitle>{t("Payment information")}</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Detail label={t("Payment code")} value={transaction.payment_code} />
          <Detail label={t("Payment ID")} value={transaction.id} />
          <Detail label={t("Customer")} value={transaction.customer_email} />
          <Detail label={t("Payment method")} value={paymentType} />
          <Detail label={t("Amount")} value={formatVnd(transaction.amount_vnd)} />
          <Detail label={t("Status")} value={t(paymentStatus)} />
          <Detail label={t("Created at")} value={formatDate(transaction.created_at)} />
          <Detail label={t("PayOS order code")} value={transaction.payos_order_code?.toString() || "—"} />
          <Detail label={t("PayOS link ID")} value={transaction.payos_payment_link_id || "—"} />
          {transaction.failure_reason && <Detail label={t("Failure reason")} value={transaction.failure_reason} />}
        </CardContent>
      </Card>

      <Card className="border-border shadow-none">
        <CardHeader><CardTitle>{t("Related orders")}</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Order")}</TableHead>
                <TableHead>{t("Order type")}</TableHead>
                <TableHead>{t("Order status")}</TableHead>
                <TableHead>{t("Order amount")}</TableHead>
                <TableHead>{t("Created at")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transaction.orders.length === 0 ? (
                <TableRow><TableCell colSpan={5}>{t("No linked orders.")}</TableCell></TableRow>
              ) : transaction.orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-medium">{order.order_code}</TableCell>
                  <TableCell>{orderTypeLabel(order.order_type)}</TableCell>
                  <TableCell>
                    <StatusBadge status={order.status}>{t(orderStatusLabels[order.status] ?? order.status)}</StatusBadge>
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
                  <TableCell>{formatDate(order.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 break-all text-sm font-medium">{value}</p>
    </div>
  )
}
