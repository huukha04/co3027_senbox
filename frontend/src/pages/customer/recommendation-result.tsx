import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Recommendation Result / Build Your Box": "Recommendation Result / Build Your Box" },
  vi: { "Recommendation Result / Build Your Box": "Kết quả gợi ý / Tạo hộp quà" },
}

export default function RecommendationResultPage() {
  const t = useTranslations(translations)
  return <div>{t("Recommendation Result / Build Your Box")}</div>
}
