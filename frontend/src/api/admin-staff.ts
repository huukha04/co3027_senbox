import axios from "axios"
import axiosInstance from "@/api/axiosInstance"

export type AdminStaff = {
  id: string
  username: string
  email: string | null
  active_at: string | null
}

export type AdminStaffList = {
  items: AdminStaff[]
  can_create_staff: boolean
}

export async function getAdminStaff(): Promise<AdminStaffList> {
  const { data } = await axiosInstance.get<AdminStaffList>("/admin/admins")
  return data
}

export async function createAdminStaff(email: string): Promise<AdminStaff> {
  const { data } = await axiosInstance.post<AdminStaff>("/admin/admins", { email })
  return data
}

export function getAdminStaffErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) return fallback
  const detail = error.response?.data?.detail
  return typeof detail === "string" && detail ? detail : fallback
}
