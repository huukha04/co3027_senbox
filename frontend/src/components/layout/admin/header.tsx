import { LogOut } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import SettingsMenu from "@/components/common/settings-menu"
import {
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Admin account": "Admin account", Logout: "Logout" },
  vi: { "Admin account": "Tài khoản quản trị", Logout: "Đăng xuất" },
}

export default function AdminHeader() {
  const t = useTranslations(translations)
  const navigate = useNavigate()

  function handleLogout() {
    localStorage.removeItem("adminAccessToken")
    navigate("/admin/login", { replace: true })
  }

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-end gap-2 border-b border-border bg-background px-4 sm:px-7 dark:border-slate-600 dark:bg-[#263238]">
      <SettingsMenu />
      <Popover>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="rounded-full bg-orange-50 text-xs font-semibold text-[#fb4b1f] hover:bg-orange-100"
              aria-label={t("Admin account")}
            >
              AD
            </Button>
          }
        />
        <PopoverContent align="end" className="w-40 p-2">
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start"
            onClick={handleLogout}
          >
            <LogOut aria-hidden="true" />
            {t("Logout")}
          </Button>
        </PopoverContent>
      </Popover>
    </header>
  )
}