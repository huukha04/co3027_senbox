import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Transaction Management": "Transaction Management" },
  vi: { "Transaction Management": "Quản lý giao dịch" },
}

export default function TransactionsPage() {
  const t = useTranslations(translations)
  return <div>{t("Transaction Management")}</div>
}
