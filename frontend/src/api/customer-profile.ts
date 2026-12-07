import axios from "axios"
import axiosInstance from "@/api/axiosInstance"

export type CustomerProfile = {
  full_name: string
  phone: string
}

export async function getCustomerProfile(): Promise<CustomerProfile | null> {
  const { data } = await axiosInstance.get<CustomerProfile | null>("/customer/profile")
  return data
}

export async function saveCustomerProfile(
  payload: CustomerProfile,
): Promise<CustomerProfile> {
  const { data } = await axiosInstance.put<CustomerProfile>(
    "/customer/profile",
    payload,
  )
  return data
}

export function getCustomerProfileErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) return fallback
  if (!error.response) return fallback
  const detail = error.response.data?.detail
  return typeof detail === "string" && detail ? detail : fallback
}
