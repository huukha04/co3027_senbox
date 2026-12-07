import { useEffect, useState } from "react"
import { GOOGLE_REDIRECT_KEY, getAuthErrorMessage, getAuthOptions, safeAuthRedirect, startGoogleSignIn } from "@/api/auth"
import { useLanguage } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"


export default function GoogleSignIn({ accepted, redirectUrl }: { accepted: boolean; redirectUrl: string }) {
  const { language } = useLanguage()
  const vi = language === "vi"
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  useEffect(() => {
    let active = true
    getAuthOptions().then(data => { if (active) setEnabled(data.google_enabled) }).catch(() => { if (active) setEnabled(false) })
    return () => { active = false }
  }, [])
  async function start() {
    if (!accepted || busy) return
    setBusy(true)
    setError("")
    try {
      sessionStorage.setItem(GOOGLE_REDIRECT_KEY, safeAuthRedirect(redirectUrl))
      window.location.assign(await startGoogleSignIn())
    } catch (cause) {
      setError(getAuthErrorMessage(cause, language))
      setBusy(false)
    }
  }
  if (!enabled) return null
  return (
    <div className="mt-4 space-y-2">
      <Button type="button" variant="outline" className="w-full" disabled={!accepted || busy} onClick={() => void start()}>{vi ? "Tiếp tục với Google" : "Continue with Google"}</Button>
      {!accepted && <p className="text-xs text-muted-foreground">{vi ? "Đồng ý điều khoản để tiếp tục." : "Accept the terms to continue."}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
