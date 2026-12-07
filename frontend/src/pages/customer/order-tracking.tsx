import { useEffect, useState } from "react"
import { BadgeCheck, CircleAlert, PackageCheck, Truck } from "lucide-react"
import { Link, useParams } from "react-router-dom"
import { getCustomerOrderByCode } from "@/api/orders"
import type { Order } from "@/api/orders"
import { formatVnd } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

const translations: PageTranslations = {
  en: {
    "Home / My account / Orders": "Home / My account / Orders",
    "Order details": "Order details",
    "Loading order...": "Loading order...",
    "Order not found.": "Order not found.",
    "Could not load this order.": "Could not load this order.",
    "Try again": "Try again",
    "Order": "Order",
    "Placed on": "Placed on",
    "Box cycle {number}": "Box cycle {number}",
    "Included in prepaid Box": "Included in prepaid Box",
    "Items": "Items",
    "Payment": "Payment",
    "Delivery address": "Delivery address",
    Carrier: "Carrier",
    "Tracking number": "Tracking number",
    "QR bank transfer": "QR bank transfer",
    "Cash on delivery": "Cash on delivery",
    "Pending payment": "Pending payment",
    "New": "New",
    "Packed": "Packed",
    "In transit": "In transit",
    "Received": "Received",
    "Delivery deadline": "Delivery deadline",
    "Cancelled": "Cancelled",
    "Payment status": "Payment status",
    "Paid": "Paid",
    "Unpaid": "Unpaid",
    "Payment failed": "Payment failed",
    "Payment needs review": "Payment needs review",
    "Do not pay again. Contact support with the order reference.": "Do not pay again. Contact support with the order reference.",
    "Contact support": "Contact support",
    "Retry payment": "Retry payment",
    "Back to account": "Back to account",
  },
  vi: {
    "Home / My account / Orders": "Trang chủ / Tài khoản / Đơn hàng",
    "Order details": "Chi tiết đơn hàng",
    "Loading order...": "Đang tải đơn hàng...",
    "Order not found.": "Không tìm thấy đơn hàng.",
    "Could not load this order.": "Không thể tải đơn hàng.",
    "Try again": "Thử lại",
    "Order": "Đơn hàng",
    "Placed on": "Ngày đặt",
    "Box cycle {number}": "Chu kỳ Box {number}",
    "Included in prepaid Box": "Đã bao gồm trong gói Box trả trước",
    "Items": "Sản phẩm",
    "Payment": "Thanh toán",
    "Delivery address": "Địa chỉ giao hàng",
    Carrier: "Đơn vị vận chuyển",
    "Tracking number": "Mã vận đơn",
    "QR bank transfer": "Chuyển khoản QR",
    "Cash on delivery": "Thanh toán khi nhận hàng",
    "Pending payment": "Chờ thanh toán",
    "New": "Mới tạo",
    "Packed": "Đã đóng gói",
    "In transit": "Đã vận chuyển",
    "Received": "Đã nhận hàng",
    "Delivery deadline": "Hạn giao",
    "Cancelled": "Đã hủy",
    "Payment status": "Trạng thái thanh toán",
    "Paid": "Đã thanh toán",
    "Unpaid": "Chưa thanh toán",
    "Payment failed": "Thanh toán thất bại",
    "Payment needs review": "Thanh toán cần kiểm tra",
    "Do not pay again. Contact support with the order reference.": "Bạn đừng thanh toán thêm. Hãy liên hệ hỗ trợ và cung cấp mã đơn hàng.",
    "Contact support": "Liên hệ hỗ trợ",
    "Retry payment": "Thanh toán lại",
    "Back to account": "Về tài khoản",
  },
}

const statusLabels: Record<string, string> = {
  PENDING_PAYMENT: "Pending payment",
  CONFIRMED: "New",
  PACKING: "Packed",
  SHIPPING: "In transit",
  DELIVERED: "Received",
  CANCELLED: "Cancelled",
}

