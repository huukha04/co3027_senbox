import axios from "axios"
import axiosInstance from "@/api/axiosInstance"

export type GroomingServiceStatus = "active" | "draft"

export type GroomingService = {
  id: string
  name: string
  description: string
  duration_minutes: number
  price_vnd: number
  branch_availability: string
  status: GroomingServiceStatus
  display_order: number
  created_at: string
  updated_at: string
}

export type GroomingServicePayload = Omit<
  GroomingService,
  "id" | "created_at" | "updated_at"
>

export function getCustomerGroomingServices(): Promise<GroomingService[]> {
  return axiosInstance
    .get<GroomingService[]>("/grooming/services")
    .then(({ data }) => data)
}

export function getAdminGroomingServices(): Promise<GroomingService[]> {
  return axiosInstance
    .get<GroomingService[]>("/admin/grooming/services")
    .then(({ data }) => data)
}

export function createAdminGroomingService(
  payload: GroomingServicePayload,
): Promise<GroomingService> {
  return axiosInstance
    .post<GroomingService>("/admin/grooming/services", payload)
    .then(({ data }) => data)
}

export function updateAdminGroomingService(
  serviceId: string,
  payload: GroomingServicePayload,
): Promise<GroomingService> {
  return axiosInstance
    .put<GroomingService>(
      `/admin/grooming/services/${encodeURIComponent(serviceId)}`,
      payload,
    )
    .then(({ data }) => data)
}

export function getGroomingServiceErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) {
    return fallback
  }
  if (!error.response) {
    return fallback
  }
  const detail = error.response.data?.detail
  return typeof detail === "string" && detail ? detail : fallback
}
