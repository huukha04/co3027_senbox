import { useState, type SubmitEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { getAuthErrorMessage, loginWithApi } from "@/api/auth"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const translations: PageTranslations = {
  en: {
    "Đăng nhập": "Sign in",
    "Đăng nhập bằng tài khoản SenBox của bạn.": "Sign in to your SenBox account.",
    Email: "Email",
    "Mật khẩu": "Password",
    "Đang đăng nhập...": "Signing in...",
    "Chưa có tài khoản?": "Don't have an account?",
    "Đăng ký": "Create account",
  },
  vi: {
    "Đăng nhập": "Đăng nhập",
    "Đăng nhập bằng tài khoản SenBox của bạn.": "Đăng nhập bằng tài khoản SenBox của bạn.",
    Email: "Email",
    "Mật khẩu": "Mật khẩu",
    "Đang đăng nhập...": "Đang đăng nhập...",
    "Chưa có tài khoản?": "Chưa có tài khoản?",
    "Đăng ký": "Đăng ký",
  },
}

export default function CustomerLoginPage() {
  const { signIn } = useCustomerAuth()
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const navigate = useNavigate()
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const email = String(formData.get("email") ?? "")
    const password = String(formData.get("password") ?? "")

    setFormError("")
    setIsSubmitting(true)
    try {
      const session = await loginWithApi({ email, password })
      signIn(session.user, session.accessToken)
      navigate("/", { replace: true })
    } catch (error: unknown) {
      setFormError(getAuthErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section>
      <h1 className="text-2xl font-bold">{t("Đăng nhập")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("Đăng nhập bằng tài khoản SenBox của bạn.")}
      </p>

      <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <label htmlFor="login-email" className="text-sm font-medium">{t("Email")}</label>
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="login-password" className="text-sm font-medium">{t("Mật khẩu")}</label>
          <Input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={128}
            required
          />
        </div>
        {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
        <Button
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="w-full bg-[#fb4b1f] text-white hover:bg-[#e64018]"
        >
          {isSubmitting ? t("Đang đăng nhập...") : t("Đăng nhập")}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("Chưa có tài khoản?")}{" "}
        <Link to="/register" className="font-medium text-[#fb4b1f] hover:underline">
          {t("Đăng ký")}
        </Link>
      </p>
    </section>
  )
}
