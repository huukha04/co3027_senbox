import axios from "axios"
import axiosInstance from "@/api/axiosInstance"
import type { Language } from "@/components/common/language-context"

export type LoginPayload = {
  email: string
  password: string
}

export type RegisterPayload = LoginPayload

export type CustomerAuthUser = {
  id: string
  name: string
  email: string
}

type BackendUser = {
  id: string
  email: string
  active_at: string | null
}

type BackendTokenResponse = {
  access_token: string
  token_type: string
  expires_in: number
  user: BackendUser
}

type BackendSessionResponse = {
  authenticated: boolean
  user: BackendUser | null
}

export type AuthSession = {
  user: CustomerAuthUser
  accessToken: string
}

export const GOOGLE_REDIRECT_KEY = "senbox_google_redirect"

export type OTPChallenge = {
  otp_required: true
  challenge_id: string
  expires_in: number
  resend_after: number
}

export type AuthResult = AuthSession | OTPChallenge

export function isOTPChallenge(value: AuthResult): value is OTPChallenge {
  return "otp_required" in value && value.otp_required === true
}

function displayNameFromEmail(email: string) {
  return email.split("@")[0]?.replace(/[._-]+/g, " ") || "SenBox member"
}

function toSession(data: BackendTokenResponse, displayName?: string): AuthSession {
  return {
    user: { id: data.user.id, email: data.user.email,
      name: displayName?.trim() || displayNameFromEmail(data.user.email) },
    accessToken: data.access_token,
  }
}

export async function loginWithApi(payload: LoginPayload, displayName?: string): Promise<AuthResult> {
  const { data } = await axiosInstance.post<BackendTokenResponse | OTPChallenge>("/auth/login", payload, { timeout: 30_000 })
  if ("otp_required" in data) return data
  return toSession(data, displayName)
}

export async function registerWithApi(payload: RegisterPayload): Promise<AuthResult> {
  const { data } = await axiosInstance.post<BackendUser | OTPChallenge>("/auth/register", payload, { timeout: 30_000 })
  if ("otp_required" in data) return data
  return loginWithApi(payload)
}

export async function verifyEmailOTP(challengeId: string, code: string): Promise<AuthSession> {
  const { data } = await axiosInstance.post<BackendTokenResponse>("/auth/otp/verify", { challenge_id: challengeId, code })
  return toSession(data)
}

export async function resendEmailOTP(challengeId: string): Promise<OTPChallenge> {
  const { data } = await axiosInstance.post<OTPChallenge>("/auth/otp/resend", { challenge_id: challengeId }, { timeout: 30_000 })
  return data
}

export async function requestPasswordlessLogin(email: string): Promise<OTPChallenge> {
  const { data } = await axiosInstance.post<OTPChallenge>("/auth/otp/login/request", { email }, { timeout: 30_000 })
  return data
}

export async function requestPasswordReset(email: string): Promise<OTPChallenge> {
  const { data } = await axiosInstance.post<OTPChallenge>("/auth/password-reset/request", { email }, { timeout: 30_000 })
  return data
}

export async function completePasswordReset(
  challengeId: string,
  code: string,
  newPassword: string,
): Promise<{ password_reset: boolean }> {
  const { data } = await axiosInstance.post<{ password_reset: boolean }>(
    "/auth/password-reset/verify",
    { challenge_id: challengeId, code, new_password: newPassword },
    { timeout: 30_000 },
  )
  return data
}

export async function getAuthOptions(): Promise<{ email_otp_enabled: boolean; google_enabled: boolean }> {
  const { data } = await axiosInstance.get("/auth/options")
  return data
}

export async function startGoogleSignIn(): Promise<string> {
  const { data } = await axiosInstance.post<{ authorization_url: string }>("/auth/google/start", {}, { withCredentials: true })
  const url = new URL(data.authorization_url)
  if (url.origin !== "https://accounts.google.com" || url.pathname !== "/o/oauth2/v2/auth") {
    throw new Error("Unexpected Google authorization URL")
  }
  return url.href
}

export async function redeemGoogleSignIn(): Promise<AuthSession> {
  const { data } = await axiosInstance.post<BackendTokenResponse>("/auth/google/redeem", {}, { withCredentials: true })
  return toSession(data)
}

export function safeAuthRedirect(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return "/"
  return value
}

export async function getCurrentSession(): Promise<CustomerAuthUser | null> {
  try {
    const { data } = await axiosInstance.get<BackendSessionResponse>("/auth/session")
    if (!data.authenticated || !data.user) {
      return null
    }

    return {
      id: data.user.id,
      email: data.user.email,
      name: displayNameFromEmail(data.user.email),
    }
  } catch (error: unknown) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      return null
    }
    throw error
  }
}

export function getAuthErrorMessage(error: unknown, language: Language) {
  const messages = language === "vi"
    ? {
        generic: "Đã xảy ra lỗi. Vui lòng thử lại.",
        network: "Không thể kết nối tới máy chủ. Hãy kiểm tra backend và thử lại.",
        credentials: "Email hoặc mật khẩu không chính xác.",
        duplicate: "Email này đã được đăng ký.",
        validation: "Thông tin nhập chưa hợp lệ. Vui lòng kiểm tra lại.",
        failure: "Không thể xác thực tài khoản. Vui lòng thử lại.",
      }
    : {
        generic: "Something went wrong. Please try again.",
        network: "Cannot connect to the server. Check the backend and try again.",
        credentials: "Incorrect email or password.",
        duplicate: "This email is already registered.",
        validation: "Invalid information. Please check your entries.",
        failure: "Could not authenticate. Please try again.",
      }

  if (!axios.isAxiosError<{ detail?: unknown }>(error)) {
    return messages.generic
  }

  if (!error.response) {
    return messages.network
  }

  const detail = error.response.data?.detail
  if (detail === "Invalid email or password") {
    return messages.credentials
  }
  if (detail === "Email is already registered") {
    return messages.duplicate
  }
  if (typeof detail === "string" && detail) {
    return detail
  }
  if (error.response.status === 422 || Array.isArray(detail)) {
    return messages.validation
  }

  return messages.failure
}
