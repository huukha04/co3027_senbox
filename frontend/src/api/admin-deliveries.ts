import type { SortDirection } from "@/api/pagination"
import axios from "axios"
import axiosInstance from "@/api/axiosInstance"
import type { OrderItem } from "@/api/orders"

export type DeliveryStatus =
  | "CONFIRMED"
  | "PACKING"
  | "SHIPPING"
  | "DELIVERY_FAILED"
  | "DELIVERED"
export type DeliveryOrder = {
  id: string
  order_code: string
  order_type: "RETAIL" | "SUBSCRIPTION"
  status: DeliveryStatus
  amount_vnd: number
  items: OrderItem[]
  recipient_name: string | null
  recipient_phone: string | null
  shipping_address: string | null
  shipping_carrier: string | null
  tracking_number: string | null
  delivery_failure_reason: string | null
  subscription_cycle_number: number | null
  scheduled_delivery_at: string | null
  created_at: string
}

export type ShippingCarrier = {
  id: string
  name: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export type DeliveryPage = {
  items: DeliveryOrder[]
  total: number
  limit: number
  offset: number
}

export type DeliverySummary = {
  processing: number
  failed: number
  due: number
  overdue: number
}

export type DeliveryQuery = {
  limit?: number
  offset?: number
  q?: string
  status_filter?: DeliveryStatus | "all"
  sort_by?: DeliverySortKey
  sort_dir?: SortDirection
}

export type DeliverySortKey = "created_at" | "order_code" | "recipient" | "status" | "scheduled_delivery_at" | "amount"

export async function getAdminDeliveries(query: DeliveryQuery = {}): Promise<DeliveryPage> {
  const { data } = await axiosInstance.get<DeliveryPage>("/admin/deliveries", {
    params: query,
  })
  return data
}

export async function getAdminDeliverySummary(): Promise<DeliverySummary> {
  const { data } = await axiosInstance.get<DeliverySummary>("/admin/deliveries/summary")
  return data
}

export async function updateAdminDelivery(
  orderId: string,
  update: Pick<
    DeliveryOrder,
    "status" | "shipping_carrier" | "tracking_number" | "delivery_failure_reason"
  >,
): Promise<DeliveryOrder> {
  const { data } = await axiosInstance.patch<DeliveryOrder>(
    `/admin/deliveries/${encodeURIComponent(orderId)}`,
    update,
  )
  return data
}

export async function getAdminShippingCarriers(
  activeOnly = false,
): Promise<ShippingCarrier[]> {
  const { data } = await axiosInstance.get<ShippingCarrier[]>(
    "/admin/deliveries/carriers",
    { params: { active_only: activeOnly } },
  )
  return data
}

export async function createAdminShippingCarrier(name: string): Promise<ShippingCarrier> {
  const { data } = await axiosInstance.post<ShippingCarrier>(
    "/admin/deliveries/carriers",
    { name },
  )
  return data
}

export async function updateAdminShippingCarrier(
  carrierId: string,
  payload: Pick<ShippingCarrier, "name" | "is_active">,
): Promise<ShippingCarrier> {
  const { data } = await axiosInstance.patch<ShippingCarrier>(
    `/admin/deliveries/carriers/${encodeURIComponent(carrierId)}`,
    payload,
  )
  return data
}

export function getDeliveryErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) return fallback
  const detail = error.response?.data?.detail
  return typeof detail === "string" && detail ? detail : fallback
}
