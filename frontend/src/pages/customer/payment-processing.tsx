import { useCallback, useEffect, useRef, useState } from "react"
import { BadgeCheck, CircleAlert, QrCode } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import {
  checkCustomerOrderPayment,
  getOrderErrorMessage,
  retryCustomerOrderPayment,
  type Order,
} from "@/api/orders"
import { formatVnd } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

const translations: PageTranslations = {
  en: {
    Payment: "Payment",
    "QR bank transfer": "QR bank transfer",
    "Loading order...": "Loading order...",
    "Could not load this payment.": "Could not load this payment.",
    "Order not found.": "Order not found.",
    "Order reference": "Payment reference",
    "Amount due": "Amount due",
    "Waiting for payment confirmation": "Waiting for payment confirmation",
    "Payment status updates automatically when the bank confirms, or you can check again.": "Payment status updates automatically when the bank confirms, or you can check again.",
    "Scan the QR code with your banking app to pay.": "Scan the QR code with your banking app to pay.",
    "QR code is not available for this payment.": "QR code is not available for this payment.",
    "The payment was successful.": "The payment was successful.",
    "View order": "View order",
    "Manage subscription": "Manage subscription",
    "View grooming booking": "View grooming booking",
    "Track order": "Track order",
    "Orders in this payment": "Orders in this payment",
    "Payment was not completed.": "Payment was not completed.",
    "Payment link is not available yet.": "The payment link is not available yet.",
    "Try payment again": "Try payment again",
    "Checking payment status...": "Checking payment status...",
    "Checking automatically for up to 1 minute...": "Checking automatically for up to 1 minute...",
    "Automatic checking has stopped.": "Automatic checking has stopped.",
    "Check transaction status": "Check transaction status",
    "The bank transfer has not been confirmed yet.": "The bank transfer has not been confirmed yet.",
    "Could not refresh payment status.": "Could not refresh payment status.",
    "Return to checkout": "Return to checkout",
    "Check transaction status ({seconds}s)": "Check transaction status ({seconds}s)",
    "We check automatically for the first minute; you can check manually after that.": "We check automatically for the first minute; you can check manually after that.",
    "Open your banking app": "Open your banking app",
    "Scan this QR code": "Scan this QR code",
    "Keep the amount and transfer note unchanged": "Keep the amount and transfer note unchanged",
    "Waiting for payment": "Waiting for payment",
    Paid: "Paid",
    "Not completed": "Not completed",
    "How to pay": "How to pay",
    "Thank you! Your order is confirmed.": "Thank you! Your order is confirmed.",
  },
  vi: {
    Payment: "Thanh toán",
    "QR bank transfer": "Chuyển khoản QR",
    "Loading order...": "Đang tải đơn hàng...",
    "Could not load this payment.": "Không thể tải thông tin thanh toán.",
    "Order not found.": "Không tìm thấy đơn hàng.",
    "Order reference": "Mã thanh toán",
    "Amount due": "Số tiền thanh toán",
    "Waiting for payment confirmation": "Đang chờ xác nhận thanh toán",
    "Payment status updates automatically when the bank confirms, or you can check again.": "Trạng thái tự cập nhật khi ngân hàng xác nhận, hoặc bạn có thể kiểm tra lại.",
    "Scan the QR code with your banking app to pay.": "Mở ứng dụng ngân hàng và quét mã QR để thanh toán.",
    "QR code is not available for this payment.": "Thanh toán này chưa có mã QR.",
    "The payment was successful.": "Thanh toán thành công.",
    "View order": "Xem đơn hàng",
    "Manage subscription": "Quản lý gói Box",
    "View grooming booking": "Xem lịch chăm sóc",
    "Track order": "Tra cứu đơn hàng",
    "Orders in this payment": "Các đơn hàng trong thanh toán này",
    "Payment was not completed.": "Thanh toán chưa hoàn tất.",
    "Payment link is not available yet.": "Chưa tạo được liên kết thanh toán.",
    "Try payment again": "Tạo lại thanh toán",
    "Checking payment status...": "Đang kiểm tra trạng thái thanh toán...",
    "Checking automatically for up to 1 minute...": "Tự động kiểm tra trong 1 phút đầu...",
    "Automatic checking has stopped.": "Đã dừng tự động kiểm tra.",
    "Check transaction status": "Kiểm tra giao dịch",
    "The bank transfer has not been confirmed yet.": "Chưa nhận được xác nhận chuyển khoản.",
    "Could not refresh payment status.": "Không thể cập nhật trạng thái thanh toán.",
    "Return to checkout": "Quay lại thanh toán",
    "Check transaction status ({seconds}s)": "Kiểm tra giao dịch ({seconds}s)",
    "We check automatically for the first minute; you can check manually after that.": "SenBox tự kiểm tra trong 1 phút đầu, sau đó bạn có thể bấm kiểm tra.",
    "Open your banking app": "Mở ứng dụng ngân hàng",
    "Scan this QR code": "Quét mã QR này",
    "Keep the amount and transfer note unchanged": "Giữ nguyên số tiền và nội dung chuyển khoản",
    "Waiting for payment": "Chờ thanh toán",
    Paid: "Đã thanh toán",
    "Not completed": "Chưa hoàn tất",
    "How to pay": "Cách thanh toán",
    "Thank you! Your order is confirmed.": "Cảm ơn bạn! Đơn hàng đã được xác nhận.",
  },
}

