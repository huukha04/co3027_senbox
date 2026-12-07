import type { SortDirection } from "@/api/pagination"
import axios from "axios"
import axiosInstance from "@/api/axiosInstance"

export type AdminTransactionStatus = "PENDING" | "PAID" | "FAILED" | "REVIEW_REQUIRED"
export type AdminTransactionStatusFilter = AdminTransactionStatus | "all"

export type AdminTransactionOrder = {
  id: string
  order_code: string
  order_type: string
  status: string
  amount_vnd: number
  subscription_cycles?: number | null
  subscription_cycle_number?: number | null
  created_at: string
}

export type AdminTransaction = {
  id: string
  payment_code: string
  customer_email: string
  payment_method: string
  status: string
  amount_vnd: number
  payos_order_code: number | null
  payos_payment_link_id: string | null
  failure_reason: string | null
  review_reason?: string | null
  amount_received_vnd?: number | null
  created_at: string
  orders: AdminTransactionOrder[]
}

export type AdminTransactionPage = {
  items: AdminTransaction[]
  total: number
  limit: number
  offset: number
}

export type AdminTransactionQuery = {
  limit?: number
  offset?: number
  q?: string
  status_filter?: AdminTransactionStatusFilter
  sort_by?: AdminTransactionSortKey
  sort_dir?: SortDirection
}

export type AdminTransactionSortKey = "created_at" | "payment_code" | "customer" | "method" | "status" | "amount"

export async function getAdminTransactions(
  query: AdminTransactionQuery = {},
): Promise<AdminTransactionPage> {
  const { data } = await axiosInstance.get<AdminTransactionPage>(
    "/admin/transactions",
    { params: query },
  )
  return data
}

export async function getAdminTransaction(
  transactionId: string,
): Promise<AdminTransaction> {
  const { data } = await axiosInstance.get<AdminTransaction>(
    `/admin/transactions/${encodeURIComponent(transactionId)}`,
  )
  return data
}

export function getAdminTransactionErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) return fallback
  const detail = error.response?.data?.detail
  return typeof detail === "string" && detail ? detail : fallback
}
