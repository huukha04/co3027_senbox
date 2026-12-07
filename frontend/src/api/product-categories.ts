import axiosInstance from "@/api/axiosInstance"

export type ProductCategorySlotKey =
  | "DRY_FOOD"
  | "WET_FOOD_PATE"
  | "LITTER_HYGIENE"
  | "TOY_TREAT"

export type ProductCategorySpecies = "ALL" | "DOG" | "CAT"

export type ProductCategory = {
  id: string
  slug: string
  name_en: string
  name_vi: string
  species: ProductCategorySpecies
  slot_keys: ProductCategorySlotKey[]
  is_active: boolean
  display_order: number
  created_at: string
}

export type ProductCategoryPayload = Omit<ProductCategory, "id" | "slug" | "created_at">

export async function listAdminProductCategories(): Promise<ProductCategory[]> {
  const { data } = await axiosInstance.get<ProductCategory[]>("/admin/product-categories")
  return data
}

export async function listProductCategories(
  species?: ProductCategorySpecies,
): Promise<ProductCategory[]> {
  const { data } = await axiosInstance.get<ProductCategory[]>("/product-categories", {
    params: species ? { species } : undefined,
  })
  return data
}

export async function saveAdminProductCategory(
  payload: ProductCategoryPayload,
  categoryId?: string,
): Promise<ProductCategory> {
  const { data } = categoryId
    ? await axiosInstance.put<ProductCategory>(
        `/admin/product-categories/${encodeURIComponent(categoryId)}`,
        payload,
      )
    : await axiosInstance.post<ProductCategory>("/admin/product-categories", payload)
  return data
}

export async function deleteAdminProductCategory(categoryId: string): Promise<void> {
  await axiosInstance.delete(`/admin/product-categories/${encodeURIComponent(categoryId)}`)
}
