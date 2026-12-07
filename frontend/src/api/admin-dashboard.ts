import axios from "axios"
import axiosInstance from "@/api/axiosInstance"
import type { DeliverySummary } from "@/api/admin-deliveries"
import type { GroomingBooking } from "@/api/grooming-bookings"
import type { InventorySummary } from "@/api/inventory"
import type { AdminTransaction } from "@/api/admin-transactions"

export type DashboardRevenueDay = {
  date: string
  end_date: string
  amount_vnd: number
  transactions: number
}

export type DashboardRevenuePeriod = "7d" | "30d" | "90d"

export type DashboardRevenueByTypeDay = {
  date: string
  box_vnd: number
  retail_vnd: number
  grooming_vnd: number
}

export type AdminDashboardRevenueByType = {
  start_date: string
  end_date: string
  revenue_chart: DashboardRevenueByTypeDay[]
}

export type DashboardGroomingSummary = {
  total: number
  pending: number
  accepted: number
  completed: number
  cancelled: number
  appointments_today: number
  upcoming_7_days: number
}

export type DashboardScheduleGap = {
  branch_id: string
  branch_name: string
  dates: string[]
}

export type AdminDashboardSummary = {
  generated_at: string
  today: string
  revenue_period: DashboardRevenuePeriod
  revenue_today_vnd: number
  paid_transactions_today: number
  orders_today: number
  pending_payments: number
  failed_payments_7d: number
  active_subscriptions: number
  grooming_schedule_days_to_open: number
  grooming_schedule_gaps: DashboardScheduleGap[]
  revenue_chart: DashboardRevenueDay[]
  deliveries: DeliverySummary
  inventory: InventorySummary
  grooming: DashboardGroomingSummary
  recent_transactions: AdminTransaction[]
  recent_grooming_bookings: GroomingBooking[]
}

export async function getAdminDashboardSummary(
  revenuePeriod: DashboardRevenuePeriod,
): Promise<AdminDashboardSummary> {
  const { data } = await axiosInstance.get<AdminDashboardSummary>(
    "/admin/dashboard/summary",
    { params: { revenue_period: revenuePeriod } },
  )
  return data
}

export async function getAdminDashboardRevenueByType(
  startDate: string,
  endDate: string,
): Promise<AdminDashboardRevenueByType> {
  const { data } = await axiosInstance.get<AdminDashboardRevenueByType>(
    "/admin/dashboard/revenue-by-type",
    { params: { start_date: startDate, end_date: endDate } },
  )
  return data
}

export function getAdminDashboardErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) return fallback
  const detail = error.response?.data?.detail
  return typeof detail === "string" && detail ? detail : fallback
}
