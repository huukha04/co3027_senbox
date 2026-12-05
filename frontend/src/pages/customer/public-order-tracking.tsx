import axios from "axios"
import { useState, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { lookupPublicOrderStatus, type PublicOrderTracking } from "@/api/orders"
import { formatVnd } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const translations: PageTranslations = {
  en: {
    "Track an order": "Track an order",
    "Enter the order code and email used at checkout.": "Enter the order code and email used at checkout.",
    "Order code": "Order code",
    "Email address": "Email address",
    "Check status": "Check status",
    "Checking...": "Checking...",
    "No order matches this code and email.": "No order matches this code and email.",
    "Could not check the order status. Please try again.": "Could not check the order status. Please try again.",
    "Order status": "Order status",
    "Order progress": "Order progress",
    "Delivery failed": "Delivery failed",
    "Delivery issue": "Delivery issue",
    "Payment status": "Payment status",
    "Payment method": "Payment method",
    "Order total": "Order total",
    "Delivery deadline": "Delivery deadline",
    "Carrier": "Carrier",
    "Tracking number": "Tracking number",
    "Pending payment": "Pending payment",
    "Confirmed": "Confirmed",
    "Packing": "Packing",
    "Shipping": "In transit",
    "Handed to carrier": "Handed to carrier",
    "Packed": "Packed",
    "Delivered": "Delivered",
    "Cancelled": "Cancelled",
    "Paid": "Paid",
    "Unpaid": "Unpaid",
    "Failed": "Failed",
    "PayOS": "PayOS",
    "Cash on delivery": "Cash on delivery",
    "Continue shopping": "Continue shopping",
  },
  vi: {
    "Track an order": "Tra cứu đơn hàng",
    "Enter the order code and email used at checkout.": "Nhập mã đơn hàng và email đã dùng khi thanh toán.",
    "Order code": "Mã đơn hàng",
    "Email address": "Email",
    "Check status": "Tra cứu trạng thái",
    "Checking...": "Đang tra cứu...",
    "No order matches this code and email.": "Không tìm thấy đơn hàng khớp với mã đơn và email này.",
    "Could not check the order status. Please try again.": "Không thể tra cứu đơn hàng. Vui lòng thử lại.",
    "Order status": "Trạng thái đơn hàng",
    "Order progress": "Tiến trình đơn hàng",
    "Delivery failed": "Giao hàng thất bại",
    "Delivery issue": "Lý do giao hàng thất bại",
    "Payment status": "Trạng thái thanh toán",
    "Payment method": "Phương thức thanh toán",
    "Order total": "Tổng đơn hàng",
    "Delivery deadline": "Hạn giao hàng",
    Carrier: "Đơn vị vận chuyển",
    "Tracking number": "Mã vận đơn",
    "Pending payment": "Chờ thanh toán",
    Confirmed: "Đã xác nhận",
    Packing: "Đang đóng gói",
    Shipping: "Đang giao",
    "Handed to carrier": "Đã bàn giao cho đơn vị vận chuyển",
    Packed: "Đã đóng gói",
    Delivered: "Đã giao",
    Cancelled: "Đã hủy",
    Paid: "Đã thanh toán",
    Unpaid: "Chưa thanh toán",
    Failed: "Thất bại",
    PayOS: "PayOS",
    "Cash on delivery": "Thanh toán khi nhận hàng",
    "Continue shopping": "Tiếp tục mua sắm",
  },
}

const orderStatusLabels: Record<string, string> = {
  PENDING_PAYMENT: "Pending payment",
  CONFIRMED: "Confirmed",
  PACKING: "Packing",
  SHIPPING: "Shipping",
  DELIVERY_FAILED: "Delivery failed",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
}

const orderProgressSteps = [
  { status: "CONFIRMED", label: "Confirmed" },
  { status: "PACKING", label: "Packed" },
  { status: "SHIPPING", label: "Handed to carrier" },
  { status: "DELIVERED", label: "Delivered" },
] as const

const paymentStatusLabels: Record<string, string> = {
  PAID: "Paid",
  UNPAID: "Unpaid",
  FAILED: "Failed",
  PENDING: "Pending payment",
}

export default function PublicOrderTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [orderCode, setOrderCode] = useState(searchParams.get("orderCode") ?? "")
  const [email, setEmail] = useState(searchParams.get("email") ?? "")
  const [order, setOrder] = useState<PublicOrderTracking | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError("")
    setOrder(null)
    const submittedOrderCode = orderCode.trim().toUpperCase()
    const submittedEmail = email.trim()
    setSearchParams(
      { orderCode: submittedOrderCode, email: submittedEmail },
      { replace: true },
    )
    try {
      setOrder(await lookupPublicOrderStatus(submittedOrderCode, submittedEmail))
    } catch (cause: unknown) {
      if (axios.isAxiosError(cause) && cause.response?.status === 404) {
        setError("No order matches this code and email.")
      } else {
        console.error("Could not check public order status.", cause)
        setError("Could not check the order status. Please try again.")
      }
    } finally {
      setLoading(false)
    }
  }

  const orderStatus = orderStatusLabels[order?.status ?? ""] ?? "Pending payment"
  const paymentStatus = paymentStatusLabels[order?.payment_status ?? ""] ?? "Pending payment"
  const progressStatus = order?.status === "DELIVERY_FAILED" ? "SHIPPING" : order?.status
  const currentProgressIndex = orderProgressSteps.findIndex(
    (step) => step.status === progressStatus,
  )
  const deliveryDate = order?.scheduled_delivery_at
    ? new Date(order.scheduled_delivery_at).toLocaleDateString(
        language === "vi" ? "vi-VN" : "en-US",
      )
    : null

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Card className="border-border p-6 shadow-none sm:p-8">
        <h1 className="text-2xl font-bold">{t("Track an order")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Enter the order code and email used at checkout.")}
        </p>
        <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">
            {t("Order code")}
            <Input
              required
              maxLength={32}
              autoComplete="off"
              value={orderCode}
              onChange={(event) => setOrderCode(event.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            {t("Email address")}
            <Input
              required
              type="email"
              maxLength={255}
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <Button type="submit" disabled={loading} className="sm:col-span-2">
            {loading ? t("Checking...") : t("Check status")}
          </Button>
        </form>

        {error && <p role="alert" className="mt-4 text-sm text-destructive">{t(error)}</p>}

        {order && (
          <section aria-live="polite" className="mt-6 rounded-lg border border-border p-4">
            <h2 className="text-lg font-semibold">{order.order_code}</h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">{t("Order status")}</dt>
                <dd className="mt-1 font-semibold">{t(orderStatus)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("Payment status")}</dt>
                <dd className="mt-1 font-semibold">{t(paymentStatus)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("Payment method")}</dt>
                <dd className="mt-1">
                  {t(order.payment_method === "COD" ? "Cash on delivery" : "PayOS")}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("Order total")}</dt>
                <dd className="mt-1 font-semibold">{formatVnd(order.amount_vnd)}</dd>
              </div>
              {deliveryDate && (
                <div>
                  <dt className="text-muted-foreground">{t("Delivery deadline")}</dt>
                  <dd className="mt-1">{deliveryDate}</dd>
                </div>
              )}
              {order.shipping_carrier && (
                <div>
                  <dt className="text-muted-foreground">{t("Carrier")}</dt>
                  <dd className="mt-1">{order.shipping_carrier}</dd>
                </div>
              )}
              {order.tracking_number && (
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">{t("Tracking number")}</dt>
                  <dd className="mt-1 font-mono">{order.tracking_number}</dd>
                </div>
              )}
            </dl>
            {order.delivery_failure_reason && (
              <div className="mt-4 rounded-md border border-destructive/30 bg-destructive/5 p-3">
                <p className="text-sm font-semibold text-destructive">{t("Delivery issue")}</p>
                <p className="mt-1 text-sm">{order.delivery_failure_reason}</p>
              </div>
            )}
            {currentProgressIndex >= 0 && (
              <div className="mt-5 border-t border-border pt-4">
                <h3 className="text-sm font-semibold">{t("Order progress")}</h3>
                <ol className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {orderProgressSteps.map((step, index) => {
                    const complete = index < currentProgressIndex
                    const current = index === currentProgressIndex
                    return (
                      <li
                        key={step.status}
                        aria-current={current ? "step" : undefined}
                        className="flex items-center gap-2 text-xs"
                      >
                        <span
                          aria-hidden="true"
                          className={`grid size-6 shrink-0 place-items-center rounded-full border font-semibold ${
                            complete || current
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-muted text-muted-foreground"
                          }`}
                        >
                          {complete ? "✓" : index + 1}
                        </span>
                        <span className={complete || current ? "font-medium text-foreground" : "text-muted-foreground"}>
                          {t(step.label)}
                        </span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            )}
          </section>
        )}

        <Button render={<Link to="/products" />} variant="link" className="mt-4 px-0">
          {t("Continue shopping")}
        </Button>
      </Card>
    </div>
  )
}
