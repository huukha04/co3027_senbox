import { useCallback, useEffect, useState } from "react"
import { CalendarClock, CircleAlert, PackageCheck, Pause, Play, SkipForward, X } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import {
  getCustomerSubscriptions,
  renewCustomerSubscription,
  updateCustomerSubscription,
  type CustomerSubscription,
} from "@/api/subscriptions"
import { formatVnd } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const translations: PageTranslations = {
  en: {
    "Home / My account / Subscriptions": "Home / My account / Subscriptions",
    "My Account": "My Account",
    "My account": "My account",
    Overview: "Overview",
    Subscriptions: "Subscriptions",
    "Pet profiles": "Pet profiles",
    Address: "Address",
    "Payment method": "Payment method",
    "My subscriptions": "My subscriptions",
    "Manage your recurring pet boxes.": "Manage your recurring pet boxes.",
    "Loading subscriptions...": "Loading subscriptions...",
    "Could not load subscriptions.": "Could not load subscriptions.",
    "Could not update subscription.": "Could not update subscription.",
    "Could not start renewal payment.": "Could not start renewal payment.",
    "Try again": "Try again",
    "No subscriptions yet.": "No subscriptions yet.",
    "Create a pet box": "Create a pet box",
    Active: "Active",
    Paused: "Paused",
    Cancelled: "Cancelled",
    "Payment failed": "Payment failed",
    "Renewal due": "Renewal due",
    "Delivery blocked": "Delivery blocked",
    "Prepaid cycles remaining": "Prepaid cycles remaining",
    "Cancellation unavailable while paid cycles remain.": "Cancellation unavailable while paid cycles remain.",
    "Renewal package": "Renewal package",
    "1 cycle": "1 cycle",
    "3 cycles": "3 cycles",
    "6 cycles": "6 cycles",
    "12 cycles": "12 cycles",
    "Next billing date": "Next billing date",
    "Every {days} days": "Every {days} days",
    "Next box items": "Next box items",
    "Skip next cycle": "Skip next cycle",
    Pause: "Pause",
    Resume: "Resume",
    Cancel: "Cancel",
    "Pay next cycle": "Pay next cycle",
    "Renewals use PayOS and require manual payment.": "Renewals use PayOS and require manual payment.",
    "Loading...": "Loading...",
    "Payment due": "Payment due",
    "Open order": "Open order",
    "Confirm cancellation?": "Confirm cancellation?",
  },
  vi: {
    "Home / My account / Subscriptions": "Trang chủ / Tài khoản / Gói định kỳ",
    "My Account": "Tài khoản của tôi",
    "My account": "Tài khoản của tôi",
    Overview: "Tổng quan",
    Subscriptions: "Gói định kỳ",
    "Pet profiles": "Hồ sơ thú cưng",
    Address: "Địa chỉ",
    "Payment method": "Phương thức thanh toán",
    "My subscriptions": "Gói định kỳ của tôi",
    "Manage your recurring pet boxes.": "Quản lý các hộp định kỳ cho thú cưng.",
    "Loading subscriptions...": "Đang tải gói định kỳ...",
    "Could not load subscriptions.": "Không tải được gói định kỳ.",
    "Could not update subscription.": "Không cập nhật được gói.",
    "Could not start renewal payment.": "Không thể bắt đầu thanh toán kỳ mới.",
    "Try again": "Thử lại",
    "No subscriptions yet.": "Bạn chưa có gói định kỳ.",
    "Create a pet box": "Tạo hộp cho bé",
    Active: "Đang hoạt động",
    Paused: "Tạm dừng",
    Cancelled: "Đã hủy",
    "Payment failed": "Thanh toán lỗi",
    "Renewal due": "Đến kỳ gia hạn",
    "Delivery blocked": "Tạm dừng giao hàng",
    "Prepaid cycles remaining": "Số chu kỳ trả trước còn lại",
    "Cancellation unavailable while paid cycles remain.": "Không thể hủy khi vẫn còn chu kỳ đã thanh toán.",
    "Renewal package": "Gói gia hạn",
    "1 cycle": "1 chu kỳ",
    "3 cycles": "3 chu kỳ",
    "6 cycles": "6 chu kỳ",
    "12 cycles": "12 chu kỳ",
    "Next billing date": "Ngày thanh toán tiếp theo",
    "Every {days} days": "Mỗi {days} ngày",
    "Next box items": "Sản phẩm kỳ tới",
    "Skip next cycle": "Bỏ qua kỳ tới",
    Pause: "Tạm dừng",
    Resume: "Tiếp tục",
    Cancel: "Hủy gói",
    "Pay next cycle": "Thanh toán kỳ tiếp theo",
    "Renewals use PayOS and require manual payment.": "Các kỳ gia hạn dùng PayOS và cần thanh toán thủ công.",
    "Loading...": "Đang tải...",
    "Payment due": "Đến hạn thanh toán",
    "Open order": "Mở đơn hàng",
    "Confirm cancellation?": "Xác nhận hủy gói?",
  },
}

