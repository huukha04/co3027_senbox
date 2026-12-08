import { useCallback, useEffect, useRef, useState } from "react"
import axios from "axios"
import { BadgeCheck, CircleAlert, ExternalLink, QrCode } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import {
  cancelCustomerOrderPayment,
  checkCustomerOrderPayment,
  getCustomerOrder,
  getSavedPaymentIdFromError,
  retryCustomerOrderPayment,
  type Order,
} from "@/api/orders"
import { formatVnd } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { getSafePayosCheckoutUrl } from "@/lib/payos"

const translations: PageTranslations = {
  en: {
    Payment: "Payment",
    "QR bank transfer": "QR bank transfer",
    "Loading order...": "Loading order...",
    "Connection lost. We will check this payment when you reconnect. Do not pay again.": "Connection lost. We will check this payment when you reconnect. Do not pay again.",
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
    "Open payOS": "Open payOS",
    "Reload payment": "Reload payment",
    "Payment deadline": "Payment deadline",
    "Payment needs review": "Payment needs review",
    "Transfer received; order confirmation is pending.": "Transfer received; order confirmation is pending.",
    "Your transfer was received, but this order needs a check. Do not pay again. Contact SenBox with the payment reference.": "Your transfer was received, but this order needs a check. Do not pay again. Contact SenBox with the payment reference.",
    "Reservation expired": "Reservation expired",
    "The reservation has expired. Do not pay this link. Check the transaction or cancel the unpaid payment before starting again.": "The reservation has expired. Do not pay this link. Check the transaction or cancel the unpaid payment before starting again.",
    "Contact support": "Contact support",
    "Cancel payment": "Cancel payment",
    "Cancelling payment...": "Cancelling payment...",
    "Could not confirm cancellation. Check the transaction status before trying again.": "Could not confirm cancellation. Check the transaction status before trying again.",
    "Could not check payOS. Your saved payment is still available. Try checking again.": "Could not check payOS. Your saved payment is still available. Try checking again.",
    "Could not create a payment link. Your payment is saved; you can try again.": "Could not create a payment link. Your payment is saved; you can try again.",
    "The payment link could not be verified. Contact support if you cannot use the QR code.": "The payment link could not be verified. Contact support if you cannot use the QR code.",
    "Too many requests. Please wait and try again.": "Too many requests. Please wait and try again.",
    "Payment service is temporarily unavailable. Your saved payment is still available.": "Payment service is temporarily unavailable. Your saved payment is still available.",
    "This payment is unavailable in this browser. Use the browser where you checked out or contact support.": "This payment is unavailable in this browser. Use the browser where you checked out or contact support.",
    "This payment cannot be changed. Check its status or contact support.": "This payment cannot be changed. Check its status or contact support.",
  },
  vi: {
    Payment: "Thanh toán",
    "QR bank transfer": "Chuyển khoản QR",
    "Loading order...": "Đang tải đơn hàng...",
    "Connection lost. We will check this payment when you reconnect. Do not pay again.": "Mất kết nối. Hệ thống sẽ kiểm tra giao dịch này khi có mạng trở lại. Không thanh toán lại.",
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
    "Open payOS": "Mở payOS",
    "Reload payment": "Tải lại thanh toán",
    "Payment deadline": "Hạn thanh toán",
    "Payment needs review": "Thanh toán cần kiểm tra",
    "Transfer received; order confirmation is pending.": "Đã nhận chuyển khoản; đơn hàng đang chờ kiểm tra.",
    "Your transfer was received, but this order needs a check. Do not pay again. Contact SenBox with the payment reference.": "Đã nhận được tiền chuyển khoản, nhưng đơn hàng cần được kiểm tra. Bạn đừng thanh toán thêm. Hãy liên hệ SenBox và cung cấp mã thanh toán.",
    "Reservation expired": "Đã hết thời gian giữ chỗ",
    "The reservation has expired. Do not pay this link. Check the transaction or cancel the unpaid payment before starting again.": "Đã hết thời gian giữ hàng hoặc lịch hẹn. Bạn đừng thanh toán qua liên kết này. Hãy kiểm tra giao dịch hoặc hủy thanh toán chưa hoàn tất trước khi tạo lại.",
    "Contact support": "Liên hệ hỗ trợ",
    "Cancel payment": "Hủy thanh toán",
    "Cancelling payment...": "Đang hủy thanh toán...",
    "Could not confirm cancellation. Check the transaction status before trying again.": "Chưa xác nhận được việc hủy. Bạn hãy kiểm tra trạng thái giao dịch trước khi thử lại.",
    "Could not check payOS. Your saved payment is still available. Try checking again.": "Chưa kiểm tra được với payOS. Thông tin thanh toán vẫn được lưu. Bạn hãy kiểm tra lại.",
    "Could not create a payment link. Your payment is saved; you can try again.": "Chưa tạo được liên kết thanh toán. Giao dịch đã được lưu; bạn có thể thử lại.",
    "The payment link could not be verified. Contact support if you cannot use the QR code.": "Không xác minh được liên kết thanh toán. Bạn hãy liên hệ hỗ trợ nếu không dùng được mã QR.",
    "Too many requests. Please wait and try again.": "Bạn đã gửi nhiều yêu cầu liên tiếp. Vui lòng chờ rồi thử lại.",
    "Payment service is temporarily unavailable. Your saved payment is still available.": "Dịch vụ thanh toán tạm thời chưa khả dụng. Thông tin thanh toán của bạn vẫn được lưu.",
    "This payment is unavailable in this browser. Use the browser where you checked out or contact support.": "Không truy cập được thanh toán này trên trình duyệt hiện tại. Bạn hãy dùng trình duyệt đã đặt hàng hoặc liên hệ hỗ trợ.",
    "This payment cannot be changed. Check its status or contact support.": "Chưa thể thay đổi thanh toán này. Bạn hãy kiểm tra trạng thái hoặc liên hệ hỗ trợ.",
  },
}

function paymentErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) return fallback
  const status = error.response?.status
  if (status === 429) return "Too many requests. Please wait and try again."
  if (status === 503) return "Payment service is temporarily unavailable. Your saved payment is still available."
  if (status === 401 || status === 403 || status === 404) {
    return "This payment is unavailable in this browser. Use the browser where you checked out or contact support."
  }
  if (status === 409) return "This payment cannot be changed. Check its status or contact support."
  return fallback
}

export default function PaymentProcessingPage() {
  const { orderId = "" } = useParams()
  return <PaymentDetails key={orderId} paymentId={orderId} />
}

function PaymentDetails({ paymentId }: { paymentId: string }) {
  const navigate = useNavigate()
  const { user } = useCustomerAuth()
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [error, setError] = useState("")
  const [statusMessage, setStatusMessage] = useState("")
  const [retrying, setRetrying] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [pollingStartedAt, setPollingStartedAt] = useState(0)
  const [now, setNow] = useState(Date.now)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [reconnectRequested, setReconnectRequested] = useState(false)
  const requestInFlight = useRef(false)
  const mounted = useRef(true)
  const pending = order?.payment_status === "PENDING" && order.payment_method === "PAYOS"
  const secondsLeft = Math.max(0, Math.ceil((pollingStartedAt + 60_000 - now) / 1000))
  const autoChecking = online && pending && !!order.checkout_url && secondsLeft > 0
  const offlineMessage = t("Connection lost. We will check this payment when you reconnect. Do not pay again.")

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    const onOffline = () => setOnline(false)
    const onOnline = () => {
      setOnline(true)
      setReconnectRequested(true)
    }
    window.addEventListener("offline", onOffline)
    window.addEventListener("online", onOnline)
    return () => {
      window.removeEventListener("offline", onOffline)
      window.removeEventListener("online", onOnline)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void getCustomerOrder(paymentId)
      .then((savedOrder) => {
        if (cancelled) return
        setOrder(savedOrder)
        setError("")
        const startedAt = Date.now()
        setPollingStartedAt(startedAt)
        setNow(startedAt)
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(paymentErrorMessage(cause, "Could not load this payment."))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [paymentId, loadAttempt])

  const checkTransactionStatus = useCallback(async (showPendingMessage = true) => {
    if (!online || requestInFlight.current) return
    requestInFlight.current = true
    setRefreshing(true)
    setError("")
    setStatusMessage("")
    try {
      const refreshedOrder = await checkCustomerOrderPayment(paymentId)
      if (!mounted.current) return
      setOrder(refreshedOrder)
      if (showPendingMessage && refreshedOrder.payment_status === "PENDING") {
        setStatusMessage("The bank transfer has not been confirmed yet.")
      }
    } catch (cause: unknown) {
      if (mounted.current) {
        setError(paymentErrorMessage(cause, "Could not check payOS. Your saved payment is still available. Try checking again."))
      }
    } finally {
      requestInFlight.current = false
      if (mounted.current) setRefreshing(false)
    }
  }, [paymentId, online])

  useEffect(() => {
    if (!online || !reconnectRequested || loading || refreshing || retrying || cancelling || requestInFlight.current) return
    setReconnectRequested(false)
    if (!order) {
      setLoading(true)
      setLoadAttempt((attempt) => attempt + 1)
      return
    }
    if (order.payment_method !== "PAYOS" || !["PENDING", "FAILED"].includes(order.payment_status)) return
    if (order.payment_status === "PENDING") {
      const startedAt = Date.now()
      setPollingStartedAt(startedAt)
      setNow(startedAt)
      if (order.checkout_url) return // Restarted polling runs its immediate check.
    }
    void checkTransactionStatus(false)
  }, [online, reconnectRequested, loading, refreshing, retrying, cancelling, order, checkTransactionStatus])

  useEffect(() => {
    if (!pending) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [pending])

  useEffect(() => {
    if (!autoChecking) return
    const check = () => {
      if (Date.now() < pollingStartedAt + 60_000) void checkTransactionStatus(false)
    }
    const firstCheck = window.setTimeout(check, 0)
    const timer = window.setInterval(check, 3000)
    return () => {
      window.clearTimeout(firstCheck)
      window.clearInterval(timer)
    }
  }, [autoChecking, checkTransactionStatus, pollingStartedAt])

  async function retryPayment() {
    if (!online || requestInFlight.current) return
    requestInFlight.current = true
    setRetrying(true)
    setError("")
    setStatusMessage("")
    try {
      const nextPayment = await retryCustomerOrderPayment(paymentId)
      if (!mounted.current) return
      if (nextPayment.id !== paymentId) {
        navigate(`/payment/${encodeURIComponent(nextPayment.id)}`, { replace: true })
        return
      }
      setOrder(nextPayment)
      const startedAt = Date.now()
      setPollingStartedAt(startedAt)
      setNow(startedAt)
    } catch (cause: unknown) {
      if (!mounted.current) return
      const savedPaymentId = getSavedPaymentIdFromError(cause)
      if (savedPaymentId && savedPaymentId !== paymentId) {
        navigate(`/payment/${encodeURIComponent(savedPaymentId)}`, { replace: true })
      } else {
        setError(paymentErrorMessage(cause, "Could not create a payment link. Your payment is saved; you can try again."))
      }
    } finally {
      requestInFlight.current = false
      if (mounted.current) setRetrying(false)
    }
  }

  async function cancelPayment() {
    if (!online || requestInFlight.current) return
    requestInFlight.current = true
    setCancelling(true)
    setError("")
    setStatusMessage("")
    try {
      const checkedPayment = await cancelCustomerOrderPayment(paymentId)
      if (!mounted.current) return
      setOrder(checkedPayment)
      if (checkedPayment.payment_status === "PENDING") {
        setStatusMessage("Could not confirm cancellation. Check the transaction status before trying again.")
      }
    } catch (cause: unknown) {
      if (mounted.current) {
        setError(paymentErrorMessage(cause, "Could not confirm cancellation. Check the transaction status before trying again."))
      }
    } finally {
      requestInFlight.current = false
      if (mounted.current) setCancelling(false)
    }
  }

  if (loading) return <p className="mx-auto max-w-2xl px-4 py-12" role="status">{online ? t("Loading order...") : offlineMessage}</p>
  if (!order) {
    return (
      <Card className="mx-auto max-w-2xl border-border p-8 text-center shadow-none">
        <CircleAlert className="mx-auto size-9 text-destructive" />
        <p className="mt-3 font-semibold">{!online ? offlineMessage : error ? t(error) : t("Order not found.")}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Button type="button" disabled={!online} onClick={() => { setLoading(true); setLoadAttempt((attempt) => attempt + 1) }}>{t("Reload payment")}</Button>
          <Button render={<Link to="/support#contact" />} nativeButton={false} variant="outline">{t("Contact support")}</Button>
        </div>
      </Card>
    )
  }

  const paid = order.payment_status === "PAID"
  const reviewRequired = order.payment_status === "REVIEW_REQUIRED"
  const failed = order.payment_status === "FAILED"
  const expiresAt = order.expires_at ? Date.parse(order.expires_at) : NaN
  const holdsExpired = order.holds_expired || (Number.isFinite(expiresAt) && expiresAt <= now)
  const paymentLinkMissing = pending && !order.checkout_url
  const checkoutUrl = getSafePayosCheckoutUrl(order.checkout_url)
  const actionInFlight = !online || refreshing || retrying || cancelling
  const statusTone = paid
    ? { label: t("Paid"), className: "bg-tint-leaf text-ink-leaf" }
    : reviewRequired
      ? { label: t("Payment needs review"), className: "bg-tint-sun text-ink-sun" }
      : pending && holdsExpired
        ? { label: t("Reservation expired"), className: "bg-destructive/10 text-destructive" }
        : failed || paymentLinkMissing
          ? { label: t("Not completed"), className: "bg-destructive/10 text-destructive" }
          : { label: t("Waiting for payment"), className: "bg-tint-sun text-ink-sun" }
  const waiting = pending && !paymentLinkMissing && !holdsExpired

  return (
    <div className="mx-auto max-w-3xl px-4 pb-12">
      <p className="text-xs text-muted-foreground">{t("Payment")}</p>
      {!online && <p role="status" className="mt-3 rounded-md border p-3 text-sm text-destructive">{offlineMessage}</p>}
      <Card className="mt-4 gap-0 overflow-hidden border-border p-0 shadow-none">
        <header className={`flex flex-wrap items-center justify-between gap-4 px-6 py-5 sm:px-8 ${paid ? "bg-tint-leaf" : "bg-brand-blush"}`}>
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className={`grid size-11 place-items-center rounded-full ${paid ? "bg-card text-ink-leaf" : "bg-card text-primary"}`}>
              {paid ? <BadgeCheck className="size-6" /> : <QrCode className="size-6" />}
            </span>
            <div>
              <h1 className="text-xl font-bold sm:text-2xl">{paid ? t("The payment was successful.") : reviewRequired ? t("Payment needs review") : t("QR bank transfer")}</h1>
              <p className="text-sm text-muted-foreground">
                {paid
                  ? t("Thank you! Your order is confirmed.")
                  : reviewRequired
                    ? t("Transfer received; order confirmation is pending.")
                  : failed
                    ? t("Payment was not completed.")
                    : holdsExpired
                      ? t("Reservation expired")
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
          {pending && Number.isFinite(expiresAt) && (
            <p className="text-xs text-muted-foreground sm:col-span-2">
              {t("Payment deadline")}: {new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-GB", { dateStyle: "short", timeStyle: "short" }).format(expiresAt)}
            </p>
          )}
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
                {checkoutUrl ? (
                  <Button render={<a href={checkoutUrl} rel="noreferrer" />} nativeButton={false} disabled={!online || retrying || cancelling} className="w-full">
                    <ExternalLink aria-hidden="true" />{t("Open payOS")}
                  </Button>
                ) : (
                  <p role="alert" className="text-sm text-destructive">{t("The payment link could not be verified. Contact support if you cannot use the QR code.")}</p>
                )}
              </div>
            </div>
          )}

          {(reviewRequired || (pending && holdsExpired)) && (
            <div role="status" className="space-y-4 rounded-lg bg-tint-sun p-4 text-sm text-ink-sun">
              <p>{reviewRequired
                ? t("Your transfer was received, but this order needs a check. Do not pay again. Contact SenBox with the payment reference.")
                : t("The reservation has expired. Do not pay this link. Check the transaction or cancel the unpaid payment before starting again.")}</p>
              <Button render={<Link to="/support#contact" />} nativeButton={false} variant="outline">{t("Contact support")}</Button>
            </div>
          )}

          {pending && (
            <div className="mt-5 space-y-3 border-t border-border pt-4">
              <Button type="button" variant="outline" disabled={autoChecking || actionInFlight} onClick={() => void checkTransactionStatus()} className="w-full">
                {refreshing && !autoChecking
                  ? t("Checking payment status...")
                  : autoChecking
                    ? t("Check transaction status ({seconds}s)", { seconds: secondsLeft })
                    : t("Check transaction status")}
              </Button>
              {order.checkout_url && <p className="text-xs text-muted-foreground">{t("We check automatically for the first minute; you can check manually after that.")}</p>}
              {statusMessage && <p role="status" className="rounded-lg bg-tint-sun px-3 py-2 text-sm text-ink-sun">{t(statusMessage)}</p>}
              <Button type="button" variant="outline" disabled={actionInFlight} onClick={() => void cancelPayment()} className="w-full">
                {cancelling ? t("Cancelling payment...") : t("Cancel payment")}
              </Button>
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
                  <Button key={item.order_code} render={<Link to={destination} />} nativeButton={false} className="w-full">
                    {actionLabel}{!isSubscription && !isGrooming ? ` · ${item.order_code}` : ""}
                  </Button>
                )
              })}
            </div>
          )}

          {(failed || (paymentLinkMissing && !holdsExpired)) && (
            <Button type="button" disabled={actionInFlight} onClick={() => void retryPayment()} className="mt-4 w-full">
              {retrying ? t("Checking payment status...") : t("Try payment again")}
            </Button>
          )}
          {error && <p role="alert" className="mt-4 text-sm text-destructive">{t(error)}</p>}
        </div>
      </Card>
    </div>
  )
}
