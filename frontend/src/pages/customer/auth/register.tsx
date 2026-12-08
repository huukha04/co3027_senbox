import { useState, type SubmitEvent } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { getAuthErrorMessage, registerWithApi, isOTPChallenge, safeAuthRedirect, type AuthSession, type OTPChallenge } from "@/api/auth"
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
    "Mật khẩu xác nhận không khớp.": "Passwords do not match.",
    "Tạo tài khoản": "Create account",
    "Tạo tài khoản SenBox để quản lý đơn hàng và dịch vụ của bạn.": "Create a SenBox account to manage your orders and services.",
    Email: "Email",
    "Mật khẩu": "Password",
    "Xác nhận mật khẩu": "Confirm password",
    "By continuing, you agree to our": "By continuing, you agree to our",
    "Terms of use": "Terms of use",
    "and acknowledge the": "and acknowledge the",
    "Privacy policy": "Privacy policy",
    "Đang tạo tài khoản...": "Creating account...",
    "Đăng ký": "Create account",
    "Đã có tài khoản?": "Already have an account?",
    "Đăng nhập": "Sign in",
  },
  vi: {
    "Mật khẩu xác nhận không khớp.": "Mật khẩu xác nhận không khớp.",
    "Tạo tài khoản": "Tạo tài khoản",
    "Tạo tài khoản SenBox để quản lý đơn hàng và dịch vụ của bạn.": "Tạo tài khoản SenBox để quản lý đơn hàng và dịch vụ của bạn.",
    Email: "Email",
    "Mật khẩu": "Mật khẩu",
    "Xác nhận mật khẩu": "Xác nhận mật khẩu",
    "By continuing, you agree to our": "Bằng việc tiếp tục, bạn đồng ý với",
    "Terms of use": "Điều khoản sử dụng",
    "and acknowledge the": "và xác nhận đã đọc",
    "Privacy policy": "Chính sách quyền riêng tư",
    "Đang tạo tài khoản...": "Đang tạo tài khoản...",
    "Đăng ký": "Đăng ký",
    "Đã có tài khoản?": "Đã có tài khoản?",
    "Đăng nhập": "Đăng nhập",
  },
}

export default function CustomerRegisterPage() {
  const { signIn } = useCustomerAuth()
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirectUrl = safeAuthRedirect(searchParams.get("redirect"))
  const [formError, setFormError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [legalAccepted, setLegalAccepted] = useState(false)
  const [challenge, setChallenge] = useState<OTPChallenge | null>(null)

  function finish(session: AuthSession) {
    signIn(session.user, session.accessToken)
    navigate(redirectUrl, { replace: true })
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const email = String(formData.get("email") ?? "")
    const password = String(formData.get("password") ?? "")
    const confirmPassword = String(formData.get("confirmPassword") ?? "")

    if (password !== confirmPassword) {
      setFormError(t("Mật khẩu xác nhận không khớp."))
      return
    }

    setFormError("")
    setIsSubmitting(true)
    try {
      const session = await registerWithApi({ email, password })
      if (isOTPChallenge(session)) setChallenge(session)
      else finish(session)
    } catch (error: unknown) {
      setFormError(getAuthErrorMessage(error, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section>
      <h1 className="text-2xl font-bold">{t("Tạo tài khoản")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("Tạo tài khoản SenBox để quản lý đơn hàng và dịch vụ của bạn.")}
      </p>

      {challenge ? <EmailOTPForm challenge={challenge} onSuccess={finish} onCancel={() => { setChallenge(null); setFormError("") }} /> : <>
      <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <label htmlFor="register-email" className="text-sm font-medium">{t("Email")}</label>
          <Input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="register-password" className="text-sm font-medium">{t("Mật khẩu")}</label>
          <Input
            id="register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="register-confirm-password" className="text-sm font-medium">
            {t("Xác nhận mật khẩu")}
          </label>
          <Input
            id="register-confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={128}
            required
          />
        </div>
        <div className="flex items-start gap-2 text-sm leading-5 text-muted-foreground">
          <input
            id="register-legal-consent"
            name="legalConsent"
            type="checkbox"
            required
            aria-required="true"
            checked={legalAccepted}
            onChange={(event) => setLegalAccepted(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <label htmlFor="register-legal-consent">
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
          {isSubmitting ? t("Đang tạo tài khoản...") : t("Đăng ký")}
        </Button>
      </form>
      <GoogleSignIn accepted={legalAccepted} redirectUrl={redirectUrl} />
      </>}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("Đã có tài khoản?")}{" "}
        <Link
          to={`/login?redirect=${encodeURIComponent(redirectUrl)}`}
          className="font-medium text-primary hover:underline"
        >
          {t("Đăng nhập")}
        </Link>
      </p>
    </section>
  )
}
