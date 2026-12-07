// Shop-by-need groups of the catalog's product category names (Product.category).
// Used by the home page tiles and the footer. Keep in sync with Admin > Categories.
export const needGroups = {
  food: ["Hạt cho chó", "Hạt cho mèo", "Pate / thức ăn ướt", "Dinh dưỡng cho chó", "Dinh dưỡng cho mèo", "Bánh thưởng cho chó", "Súp thưởng cho mèo"],
  care: ["Sữa tắm cho chó", "Sữa tắm cho mèo", "Cát mèo", "Miếng lót vệ sinh cho chó", "Vật dụng chăm sóc chó", "Vật dụng chăm sóc mèo", "Máy sấy lông chó"],
  toys: ["Đồ chơi cho chó", "Đồ chơi cho mèo", "Dây xích chó", "Bình nước, Bát ăn cho chó"],
} as const

export function categoryHref(categories: readonly string[]): string {
  const params = new URLSearchParams()
  for (const category of categories) params.append("category", category)
  return `/products?${params.toString()}`
}
