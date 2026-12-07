import { describe, expect, it } from "vitest"
import { getSafePayosCheckoutUrl } from "@/lib/payos"

describe("payOS checkout destination", () => {
  it("accepts the HTTPS hosted checkout origin", () => {
    const url = "https://pay.payos.vn/web/test-payment"
    expect(getSafePayosCheckoutUrl(url)).toBe(url)
  })

  it.each([
    null,
    "",
    "/payment/return",
    "javascript:alert(1)",
    "http://pay.payos.vn/web/test",
    "https://pay.payos.vn.evil.test/web/test",
    "https://pay.payos.vn@evil.test/web/test",
    "https://user:password@pay.payos.vn/web/test",
    "https://pay.payos.vn:8443/web/test",
    "https://evil.test/?next=https://pay.payos.vn",
  ])("rejects an untrusted destination: %s", (url) => {
    expect(getSafePayosCheckoutUrl(url)).toBeNull()
  })
})
