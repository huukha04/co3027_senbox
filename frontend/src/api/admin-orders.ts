import type { SortDirection } from "@/api/pagination"
import axios from "axios"
import axiosInstance from "@/api/axiosInstance"

export type AdminOrderType = "RETAIL" | "SUBSCRIPTION" | "MIXED" | "GROOMING"
export type AdminOrderStatusFilter =
  | "all"
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "PACKING"
  | "SHIPPING"
  | "DELIVERY_FAILED"
  | "DELIVERED"
  | "CANCELLED"
export type AdminOrderTypeFilter = AdminOrderType | "all"

export type AdminOrder = {
  id: string
  order_code: string
  order_type: AdminOrderType
  status: string
  payment_status: string
  payment_method: string
  amount_vnd: number
  customer_email: string
  recipient_name: string | null
  recipient_phone: string | null
  items: Array<{
    name: string
    quantity: number
    order_type: string
  }>
  payment_id: string | null
  subscription_cycles?: number | null
  subscription_cycle_number?: number | null
  created_at: string
}

export type AdminOrderPage = {
  items: AdminOrder[]
  total: number
  limit: number
  offset: number
}

export type AdminOrderQuery = {
  limit?: number
  offset?: number
  q?: string
  order_type_filter?: AdminOrderTypeFilter
  status_filter?: AdminOrderStatusFilter
  sort_by?: AdminOrderSortKey
  sort_dir?: SortDirection
}

export type AdminOrderSortKey = "created_at" | "order_code" | "customer" | "type" | "status" | "amount"

export async function getAdminOrders(
  query: AdminOrderQuery = {},
): Promise<AdminOrderPage> {
  const { data } = await axiosInstance.get<AdminOrderPage>(
    "/admin/orders",
    { params: query },
  )
  return data
}

export function getAdminOrderErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) return fallback
  const detail = error.response?.data?.detail
  return typeof detail === "string" && detail ? detail : fallback
}
