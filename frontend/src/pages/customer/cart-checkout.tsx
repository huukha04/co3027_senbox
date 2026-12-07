import { Check, HandCoins, QrCode } from "lucide-react"
import { useEffect, useMemo, useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { createCheckoutFromCart, getSavedPaymentIdFromError } from "@/api/orders"
import { CART_UPDATED_EVENT, formatVnd, getCart, saveCart, type CartLine } from "@/api/products"
import {
  DeliveryAddressFields,
  type DeliveryAddressValue,
} from "@/components/common/delivery-address-fields"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import { useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const translations: PageTranslations = {
  en: {
    "Home / Cart / Checkout": "Home / Cart / Checkout",
    "Cart & checkout": "Cart & checkout",
    "Review your items and delivery details.": "Review your items and delivery details.",
    "Your cart is empty.": "Your cart is empty.",
    "Explore products": "Explore products",
    "Create a pet box": "Create a pet box",
    "Order items": "Order items",
    "Grooming appointment": "Grooming appointment",
    "{service} at {branch}": "{service} at {branch}",
    "Date & time: {date} · {time}": "Date & time: {date} · {time}",
    "Box · every {days} days · {cycles} prepaid cycles": "Box · every {days} days · {cycles} prepaid cycles",
    "Remove": "Remove",
    "Delivery details": "Delivery details",
    "Email address": "Email address",
    "Order confirmation and status updates will be sent to this email.": "Order confirmation and status updates will be sent to this email.",
    "Enter an email address to continue.": "Enter an email address to continue.",
    "Delivery within 7 days. The first prepaid Box cycle is delivered within 7 days; later cycles follow the selected schedule.": "Delivery within 7 days. The first prepaid Box cycle is delivered within 7 days; later cycles follow the selected schedule.",
    "Recipient name": "Recipient name",
    "Phone number": "Phone number",
    "Shipping address": "Shipping address",
    "Payment method": "Payment method",
    "QR bank transfer": "QR bank transfer",
    "Cash on delivery": "Cash on delivery",
    "Subscription renewals are paid manually by QR bank transfer each cycle.": "Subscription renewals are paid manually by QR bank transfer each cycle.",
    "Your pet profile must be saved before checking out a subscription box.": "Your pet profile must be saved before checking out a subscription box.",
    "Order summary": "Order summary",
    "Subtotal": "Subtotal",
    "Shipping": "Shipping",
    "Free": "Free",
    "Scan the QR code with any banking app. Payment is confirmed automatically.": "Scan the QR code with any banking app. Payment is confirmed automatically.",
    "Pay in cash when your order arrives.": "Pay in cash when your order arrives.",
    "Free delivery within Ho Chi Minh City for now.": "Free delivery within Ho Chi Minh City for now.",
    "Total": "Total",
    "Place order": "Place order",
    "Creating order...": "Creating order...",
    "Could not create the order. Please try again.": "Could not create the order. Please try again.",
  },
  vi: {
    "Home / Cart / Checkout": "Trang chủ / Giỏ hàng / Thanh toán",
    "Cart & checkout": "Giỏ hàng & thanh toán",
    "Review your items and delivery details.": "Kiểm tra sản phẩm và thông tin giao hàng.",
    "Your cart is empty.": "Giỏ hàng đang trống.",
    "Explore products": "Khám phá sản phẩm",
    "Create a pet box": "Tạo hộp cho bé",
    "Order items": "Sản phẩm trong đơn",
    "Grooming appointment": "Lịch chăm sóc",
    "{service} at {branch}": "{service} tại {branch}",
    "Date & time: {date} · {time}": "Ngày & giờ: {date} · {time}",
    "Box · every {days} days · {cycles} prepaid cycles": "Hộp · mỗi {days} ngày · {cycles} chu kỳ trả trước",
    "Remove": "Xóa",
    "Delivery details": "Thông tin giao hàng",
    "Email address": "Email nhận thông báo",
    "Order confirmation and status updates will be sent to this email.": "Email này sẽ nhận xác nhận đơn hàng và cập nhật trạng thái.",
    "Enter an email address to continue.": "Vui lòng nhập email để tiếp tục.",
    "Delivery within 7 days. The first prepaid Box cycle is delivered within 7 days; later cycles follow the selected schedule.": "Đơn hàng được giao trong vòng 7 ngày. Kỳ Box đầu tiên cũng được giao trong 7 ngày; các kỳ sau theo lịch đã chọn.",
    "Recipient name": "Tên người nhận",
    "Phone number": "Số điện thoại",
    "Shipping address": "Địa chỉ giao hàng",
    "Payment method": "Phương thức thanh toán",
    "QR bank transfer": "Chuyển khoản QR",
    "Cash on delivery": "Thanh toán khi nhận hàng",
    "Subscription renewals are paid manually by QR bank transfer each cycle.": "Gói định kỳ được gia hạn thủ công bằng chuyển khoản QR mỗi kỳ.",
    "Your pet profile must be saved before checking out a subscription box.": "Cần lưu hồ sơ thú cưng trước khi thanh toán hộp định kỳ.",
    "Order summary": "Tóm tắt đơn hàng",
    "Subtotal": "Tạm tính",
    "Shipping": "Phí vận chuyển",
    "Free": "Miễn phí",
    "Scan the QR code with any banking app. Payment is confirmed automatically.": "Quét mã QR bằng ứng dụng ngân hàng bất kỳ. Thanh toán được xác nhận tự động.",
    "Pay in cash when your order arrives.": "Trả tiền mặt khi nhận hàng.",
    "Free delivery within Ho Chi Minh City for now.": "Hiện SenBox miễn phí giao hàng trong TP. Hồ Chí Minh.",
    "Total": "Tổng cộng",
    "Place order": "Đặt hàng",
    "Creating order...": "Đang tạo đơn...",
    "Could not create the order. Please try again.": "Không thể tạo đơn hàng. Vui lòng thử lại.",
  },
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { data?: { detail?: unknown } } }).response
    const detail = response?.data?.detail
    if (typeof detail === "string") return detail
  }
  return fallback
}

