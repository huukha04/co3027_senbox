import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "My Subscription / Management": "My Subscription / Management" },
  vi: { "My Subscription / Management": "Gói định kỳ / Quản lý" },
}

export default function SubscriptionManagementPage() {
  const t = useTranslations(translations)
  return <div>{t("My Subscription / Management")}</div>
}