export default function PaymentProcessingPage() {
  const { orderId = "" } = useParams()
  const [searchParams] = useSearchParams()
  const fromPayOSReturn = searchParams.get("fromPayOS") === "1"
  const { user } = useCustomerAuth()
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [order, setOrder] = useState<Order | null>(null)
  const [completedRequest, setCompletedRequest] = useState("")
  const [error, setError] = useState("")
  const [statusMessage, setStatusMessage] = useState("")
  const [retrying, setRetrying] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [autoChecking, setAutoChecking] = useState(true)
  const [secondsLeft, setSecondsLeft] = useState(60)
  const refreshInFlight = useRef(false)
  const terminalPayment = useRef(false)
  const autoCheckSession = useRef<{ orderId: string; startedAt: number } | null>(null)
  const returnCheckOrderId = useRef("")
  const requestKey = `${orderId}:${language}`
  const loading = completedRequest !== requestKey

  const checkTransactionStatus = useCallback(async (showPendingMessage = true) => {
    if (refreshInFlight.current) return
    refreshInFlight.current = true
    setRefreshing(true)
    setError("")
    setStatusMessage("")
    try {
      const refreshedOrder = await checkCustomerOrderPayment(orderId)
      setOrder(refreshedOrder)
      terminalPayment.current =
        refreshedOrder.payment_status === "PAID"
        || refreshedOrder.payment_status === "FAILED"
        || refreshedOrder.status === "CANCELLED"
      if (showPendingMessage && refreshedOrder.payment_status === "PENDING") {
        setStatusMessage("The bank transfer has not been confirmed yet.")
      }
    } catch (cause: unknown) {
      console.error("Could not verify payment status with PayOS.", cause)
      setError(getOrderErrorMessage(cause, t("Could not refresh payment status.")))
    } finally {
      refreshInFlight.current = false
      setRefreshing(false)
      setCompletedRequest(requestKey)
    }
  }, [orderId, requestKey, t])

  useEffect(() => {
    if (!fromPayOSReturn || returnCheckOrderId.current === orderId) return
    returnCheckOrderId.current = orderId
    void checkTransactionStatus(false)
  }, [checkTransactionStatus, fromPayOSReturn, orderId])

  // Keep the polling effect keyed on the order only; the latest checker is read through a ref.
  const checkRef = useRef(checkTransactionStatus)
  useEffect(() => {
    checkRef.current = checkTransactionStatus
  }, [checkTransactionStatus])

  useEffect(() => {
    if (autoCheckSession.current?.orderId !== orderId) {
      autoCheckSession.current = { orderId, startedAt: Date.now() }
      terminalPayment.current = false
      setAutoChecking(true)
    }
    const deadline = autoCheckSession.current.startedAt + 60_000
    if (terminalPayment.current || Date.now() >= deadline) {
      setAutoChecking(false)
      return
    }

    void checkRef.current(false)
    const countdown = window.setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
    }, 1000)
    const timer = window.setInterval(() => {
      if (terminalPayment.current || Date.now() >= deadline) {
        window.clearInterval(timer)
        setAutoChecking(false)
        return
      }
      void checkRef.current(false)
    }, 3000)
    const stopTimer = window.setTimeout(() => {
      window.clearInterval(timer)
      window.clearInterval(countdown)
      setAutoChecking(false)
    }, deadline - Date.now())
    return () => {
      window.clearInterval(timer)
      window.clearInterval(countdown)
      window.clearTimeout(stopTimer)
    }
  }, [orderId])

  async function retryPayment() {
    setRetrying(true)
    setError("")
    try {
      setOrder(await retryCustomerOrderPayment(orderId))
    } catch (cause: unknown) {
      console.error("Could not create another PayOS payment link.", cause)
      setError(getOrderErrorMessage(cause, t("Could not refresh payment status.")))
    } finally {
      setRetrying(false)
    }
  }

  if (loading) return <p className="mx-auto max-w-2xl px-4 py-12">{t("Loading order...")}</p>
  if (!order) {
    return (
      <Card className="mx-auto max-w-2xl border-border p-8 text-center shadow-none">
        <CircleAlert className="mx-auto size-9 text-destructive" />
        <p className="mt-3 font-semibold">{error ? t(error) : t("Order not found.")}</p>
        <Button render={<Link to="/checkout" />} variant="outline" className="mt-5">{t("Return to checkout")}</Button>
      </Card>
    )
  }

  const paid = order.payment_status === "PAID"
  const failed = order.payment_status === "FAILED" || order.status === "CANCELLED"
  const paymentLinkMissing = !paid && !failed && !order.checkout_url
  const statusTone = paid
    ? { label: t("Paid"), className: "bg-tint-leaf text-ink-leaf" }
    : failed || paymentLinkMissing
      ? { label: t("Not completed"), className: "bg-destructive/10 text-destructive" }
      : { label: t("Waiting for payment"), className: "bg-tint-sun text-ink-sun" }
  const waiting = !paid && !failed && !paymentLinkMissing

  return (
    <div className="mx-auto max-w-3xl px-4 pb-12">
      <p className="text-xs text-muted-foreground">{t("Payment")}</p>
      <Card className="mt-4 gap-0 overflow-hidden border-border p-0 shadow-none">
        <header className={`flex flex-wrap items-center justify-between gap-4 px-6 py-5 sm:px-8 ${paid ? "bg-tint-leaf" : "bg-brand-blush"}`}>
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className={`grid size-11 place-items-center rounded-full ${paid ? "bg-card text-ink-leaf" : "bg-card text-primary"}`}>
              {paid ? <BadgeCheck className="size-6" /> : <QrCode className="size-6" />}
            </span>
            <div>
              <h1 className="text-xl font-bold sm:text-2xl">{paid ? t("The payment was successful.") : t("QR bank transfer")}</h1>
              <p className="text-sm text-muted-foreground">
                {paid
                  ? t("Thank you! Your order is confirmed.")
                  : failed
                    ? order.failure_reason || t("Payment was not completed.")
                    : paymentLinkMissing
                      ? t("Payment link is not available yet.")
                      : t("Waiting for payment confirmation")}
              </p>
            </div>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusTone.className}`}>
            {statusTone.label}
          </span>
        </header>

        <div className="grid gap-3 border-b border-border px-6 py-4 text-sm sm:grid-cols-2 sm:px-8">
          <div>
            <p className="text-xs text-muted-foreground">{t("Order reference")}</p>
            <p className="mt-0.5 font-semibold tabular-nums">{order.order_code}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-muted-foreground">{t("Amount due")}</p>
            <p className="mt-0.5 text-xl font-extrabold text-primary tabular-nums">{formatVnd(order.amount_vnd)}</p>
          </div>
        </div>

        <div className="px-6 py-6 sm:px-8">
          {waiting && (
            <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
              {order.qr_code ? (
                <div className="mx-auto w-fit rounded-2xl border border-border bg-white p-4 shadow-sm">
                  <QRCodeSVG value={order.qr_code} size={208} level="M" title={t("Scan the QR code with your banking app to pay.")} />
                </div>
              ) : (
                <p role="alert" className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive">{t("QR code is not available for this payment.")}</p>
              )}
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-semibold">{t("How to pay")}</p>
                  <ol className="mt-3 space-y-3">
                    {[
                      t("Open your banking app"),
                      t("Scan this QR code"),
                      t("Keep the amount and transfer note unchanged"),
                    ].map((text, index) => (
                      <li key={text} className="flex items-center gap-3 text-sm">
                        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-blush text-xs font-bold text-primary">{index + 1}</span>
                        {text}
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="space-y-2 border-t border-border pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={autoChecking || refreshing}
                    onClick={() => void checkTransactionStatus()}
                    className="w-full"
                  >
                    {refreshing && !autoChecking
                      ? t("Checking payment status...")
                      : autoChecking
                        ? t("Check transaction status ({seconds}s)", { seconds: secondsLeft })
                        : t("Check transaction status")}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    {t("We check automatically for the first minute; you can check manually after that.")}
                  </p>
                  {statusMessage && !autoChecking && (
                    <p role="status" className="rounded-lg bg-tint-sun px-3 py-2 text-sm text-ink-sun">{t(statusMessage)}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {paid && (
            <div className="space-y-2">
              {order.orders && order.orders.length > 0 && <p className="text-sm font-semibold">{t("Orders in this payment")}</p>}
              {(order.orders?.length ? order.orders : [order]).map((item) => {
                const isSubscription = item.order_type === "SUBSCRIPTION"
                const isGrooming = item.order_type === "GROOMING"
                const destination = user
                  ? isSubscription
                    ? "/account/subscriptions"
                    : isGrooming
                      ? "/account/overview?tab=bookings"
                      : `/account/orders/${encodeURIComponent(item.order_code)}`
                  : `/track-order?orderCode=${encodeURIComponent(item.order_code)}`
                const actionLabel = user
                  ? isSubscription
                    ? t("Manage subscription")
                    : isGrooming
                      ? t("View grooming booking")
                      : t("View order")
                  : t("Track order")
                return (
                  <Button key={item.order_code} render={<Link to={destination} />} className="w-full">
                    {actionLabel}{!isSubscription && !isGrooming ? ` · ${item.order_code}` : ""}
                  </Button>
                )
              })}
            </div>
          )}

          {(failed || paymentLinkMissing) && (
            <Button type="button" disabled={retrying} onClick={() => void retryPayment()} className="w-full">
              {retrying ? t("Checking payment status...") : t("Try payment again")}
            </Button>
          )}
          {error && <p role="alert" className="mt-4 text-sm text-destructive">{t(error)}</p>}
        </div>
      </Card>
    </div>
  )
}