/** Lets the customer clear and retype the quantity; the value is committed on blur or Enter (1–99). */
function QuantityInput({ label, value, onChange }: { label: string; value: number; onChange: (quantity: number) => void }) {
  const [draft, setDraft] = useState(String(value))
  useEffect(() => { setDraft(String(value)) }, [value])
  const commit = () => {
    const parsed = Math.trunc(Number(draft))
    const next = Number.isFinite(parsed) && parsed >= 1 ? Math.min(parsed, 99) : value
    setDraft(String(next))
    if (next !== value) onChange(next)
  }
  return (
    <Input
      aria-label={label}
      type="number"
      inputMode="numeric"
      min={1}
      max={99}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); commit() } }}
      className="h-8 w-20"
    />
  )
}

export default function CartCheckoutPage() {
  const t = useTranslations(translations)
  const { user } = useCustomerAuth()
  const navigate = useNavigate()
  const [cart, setCart] = useState<CartLine[]>(() => getCart())
  const [paymentMethod, setPaymentMethod] = useState<"PAYOS" | "COD">("PAYOS")
  const [deliveryDetails, setDeliveryDetails] = useState<DeliveryAddressValue>({
    recipient_name: "",
    recipient_phone: "",
    shipping_address: "",
  })
  const [customerEmailOverride, setCustomerEmailOverride] = useState<string | null>(null)
  const customerEmail = customerEmailOverride ?? user?.email ?? ""
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const subtotal = useMemo(
    () => cart.reduce((total, item) => total + item.priceVnd * item.quantity, 0),
    [cart],
  )
  const hasProductOrder = cart.length > 0

  useEffect(() => {
    const refresh = () => setCart(getCart())
    window.addEventListener(CART_UPDATED_EVENT, refresh)
    window.addEventListener("storage", refresh)
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, refresh)
      window.removeEventListener("storage", refresh)
    }
  }, [])

  function updateQuantity(productId: string, quantity: number) {
    const next = cart
      .map((item) => item.productId === productId ? { ...item, quantity } : item)
      .filter((item) => item.quantity > 0)
    setCart(next)
    saveCart(next)
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (cart.length === 0) return
    if (!customerEmail.trim()) {
      setError(t("Enter an email address to continue."))
      return
    }
    setError("")
    setSubmitting(true)
    try {
      const checkout = await createCheckoutFromCart(cart, {
        payment_method: paymentMethod,
        customer_email: customerEmail.trim(),
        recipient_name: deliveryDetails.recipient_name.trim(),
        recipient_phone: deliveryDetails.recipient_phone.trim(),
        shipping_address: deliveryDetails.shipping_address.trim(),
      })
      saveCart([])
      setCart([])
      if (paymentMethod === "PAYOS") {
        navigate(`/payment/${encodeURIComponent(checkout.id)}`)
      } else {
        const order = checkout.orders?.[0]
        if (!order) throw new Error("COD checkout did not return an order")
        navigate(user
          ? `/account/orders/${encodeURIComponent(order.order_code)}`
          : `/track-order?orderCode=${encodeURIComponent(order.order_code)}`)
      }
    } catch (cause: unknown) {
      console.error("Could not create checkout order.", cause)
      const savedPaymentId = getSavedPaymentIdFromError(cause)
      if (paymentMethod === "PAYOS" && savedPaymentId) {
        saveCart([])
        setCart([])
        navigate(`/payment/${encodeURIComponent(savedPaymentId)}`)
      } else {
        setError(getErrorMessage(cause, t("Could not create the order. Please try again.")))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
      <p className="text-xs text-muted-foreground">{t("Home / Cart / Checkout")}</p>
      <div className="mt-4">
        <h1 className="text-3xl font-bold">{t("Cart & checkout")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("Review your items and delivery details.")}</p>
      </div>
      {cart.length === 0 ? (
        <Card className="mt-8 border-dashed border-border p-10 text-center shadow-none">
          <p className="text-lg font-semibold">{t("Your cart is empty.")}</p>
          <div className="mt-5 flex justify-center gap-3">
            <Button render={<Link to="/products" />} className="bg-primary text-primary-foreground hover:bg-primary/90">{t("Explore products")}</Button>
            <Button render={<Link to="/pet-box" />} variant="outline">{t("Create a pet box")}</Button>
          </div>
        </Card>
      ) : (
        <form onSubmit={submitOrder} className="mt-7 grid items-start gap-5 lg:grid-cols-[1.4fr_0.8fr]">
          <div className="space-y-5">
            <Card className="border-border p-5 shadow-none">
              <h2 className="text-lg font-bold">{t("Order items")}</h2>
              <div className="mt-4 divide-y divide-border">
                {cart.map((item) => (
                  <div key={item.productId} className="flex items-center gap-4 py-4">
                    {item.imageUrl
                      ? <img src={item.imageUrl} alt="" className="size-20 object-cover" />
                      : <div className="grid size-20 place-items-center bg-muted text-2xl">🐾</div>}
                    <div className="min-w-0 flex-1">
                      <Link to={`/products/${encodeURIComponent(item.slug)}`} className="font-semibold hover:text-primary">{item.name}</Link>
                      <p className="mt-1 text-sm text-muted-foreground">{formatVnd(item.priceVnd)}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <QuantityInput
                          label={`${t("Order items")} ${item.name}`}
                          value={item.quantity}
                          onChange={(quantity) => updateQuantity(item.productId, quantity)}
                        />
                        <Button type="button" variant="link" className="h-8 px-1 text-destructive" onClick={() => updateQuantity(item.productId, 0)}>{t("Remove")}</Button>
                      </div>
                    </div>
                    <p className="hidden font-semibold sm:block">{formatVnd(item.priceVnd * item.quantity)}</p>
                  </div>
                ))}
              </div>
            </Card>

            {hasProductOrder && <Card className="border-border p-5 shadow-none">
              <h2 className="text-lg font-bold">{t("Delivery details")}</h2>
              <div className="mt-4">
                <DeliveryAddressFields value={deliveryDetails} onChange={setDeliveryDetails} />
                <label className="mt-4 grid gap-1.5 text-sm font-medium">
                  {t("Email address")}
                  <Input
                    type="email"
                    required
                    maxLength={255}
                    autoComplete="email"
                    value={customerEmail}
                    onChange={(event) => setCustomerEmailOverride(event.target.value)}
                    className="h-10"
                  />
                </label>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("Order confirmation and status updates will be sent to this email.")}
                </p>
              </div>
              <p className="mt-4 rounded-md border border-border bg-muted/50 p-3 text-sm text-muted-foreground">
                {t("Delivery within 7 days. The first prepaid Box cycle is delivered within 7 days; later cycles follow the selected schedule.")}
              </p>
            </Card>}

            <Card className="border-border p-5 shadow-none">
              <h2 className="text-lg font-bold">{t("Payment method")}</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {([
                  ["PAYOS", t("QR bank transfer"), t("Scan the QR code with any banking app. Payment is confirmed automatically."), QrCode, "bg-tint-sky text-ink-sky"],
                  ["COD", t("Cash on delivery"), t("Pay in cash when your order arrives."), HandCoins, "bg-tint-sun text-ink-sun"],
                ] as const).map(([method, label, description, Icon, tone]) => {
                  const checked = paymentMethod === method
                  return (
                    <label
                      key={method}
                      className={`relative flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-4 transition ${
                        checked ? "border-brand shadow-sm ring-1 ring-brand" : "border-border hover:border-brand/60"
                      }`}
                    >
                      <input type="radio" name="payment" value={method} checked={checked} onChange={() => setPaymentMethod(method)} className="sr-only" />
                      <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-lg ${tone}`}>
                        <Icon className="size-5" />
                      </span>
                      <span className="min-w-0 pr-6">
                        <span className="block text-sm font-semibold">{label}</span>
                        <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{description}</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={`absolute right-3 top-3 grid size-5 place-items-center rounded-full border-2 ${
                          checked ? "border-brand bg-brand text-white" : "border-border"
                        }`}
                      >
                        {checked && <Check className="size-3" strokeWidth={3} />}
                      </span>
                    </label>
                  )
                })}
              </div>
            </Card>
          </div>

          <Card className="sticky top-24 border-border p-5 shadow-none">
            <h2 className="text-lg font-bold">{t("Order summary")}</h2>
            <div className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4"><span className="text-muted-foreground">{t("Subtotal")}</span><span>{formatVnd(subtotal)}</span></div>
              <div className="flex justify-between gap-4"><span className="text-muted-foreground">{t("Shipping")}</span><span className="font-semibold text-ink-leaf">{t("Free")}</span></div>
              <p className="rounded-lg bg-tint-leaf px-3 py-2 text-xs text-ink-leaf">{t("Free delivery within Ho Chi Minh City for now.")}</p>
              <div className="flex justify-between border-t border-border pt-4 text-base font-bold"><span>{t("Total")}</span><span>{formatVnd(subtotal)}</span></div>
            </div>
            {error && <p role="alert" className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={submitting || cart.length === 0} className="mt-5 h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90">
              {submitting ? t("Creating order...") : t("Place order")}
            </Button>
          </Card>
        </form>
      )}
    </div>
  )
}
