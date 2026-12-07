import { useEffect, useState, type SubmitEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { getAuthErrorMessage, loginWithApi, isOTPChallenge, safeAuthRedirect, type AuthSession, type OTPChallenge, redeemGoogleSignIn, GOOGLE_REDIRECT_KEY } from "@/api/auth"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import EmailOTPForm from "@/components/common/email-otp-form"
import GoogleSignIn from "@/components/common/google-sign-in"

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
  const redirectUrl = safeAuthRedirect(searchParams.get("redirect"))
  const redirectPath = redirectUrl.split("?")[0]
  const isPublicCheckoutRedirect = redirectPath === "/checkout"
    || redirectPath === "/grooming/book"
    || redirectPath === "/track-order"
    || redirectPath.startsWith("/payment/")
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [legalAccepted, setLegalAccepted] = useState(false)
  const [challenge, setChallenge] = useState<OTPChallenge | null>(null)

  function finish(session: AuthSession) {
    signIn(session.user, session.accessToken)
    navigate(redirectUrl, { replace: true })
  }

  useEffect(() => {
    if (isPublicCheckoutRedirect) {
      navigate(redirectUrl, { replace: true })
    }
  }, [isPublicCheckoutRedirect, navigate, redirectUrl])

  const googleStatus = searchParams.get("google")
  async function finishGoogle() {
    if (isSubmitting) return
    setIsSubmitting(true)
    setFormError("")
    try {
      const session = await redeemGoogleSignIn()
      const target = safeAuthRedirect(sessionStorage.getItem(GOOGLE_REDIRECT_KEY))
      sessionStorage.removeItem(GOOGLE_REDIRECT_KEY)
      signIn(session.user, session.accessToken)
      navigate(target, { replace: true })
    } catch (cause) {
      setFormError(getAuthErrorMessage(cause, language))
    } finally { setIsSubmitting(false) }
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const email = String(formData.get("email") ?? "")
    const password = String(formData.get("password") ?? "")

    setFormError("")
    setIsSubmitting(true)
    try {
      const session = await loginWithApi({ email, password })
      if (isOTPChallenge(session)) setChallenge(session)
      else finish(session)
    } catch (error: unknown) {
      setFormError(getAuthErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (googleStatus === "ready") return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">{language === "vi" ? "Hoàn tất đăng nhập Google" : "Complete Google sign-in"}</h1>
      <Button type="button" className="w-full" disabled={isSubmitting} onClick={() => void finishGoogle()}>{language === "vi" ? "Xác nhận đăng nhập" : "Confirm sign-in"}</Button>
      {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
      <Link to="/login" className="text-sm text-primary">{language === "vi" ? "Bắt đầu lại" : "Start again"}</Link>
    </section>
  )

  return (
    <section>
      <h1 className="text-2xl font-bold">{t("Đăng nhập")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("Đăng nhập bằng tài khoản SenBox của bạn.")}
      </p>

      {googleStatus === "error" && <p role="alert" className="mt-4 text-sm text-destructive">{language === "vi" ? "Không thể đăng nhập Google. Hãy thử lại hoặc dùng mật khẩu nếu email đã có tài khoản." : "Google sign-in failed. Try again or use your password if the email is already registered."}</p>}
      {challenge ? <EmailOTPForm challenge={challenge} onSuccess={finish} onCancel={() => { setChallenge(null); setFormError("") }} /> : <>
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
      <GoogleSignIn accepted={legalAccepted} redirectUrl={redirectUrl} />
      </>}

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
