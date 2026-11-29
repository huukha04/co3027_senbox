import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Cart + Checkout": "Cart + Checkout" },
  vi: { "Cart + Checkout": "Giỏ hàng & thanh toán" },
}

export default function CartCheckoutPage() {
  const t = useTranslations(translations)
  return <div>{t("Cart + Checkout")}</div>
}
