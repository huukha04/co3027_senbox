import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Transaction Detail / Change State": "Transaction Detail / Change State" },
  vi: { "Transaction Detail / Change State": "Chi tiết giao dịch / Đổi trạng thái" },
}

export default function TransactionDetailPage() {
  const t = useTranslations(translations)
  return <div>{t("Transaction Detail / Change State")}</div>
}
