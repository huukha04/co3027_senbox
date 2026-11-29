import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Order Tracking / Delivery Status": "Order Tracking / Delivery Status" },
  vi: { "Order Tracking / Delivery Status": "Theo dõi đơn hàng / Trạng thái giao" },
}

export default function OrderTrackingPage() {
  const t = useTranslations(translations)
  return <div>{t("Order Tracking / Delivery Status")}</div>
}
