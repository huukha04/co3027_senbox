import {
  ChevronDown,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  Package,
  Scissors,
  Truck,
  Users,
} from "lucide-react"
import { Link, NavLink, useLocation } from "react-router-dom"
import { SenBoxLogo } from "@/components/common/senbox-logo"
import {
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"

const translations: PageTranslations = {
  en: {
    "Admin navigation": "Admin navigation",
    Dashboard: "Dashboard",
    "Products & Box": "Products & Box",
    "Manage inventory": "Manage inventory",
    "Manage products": "Manage products",
    "Manage Box": "Manage Box",
    "Manage categories": "Manage categories",
    Transactions: "Transactions",
    Payments: "Payments",
    "Manage orders": "Manage orders",
    Deliveries: "Deliveries",
    Waybills: "Waybills",
    "Shipping carriers": "Shipping carriers",
    Grooming: "Grooming",
    Bookings: "Bookings",
    "Manage services": "Manage services",
    "Manage branches": "Manage branches",
    "Open schedule": "Open schedule",
    Management: "Management",
    Staff: "Staff",
    Branches: "Branches",
    Admin: "Admin",
    "Signed in as": "Signed in as",
    "Admin · Operations": "Admin · Operations",
  },
  vi: {
    "Admin navigation": "Điều hướng quản trị",
    Dashboard: "Tổng quan",
    "Products & Box": "Sản phẩm & Box",
    "Manage inventory": "Quản lý tồn kho",
    "Manage products": "Quản lý sản phẩm",
    "Manage Box": "Quản lý Box",
    "Manage categories": "Quản lý danh mục",
    Transactions: "Giao dịch",
    Payments: "Thanh toán",
    "Manage orders": "Quản lý đơn hàng",
    Deliveries: "Giao hàng",
    Waybills: "Vận đơn",
    "Shipping carriers": "Đơn vị vận chuyển",
    Grooming: "Chăm sóc thú cưng",
    Bookings: "Quản lý lịch đặt",
    "Manage services": "Quản lý dịch vụ",
    "Manage branches": "Quản lý chi nhánh",
    "Open schedule": "Quản lý lịch mở",
    Management: "Quản lý",
    Staff: "Nhân sự",
    Branches: "Chi nhánh",
    Admin: "Quản trị",
    "Signed in as": "Đang đăng nhập với",
    "Admin · Operations": "Quản trị · Vận hành",
  },
}

const sections = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Products & Box", href: "/admin/inventory", icon: Package },
  { label: "Transactions", href: "/admin/transactions", icon: ClipboardList },
  { label: "Deliveries", href: "/admin/deliveries/waybills", icon: Truck },
  { label: "Grooming", href: "/admin/grooming", icon: Scissors },
  { label: "Management", href: "/admin/staff", icon: Users },
] as const

const transactionSections = [
  { label: "Payments", href: "/admin/transactions" },
  { label: "Manage orders", href: "/admin/orders" },
] as const

const groomingSections = [
  { label: "Bookings", href: "/admin/grooming" },
  { label: "Manage services", href: "/admin/grooming/services" },
  { label: "Open schedule", href: "/admin/grooming/schedule" },
] as const

const managementSections = [
  { label: "Staff", href: "/admin/staff" },
  { label: "Branches", href: "/admin/grooming/branches" },
] as const

const productSections = [
  { label: "Manage inventory", href: "/admin/inventory" },
  { label: "Manage products", href: "/admin/products" },
  { label: "Manage Box", href: "/admin/boxes" },
  { label: "Manage categories", href: "/admin/categories" },
] as const

const deliverySections = [
  { label: "Waybills", href: "/admin/deliveries/waybills" },
  { label: "Shipping carriers", href: "/admin/deliveries/carriers" },
] as const

export type AdminSection = (typeof sections)[number]["label"]

type AdminSidebarProps = {
  activeSection?: AdminSection
}

