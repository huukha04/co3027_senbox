import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Product Management": "Product Management" },
  vi: { "Product Management": "Quản lý sản phẩm" },
}

export default function ProductsPage() {
  const t = useTranslations(translations)
  return <div>{t("Product Management")}</div>
}
