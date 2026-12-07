import type { ReactNode } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { useTranslations, type PageTranslations } from "@/components/common/language-context"
import { useSeoDefaults } from "@/components/common/seo"
import CustomerFooter from "@/components/layout/customer/footer"
import CustomerHeader, { type CustomerNavItem } from "@/components/layout/customer/header"

const translations: PageTranslations = {
  en: { "SenBox delivers monthly pet care boxes, authentic pet supplies, and grooming appointments across Ho Chi Minh City.": "SenBox delivers monthly pet care boxes, authentic pet supplies, and grooming appointments across Ho Chi Minh City." },
  vi: { "SenBox delivers monthly pet care boxes, authentic pet supplies, and grooming appointments across Ho Chi Minh City.": "SenBox giao hộp chăm sóc thú cưng định kỳ, sản phẩm chính hãng và đặt lịch grooming tại TP. Hồ Chí Minh." },
}

type CustomerLayoutProps = {
  children?: ReactNode
  activeItem?: CustomerNavItem
}

export default function CustomerLayout({ children, activeItem }: CustomerLayoutProps) {
  const { pathname } = useLocation()
  const t = useTranslations(translations)
  useSeoDefaults({ description: t("SenBox delivers monthly pet care boxes, authentic pet supplies, and grooming appointments across Ho Chi Minh City.") })
  const navigationItems: Array<{ path: string; item: CustomerNavItem }> = [
    { path: "/pet-box", item: "Pet Box" },
    { path: "/pet-profile", item: "Pet Box" },
    { path: "/products", item: "Shop" },
    { path: "/category", item: "Shop" },
    { path: "/shop", item: "Shop" },
    { path: "/grooming", item: "Grooming" },
    { path: "/blog", item: "Blog" },
    { path: "/support", item: "Support" },
  ]
  const currentItem =
    activeItem ??
    (pathname === "/"
      ? "Home"
      : navigationItems.find(({ path }) => pathname.startsWith(path))?.item)

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <CustomerHeader activeItem={currentItem} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
        {children ?? <Outlet />}
      </main>
      <CustomerFooter />
    </div>
  )
}