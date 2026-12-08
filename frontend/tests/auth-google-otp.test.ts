import { beforeEach, describe, expect, it, vi } from "vitest"
import axiosInstance from "@/api/axiosInstance"
import { loginWithApi, registerWithApi, isOTPChallenge, verifyEmailOTP, resendEmailOTP, startGoogleSignIn, redeemGoogleSignIn, safeAuthRedirect, requestPasswordlessLogin, requestPasswordReset, completePasswordReset } from "@/api/auth"
import { loginAdmin, verifyAdminOTP } from "@/api/admin-auth"

vi.mock("@/api/axiosInstance", () => ({ default: { post: vi.fn(), get: vi.fn() } }))
const post = vi.mocked(axiosInstance.post)
const challenge = { otp_required: true as const, challenge_id: "random-challenge-id", expires_in: 300, resend_after: 60 }
const token = { access_token: "unit-customer-token", token_type: "bearer", expires_in: 1800, user: { id: "customer", email: "test@example.test", active_at: "2026-01-01" } }
const payload = { email: "test@example.test", password: "test-password" }

beforeEach(() => { vi.resetAllMocks(); localStorage.clear(); sessionStorage.clear() })

describe("OTP and Google sign-in API contracts", () => {
  it("returns the challenge without treating it as a session", async () => {
    post.mockResolvedValueOnce({ data: challenge })
    const result = await loginWithApi(payload)
    expect(isOTPChallenge(result)).toBe(true)
    expect(result).toEqual(challenge)
    expect(localStorage.getItem("accessToken")).toBeNull()
  })
  it("registration waits for email OTP instead of attempting another login", async () => {
    post.mockResolvedValueOnce({ data: challenge })
    expect(await registerWithApi(payload)).toEqual(challenge)
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith("/auth/register", payload, { timeout: 30000 })
  })
  it("returns a session only from successful verification, and resends the same challenge", async () => {
    post.mockResolvedValueOnce({ data: challenge }).mockResolvedValueOnce({ data: token })
    await resendEmailOTP(challenge.challenge_id)
    expect(await verifyEmailOTP(challenge.challenge_id, "012345")).toMatchObject({ accessToken: token.access_token })
    expect(post).toHaveBeenNthCalledWith(2, "/auth/otp/verify", { challenge_id: challenge.challenge_id, code: "012345" })
  })
  it("requests passwordless sign-in and password-reset challenges", async () => {
    post.mockResolvedValueOnce({ data: challenge }).mockResolvedValueOnce({ data: challenge })
    expect(await requestPasswordlessLogin("person@example.test")).toEqual(challenge)
    expect(await requestPasswordReset("person@example.test")).toEqual(challenge)
    expect(post).toHaveBeenNthCalledWith(1, "/auth/otp/login/request", { email: "person@example.test" }, { timeout: 30000 })
    expect(post).toHaveBeenNthCalledWith(2, "/auth/password-reset/request", { email: "person@example.test" }, { timeout: 30000 })
  })
  it("submits a reset code and new password without creating a session", async () => {
    post.mockResolvedValueOnce({ data: { password_reset: true } })
    expect(await completePasswordReset(challenge.challenge_id, "012345", "new-password"))
      .toEqual({ password_reset: true })
    expect(post).toHaveBeenCalledWith("/auth/password-reset/verify", {
      challenge_id: challenge.challenge_id,
      code: "012345",
      new_password: "new-password",
    }, { timeout: 30000 })
    expect(localStorage.getItem("accessToken")).toBeNull()
  })
  it("admin OTP stores only an admin token after the second step", async () => {
    post.mockResolvedValueOnce({ data: challenge }).mockResolvedValueOnce({ data: { access_token: "unit-admin-token" } })
    expect(await loginAdmin({ username: "root", password: "test-password" })).toEqual(challenge)
    expect(localStorage.getItem("adminAccessToken")).toBeNull()
    await verifyAdminOTP(challenge.challenge_id, "012345")
    expect(localStorage.getItem("adminAccessToken")).toBe("unit-admin-token")
    expect(localStorage.getItem("accessToken")).toBeNull()
  })
  it("uses credentials for Google cookie handoff and rejects untrusted URLs", async () => {
    post.mockResolvedValueOnce({ data: { authorization_url: "https://evil.example/oauth" } })
    await expect(startGoogleSignIn()).rejects.toThrow("Unexpected Google authorization URL")
    post.mockResolvedValueOnce({ data: { authorization_url: "https://accounts.google.com/o/oauth2/v2/auth?state=test" } })
    expect(await startGoogleSignIn()).toContain("accounts.google.com")
    post.mockResolvedValueOnce({ data: token })
    expect(await redeemGoogleSignIn()).toMatchObject({ accessToken: token.access_token })
    expect(post).toHaveBeenLastCalledWith("/auth/google/redeem", {}, { withCredentials: true })
  })
  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "/\u0000evil.example"])("rejects unsafe redirect %s", (value) => {
    expect(safeAuthRedirect(value)).toBe("/")
  })
  it("preserves relative payment and account redirects", () => {
    expect(safeAuthRedirect("/account/orders?tab=recent")).toBe("/account/orders?tab=recent")
  })
})
