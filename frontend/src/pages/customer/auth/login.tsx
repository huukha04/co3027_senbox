import { useEffect, useState, type SubmitEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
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
    "By continuing, you agree to our": "By continuing, you agree to our",
    "Terms of use": "Terms of use",
    "and acknowledge the": "and acknowledge the",
    "Privacy policy": "Privacy policy",
    "Đang đăng nhập...": "Signing in...",
    "Chưa có tài khoản?": "Don't have an account?",
    "Đăng ký": "Create account",
  },
  vi: {
    "Đăng nhập": "Đăng nhập",
    "Đăng nhập bằng tài khoản SenBox của bạn.": "Đăng nhập bằng tài khoản SenBox của bạn.",
    Email: "Email",
    "Mật khẩu": "Mật khẩu",
    "By continuing, you agree to our": "Bằng việc tiếp tục, bạn đồng ý với",
    "Terms of use": "Điều khoản sử dụng",
    "and acknowledge the": "và xác nhận đã đọc",
    "Privacy policy": "Chính sách quyền riêng tư",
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
  const [searchParams] = useSearchParams()
  const requestedRedirect = searchParams.get("redirect") ?? "/"
  const redirectUrl = requestedRedirect.startsWith("/")
    && !requestedRedirect.startsWith("//")
    ? requestedRedirect
    : "/"
  const redirectPath = redirectUrl.split("?")[0]
  const isPublicCheckoutRedirect = redirectPath === "/checkout"
    || redirectPath === "/grooming/book"
    || redirectPath === "/track-order"
    || redirectPath.startsWith("/payment/")
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [legalAccepted, setLegalAccepted] = useState(false)

  useEffect(() => {
    if (isPublicCheckoutRedirect) {
      navigate(redirectUrl, { replace: true })
    }
  }, [isPublicCheckoutRedirect, navigate, redirectUrl])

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
      navigate(redirectUrl, { replace: true })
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
        <div className="flex items-start gap-2 text-sm leading-5 text-muted-foreground">
          <input
            id="login-legal-consent"
            name="legalConsent"
            type="checkbox"
            required
            aria-required="true"
            checked={legalAccepted}
            onChange={(event) => setLegalAccepted(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <label htmlFor="login-legal-consent">
            {t("By continuing, you agree to our")}{" "}
            <Link to="/terms" className="font-medium text-primary hover:underline">
              {t("Terms of use")}
            </Link>{" "}
            {t("and acknowledge the")}{" "}
            <Link to="/privacy" className="font-medium text-primary hover:underline">
              {t("Privacy policy")}
            </Link>.
          </label>
        </div>
        {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
        <Button
          type="submit"
          disabled={isSubmitting || !legalAccepted}
          aria-busy={isSubmitting}
          className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {isSubmitting ? t("Đang đăng nhập...") : t("Đăng nhập")}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("Chưa có tài khoản?")}{" "}
        <Link
          to={`/register?redirect=${encodeURIComponent(redirectUrl)}`}
          className="font-medium text-primary hover:underline"
        >
          {t("Đăng ký")}
        </Link>
      </p>
    </section>
  )
}
