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

function displayNameFromEmail(email: string) {
  return email.split("@")[0]?.replace(/[._-]+/g, " ") || "SenBox member"
}

export async function loginWithApi(
  payload: LoginPayload,
  displayName?: string,
): Promise<AuthSession> {
  const { data } = await axiosInstance.post<BackendTokenResponse>("/auth/login", payload)

  return {
    user: {
      id: data.user.id,
      email: data.user.email,
      name: displayName?.trim() || displayNameFromEmail(data.user.email),
    },
    accessToken: data.access_token,
  }
}

export async function registerWithApi(payload: RegisterPayload): Promise<AuthSession> {
  await axiosInstance.post<BackendUser>("/auth/register", {
    email: payload.email,
    password: payload.password,
  })

  return loginWithApi(payload)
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
