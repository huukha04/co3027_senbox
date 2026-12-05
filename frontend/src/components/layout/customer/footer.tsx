import { Link } from "react-router-dom"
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
    "Hotline: 1900 8868": "Hotline: 1900 8868",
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
    "Hotline: 1900 8868": "Đường dây nóng: 1900 8868",
    "© 2026 SenBox. Marketplace for happier pets.": "© 2026 SenBox. Nền tảng vì thú cưng hạnh phúc hơn.",
  },
}

const footerGroups = [
  {
    title: "Shop",
    links: [
      { label: "Pet Box", href: "/pet-box" },
      { label: "Food & Treats", href: "/products?category=food" },
      { label: "Toys & Accessories", href: "/products?category=toys" },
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
      { label: "Contact Us", href: "/support/contact" },
    ],
  },
] as const

export default function CustomerFooter() {
  const t = useTranslations(translations)
  return (
    <footer className="bg-[#263238] text-slate-200">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <Link to="/" className="text-sm font-bold text-[#fb4b1f]">
            SENBOX
          </Link>
          <p className="mt-2 text-xs leading-5 text-slate-300">
            {t("Personalized boxes and trusted pet care products.")}
          </p>
          <p className="mt-2 text-xs">{t("Hotline: 1900 8868")}</p>
        </div>

        {footerGroups.map(({ title, links }) => (
          <div key={title}>
            <h2 className="text-xs font-bold uppercase text-white">{t(title)}</h2>
            <ul className="mt-3 space-y-2">
              {links.map(({ label, href }) => (
                <li key={label}>
                  <Link to={href} className="text-xs text-slate-300 hover:text-white">
                    {t(label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h2 className="text-xs font-bold uppercase text-white">{t("Trust & Payment")}</h2>
          <ul className="mt-3 space-y-2 text-xs text-slate-300">
            <li>✓ {t("Secure checkout")}</li>
            <li>✓ {t("Authentic products")}</li>
            <li>VISA · MASTERCARD · COD</li>
          </ul>
        </div>
      </div>

      <div className="mx-auto max-w-7xl border-t border-slate-600 px-4 py-4 text-[11px] text-slate-400 sm:px-6">
        {t("© 2026 SenBox. Marketplace for happier pets.")}
      </div>
    </footer>
  )
}