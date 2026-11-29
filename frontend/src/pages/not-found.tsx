import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Page not found": "Page not found" },
  vi: { "Page not found": "Không tìm thấy trang" },
}

export default function NotFoundPage() {
  const t = useTranslations(translations)
  return <div>{t("Page not found")}</div>
}
