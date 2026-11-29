import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { Reports: "Reports" },
  vi: { Reports: "Báo cáo" },
}

export default function ReportsPage() {
  const t = useTranslations(translations)
  return <div>{t("Reports")}</div>
}
