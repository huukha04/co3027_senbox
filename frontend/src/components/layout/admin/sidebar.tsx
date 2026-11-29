import {
  BarChart3,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Package,
  Scissors,
  Users,
} from "lucide-react"
import { Link, NavLink, useLocation } from "react-router-dom"
import {
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"

const translations: PageTranslations = {
  en: {
    "Admin navigation": "Admin navigation",
    Dashboard: "Dashboard",
    Products: "Products",
    Inventory: "Inventory",
    Transactions: "Transactions",
    Grooming: "Grooming",
    Bookings: "Bookings",
    "Manage services": "Manage services",
    "Manage branches": "Manage branches",
    "Open schedule": "Open schedule",
    Staff: "Staff",
    Reports: "Reports",
    Admin: "Admin",
    "Signed in as": "Signed in as",
    "Admin · Operations": "Admin · Operations",
  },
  vi: {
    "Admin navigation": "Điều hướng quản trị",
    Dashboard: "Tổng quan",
    Products: "Sản phẩm",
    Inventory: "Kho hàng",
    Transactions: "Giao dịch",
    Grooming: "Chăm sóc thú cưng",
    Bookings: "Quản lý lịch đặt",
    "Manage services": "Quản lý dịch vụ",
    "Manage branches": "Quản lý chi nhánh",
    "Open schedule": "Quản lý lịch mở",
    Staff: "Nhân viên",
    Reports: "Báo cáo",
    Admin: "Quản trị",
    "Signed in as": "Đang đăng nhập với",
    "Admin · Operations": "Quản trị · Vận hành",
  },
}

const sections = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Products", href: "/admin/products", icon: Package },
  { label: "Inventory", href: "/admin/inventory", icon: Boxes },
  { label: "Transactions", href: "/admin/transactions", icon: ClipboardList },
  { label: "Grooming", href: "/admin/grooming", icon: Scissors },
  { label: "Staff", href: "/admin/staff", icon: Users },
  { label: "Reports", href: "/admin/reports", icon: BarChart3 },
] as const

const groomingSections = [
  { label: "Bookings", href: "/admin/grooming" },
  { label: "Manage services", href: "/admin/grooming/services" },
  { label: "Manage branches", href: "/admin/grooming/branches" },
  { label: "Open schedule", href: "/admin/grooming/schedule" },
] as const

export type AdminSection = (typeof sections)[number]["label"]

type AdminSidebarProps = {
  activeSection?: AdminSection
}

export default function AdminSidebar({ activeSection }: AdminSidebarProps) {
  const t = useTranslations(translations)
  const { pathname } = useLocation()
  const showGroomingSections = pathname.startsWith("/admin/grooming")
  return (
    <aside className="flex w-full shrink-0 flex-col bg-[#1e2b30] text-white md:min-h-screen md:w-[215px]">
      <Link to="/admin" className="px-5 py-4">
        <span className="block text-xl font-bold tracking-tight">SenBox</span>
        <span className="block text-[10px] uppercase tracking-wide text-slate-400">{t("Admin")}</span>
      </Link>

      <nav
        aria-label={t("Admin navigation")}
        className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-1 md:flex-col md:overflow-visible md:py-3"
      >
        {sections.map(({ label, href, icon: Icon }) => {
          return (
            <div key={label} className={label === "Grooming" ? "md:w-full" : undefined}>
              <NavLink
                to={href}
                end={href === "/admin"}
                className={({ isActive }) => {
                  const selected = label === "Grooming"
                    ? isActive
                    : isActive || label === activeSection
                  return `flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                    selected
                      ? "bg-[#fb4b1f] font-semibold text-white"
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`
                }}
              >
                <Icon size={17} aria-hidden="true" />
                {t(label)}
              </NavLink>
              {label === "Grooming" && showGroomingSections && (
                <div className="flex gap-1 pl-3 pt-1 md:flex-col md:pl-5">
                  {groomingSections.map((section) => {
                    return (
                      <NavLink
                        key={section.label}
                        to={section.href}
                        end
                        className={({ isActive }) => `flex shrink-0 items-center rounded-md px-3 py-2 text-xs transition-colors md:w-full ${
                          isActive
                            ? "bg-[#fb4b1f] font-semibold text-white"
                            : "text-slate-300 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {t(section.label)}
                      </NavLink>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      <div className="hidden px-5 py-5 text-xs text-slate-400 md:block">
        <p>{t("Signed in as")}</p>
        <p className="mt-1 font-semibold text-white">{t("Admin · Operations")}</p>
      </div>
    </aside>
  )
}