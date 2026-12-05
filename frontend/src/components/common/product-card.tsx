import { useState } from "react"
import { Link } from "react-router-dom"
import { addToCart, formatVnd, type Product } from "@/api/products"
import { useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

const translations: PageTranslations = {
  en: {
    "Authentic product": "Authentic product",
    "Out of stock": "Out of stock",
    "Add to cart": "Add to cart",
    "Added to cart": "Added to cart",
    "View product": "View product",
    "{count} in stock": "{count} in stock",
  },
  vi: {
    "Authentic product": "Hàng chính hãng",
    "Out of stock": "Tạm hết hàng",
    "Add to cart": "Thêm vào giỏ",
    "Added to cart": "Đã thêm vào giỏ",
    "View product": "Xem sản phẩm",
    "{count} in stock": "Còn {count} sản phẩm",
  },
}

export default function ProductCard({ product }: { product: Product }) {
  const t = useTranslations(translations)
  const [added, setAdded] = useState(false)
  const available = product.stock_quantity > 0

  function addProduct() {
    addToCart(product)
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1800)
  }

  return (
    <Card className="overflow-hidden border-border bg-card shadow-none">
      <Link to={`/products/${encodeURIComponent(product.slug)}`} className="block">
        <div className="aspect-square bg-muted">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="grid h-full place-items-center text-4xl" aria-hidden="true">🐾</div>
          )}
        </div>
      </Link>
      <div className="space-y-2 p-3 sm:p-4">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#fb4b1f]">
          {product.brand || t("Authentic product")}
        </p>
        <Link
          to={`/products/${encodeURIComponent(product.slug)}`}
          className="line-clamp-2 min-h-10 text-sm font-semibold text-foreground hover:text-[#fb4b1f]"
        >
          {product.name}
        </Link>
        <p className="font-bold text-foreground">{formatVnd(product.price_vnd)}</p>
        <p className={`text-xs ${available ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}`}>
          {available ? t("{count} in stock", { count: product.stock_quantity }) : t("Out of stock")}
        </p>
        <Button
          type="button"
          disabled={!available}
          onClick={addProduct}
          className="w-full rounded-none bg-[#fb4b1f] text-white hover:bg-[#e64018]"
        >
          {added ? t("Added to cart") : available ? t("Add to cart") : t("Out of stock")}
        </Button>
      </div>
    </Card>
  )
}
