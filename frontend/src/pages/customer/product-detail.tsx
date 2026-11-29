import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Product Detail Page": "Product Detail Page" },
  vi: { "Product Detail Page": "Chi tiết sản phẩm" },
}

export default function ProductDetailPage() {
  const t = useTranslations(translations)
  return <div>{t("Product Detail Page")}</div>
}
