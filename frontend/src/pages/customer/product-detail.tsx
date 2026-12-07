import { useEffect, useState } from "react"
import { ArrowLeft, BadgeCheck, Minus, Plus, ShoppingCart } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { addToCart, formatVnd, getProduct, type Product } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { absoluteUrl, breadcrumbJsonLd, useSeo } from "@/components/common/seo"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

const translations: PageTranslations = {
  en: {
    "Product details": "Product details",
    "{name} by {brand}: {price}. Authentic product from SenBox, delivered in Ho Chi Minh City.": "{name} by {brand}: {price}. Authentic product from SenBox, delivered in Ho Chi Minh City.",
    "Back to shop": "Back to shop",
    "Loading product...": "Loading product...",
    "Product not found.": "Product not found.",
    "Could not load this product.": "Could not load this product.",
    "Try again": "Try again",
    "Authenticity guaranteed": "Authenticity guaranteed",
    "In stock": "In stock",
    "Out of stock": "Out of stock",
    Quantity: "Quantity",
    "Add to cart": "Add to cart",
    "Added to cart": "Added to cart",
    "Buy now": "Buy now",
    Description: "Description",
    "Create a personalized box": "Create a personalized box",
  },
  vi: {
    "Product details": "Chi tiết sản phẩm",
    "{name} by {brand}: {price}. Authentic product from SenBox, delivered in Ho Chi Minh City.": "{name} của {brand}: {price}. Hàng chính hãng từ SenBox, giao tại TP. Hồ Chí Minh.",
    "Back to shop": "Quay lại cửa hàng",
    "Loading product...": "Đang tải sản phẩm...",
    "Product not found.": "Không tìm thấy sản phẩm.",
    "Could not load this product.": "Không thể tải sản phẩm.",
    "Try again": "Thử lại",
    "Authenticity guaranteed": "Cam kết chính hãng",
    "In stock": "Còn hàng",
    "Out of stock": "Tạm hết hàng",
    Quantity: "Số lượng",
    "Add to cart": "Thêm vào giỏ",
    "Added to cart": "Đã thêm vào giỏ",
    "Buy now": "Mua ngay",
    Description: "Mô tả",
    "Create a personalized box": "Tạo hộp cá nhân hóa",
  },
}

export default function ProductDetailPage() {
  const { productSlug, productId } = useParams()
  const slug = productSlug ?? productId ?? ""
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const navigate = useNavigate()
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)
  useSeo(product
    ? {
        title: product.name,
        description: product.description
          || t("{name} by {brand}: {price}. Authentic product from SenBox, delivered in Ho Chi Minh City.", {
            name: product.name,
            brand: product.brand,
            price: formatVnd(product.price_vnd),
          }),
        path: `/products/${product.slug}`,
        image: product.image_url,
        type: "product",
        jsonLd: [
          {
            "@context": "https://schema.org",
            "@type": "Product",
            name: product.name,
            description: product.description,
            image: product.image_url ? [absoluteUrl(product.image_url)] : undefined,
            sku: product.id,
            brand: { "@type": "Brand", name: product.brand },
            category: product.category,
            offers: {
              "@type": "Offer",
              url: absoluteUrl(`/products/${product.slug}`),
              priceCurrency: "VND",
              price: product.price_vnd,
              availability: product.stock_quantity > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
              itemCondition: "https://schema.org/NewCondition",
            },
          },
          breadcrumbJsonLd([
            { name: "SenBox", path: "/" },
            { name: product.category, path: `/products?category=${encodeURIComponent(product.category)}` },
            { name: product.name, path: `/products/${product.slug}` },
          ]),
        ],
      }
    : { title: t("Product details"), description: "", noindex: !loading })

  async function load() {
    setLoading(true)
    setError("")
    try {
      setProduct(await getProduct(slug))
    } catch (cause: unknown) {
      console.error("Could not load product details.", cause)
      setError(t("Could not load this product."))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [slug, language])

  if (loading) return <p className="mx-auto max-w-7xl px-4 py-10 text-sm text-muted-foreground">{t("Loading product...")}</p>
  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">{error ? error : t("Product not found.")}</h1>
        {error && <Button variant="link" onClick={() => void load()}>{t("Try again")}</Button>}
        <div><Button render={<Link to="/products" />} variant="link">{t("Back to shop")}</Button></div>
      </div>
    )
  }

  const available = product.stock_quantity > 0
  const currentProduct = product
  function addProduct(buyNow: boolean) {
    addToCart(currentProduct, quantity)
    setAdded(true)
    if (buyNow) navigate("/checkout")
    else window.setTimeout(() => setAdded(false), 1800)
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
      <Link to="/products" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" /> {t("Back to shop")}
      </Link>
      <div className="mt-5 grid gap-8 lg:grid-cols-2">
        <div className="aspect-square overflow-hidden bg-muted">
          {product.image_url ? (
            <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
          ) : <div className="grid h-full place-items-center text-7xl" aria-hidden="true">🐾</div>}
        </div>
        <div className="space-y-5">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">{product.brand || product.category}</p>
          <h1 className="text-3xl font-bold">{product.name}</h1>
          <p className="text-2xl font-bold">{formatVnd(product.price_vnd)}</p>
          <p className={`text-sm ${available ? "text-ink-leaf " : "text-muted-foreground"}`}>
            {available ? `${t("In stock")} · ${product.stock_quantity}` : t("Out of stock")}
          </p>
          <Card className="flex items-start gap-3 border-ink-leaf/30 bg-tint-leaf p-4 shadow-none ">
            <BadgeCheck className="mt-0.5 size-5 shrink-0 text-ink-leaf " />
            <div>
              <p className="font-semibold">{t("Authenticity guaranteed")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{product.brand || "SenBox"} · {product.category || t("Authenticity guaranteed")}</p>
            </div>
          </Card>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">{t("Quantity")}</span>
            <div className="flex items-center border border-border">
              <Button type="button" variant="ghost" size="icon" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}><Minus className="size-4" /></Button>
              <span className="min-w-10 text-center">{quantity}</span>
              <Button type="button" variant="ghost" size="icon" aria-label="Increase quantity" disabled={!available || quantity >= Math.min(product.stock_quantity, 99)} onClick={() => setQuantity((value) => Math.min(product.stock_quantity, 99, value + 1))}><Plus className="size-4" /></Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button disabled={!available} onClick={() => addProduct(false)} className="h-12 bg-primary text-primary-foreground hover:bg-primary/90">
              <ShoppingCart className="mr-2 size-4" />{added ? t("Added to cart") : t("Add to cart")}
            </Button>
            <Button disabled={!available} variant="outline" onClick={() => addProduct(true)} className="h-12 border-brand text-primary">{t("Buy now")}</Button>
          </div>
          <section className="border-t border-border pt-5">
            <h2 className="font-bold">{t("Description")}</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{product.description || product.name}</p>
          </section>
          <Link to="/pet-box" className="text-sm font-semibold text-primary">{t("Create a personalized box")} →</Link>
        </div>
      </div>
    </div>
  )
}
