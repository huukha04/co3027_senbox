import { CreditCard, Landmark, Wallet } from "lucide-react"
import { Link } from "react-router-dom"
import { useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const translations: PageTranslations = {
  en: {
    "Home / My account / Payment method": "Home / My account / Payment method",
    "My Account": "My Account",
    "Manage your saved payment methods.": "Manage your saved payment methods.",
    "My account": "My account",
    Overview: "Overview",
    Subscriptions: "Subscriptions",
    "Pet profiles": "Pet profiles",
    Address: "Address",
    "Payment method": "Payment method",
    "Payment methods": "Payment methods",
    "Credit / Debit Card": "Credit / Debit Card",
    "Add New Card": "Add New Card",
    "You don't have cards yet.": "You don't have cards yet.",
    "My Bank Accounts": "My Bank Accounts",
    "Add New Bank Account": "Add New Bank Account",
    "No bank accounts linked yet.": "No bank accounts linked yet.",
    "E-wallets": "E-wallets",
    "Add E-wallet": "Add E-wallet",
    "No e-wallets linked yet.": "No e-wallets linked yet.",
  },
  vi: {
    "Home / My account / Payment method": "Trang chủ / Tài khoản / Phương thức thanh toán",
    "My Account": "Tài khoản của tôi",
    "Manage your saved payment methods.": "Quản lý các phương thức thanh toán đã lưu.",
    "My account": "Tài khoản của tôi",
    Overview: "Tổng quan",
    Subscriptions: "Gói định kỳ",
    "Pet profiles": "Hồ sơ thú cưng",
    Address: "Địa chỉ",
    "Payment method": "Phương thức thanh toán",
    "Payment methods": "Phương thức thanh toán",
    "Credit / Debit Card": "Thẻ tín dụng / ghi nợ",
    "Add New Card": "Thêm thẻ mới",
    "You don't have cards yet.": "Bạn chưa có thẻ nào.",
    "My Bank Accounts": "Tài khoản ngân hàng của tôi",
    "Add New Bank Account": "Thêm tài khoản ngân hàng",
    "No bank accounts linked yet.": "Chưa liên kết tài khoản ngân hàng nào.",
    "E-wallets": "Ví điện tử",
    "Add E-wallet": "Thêm ví điện tử",
    "No e-wallets linked yet.": "Chưa liên kết ví điện tử nào.",
  },
}

const navigation = [
  { label: "Overview", to: "/account" },
  { label: "Subscriptions", to: "/account/subscriptions" },
  { label: "Pet profiles", to: "/account/pets" },
  { label: "Address", to: "/account/addresses" },
  { label: "Payment method", to: "/account/payment-methods" },
] as const

function PaymentCategory({
  title,
  addLabel,
  emptyMessage,
  Icon,
}: {
  title: string
  addLabel: string
  emptyMessage: string
  Icon: typeof CreditCard
}) {
  return (
    <section className="border-b border-border py-5 last:border-b-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex min-w-0 items-center gap-2 text-sm font-medium">
          <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{title}</span>
        </h2>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-label={addLabel}
          disabled
          className="shrink-0 border-[#fb4b1f]/40 text-xs text-[#fb4b1f]"
        >
          {addLabel}
        </Button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{emptyMessage}</p>
    </section>
  )
}

export default function AccountPaymentMethodsPage() {
  const t = useTranslations(translations)
  return (
    <div className="mx-auto max-w-6xl pb-12">
      <p className="text-xs text-muted-foreground">{t("Home / My account / Payment method")}</p>
      <div className="mt-3">
        <h1 className="text-3xl font-bold tracking-tight">{t("My Account")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("Manage your saved payment methods.")}</p>
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[210px_1fr]">
        <nav aria-label={t("My account")}>
          <Card className="border-border bg-card p-3 shadow-none">
            <h2 className="px-2 py-2 text-xs font-medium uppercase text-muted-foreground">{t("My account")}</h2>
            <div className="mt-1 space-y-1">
              {navigation.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  aria-current={item.label === "Payment method" ? "page" : undefined}
                  className={`flex min-h-10 items-center border px-3 text-sm transition ${
                    item.label === "Payment method"
                      ? "border-[#fb4b1f] bg-orange-50 font-medium text-[#fb4b1f] dark:bg-orange-950/30"
                      : "border-border hover:border-[#fb4b1f] hover:text-[#fb4b1f]"
                  }`}
                >
                  {t(item.label)}
                </Link>
              ))}
            </div>
          </Card>
        </nav>

        <main className="min-w-0">
          <Card className="border-border bg-card p-5 shadow-none">
            <CardHeader className="p-0">
              <CardTitle>{t("Payment methods")}</CardTitle>
              <CardDescription>{t("Manage your saved payment methods.")}</CardDescription>
            </CardHeader>
            <CardContent className="mt-1 px-0 pb-0">
              <PaymentCategory
                title={t("Credit / Debit Card")}
                addLabel={t("Add New Card")}
                emptyMessage={t("You don't have cards yet.")}
                Icon={CreditCard}
              />
              <PaymentCategory
                title={t("My Bank Accounts")}
                addLabel={t("Add New Bank Account")}
                emptyMessage={t("No bank accounts linked yet.")}
                Icon={Landmark}
              />
              <PaymentCategory
                title={t("E-wallets")}
                addLabel={t("Add E-wallet")}
                emptyMessage={t("No e-wallets linked yet.")}
                Icon={Wallet}
              />
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  )
}
