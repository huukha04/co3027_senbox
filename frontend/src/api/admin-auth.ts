import axios from "axios"
import axiosInstance from "@/api/axiosInstance"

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

export async function loginAdmin(payload: AdminLoginPayload): Promise<void> {
  const { data } = await axiosInstance.post<AdminLoginResponse>(
    "/auth/admin/login",
    payload,
  )
  localStorage.setItem("adminAccessToken", data.access_token)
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