export default function AdminSidebar({ activeSection }: AdminSidebarProps) {
  const t = useTranslations(translations)
  const { pathname } = useLocation()
  const showDeliverySections = pathname.startsWith("/admin/deliveries")
  const showTransactionSections = pathname.startsWith("/admin/transactions")
    || pathname.startsWith("/admin/orders")
  const showGroomingSections = pathname.startsWith("/admin/grooming")
    && !pathname.startsWith("/admin/grooming/branches")
  const showManagementSections = pathname === "/admin/staff"
    || pathname.startsWith("/admin/staff/")
    || pathname.startsWith("/admin/grooming/branches")
  const showProductSections = ["/admin/inventory", "/admin/products", "/admin/boxes", "/admin/categories"]
    .some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  return (
    <aside className="flex w-full shrink-0 flex-col bg-brand-ink text-white md:min-h-screen md:w-[215px]">
      <Link to="/admin" className="px-5 py-4">
        <SenBoxLogo tone="light" className="text-xl" />
        <span className="mt-1 block pl-[1.9rem] text-[10px] uppercase tracking-wide text-white/55">{t("Admin")}</span>
      </Link>

      <nav
        aria-label={t("Admin navigation")}
        className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-1 md:flex-col md:overflow-visible md:py-3"
      >
        {sections.map(({ label, href, icon: Icon }) => {
          const hasChildren = label === "Deliveries"
            || label === "Grooming"
            || label === "Products & Box"
            || label === "Management"
            || label === "Transactions"
          const expanded = label === "Deliveries"
            ? showDeliverySections
            : label === "Grooming"
              ? showGroomingSections
              : label === "Products & Box"
                ? showProductSections
                : label === "Management"
                  ? showManagementSections
                  : label === "Transactions"
                    ? showTransactionSections
                    : false
          const Chevron = expanded ? ChevronDown : ChevronRight
          return (
            <div key={label} className={hasChildren ? "md:w-full" : undefined}>
              <NavLink
                to={href}
                end={href === "/admin"}
                aria-expanded={hasChildren ? expanded : undefined}
                className={({ isActive }) => {
                  const selected = label === "Deliveries"
                    ? showDeliverySections
                    : label === "Grooming"
                      ? isActive && showGroomingSections
                    : label === "Products & Box"
                      ? showProductSections
                      : label === "Management"
                        ? showManagementSections
                        : label === "Transactions"
                          ? showTransactionSections
                          : isActive || label === activeSection
                  return `flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                    hasChildren ? "md:w-full" : ""
                  } ${
                    selected
                      ? "bg-primary font-semibold text-primary-foreground"
                      : "text-white/70 hover:bg-white/10 hover:text-white"
                  }`
                }}
              >
                <Icon size={17} aria-hidden="true" />
                <span className="truncate">{t(label)}</span>
                {hasChildren && <Chevron size={14} className="ml-auto shrink-0" aria-hidden="true" />}
              </NavLink>
              {label === "Deliveries" && showDeliverySections && (
                <div className="flex gap-1 pl-3 pt-1 md:flex-col md:pl-5">
                  {deliverySections.map((section) => (
                    <NavLink
                      key={section.label}
                      to={section.href}
                      className={({ isActive }) => `flex shrink-0 items-center rounded-md px-3 py-2 text-xs transition-colors md:w-full ${
                        isActive
                          ? "bg-primary font-semibold text-primary-foreground"
                          : "text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {t(section.label)}
                    </NavLink>
                  ))}
                </div>
              )}
              {label === "Transactions" && showTransactionSections && (
                <div className="flex gap-1 pl-3 pt-1 md:flex-col md:pl-5">
                  {transactionSections.map((section) => (
                    <NavLink
                      key={section.label}
                      to={section.href}
                      end
                      className={({ isActive }) => `flex shrink-0 items-center rounded-md px-3 py-2 text-xs transition-colors md:w-full ${
                        isActive
                          ? "bg-primary font-semibold text-primary-foreground"
                          : "text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {t(section.label)}
                    </NavLink>
                  ))}
                </div>
              )}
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
                            ? "bg-primary font-semibold text-primary-foreground"
                            : "text-white/70 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {t(section.label)}
                      </NavLink>
                    )
                  })}
                </div>
              )}
              {label === "Products & Box" && showProductSections && (
                <div className="flex gap-1 pl-3 pt-1 md:flex-col md:pl-5">
                  {productSections.map((section) => (
                    <NavLink
                      key={section.label}
                      to={section.href}
                      end
                      className={({ isActive }) => `flex shrink-0 items-center rounded-md px-3 py-2 text-xs transition-colors md:w-full ${
                        isActive
                          ? "bg-primary font-semibold text-primary-foreground"
                          : "text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {t(section.label)}
                    </NavLink>
                  ))}
                </div>
              )}
              {label === "Management" && showManagementSections && (
                <div className="flex gap-1 pl-3 pt-1 md:flex-col md:pl-5">
                  {managementSections.map((section) => (
                    <NavLink
                      key={section.label}
                      to={section.href}
                      end
                      className={({ isActive }) => `flex shrink-0 items-center rounded-md px-3 py-2 text-xs transition-colors md:w-full ${
                        isActive
                          ? "bg-primary font-semibold text-primary-foreground"
                          : "text-white/70 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {t(section.label)}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      <div className="hidden px-5 py-5 text-xs text-white/55 md:block">
        <p>{t("Signed in as")}</p>
        <p className="mt-1 font-semibold text-white">{t("Admin · Operations")}</p>
      </div>
    </aside>
  )
}