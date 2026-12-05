import { useCallback, useEffect, useRef, useState } from "react"
import { BadgeCheck, CircleAlert, LoaderCircle } from "lucide-react"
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
    "Secure PayOS checkout": "Secure PayOS checkout",
    "Loading order...": "Loading order...",
    "Could not load this payment.": "Could not load this payment.",
    "Order not found.": "Order not found.",
    "Order reference": "Payment reference",
    "Amount due": "Amount due",
    "Waiting for payment confirmation": "Waiting for payment confirmation",
    "Payment status updates automatically or when you check it with PayOS.": "Payment status updates automatically or when you check it with PayOS.",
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
    "PayOS has not confirmed this payment yet.": "PayOS has not confirmed this payment yet.",
    "Could not refresh payment status.": "Could not refresh payment status.",
    "Return to checkout": "Return to checkout",
  },
  vi: {
    Payment: "Thanh toán",
    "Secure PayOS checkout": "Thanh toán an toàn qua PayOS",
    "Loading order...": "Đang tải đơn hàng...",
    "Could not load this payment.": "Không thể tải thông tin thanh toán.",
    "Order not found.": "Không tìm thấy đơn hàng.",
    "Order reference": "Mã thanh toán",
    "Amount due": "Số tiền thanh toán",
    "Waiting for payment confirmation": "Đang chờ xác nhận thanh toán",
    "Payment status updates automatically or when you check it with PayOS.": "Trạng thái tự cập nhật khi PayOS gửi webhook hoặc khi bạn kiểm tra với PayOS.",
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
    "PayOS has not confirmed this payment yet.": "PayOS chưa xác nhận giao dịch này.",
    "Could not refresh payment status.": "Không thể cập nhật trạng thái thanh toán.",
    "Return to checkout": "Quay lại thanh toán",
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
        setStatusMessage("PayOS has not confirmed this payment yet.")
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

    void checkTransactionStatus(false)
    const timer = window.setInterval(() => {
      if (terminalPayment.current || Date.now() >= deadline) {
        window.clearInterval(timer)
        setAutoChecking(false)
        return
      }
      void checkTransactionStatus(false)
    }, 3000)
    const stopTimer = window.setTimeout(() => {
      window.clearInterval(timer)
      setAutoChecking(false)
    }, deadline - Date.now())
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(stopTimer)
    }
  }, [orderId, checkTransactionStatus])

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
  return (
    <div className="mx-auto max-w-2xl px-4 pb-12">
      <p className="text-xs text-muted-foreground">{t("Payment")}</p>
      <Card className="mt-4 border-border p-6 shadow-none sm:p-8">
        <div className="text-center">
          {paid ? <BadgeCheck className="mx-auto size-10 text-emerald-600" /> : failed || paymentLinkMissing ? <CircleAlert className="mx-auto size-10 text-destructive" /> : <LoaderCircle className="mx-auto size-9 animate-spin text-[#fb4b1f]" />}
          <h1 className="mt-3 text-2xl font-bold">{t("Secure PayOS checkout")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{paid ? t("The payment was successful.") : failed ? order.failure_reason || t("Payment was not completed.") : paymentLinkMissing ? t("Payment link is not available yet.") : t("Waiting for payment confirmation")}</p>
        </div>
        <div className="mt-6 grid gap-3 border-y border-border py-4 text-sm">
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">{t("Order reference")}</span><span className="font-semibold">{order.order_code}</span></div>
          <div className="flex justify-between gap-3"><span className="text-muted-foreground">{t("Amount due")}</span><span className="font-bold">{formatVnd(order.amount_vnd)}</span></div>
        </div>
        {!paid && !failed && (
          <div className="mt-5 space-y-4 text-center">
            {!paymentLinkMissing && <p className="text-sm text-muted-foreground">{t("Payment status updates automatically or when you check it with PayOS.")}</p>}
            {order.qr_code ? (
              <>
                <p className="text-sm text-muted-foreground">{t("Scan the QR code with your banking app to pay.")}</p>
                <div className="mx-auto w-fit rounded-lg border border-border bg-white p-4">
                  <QRCodeSVG
                    value={order.qr_code}
                    size={240}
                    level="M"
                    title={t("Scan the QR code with your banking app to pay.")}
                  />
                </div>
              </>
            ) : !paymentLinkMissing ? (
              <p role="alert" className="text-sm text-destructive">{t("QR code is not available for this payment.")}</p>
            ) : null}
            {!paymentLinkMissing && (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  {autoChecking
                    ? t("Checking automatically for up to 1 minute...")
                    : t("Automatic checking has stopped.")}
                </p>
                {!autoChecking && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={refreshing}
                    onClick={() => void checkTransactionStatus()}
                    className="w-full"
                  >
                    {refreshing
                      ? t("Checking payment status...")
                      : t("Check transaction status")}
                  </Button>
                )}
                {statusMessage && !autoChecking && (
                  <p role="status" className="text-sm text-muted-foreground">
                    {t(statusMessage)}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
        {paid && (
          <div className="mt-5 space-y-2">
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
              <Button
                key={item.order_code}
                render={<Link to={destination} />}
                className="w-full rounded-lg bg-[#fb4b1f] text-white hover:bg-[#e64018]"
              >
                {actionLabel}{!isSubscription && !isGrooming ? ` · ${item.order_code}` : ""}
              </Button>
              )
            })}
          </div>
        )}
        {(failed || paymentLinkMissing) && <Button type="button" disabled={retrying} onClick={() => void retryPayment()} className="mt-5 w-full rounded-lg bg-[#fb4b1f] text-white hover:bg-[#e64018]">{retrying ? t("Checking payment status...") : t("Try payment again")}</Button>}
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{t(error)}</p>}
      </Card>
    </div>
  )
}
