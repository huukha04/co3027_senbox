import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Search & Category Listing": "Search & Category Listing" },
  vi: { "Search & Category Listing": "Tìm kiếm & danh mục" },
}

export default function SearchCategoryListingPage() {
  const t = useTranslations(translations)
  return <div>{t("Search & Category Listing")}</div>
}
