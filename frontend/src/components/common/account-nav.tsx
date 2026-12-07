import { ChevronRight, CreditCard, LayoutDashboard, MapPin, Package, PawPrint } from "lucide-react"
import { Link } from "react-router-dom"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import { useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Card } from "@/components/ui/card"

const translations: PageTranslations = {
  en: {
    "My account": "My account",
    Overview: "Overview",
    Subscriptions: "Subscriptions",
    "Pet profiles": "Pet profiles",
    Address: "Address",
    "Payment method": "Payment method",
  },
  vi: {
    "My account": "Tài khoản của tôi",
    Overview: "Tổng quan",
    Subscriptions: "Gói định kỳ",
    "Pet profiles": "Hồ sơ thú cưng",
    Address: "Địa chỉ",
    "Payment method": "Phương thức thanh toán",
  },
}

const items = [
  { label: "Overview", to: "/account", icon: LayoutDashboard },
  { label: "Subscriptions", to: "/account/subscriptions", icon: Package },
  { label: "Pet profiles", to: "/account/pets", icon: PawPrint },
  { label: "Address", to: "/account/addresses", icon: MapPin },
  { label: "Payment method", to: "/account/payment-methods", icon: CreditCard },
] as const

export type AccountNavItem = (typeof items)[number]["label"]

/** Sidebar navigation shared by the customer account pages. */
export default function AccountNav({ active }: { active: AccountNavItem }) {
  const t = useTranslations(translations)
  const { user } = useCustomerAuth()
  const initial = user?.name.trim().charAt(0).toUpperCase() || "S"

  return (
    <nav aria-label={t("My account")} className="lg:sticky lg:top-28">
      <Card className="gap-0 overflow-hidden border-border p-0 shadow-none">
        <div className="flex items-center gap-3 border-b border-border px-4 py-4">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-blush font-heading text-base font-bold text-primary">
            {initial}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground/60">{t("My account")}</p>
            <p className="truncate text-sm font-bold">{user?.name}</p>
            {user?.email && <p className="truncate text-xs text-foreground/60">{user.email}</p>}
          </div>
        </div>
        <ul className="flex flex-wrap gap-1 p-2 lg:flex-col lg:flex-nowrap">
          {items.map(({ label, to, icon: Icon }) => {
            const current = label === active
            return (
              <li key={label}>
                <Link
                  to={to}
                  aria-current={current ? "page" : undefined}
                  className={`group flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors ${
                    current
                      ? "bg-brand-blush font-semibold text-primary"
                      : "text-foreground/80 hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`grid size-5 shrink-0 place-items-center ${
                      current ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
                    }`}
                  >
                    <Icon className="size-4" />
                  </span>
                  <span className="whitespace-nowrap">{t(label)}</span>
                  <ChevronRight
                    aria-hidden="true"
                    className={`ml-auto hidden size-4 lg:block ${current ? "" : "text-transparent group-hover:text-muted-foreground"}`}
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      </Card>
    </nav>
  )
}
