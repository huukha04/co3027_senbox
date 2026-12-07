import type { SortDirection } from "@/api/pagination"
import axios from "axios"
import axiosInstance from "@/api/axiosInstance"

export type InventoryItem = {
  id: string
  name: string
  slug: string
  category: string
  brand: string
  image_url: string
  is_active: boolean
  stock_quantity: number
  reserved_quantity: number
  available_quantity: number
  is_low_stock: boolean
}

export type InventorySummary = {
  total_products: number
  low_stock_products: number
  out_of_stock_products: number
  total_on_hand: number
  total_reserved: number
  total_available: number
}

export type InventoryPage = {
  items: InventoryItem[]
  total: number
  limit: number
  offset: number
  low_stock_threshold: number
  summary: InventorySummary
}

export type InventoryMovement = {
  id: string
  product_id: string
  quantity_delta: number
  quantity_before: number
  quantity_after: number
  reason: string
  admin_username: string | null
  created_at: string
}

export type InventoryMovementPage = {
  items: InventoryMovement[]
  total: number
  limit: number
  offset: number
}

export type InventoryFilters = {
  limit: number
  offset: number
  q: string
  stock_filter: "all" | "low" | "out"
  low_stock_threshold: number
  sort_by?: InventorySortKey
  sort_dir?: SortDirection
}

export type InventorySortKey = "name" | "category" | "on_hand" | "reserved" | "available"

export async function getAdminInventory(
  filters: InventoryFilters,
): Promise<InventoryPage> {
  const { data } = await axiosInstance.get<InventoryPage>("/admin/inventory", {
    params: filters,
  })
  return data
}

export async function adjustAdminInventory(
  productId: string,
  payload: { quantity_delta: number; reason: string },
): Promise<InventoryMovement> {
  const { data } = await axiosInstance.post<InventoryMovement>(
    `/admin/inventory/${encodeURIComponent(productId)}/adjustments`,
    payload,
  )
  return data
}

export async function getAdminInventoryMovements(
  productId: string,
  limit: number,
  offset: number,
): Promise<InventoryMovementPage> {
  const { data } = await axiosInstance.get<InventoryMovementPage>(
    `/admin/inventory/${encodeURIComponent(productId)}/movements`,
    { params: { limit, offset } },
  )
  return data
}

export function getInventoryErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) return fallback
  if (!error.response) return fallback
  const detail = error.response.data?.detail
  return typeof detail === "string" && detail ? detail : fallback
}
