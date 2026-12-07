export function getSafePayosCheckoutUrl(value: string | null): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    if (
      url.origin !== "https://pay.payos.vn"
      || url.username
      || url.password
    ) return null
    return url.href
  } catch {
    return null
  }
}
