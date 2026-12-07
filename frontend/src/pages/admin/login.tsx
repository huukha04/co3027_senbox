import { useState, type SubmitEvent } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { getAdminLoginErrorMessage, loginAdmin } from "@/api/admin-auth"
import type { OTPChallenge } from "@/api/auth"
import EmailOTPForm from "@/components/common/email-otp-form"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: {
    "Admin Sign in": "Admin Sign in",
    "Sign in to manage SenBox operations.": "Sign in to manage SenBox operations.",
    Username: "Username",
    Password: "Password",
    "Sign in": "Sign in",
    "Signing in...": "Signing in...",
    "Could not sign in. Check your credentials.": "Could not sign in. Check your credentials.",
  },
  vi: {
    "Admin Sign in": "Đăng nhập quản trị",
    "Sign in to manage SenBox operations.": "Đăng nhập để quản lý hoạt động SenBox.",
    Username: "Tên đăng nhập",
    Password: "Mật khẩu",
    "Sign in": "Đăng nhập",
    "Signing in...": "Đang đăng nhập...",
    "Could not sign in. Check your credentials.": "Không thể đăng nhập. Hãy kiểm tra thông tin đăng nhập.",
  },
}

function getRedirectPath(state: unknown): string {
  if (
    typeof state === "object"
    && state !== null
    && "from" in state
    && typeof state.from === "string"
    && (state.from === "/admin" || state.from.startsWith("/admin/"))
    && state.from !== "/admin/login"
  ) {
    return state.from
  }
  return "/admin"
}

export default function AdminSignInPage() {
  const t = useTranslations(translations)
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [challenge, setChallenge] = useState<OTPChallenge | null>(null)

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setIsSubmitting(true)
    try {
      const next = await loginAdmin({ username, password })
      if (next) { setChallenge(next); setPassword("") }
      else navigate(getRedirectPath(location.state), { replace: true })
    } catch (loginError: unknown) {
      setError(
        getAdminLoginErrorMessage(
          loginError,
          t("Could not sign in. Check your credentials."),
        ),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="mx-auto mt-12 w-full max-w-md border-border bg-card shadow-none">
      <CardHeader>
        <CardTitle>{t("Admin Sign in")}</CardTitle>
        <CardDescription>{t("Sign in to manage SenBox operations.")}</CardDescription>
      </CardHeader>
      <CardContent>
        {challenge ? <EmailOTPForm admin challenge={challenge} onSuccess={() => navigate(getRedirectPath(location.state), { replace: true })} onCancel={() => setChallenge(null)} /> : <form className="grid gap-4" onSubmit={submit}>
          <label className="grid gap-1.5 text-sm font-medium">
            {t("Username")}
            <Input type="text" autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            {t("Password")}
            <Input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" disabled={isSubmitting} className="bg-primary text-primary-foreground hover:bg-primary/90">
            {isSubmitting ? t("Signing in...") : t("Sign in")}
          </Button>
        </form>}
      </CardContent>
    </Card>
  )
}
