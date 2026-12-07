import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import SettingsMenu from "@/components/common/settings-menu"
import { SenBoxLogo } from "@/components/common/senbox-logo"
import { useSeoDefaults } from "@/components/common/seo"

type AuthLayoutProps = {
  children: ReactNode
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  useSeoDefaults({ description: "SenBox", noindex: true })
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-5 font-sans text-foreground">
      <div className="fixed right-4 top-4 z-50">
        <SettingsMenu />
      </div>
      <main className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-card-foreground shadow-sm">
        <Link to="/" aria-label="SenBox" className="mb-8 inline-block">
          <SenBoxLogo />
        </Link>
        {children}
      </main>
    </div>
  )
}
