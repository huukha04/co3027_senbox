import axiosInstance from "@/api/axiosInstance"
import type { PageResponse } from "@/api/pagination"

export type Product = {
  id: string
  name: string
  slug: string
  category: string
  category_id: string | null
  species: "ALL" | "DOG" | "CAT"
  brand: string
  description: string
  allergen_tags: string[]
  image_url: string
  price_vnd: number
  stock_quantity: number
  is_active: boolean
  created_at: string
}

export type ProductFilterOptions = {
  categories: string[]
  brands: string[]
}

export type AdminProductSortKey = "created_at" | "name" | "category" | "price" | "stock" | "status"

export type CartLine = {
  productId: string
  name: string
  slug: string
  imageUrl: string
  priceVnd: number
  quantity: number
}

const CART_STORAGE_KEY = "senbox_guest_cart"
export const CART_UPDATED_EVENT = "senbox:cart-updated"

function isProduct(value: unknown): value is Product {
  if (typeof value !== "object" || value === null) return false
  return (
    "id" in value &&
    typeof value.id === "string" &&
    "name" in value &&
    typeof value.name === "string" &&
    "slug" in value &&
    typeof value.slug === "string" &&
    "category" in value &&
    typeof value.category === "string" &&
    "category_id" in value &&
    (typeof value.category_id === "string" || value.category_id === null) &&
    "species" in value &&
    (value.species === "ALL" || value.species === "DOG" || value.species === "CAT") &&
    "brand" in value &&
    typeof value.brand === "string" &&
    "description" in value &&
    typeof value.description === "string" &&
    "allergen_tags" in value &&
    Array.isArray(value.allergen_tags) &&
    value.allergen_tags.every((tag) => typeof tag === "string") &&
    "image_url" in value &&
    typeof value.image_url === "string" &&
    "price_vnd" in value &&
    typeof value.price_vnd === "number" &&
    "stock_quantity" in value &&
    typeof value.stock_quantity === "number" &&
    "is_active" in value &&
    typeof value.is_active === "boolean" &&
    "created_at" in value &&
    typeof value.created_at === "string"
  )
}

export async function listProducts(filters: {
  q?: string
  /** One category name, or several to match any of them. */
  category?: string | string[]
  species?: string
  brand?: string
  min_price?: number
  max_price?: number
  in_stock?: boolean
  sort?: "name" | "price_asc" | "price_desc" | "newest" | "best_selling"
  limit?: number
  offset?: number
} = {}): Promise<Product[]> {
  // Repeat array params as `category=a&category=b`, the form FastAPI reads as a list.
  const { data } = await axiosInstance.get<unknown>("/products", {
    params: filters,
    paramsSerializer: { indexes: null },
  })
  if (!Array.isArray(data) || !data.every(isProduct)) {
    throw new TypeError(
      "Invalid response from GET /products: expected a list of products.",
    )
  }
  return data
}

export async function getProductFilterOptions(): Promise<ProductFilterOptions> {
  const { data } = await axiosInstance.get<ProductFilterOptions>("/products/filters")
  return data
}

export async function getProduct(slug: string): Promise<Product> {
  const { data } = await axiosInstance.get<Product>(`/products/${encodeURIComponent(slug)}`)
  return data
}

export async function listAdminProducts(
  limit: number,
  offset: number,
  sort: { sort_by: AdminProductSortKey; sort_dir: "asc" | "desc" },
): Promise<PageResponse<Product>> {
  const { data } = await axiosInstance.get<PageResponse<Product>>("/admin/products/page", {
    params: { limit, offset, ...sort },
  })
  return data
}

export async function getAdminProduct(productId: string): Promise<Product> {
  const { data } = await axiosInstance.get<Product>(
    `/admin/products/${encodeURIComponent(productId)}`,
  )
  return data
}

export async function saveAdminProduct(
  payload: Omit<Product, "id" | "created_at">,
): Promise<Product>
export async function saveAdminProduct(
  payload: Omit<Product, "id" | "created_at" | "stock_quantity">,
  productId: string,
): Promise<Product>
export async function saveAdminProduct(
  payload:
    | Omit<Product, "id" | "created_at">
    | Omit<Product, "id" | "created_at" | "stock_quantity">,
  productId?: string,
): Promise<Product> {
  const { data } = productId
    ? await axiosInstance.patch<Product>(`/admin/products/${encodeURIComponent(productId)}`, payload)
    : await axiosInstance.post<Product>("/admin/products", payload)
  return data
}

export function getCart(): CartLine[] {
  try {
    const stored = localStorage.getItem(CART_STORAGE_KEY)
    if (!stored) return []
    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is CartLine =>
      typeof item === "object"
      && item !== null
      && typeof item.productId === "string"
      && typeof item.name === "string"
      && typeof item.slug === "string"
      && typeof item.priceVnd === "number"
      && typeof item.quantity === "number"
      && (!("orderType" in item) || item.orderType === "RETAIL"),
    )
  } catch (error: unknown) {
    console.error("Could not read the saved cart.", error)
    return []
  }
}

export function saveCart(lines: CartLine[]) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines))
  window.dispatchEvent(new Event(CART_UPDATED_EVENT))
}

export function addToCart(product: Product, quantity = 1): CartLine[] {
  const cart = getCart()
  const existing = cart.find((line) => line.productId === product.id)
  const next = existing
    ? cart.map((line) => line.productId === product.id
      ? { ...line, quantity: Math.min(product.stock_quantity, line.quantity + quantity) }
      : line)
    : [...cart, {
        productId: product.id,
        name: product.name,
        slug: product.slug,
        imageUrl: product.image_url,
        priceVnd: product.price_vnd,
        quantity: Math.min(product.stock_quantity, quantity),
      }]
  saveCart(next.filter((line) => line.quantity > 0))
  return next
}

export function formatVnd(value: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value)
}
