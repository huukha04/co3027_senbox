import { useEffect, useState, type SubmitEvent } from "react"
import { getAuthErrorMessage, resendEmailOTP, verifyEmailOTP, type AuthSession, type OTPChallenge } from "@/api/auth"
import { resendAdminOTP, verifyAdminOTP } from "@/api/admin-auth"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Props = { challenge: OTPChallenge; onCancel: () => void } & (
  { admin?: false; onSuccess: (session: AuthSession) => void } |
  { admin: true; onSuccess: () => void }
)

const translations: PageTranslations = {
  en: {
    "Verify your email": "Verify your email",
    "Enter the 6-digit code if you received one. If you started sign-up, or an account is eligible, the code was sent by email. Never share it.": "Enter the 6-digit code if you received one. If you started sign-up, or an account is eligible, the code was sent by email. Never share it.",
    "Verification code": "Verification code",
    "Code expires in {seconds} seconds.": "Code expires in {seconds} seconds.",
    "Code expired. Please start again.": "Code expired. Please start again.",
    "A new code may have been sent. The previous code is no longer valid.": "A new code may have been sent. The previous code is no longer valid.",
    "Verify": "Verify",
    "Resend code": "Resend code",
    "Go back": "Go back",
  },
  vi: {
    "Verify your email": "Xác minh email",
    "Enter the 6-digit code if you received one. If you started sign-up, or an account is eligible, the code was sent by email. Never share it.": "Nhập mã 6 chữ số nếu bạn nhận được. Mã sẽ được gửi qua email khi bạn đăng ký hoặc tài khoản đủ điều kiện. Không chia sẻ mã.",
    "Verification code": "Mã xác minh",
    "Code expires in {seconds} seconds.": "Mã hết hạn sau {seconds} giây.",
    "Code expired. Please start again.": "Mã đã hết hạn. Vui lòng bắt đầu lại.",
    "A new code may have been sent. The previous code is no longer valid.": "Nếu tài khoản đủ điều kiện, mã mới đã được gửi. Mã trước không còn hiệu lực.",
    "Verify": "Xác minh",
    "Resend code": "Gửi lại mã",
    "Go back": "Quay lại",
  },
}

export default function EmailOTPForm(props: Props) {
  const { challenge, onCancel } = props
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [expiresAt, setExpiresAt] = useState(() => Date.now() + challenge.expires_in * 1000)
  const [resendAt, setResendAt] = useState(() => Date.now() + challenge.resend_after * 1000)
  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000))
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000))
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  async function verify(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || remaining === 0 || !/^\d{6}$/.test(code)) return
    setBusy(true)
    setError("")
    setNotice("")
    try {
      if (props.admin) {
        await verifyAdminOTP(challenge.challenge_id, code)
        props.onSuccess()
      } else props.onSuccess(await verifyEmailOTP(challenge.challenge_id, code))
    } catch (cause) {
      setError(getAuthErrorMessage(cause, language))
    } finally { setBusy(false) }
  }

  async function resend() {
    if (busy || wait > 0 || remaining === 0) return
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const next = await (props.admin ? resendAdminOTP(challenge.challenge_id) : resendEmailOTP(challenge.challenge_id))
      const timestamp = Date.now()
      setNow(timestamp)
      setExpiresAt(timestamp + next.expires_in * 1000)
      setResendAt(timestamp + next.resend_after * 1000)
      setCode("")
      setNotice(t("A new code may have been sent. The previous code is no longer valid."))
    } catch (cause) {
      setError(getAuthErrorMessage(cause, language))
    } finally { setBusy(false) }
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={verify}>
      <h2 className="font-semibold">{t("Verify your email")}</h2>
      <p className="text-sm text-muted-foreground">{t("Enter the 6-digit code if you received one. If you started sign-up, or an account is eligible, the code was sent by email. Never share it.")}</p>
      <label htmlFor="email-otp" className="text-sm font-medium">{t("Verification code")}</label>
      <Input id="email-otp" type="text" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} disabled={busy || remaining === 0} />
      <p className="text-sm text-muted-foreground" role="status">{remaining > 0 ? t("Code expires in {seconds} seconds.", { seconds: remaining }) : t("Code expired. Please start again.")}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      <Button type="submit" className="w-full" disabled={busy || code.length !== 6 || remaining === 0}>{t("Verify")}</Button>
      <Button type="button" variant="outline" className="w-full" disabled={busy || wait > 0 || remaining === 0} onClick={() => void resend()}>{t("Resend code")}{wait > 0 ? ` (${wait}s)` : ""}</Button>
      <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={onCancel}>{t("Go back")}</Button>
    </form>
  )
}
