import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { Inventory: "Inventory" },
  vi: { Inventory: "Kho hàng" },
}

export default function InventoryPage() {
  const t = useTranslations(translations)
  return <div>{t("Inventory")}</div>
}