const accountNavigation = [
  { label: "Overview", to: "/account" },
  { label: "Subscriptions", to: "/account/subscriptions" },
  { label: "Pet profiles", to: "/account/pets" },
  { label: "Address", to: "/account/addresses" },
  { label: "Payment method", to: "/account/payment-methods" },
] as const

const statusKey: Record<CustomerSubscription["status"], string> = {
  ACTIVE: "Active",
  PAUSED: "Paused",
  CANCELLED: "Cancelled",
  PAYMENT_FAILED: "Payment failed",
  RENEWAL_DUE: "Renewal due",
  FULFILLMENT_BLOCKED: "Delivery blocked",
}

export default function SubscriptionManagementPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const navigate = useNavigate()
  const [subscriptions, setSubscriptions] = useState<CustomerSubscription[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState("")
  const [error, setError] = useState("")
  const [renewalCycles, setRenewalCycles] = useState<1 | 3 | 6 | 12>(1)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      setSubscriptions(await getCustomerSubscriptions())
    } catch (cause: unknown) {
      console.error("Could not load customer subscriptions.", cause)
      setError(t("Could not load subscriptions."))
    } finally {
      setLoading(false)
    }
  }, [language])

  useEffect(() => { void load() }, [load])

  async function act(subscription: CustomerSubscription, action: "skip" | "pause" | "resume" | "cancel") {
    if (action === "cancel" && !window.confirm(t("Confirm cancellation?"))) return
    setBusyId(subscription.id)
    setError("")
    try {
      const updated = await updateCustomerSubscription(subscription.id, action)
      setSubscriptions((current) => current.map((item) => item.id === updated.id ? updated : item))
    } catch (cause: unknown) {
      console.error("Could not update customer subscription.", cause)
      setError(t("Could not update subscription."))
    } finally {
      setBusyId("")
    }
  }

  async function renew(subscription: CustomerSubscription) {
    setBusyId(subscription.id)
    setError("")
    try {
      const order = await renewCustomerSubscription(subscription.id, renewalCycles)
      navigate(`/payment/${encodeURIComponent(order.id)}`)
    } catch (cause: unknown) {
      console.error("Could not create subscription renewal payment.", cause)
      setError(t("Could not start renewal payment."))
    } finally {
      setBusyId("")
    }
  }

  return (
    <div className="mx-auto max-w-6xl pb-12">
      <p className="text-xs text-muted-foreground">{t("Home / My account / Subscriptions")}</p>
      <div className="mt-3">
        <h1 className="text-3xl font-bold tracking-tight">{t("My Account")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("Manage your recurring pet boxes.")}</p>
      </div>
      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[210px_1fr]">
        <nav aria-label={t("My account")}>
          <Card className="border-border bg-card p-3 shadow-none">
            <h2 className="px-2 py-2 text-xs font-medium uppercase text-muted-foreground">{t("My account")}</h2>
            <div className="mt-1 space-y-1">
              {accountNavigation.map((item) => {
                const active = item.label === "Subscriptions"
                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-10 items-center border px-3 text-sm transition ${
                      active
                        ? "border-[#fb4b1f] bg-orange-50 font-medium text-[#fb4b1f] dark:bg-orange-950/30"
                        : "border-border hover:border-[#fb4b1f] hover:text-[#fb4b1f]"
                    }`}
                  >
                    {t(item.label)}
                  </Link>
                )
              })}
            </div>
          </Card>
        </nav>

        <main className="min-w-0">
          <Card className="border-border bg-card p-5 shadow-none">
            <CardHeader className="p-0">
              <CardTitle>{t("My subscriptions")}</CardTitle>
              <CardDescription>{t("Manage your recurring pet boxes.")}</CardDescription>
            </CardHeader>
            <CardContent className="mt-4 px-0 pb-0">
              {error && <div role="alert" className="flex items-center justify-between border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}<Button variant="outline" onClick={() => void load()}>{t("Try again")}</Button></div>}
              {loading ? (
                <p className="text-sm text-muted-foreground">{t("Loading subscriptions...")}</p>
              ) : subscriptions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-10 text-center">
                  <PackageCheck className="mx-auto size-9 text-muted-foreground" />
                  <p className="mt-3 font-semibold">{t("No subscriptions yet.")}</p>
                  <Button render={<Link to="/pet-box" />} className="mt-4 rounded-lg bg-[#fb4b1f] text-white hover:bg-[#e64018]">{t("Create a pet box")}</Button>
                </div>
              ) : (
                <div className="grid gap-5">
                  {subscriptions.map((subscription) => {
                    const due = new Date(subscription.next_billing_at).getTime() <= Date.now()
                    return (
                      <Card key={subscription.id} className="grid gap-5 border-border p-5 shadow-none lg:grid-cols-[1fr_260px]">
                        <div>
                          <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-xl font-bold">{subscription.pet_name}</h2>
                            <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">{t(statusKey[subscription.status])}</span>
                            {due && subscription.status === "ACTIVE" && <span className="flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300"><CircleAlert className="size-4" />{t("Payment due")}</span>}
                          </div>
                          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                            <CalendarClock className="size-4" />
                            {t("Every {days} days", { days: subscription.frequency_days })} · {t("Next billing date")}: {new Date(subscription.next_billing_at).toLocaleDateString(language === "vi" ? "vi-VN" : "en-US")}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {t("Prepaid cycles remaining")}: {subscription.cycles_remaining}
                          </p>
                          <h3 className="mt-5 text-sm font-bold">{t("Next box items")}</h3>
                          <div className="mt-2 divide-y divide-border border-y border-border">
                            {subscription.items.map((item) => (
                              <div key={item.product_id} className="flex justify-between gap-4 py-2 text-sm">
                                <Link to={`/products/${encodeURIComponent(item.slug)}`} className="hover:text-[#fb4b1f]">{item.name} × {item.quantity}</Link>
                                <span className="shrink-0">{formatVnd(item.unit_price_vnd * item.quantity)}</span>
                              </div>
                            ))}
                          </div>
                          <p className="mt-3 text-xs text-muted-foreground">{t("Renewals use PayOS and require manual payment.")}</p>
                        </div>
                        <div className="flex flex-col gap-2 lg:pt-1">
                          {(subscription.status === "PAYMENT_FAILED" || (due && ["ACTIVE", "RENEWAL_DUE"].includes(subscription.status))) && (
                            <>
                              <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                                {t("Renewal package")}
                                <select
                                  value={renewalCycles}
                                  onChange={(event) => setRenewalCycles(Number(event.target.value) as 1 | 3 | 6 | 12)}
                                  className="h-10 border border-input bg-background px-2 text-sm text-foreground"
                                >
                                  <option value={1}>{t("1 cycle")}</option>
                                  <option value={3}>{t("3 cycles")}</option>
                                  <option value={6}>{t("6 cycles")}</option>
                                  <option value={12}>{t("12 cycles")}</option>
                                </select>
                              </label>
                              <Button disabled={busyId === subscription.id} onClick={() => void renew(subscription)} className="rounded-lg bg-[#fb4b1f] text-white hover:bg-[#e64018]">{busyId === subscription.id ? t("Loading...") : t("Pay next cycle")}</Button>
                            </>
                          )}
                          {subscription.status === "ACTIVE" && (
                            <>
                              <Button disabled={busyId === subscription.id} variant="outline" onClick={() => void act(subscription, "skip")}><SkipForward className="mr-2 size-4" />{t("Skip next cycle")}</Button>
                              <Button disabled={busyId === subscription.id} variant="outline" onClick={() => void act(subscription, "pause")}><Pause className="mr-2 size-4" />{t("Pause")}</Button>
                              {subscription.cycles_remaining > 0 ? (
                                <p className="text-xs text-muted-foreground">{t("Cancellation unavailable while paid cycles remain.")}</p>
                              ) : (
                                <Button disabled={busyId === subscription.id} variant="ghost" onClick={() => void act(subscription, "cancel")}><X className="mr-2 size-4" />{t("Cancel")}</Button>
                              )}
                            </>
                          )}
                          {subscription.status === "PAUSED" && (
                            <Button disabled={busyId === subscription.id} variant="outline" onClick={() => void act(subscription, "resume")}><Play className="mr-2 size-4" />{t("Resume")}</Button>
                          )}
                        </div>
                      </Card>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