export default function OrderTrackingPage() {
  const { orderCode = "" } = useParams()
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [order, setOrder] = useState<Order | null>(null)
  const [requestVersion, setRequestVersion] = useState(0)
  const [completedRequest, setCompletedRequest] = useState("")
  const [error, setError] = useState("")
  const requestKey = `${orderCode}:${language}:${requestVersion}`
  const loading = completedRequest !== requestKey

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      getCustomerOrderByCode(orderCode)
        .then((result) => {
          if (!active) return
          setOrder(result)
          setError("")
        })
        .catch((cause: unknown) => {
          console.error("Could not load customer order.", cause)
          if (!active) return
          setOrder(null)
          setError("Could not load this order.")
        })
        .finally(() => {
          if (active) setCompletedRequest(requestKey)
        })
    }, 0)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [orderCode, language, requestVersion, requestKey])

  if (loading) return <p className="mx-auto max-w-7xl px-4 py-10">{t("Loading order...")}</p>
  if (!order) {
    return (
      <Card className="mx-auto max-w-2xl border-border p-8 text-center shadow-none">
        <CircleAlert className="mx-auto size-9 text-destructive" />
        <p className="mt-3 font-semibold">{error ? t(error) : t("Order not found.")}</p>
        {error && <Button variant="link" onClick={() => {
          setError("")
          setRequestVersion((current) => current + 1)
        }}>{t("Try again")}</Button>}
        <div><Button render={<Link to="/account/overview?tab=orders" />} nativeButton={false} variant="link">{t("Back to account")}</Button></div>
      </Card>
    )
  }

  const statusKey = statusLabels[order.status] ?? "Pending payment"
  const paymentLabel = order.payment_method === "COD" ? t("Cash on delivery") : t("QR bank transfer")
  const steps = ["PENDING_PAYMENT", "CONFIRMED", "PACKING", "SHIPPING", "DELIVERED"]
  const activeStep = steps.indexOf(order.status)

  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
      <p className="text-xs text-muted-foreground">{t("Home / My account / Orders")} / {order.order_code}</p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{t("Order details")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {order.order_code}
            {order.subscription_cycle_number && ` · ${t("Box cycle {number}", { number: order.subscription_cycle_number })}`}
            {" · "}{t("Placed on")} {new Date(order.created_at).toLocaleDateString(language === "vi" ? "vi-VN" : "en-US")}
          </p>
        </div>
        <span className="rounded-full bg-brand-blush px-3 py-1 text-xs font-semibold text-primary ">{t(statusKey)}</span>
      </div>

      <Card className="mt-6 border-border p-5 shadow-none">
        {order.status === "CANCELLED" ? (
          <div className="flex items-center gap-3 text-sm text-muted-foreground"><CircleAlert className="size-5 text-destructive" />{t("Cancelled")}</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-5">
            {steps.map((step, index) => {
              const complete = activeStep >= index
              return (
                <div key={step} className={`border-t-2 pt-3 text-xs ${complete ? "border-brand font-semibold text-foreground" : "border-border text-muted-foreground"}`}>
                  {index === 0 ? <BadgeCheck className="mb-2 size-4" /> : index === 3 ? <Truck className="mb-2 size-4" /> : <PackageCheck className="mb-2 size-4" />}
                  <p>{t(statusLabels[step])}</p>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1.4fr_0.8fr]">
        <Card className="border-border p-5 shadow-none">
          <h2 className="text-lg font-bold">{t("Items")}</h2>
          <div className="mt-3 divide-y divide-border">
            {order.items.map((item, index) => (
              <div key={`${item.name}-${index}`} className="flex justify-between gap-4 py-3 text-sm">
                <span>{item.slug ? <Link className="hover:text-primary" to={`/products/${encodeURIComponent(item.slug)}`}>{item.name}</Link> : item.name} × {item.quantity}</span>
                <span className="shrink-0">
                  {order.subscription_cycle_number
                    ? t("Included in prepaid Box")
                    : formatVnd(item.unit_price_vnd * item.quantity)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-between border-t border-border pt-4 font-bold">
            <span>{t(order.subscription_cycle_number ? "Included in prepaid Box" : "Order")}</span>
            {!order.subscription_cycle_number && <span>{formatVnd(order.amount_vnd)}</span>}
          </div>
        </Card>
        <div className="space-y-5">
          <Card className="border-border p-5 shadow-none">
            <h2 className="font-bold">{t("Payment")}</h2>
            <p className="mt-3 text-sm">{paymentLabel} · {t("Payment status")}: {order.payment_status === "REVIEW_REQUIRED" ? t("Payment needs review") : order.payment_status === "PAID" ? t("Paid") : order.payment_status === "FAILED" ? t("Payment failed") : t("Unpaid")}</p>
            {order.payment_status === "REVIEW_REQUIRED" && (
              <div className="mt-3 space-y-3 rounded-lg bg-tint-sun p-3 text-sm text-ink-sun">
                <p>{t("Do not pay again. Contact support with the order reference.")}</p>
                <Button render={<Link to="/support#contact" />} nativeButton={false} variant="outline">{t("Contact support")}</Button>
              </div>
            )}
            {["PENDING", "FAILED"].includes(order.payment_status) && order.payment_method === "PAYOS" && order.payment_id && (
              <Button render={<Link to={`/payment/${encodeURIComponent(order.payment_id)}`} />} nativeButton={false} className="mt-4 w-full rounded-lg bg-primary text-primary-foreground hover:bg-primary/90">{t("Retry payment")}</Button>
            )}
          </Card>
          {order.shipping_address && (
            <Card className="border-border p-5 shadow-none">
              <h2 className="font-bold">{t("Delivery address")}</h2>
              <p className="mt-3 text-sm">{order.recipient_name} · {order.recipient_phone}</p>
              <p className="mt-1 text-sm text-muted-foreground">{order.shipping_address}</p>
              {order.scheduled_delivery_at && (
                <p className="mt-3 text-sm">
                  <span className="font-medium">{t("Delivery deadline")}:</span>{" "}
                  {new Date(order.scheduled_delivery_at).toLocaleDateString(language === "vi" ? "vi-VN" : "en-US")}
                </p>
              )}
              {(order.shipping_carrier || order.tracking_number) && (
                <div className="mt-4 space-y-1 border-t border-border pt-3 text-sm">
                  {order.shipping_carrier && <p><span className="font-medium">{t("Carrier")}:</span> {order.shipping_carrier}</p>}
                  {order.tracking_number && <p><span className="font-medium">{t("Tracking number")}:</span> {order.tracking_number}</p>}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
