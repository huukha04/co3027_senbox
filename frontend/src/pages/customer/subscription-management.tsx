import { useCallback, useEffect, useState } from "react"
import { CalendarClock, CircleAlert, PackageCheck, Plus } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import {
  getCustomerSubscriptions,
  renewCustomerSubscription,
  type CustomerSubscription,
} from "@/api/subscriptions"
import { formatVnd } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import AccountNav from "@/components/common/account-nav"
import { StatusBadge } from "@/components/common/status-badge"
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
    "1 cycle": "1 cycle",
    "3 cycles": "3 cycles",
    "6 cycles": "6 cycles",
    "12 cycles": "12 cycles",
    "Next billing date": "Next billing date",
    "Every {days} days": "Every {days} days",
    "Next box items": "Next box items",
    "Renewals are paid manually by QR bank transfer.": "Renewals are paid manually by QR bank transfer.",
    "Loading...": "Loading...",
    "Cycles remaining": "Cycles remaining",
    "{delivered} of {purchased} cycles delivered": "{delivered} of {purchased} cycles delivered",
    "Add cycles": "Add cycles",
    "Renew +{count} cycles": "Renew +{count} cycles",
    "Total": "Total",
    "New cycles are added after the remaining ones.": "New cycles are added after the remaining ones.",
    "Payment due": "Payment due",
    "Open order": "Open order",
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
    "1 cycle": "1 chu kỳ",
    "3 cycles": "3 chu kỳ",
    "6 cycles": "6 chu kỳ",
    "12 cycles": "12 chu kỳ",
    "Next billing date": "Ngày thanh toán tiếp theo",
    "Every {days} days": "Mỗi {days} ngày",
    "Next box items": "Sản phẩm kỳ tới",
    "Renewals are paid manually by QR bank transfer.": "Các kỳ gia hạn được thanh toán thủ công bằng chuyển khoản QR.",
    "Loading...": "Đang tải...",
    "Cycles remaining": "Số kỳ còn lại",
    "{delivered} of {purchased} cycles delivered": "Đã giao {delivered}/{purchased} kỳ",
    "Add cycles": "Thêm chu kỳ",
    "Renew +{count} cycles": "Gia hạn +{count} kỳ",
    "Total": "Tổng cộng",
    "New cycles are added after the remaining ones.": "Kỳ mới được cộng nối tiếp sau các kỳ còn lại.",
    "Payment due": "Đến hạn thanh toán",
    "Open order": "Mở đơn hàng",
  },
}


type RenewalCycles = 1 | 3 | 6 | 12
const renewalOptions: RenewalCycles[] = [1, 3, 6, 12]
const renewableStatuses: CustomerSubscription["status"][] = ["ACTIVE", "RENEWAL_DUE", "PAYMENT_FAILED"]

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
  const [renewalCycles, setRenewalCycles] = useState<Record<string, RenewalCycles>>({})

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

  async function renew(subscription: CustomerSubscription) {
    setBusyId(subscription.id)
    setError("")
    try {
      const order = await renewCustomerSubscription(subscription.id, renewalCycles[subscription.id] ?? 1)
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
      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[250px_1fr]">
        <AccountNav active="Subscriptions" />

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
                  <Button render={<Link to="/pet-box" />} className="mt-4 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90">{t("Create a pet box")}</Button>
                </div>
              ) : (
                <div className="grid gap-5">
                  {subscriptions.map((subscription) => {
                    const due = new Date(subscription.next_billing_at).getTime() <= Date.now()
                    const selectedCycles = renewalCycles[subscription.id] ?? 1
                    const cycleTotal = subscription.items.reduce((sum, item) => sum + item.unit_price_vnd * item.quantity, 0)
                    const canRenew = renewableStatuses.includes(subscription.status)
                    const busy = busyId === subscription.id
                    return (
                      <Card key={subscription.id} className="grid gap-5 border-border p-5 shadow-none lg:grid-cols-[1fr_260px]">
                        <div>
                          <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-xl font-bold">{subscription.pet_name}</h2>
                            <StatusBadge status={subscription.status}>{t(statusKey[subscription.status])}</StatusBadge>
                            {due && subscription.status === "ACTIVE" && <span className="flex items-center gap-1 text-xs font-semibold text-ink-sun "><CircleAlert className="size-4" />{t("Payment due")}</span>}
                          </div>
                          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                            <CalendarClock className="size-4" />
                            {t("Every {days} days", { days: subscription.frequency_days })} · {t("Next billing date")}: {new Date(subscription.next_billing_at).toLocaleDateString(language === "vi" ? "vi-VN" : "en-US")}
                          </p>
                          <h3 className="mt-5 text-sm font-bold">{t("Next box items")}</h3>
                          <div className="mt-2 divide-y divide-border border-y border-border">
                            {subscription.items.map((item) => (
                              <div key={item.product_id} className="flex justify-between gap-4 py-2 text-sm">
                                <Link to={`/products/${encodeURIComponent(item.slug)}`} className="hover:text-primary">{item.name} × {item.quantity}</Link>
                                <span className="shrink-0">{formatVnd(item.unit_price_vnd * item.quantity)}</span>
                              </div>
                            ))}
                          </div>
                          <p className="mt-3 text-xs text-muted-foreground">{t("Renewals are paid manually by QR bank transfer.")}</p>
                        </div>
                        <div className="flex flex-col gap-4 self-start rounded-xl border border-border bg-brand-blush/50 p-4">
                          <div>
                            <p className="text-xs font-medium text-muted-foreground">{t("Cycles remaining")}</p>
                            <p className="mt-1 font-heading text-4xl font-bold text-primary">{subscription.cycles_remaining}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {t("{delivered} of {purchased} cycles delivered", {
                                delivered: subscription.cycles_delivered,
                                purchased: subscription.cycles_purchased,
                              })}
                            </p>
                          </div>
                          {canRenew && (
                            <>
                              <div>
                                <p className="mb-2 text-xs font-medium text-muted-foreground">{t("Add cycles")}</p>
                                <div role="radiogroup" aria-label={t("Add cycles")} className="grid grid-cols-4 gap-1.5">
                                  {renewalOptions.map((option) => (
                                    <button
                                      key={option}
                                      type="button"
                                      role="radio"
                                      aria-checked={selectedCycles === option}
                                      onClick={() => setRenewalCycles((current) => ({ ...current, [subscription.id]: option }))}
                                      className={`h-9 rounded-lg border text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${selectedCycles === option ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/50"}`}
                                    >
                                      +{option}
                                    </button>
                                  ))}
                                </div>
                              </div>
                              <div className="flex items-baseline justify-between text-sm">
                                <span className="text-muted-foreground">{t("Total")}</span>
                                <span className="font-bold">{formatVnd(cycleTotal * selectedCycles)}</span>
                              </div>
                              <Button disabled={busy} onClick={() => void renew(subscription)} className="h-10 rounded-lg">
                                <Plus aria-hidden="true" />
                                {busy ? t("Loading...") : t("Renew +{count} cycles", { count: selectedCycles })}
                              </Button>
                              <p className="text-xs text-muted-foreground">{t("New cycles are added after the remaining ones.")}</p>
                            </>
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
