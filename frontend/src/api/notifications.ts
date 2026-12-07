import axios from "axios"
import axiosInstance from "@/api/axiosInstance"

export const CUSTOMER_NOTIFICATIONS_UPDATED_EVENT =
  "senbox:customer-notifications-updated"

export function notifyCustomerNotificationsUpdated(): void {
  window.dispatchEvent(new Event(CUSTOMER_NOTIFICATIONS_UPDATED_EVENT))
}

export type CustomerNotification = {
  id: string
  type: string
  payload: Record<string, unknown>
  is_read: boolean
  created_at: string
}

export async function getCustomerNotifications(): Promise<CustomerNotification[]> {
  const { data } = await axiosInstance.get<CustomerNotification[]>(
    "/customer/notifications",
  )
  return data
}

export async function updateCustomerNotificationReadState(
  notificationId: string,
  isRead: boolean,
): Promise<CustomerNotification> {
  const { data } = await axiosInstance.patch<CustomerNotification>(
    `/customer/notifications/${encodeURIComponent(notificationId)}`,
    { is_read: isRead },
  )
  return data
}

export async function markAllCustomerNotificationsRead(): Promise<number> {
  const { data } = await axiosInstance.patch<{ updated_count: number }>(
    "/customer/notifications/read-all",
  )
  return data.updated_count
}

export function getCustomerNotificationErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) return fallback
  const detail = error.response?.data?.detail
  return typeof detail === "string" ? detail : fallback
}
