import axiosInstance from "@/api/axiosInstance"
import type { ProductCategory, ProductCategorySlotKey } from "@/api/product-categories"

export type BoxProductSlotKey = ProductCategorySlotKey

export type BoxGroupSpecies = "DOG" | "CAT"

export type BoxGroupCategory = {
  id: string
  category_id: string
  category: ProductCategory
  required: boolean
  display_order: number
}

export type BoxGroup = {
  id: string
  name_en: string
  name_vi: string
  description_en: string
  description_vi: string
  species: BoxGroupSpecies
  is_active: boolean
  display_order: number
  categories: BoxGroupCategory[]
  created_at: string
}

export type BoxGroupCategoryPayload = Omit<BoxGroupCategory, "id" | "category">

export type BoxGroupPayload = Omit<BoxGroup, "id" | "created_at" | "categories"> & {
  categories: BoxGroupCategoryPayload[]
}

export async function listBoxGroups(species: BoxGroupSpecies): Promise<BoxGroup[]> {
  const { data } = await axiosInstance.get<BoxGroup[]>("/box-groups", { params: { species } })
  return data
}

export async function listAdminBoxGroups(): Promise<BoxGroup[]> {
  const { data } = await axiosInstance.get<BoxGroup[]>("/admin/box-groups")
  return data
}

export async function saveAdminBoxGroup(
  payload: BoxGroupPayload,
  groupId?: string,
): Promise<BoxGroup> {
  const { data } = groupId
    ? await axiosInstance.put<BoxGroup>(`/admin/box-groups/${encodeURIComponent(groupId)}`, payload)
    : await axiosInstance.post<BoxGroup>("/admin/box-groups", payload)
  return data
}

export async function deleteAdminBoxGroup(groupId: string): Promise<void> {
  await axiosInstance.delete(`/admin/box-groups/${encodeURIComponent(groupId)}`)
}
