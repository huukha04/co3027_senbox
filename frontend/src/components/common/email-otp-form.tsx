import { useEffect, useState, type SubmitEvent } from "react"
import { getAuthErrorMessage, resendEmailOTP, verifyEmailOTP, type AuthSession, type OTPChallenge } from "@/api/auth"
import { resendAdminOTP, verifyAdminOTP } from "@/api/admin-auth"
import { useLanguage } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Props = { challenge: OTPChallenge; onCancel: () => void } & (
  { admin?: false; onSuccess: (session: AuthSession) => void } |
  { admin: true; onSuccess: () => void }
)

export default function EmailOTPForm(props: Props) {
  const { challenge, onCancel } = props
  const { language } = useLanguage()
  const vi = language === "vi"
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
      setNotice(vi ? "Đã gửi mã mới. Mã cũ không còn hiệu lực." : "A new code was sent. The previous code is no longer valid.")
    } catch (cause) {
      setError(getAuthErrorMessage(cause, language))
    } finally { setBusy(false) }
  }

  return (
    <form className="mt-6 space-y-4" onSubmit={verify}>
      <h2 className="font-semibold">{vi ? "Xác minh email" : "Verify your email"}</h2>
      <p className="text-sm text-muted-foreground">{vi ? "Nhập mã 6 chữ số vừa gửi đến email của bạn. Không chia sẻ mã này." : "Enter the 6-digit code sent to your email. Never share this code."}</p>
      <label htmlFor="email-otp" className="text-sm font-medium">{vi ? "Mã OTP" : "Verification code"}</label>
      <Input id="email-otp" type="text" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} disabled={busy || remaining === 0} />
      <p className="text-sm text-muted-foreground" role="status">{remaining > 0 ? (vi ? `Mã hết hạn sau ${remaining} giây.` : `Code expires in ${remaining} seconds.`) : (vi ? "Mã đã hết hạn. Vui lòng bắt đầu lại." : "Code expired. Please start again.")}</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      <Button type="submit" className="w-full" disabled={busy || code.length !== 6 || remaining === 0}>{vi ? "Xác minh" : "Verify"}</Button>
      <Button type="button" variant="outline" className="w-full" disabled={busy || wait > 0 || remaining === 0} onClick={() => void resend()}>{vi ? "Gửi lại mã" : "Resend code"}{wait > 0 ? ` (${wait}s)` : ""}</Button>
      <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={onCancel}>{vi ? "Quay lại" : "Go back"}</Button>
    </form>
  )
}
