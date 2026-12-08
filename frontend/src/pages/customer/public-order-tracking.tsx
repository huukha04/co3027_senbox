import axios from "axios"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { ClipboardCheck, Home, Package, PackageSearch, Truck } from "lucide-react"
import { Link, useSearchParams } from "react-router-dom"
import { lookupPublicOrderStatus, type PublicOrderTracking } from "@/api/orders"
import { formatVnd } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { useSeo } from "@/components/common/seo"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const translations: PageTranslations = {
  en: {
    "Track your order": "Track your order",
    "Check the status of a SenBox order with your order code and phone number.": "Check the status of a SenBox order with your order code and phone number.",
    "Track an order": "Track an order",
    "Enter the order code and email used at checkout.": "Enter the order code and email used at checkout.",
    "Order code": "Order code",
    Support: "Support",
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
    "Payment needs review": "Payment needs review",
    "Do not pay again. Contact support with the order reference.": "Do not pay again. Contact support with the order reference.",
    "Contact support": "Contact support",
    "QR bank transfer": "QR bank transfer",
    "Cash on delivery": "Cash on delivery",
    "Continue shopping": "Continue shopping",
  },
  vi: {
    "Track your order": "Tra cứu đơn hàng",
    "Check the status of a SenBox order with your order code and phone number.": "Kiểm tra trạng thái đơn hàng SenBox bằng mã đơn và số điện thoại.",
    "Track an order": "Tra cứu đơn hàng",
    "Enter the order code and email used at checkout.": "Nhập mã đơn hàng và email đã dùng khi thanh toán.",
    "Order code": "Mã đơn hàng",
    Support: "Hỗ trợ",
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
    "Payment needs review": "Thanh toán cần kiểm tra",
    "Do not pay again. Contact support with the order reference.": "Bạn đừng thanh toán thêm. Hãy liên hệ hỗ trợ và cung cấp mã đơn hàng.",
    "Contact support": "Liên hệ hỗ trợ",
    "QR bank transfer": "Chuyển khoản QR",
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
  { status: "CONFIRMED", label: "Confirmed", icon: ClipboardCheck },
  { status: "PACKING", label: "Packed", icon: Package },
  { status: "SHIPPING", label: "Handed to carrier", icon: Truck },
  { status: "DELIVERED", label: "Delivered", icon: Home },
] as const

function statusToneClass(status: string): string {
  if (status === "DELIVERED") return "bg-tint-leaf text-ink-leaf"
  if (status === "SHIPPING") return "bg-tint-sky text-ink-sky"
  if (status === "PACKING") return "bg-tint-lilac text-ink-lilac"
  if (status === "CONFIRMED") return "bg-brand-blush text-primary"
  if (status === "CANCELLED" || status === "DELIVERY_FAILED" || status === "PAYMENT_FAILED") return "bg-destructive/10 text-destructive"
  return "bg-tint-sun text-ink-sun"
}

function paymentToneClass(status: string): string {
  if (status === "PAID") return "bg-tint-leaf text-ink-leaf"
  if (status === "FAILED") return "bg-destructive/10 text-destructive"
  return "bg-tint-sun text-ink-sun"
}

const paymentStatusLabels: Record<string, string> = {
  PAID: "Paid",
  UNPAID: "Unpaid",
  FAILED: "Failed",
  PENDING: "Pending payment",
  REVIEW_REQUIRED: "Payment needs review",
}

export default function PublicOrderTrackingPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { language } = useLanguage()
  const t = useTranslations(translations)
  useSeo({
    title: t("Track your order"),
    description: t("Check the status of a SenBox order with your order code and phone number."),
    path: "/track-order",
  })
  const [orderCode, setOrderCode] = useState(searchParams.get("orderCode") ?? "")
  const [email, setEmail] = useState(searchParams.get("email") ?? "")
  const [order, setOrder] = useState<PublicOrderTracking | null>(null)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function lookup(code: string, address: string) {
    setLoading(true)
    setError("")
    setOrder(null)
    const submittedOrderCode = code.trim().toUpperCase()
    const submittedEmail = address.trim()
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearchParams({ orderCode: orderCode.trim().toUpperCase(), email: email.trim() }, { replace: true })
    void lookup(orderCode, email)
  }

  // Links in order emails carry the order code and email: look the order up right away.
  const autoLookupDone = useRef(false)
  useEffect(() => {
    if (autoLookupDone.current) return
    autoLookupDone.current = true
    const initialCode = searchParams.get("orderCode")
    const initialEmail = searchParams.get("email")
    if (initialCode && initialEmail) void lookup(initialCode, initialEmail)
    // Runs once on mount with the link's parameters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
    <div className="mx-auto max-w-4xl space-y-6 px-4 pb-12 sm:px-6">
      <header className="rounded-2xl border border-border bg-brand-blush px-6 py-8 sm:px-10">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">{t("Support")}</p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{t("Track an order")}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
          {t("Enter the order code and email used at checkout.")}
        </p>
      </header>
      <Card className="gap-0 border-border p-6 shadow-none sm:p-8">
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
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
          <Button type="submit" disabled={loading} className="h-10 bg-primary text-primary-foreground hover:bg-primary/90 sm:col-span-2">
            {loading ? t("Checking...") : t("Check status")}
          </Button>
        </form>

        {error && <p role="alert" className="mt-4 text-sm text-destructive">{t(error)}</p>}

        {order && (
          <section aria-live="polite" className="mt-6 overflow-hidden rounded-xl border border-border">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-muted/50 px-5 py-4">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-brand-blush text-primary">
                  <PackageSearch className="size-5" />
                </span>
                <div>
                  <p className="text-xs text-muted-foreground">{t("Order code")}</p>
                  <h2 className="font-mono text-lg font-bold">{order.order_code}</h2>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusToneClass(order.status)}`}>{t(orderStatus)}</span>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${paymentToneClass(order.payment_status)}`}>{t(paymentStatus)}</span>
                {order.payment_status === "REVIEW_REQUIRED" && (
                  <div className="mt-3 space-y-3 rounded-lg bg-tint-sun p-3 text-sm text-ink-sun">
                    <p>{t("Do not pay again. Contact support with the order reference.")}</p>
                    <Button render={<Link to="/support#contact" />} nativeButton={false} variant="outline">{t("Contact support")}</Button>
                  </div>
                )}
              </div>
            </div>

            {currentProgressIndex >= 0 && (
              <div className="border-b border-border px-5 py-5">
                <h3 className="sr-only">{t("Order progress")}</h3>
                <ol className="grid grid-cols-4">
                  {orderProgressSteps.map((step, index) => {
                    const reached = index <= currentProgressIndex
                    const current = index === currentProgressIndex
                    const StepIcon = step.icon
                    return (
                      <li key={step.status} aria-current={current ? "step" : undefined} className="relative flex flex-col items-center gap-2 text-center">
                        {index > 0 && (
                          <span aria-hidden="true" className={`absolute right-1/2 top-4 h-0.5 w-full -translate-y-1/2 ${reached ? "bg-primary" : "bg-border"}`} />
                        )}
                        <span
                          aria-hidden="true"
                          className={`relative grid size-8 place-items-center rounded-full ${
                            reached ? "bg-primary text-primary-foreground" : "border border-border bg-card text-muted-foreground"
                          } ${current ? "ring-4 ring-brand/20" : ""}`}
                        >
                          <StepIcon className="size-4" />
                        </span>
                        <span className={`text-xs ${reached ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{t(step.label)}</span>
                      </li>
                    )
                  })}
                </ol>
              </div>
            )}

            <dl className="grid gap-4 px-5 py-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">{t("Order total")}</dt>
                <dd className="mt-1 text-lg font-bold text-primary">{formatVnd(order.amount_vnd)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">{t("Payment method")}</dt>
                <dd className="mt-1 font-medium">{t(order.payment_method === "COD" ? "Cash on delivery" : "QR bank transfer")}</dd>
              </div>
              {deliveryDate && (
                <div>
                  <dt className="text-xs text-muted-foreground">{t("Delivery deadline")}</dt>
                  <dd className="mt-1 font-medium">{deliveryDate}</dd>
                </div>
              )}
              {order.shipping_carrier && (
                <div>
                  <dt className="text-xs text-muted-foreground">{t("Carrier")}</dt>
                  <dd className="mt-1 font-medium">{order.shipping_carrier}</dd>
                </div>
              )}
              {order.tracking_number && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">{t("Tracking number")}</dt>
                  <dd className="mt-1 w-fit rounded-md bg-muted px-2 py-1 font-mono">{order.tracking_number}</dd>
                </div>
              )}
            </dl>
            {order.delivery_failure_reason && (
              <div className="mx-5 mb-5 rounded-lg bg-destructive/10 p-3">
                <p className="text-sm font-semibold text-destructive">{t("Delivery issue")}</p>
                <p className="mt-1 text-sm">{order.delivery_failure_reason}</p>
              </div>
            )}
          </section>
        )}

        <Button render={<Link to="/products" />} nativeButton={false} variant="link" className="mt-4 px-0">
          {t("Continue shopping")}
        </Button>
      </Card>
    </div>
  )
}
