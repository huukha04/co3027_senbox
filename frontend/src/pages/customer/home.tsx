import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Home Page": "Home Page" },
  vi: { "Home Page": "Trang chủ" },
}

export default function HomePage() {
  const t = useTranslations(translations)
  return <div>{t("Home Page")}</div>
}
