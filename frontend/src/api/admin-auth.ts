import axios from "axios"
import axiosInstance from "@/api/axiosInstance"
import type { OTPChallenge } from "@/api/auth"

export type AdminLoginPayload = {
  username: string
  password: string
}

type AdminLoginResponse = {
  access_token: string
  token_type: string
  expires_in: number
  admin: {
    id: string
    username: string
  }
}

export async function loginAdmin(payload: AdminLoginPayload): Promise<OTPChallenge | null> {
  const { data } = await axiosInstance.post<AdminLoginResponse | OTPChallenge>(
    "/auth/admin/login",
    payload, { timeout: 30_000 },
  )
  if ("otp_required" in data) return data
  localStorage.setItem("adminAccessToken", data.access_token)
  return null
}

export function getAdminLoginErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) {
    return fallback
  }
  if (!error.response) {
    return fallback
  }
  const detail = error.response.data?.detail
  if (detail === "Invalid username or password") {
    return fallback
  }
  return typeof detail === "string" && detail ? detail : fallback
}


export async function verifyAdminOTP(challengeId: string, code: string): Promise<void> {
  const { data } = await axiosInstance.post<AdminLoginResponse>("/auth/admin/otp/verify", { challenge_id: challengeId, code })
  localStorage.setItem("adminAccessToken", data.access_token)
}

export async function resendAdminOTP(challengeId: string): Promise<OTPChallenge> {
  const { data } = await axiosInstance.post<OTPChallenge>("/auth/admin/otp/resend", { challenge_id: challengeId }, { timeout: 30_000 })
  return data
}
