import { useState, type SubmitEvent } from "react"
import { Link } from "react-router-dom"
import {
  completePasswordReset,
  getAuthErrorMessage,
  requestPasswordReset,
  resendEmailOTP,
  type OTPChallenge,
} from "@/api/auth"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const translations: PageTranslations = {
  en: {
    "Reset your password": "Reset your password",
    "Enter the email address linked to your account.": "Enter the email address linked to your account.",
    Email: "Email",
    "Send verification code": "Send verification code",
    "If an account exists for this email, we'll send a verification code.": "If an account exists for this email, we'll send a verification code.",
    "Verification code": "Verification code",
    "New password": "New password",
    "Confirm new password": "Confirm new password",
    "Passwords do not match.": "Passwords do not match.",
    "Reset password": "Reset password",
    "Sending code...": "Sending code...",
    "Updating password...": "Updating password...",
    "Send code again": "Send code again",
    "Use another email": "Use another email",
    "Your password has been updated. Sign in with your new password.": "Your password has been updated. Sign in with your new password.",
    "Back to sign in": "Back to sign in",
  },
  vi: {
    "Reset your password": "Đặt lại mật khẩu",
    "Enter the email address linked to your account.": "Nhập email đã đăng ký tài khoản.",
    Email: "Email",
    "Send verification code": "Gửi mã xác minh",
    "If an account exists for this email, we'll send a verification code.": "Nếu email này có tài khoản, chúng tôi sẽ gửi mã xác minh.",
    "Verification code": "Mã xác minh",
    "New password": "Mật khẩu mới",
    "Confirm new password": "Xác nhận mật khẩu mới",
    "Passwords do not match.": "Mật khẩu xác nhận không khớp.",
    "Reset password": "Đặt lại mật khẩu",
    "Sending code...": "Đang gửi mã...",
    "Updating password...": "Đang cập nhật mật khẩu...",
    "Send code again": "Gửi lại mã",
    "Use another email": "Dùng email khác",
    "Your password has been updated. Sign in with your new password.": "Mật khẩu đã được cập nhật. Hãy đăng nhập bằng mật khẩu mới.",
    "Back to sign in": "Quay lại đăng nhập",
  },
}

export default function PasswordResetPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [email, setEmail] = useState("")
  const [challenge, setChallenge] = useState<OTPChallenge | null>(null)
  const [code, setCode] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [isComplete, setIsComplete] = useState(false)

  async function sendCode(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setIsSubmitting(true)
    try {
      setChallenge(await requestPasswordReset(email))
    } catch (cause) {
      setError(getAuthErrorMessage(cause, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function resendCode() {
    if (!challenge || isSubmitting) return
    setError("")
    setIsSubmitting(true)
    try {
      setChallenge(await resendEmailOTP(challenge.challenge_id))
      setCode("")
    } catch (cause) {
      setError(getAuthErrorMessage(cause, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function resetPassword(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!challenge || isSubmitting) return
    if (newPassword !== confirmPassword) {
      setError(t("Passwords do not match."))
      return
    }
    setError("")
    setIsSubmitting(true)
    try {
      const result = await completePasswordReset(challenge.challenge_id, code, newPassword)
      if (!result.password_reset) throw new Error("Password reset was not confirmed")
      setIsComplete(true)
      setChallenge(null)
    } catch (cause) {
      setError(getAuthErrorMessage(cause, language))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section>
      <h1 className="text-2xl font-bold">{t("Reset your password")}</h1>
      {isComplete ? (
        <div className="mt-4 space-y-4">
          <p role="status" className="text-sm text-muted-foreground">
            {t("Your password has been updated. Sign in with your new password.")}
          </p>
          <Link to="/login" className="font-medium text-primary hover:underline">
            {t("Back to sign in")}
          </Link>
        </div>
      ) : challenge ? (
        <form className="mt-6 space-y-4" onSubmit={(event) => void resetPassword(event)}>
          <p className="text-sm text-muted-foreground">{t("If an account exists for this email, we'll send a verification code.")}</p>
          <div className="space-y-2">
            <label htmlFor="password-reset-code" className="text-sm font-medium">{t("Verification code")}</label>
            <Input
              id="password-reset-code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              disabled={isSubmitting}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="new-password" className="text-sm font-medium">{t("New password")}</label>
            <Input
              id="new-password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              disabled={isSubmitting}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="confirm-new-password" className="text-sm font-medium">{t("Confirm new password")}</label>
            <Input
              id="confirm-new-password"
              name="confirmNewPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              disabled={isSubmitting}
            />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={isSubmitting || code.length !== 6}>
            {isSubmitting ? t("Updating password...") : t("Reset password")}
          </Button>
          <Button type="button" variant="outline" className="w-full" disabled={isSubmitting} onClick={() => void resendCode()}>
            {t("Send code again")}
          </Button>
          <Button type="button" variant="ghost" className="w-full" disabled={isSubmitting} onClick={() => { setChallenge(null); setCode(""); setError("") }}>
            {t("Use another email")}
          </Button>
        </form>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={(event) => void sendCode(event)}>
          <p className="text-sm text-muted-foreground">{t("Enter the email address linked to your account.")}</p>
          <div className="space-y-2">
            <label htmlFor="password-reset-email" className="text-sm font-medium">{t("Email")}</label>
            <Input
              id="password-reset-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isSubmitting}
            />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? t("Sending code...") : t("Send verification code")}
          </Button>
          <p className="text-sm text-muted-foreground">{t("If an account exists for this email, we'll send a verification code.")}</p>
        </form>
      )}
      {!isComplete && (
        <p className="mt-6 text-center text-sm">
          <Link to="/login" className="font-medium text-primary hover:underline">{t("Back to sign in")}</Link>
        </p>
      )}
    </section>
  )
}
