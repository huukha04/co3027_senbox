import { Link } from "react-router-dom"
import { SenBoxLogo } from "@/components/common/senbox-logo"
import { categoryHref, needGroups } from "@/lib/shop-categories"
import {
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"

const translations: PageTranslations = {
  en: {
    Shop: "Shop",
    Support: "Support",
    "Food & Treats": "Food & Treats",
    "Toys & Accessories": "Toys & Accessories",
    "Shipping & Returns": "Shipping & Returns",
    "Payment and delivery": "Payment and delivery",
    "Returns and refunds": "Returns and refunds",
    "Terms of use": "Terms of use",
    "Privacy policy": "Privacy policy",
    "Track an order": "Track an order",
    "Contact Us": "Contact Us",
    "Trust & Payment": "Trust & Payment",
    "Secure checkout": "Secure checkout",
    "Authentic products": "Authentic products",
    "Personalized boxes and trusted pet care products.": "Personalized boxes and trusted pet care products.",
    "© 2026 SenBox. Marketplace for happier pets.": "© 2026 SenBox. Marketplace for happier pets.",
  },
  vi: {
    Shop: "Mua sắm",
    Support: "Hỗ trợ",
    "Food & Treats": "Thức ăn & đồ thưởng",
    "Toys & Accessories": "Đồ chơi & phụ kiện",
    "Shipping & Returns": "Giao hàng & đổi trả",
    "Payment and delivery": "Thanh toán và giao nhận",
    "Returns and refunds": "Đổi trả và hoàn tiền",
    "Terms of use": "Điều khoản sử dụng",
    "Privacy policy": "Chính sách quyền riêng tư",
    "Track an order": "Tra cứu đơn hàng",
    "Contact Us": "Liên hệ",
    "Trust & Payment": "Bảo mật & thanh toán",
    "Secure checkout": "Thanh toán an toàn",
    "Authentic products": "Sản phẩm chính hãng",
    "Personalized boxes and trusted pet care products.": "Hộp quà cá nhân hóa và sản phẩm chăm sóc thú cưng đáng tin cậy.",
    "© 2026 SenBox. Marketplace for happier pets.": "© 2026 SenBox. Nền tảng vì thú cưng hạnh phúc hơn.",
  },
}

const footerGroups = [
  {
    title: "Shop",
    links: [
      { label: "Pet Box", href: "/pet-box" },
      { label: "Food & Treats", href: categoryHref(needGroups.food) },
      { label: "Toys & Accessories", href: categoryHref(needGroups.toys) },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Payment and delivery", href: "/delivery-policy" },
      { label: "Returns and refunds", href: "/returns" },
      { label: "Terms of use", href: "/terms" },
      { label: "Privacy policy", href: "/privacy" },
      { label: "Track an order", href: "/track-order" },
      { label: "Contact Us", href: "/support#contact" },
    ],
  },
] as const

export default function CustomerFooter() {
  const t = useTranslations(translations)
  return (
    <footer className="bg-brand-ink text-white/85">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <Link to="/" aria-label="SenBox">
            <SenBoxLogo tone="light" className="text-xl" />
          </Link>
          <p className="mt-2 text-xs leading-5 text-white/70">
            {t("Personalized boxes and trusted pet care products.")}
          </p>
        </div>

        {footerGroups.map(({ title, links }) => (
          <div key={title}>
            <h2 className="text-xs font-bold uppercase text-white">{t(title)}</h2>
            <ul className="mt-3 space-y-2">
              {links.map(({ label, href }) => (
                <li key={label}>
                  <Link to={href} className="text-xs text-white/70 hover:text-white">
                    {t(label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h2 className="text-xs font-bold uppercase text-white">{t("Trust & Payment")}</h2>
          <ul className="mt-3 space-y-2 text-xs text-white/70">
            <li>✓ {t("Secure checkout")}</li>
            <li>✓ {t("Authentic products")}</li>
            <li>VISA · MASTERCARD · COD</li>
          </ul>
        </div>
      </div>

      <div className="mx-auto max-w-7xl border-t border-white/15 px-4 py-4 text-[11px] text-white/55 sm:px-6">
        {t("© 2026 SenBox. Marketplace for happier pets.")}
      </div>
    </footer>
  )
}