import type { ReactNode } from "react"
import { Navigate, Outlet, useLocation } from "react-router-dom"
import { useSeoDefaults } from "@/components/common/seo"
import AdminHeader from "@/components/layout/admin/header"
import AdminSidebar, { type AdminSection } from "@/components/layout/admin/sidebar"

type AdminLayoutProps = {
  children?: ReactNode
  activeSection?: AdminSection
}

export default function AdminLayout({ children, activeSection }: AdminLayoutProps) {
  const { pathname } = useLocation()
  useSeoDefaults({ description: "SenBox admin", noindex: true })
  if (!localStorage.getItem("adminAccessToken")) {
    return <Navigate to="/admin/login" replace state={{ from: pathname }} />
  }

  const routeSection = pathname.split("/")[2] ?? ""
  const routeSections: Record<string, AdminSection> = {
    products: "Products & Box",
    inventory: "Products & Box",
    boxes: "Products & Box",
    categories: "Products & Box",
    transactions: "Transactions",
    orders: "Transactions",
    deliveries: "Deliveries",
    grooming: "Grooming",
    staff: "Management",
  }

  return (
    <div className="min-h-screen bg-background font-sans text-foreground md:flex">
      <AdminSidebar activeSection={activeSection ?? routeSections[routeSection]} />
      <div className="min-w-0 flex-1">
        <AdminHeader />
        <main className="mx-auto w-full max-w-[1500px] p-4 sm:p-7">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  )
}