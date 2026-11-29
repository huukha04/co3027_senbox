import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Staff Management": "Staff Management" },
  vi: { "Staff Management": "Quản lý nhân viên" },
}

export default function StaffPage() {
  const t = useTranslations(translations)
  return <div>{t("Staff Management")}</div>
}
