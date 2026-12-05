import { useEffect, useState } from "react"
import { ArrowRight, BadgeCheck, HeartHandshake, PackageCheck, Search } from "lucide-react"
import { Link } from "react-router-dom"
import heroImage from "@/assets/hero.png"
import { listProducts, type Product } from "@/api/products"
import ProductCard from "@/components/common/product-card"
import { useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

const translations: PageTranslations = {
  en: {
    "A happier, healthier life for your pet": "A happier, healthier life for your pet",
    "Thoughtfully chosen essentials, personalized boxes, and trusted grooming—all in one place.": "Thoughtfully chosen essentials, personalized boxes, and trusted grooming—all in one place.",
    "Build a box for your pet": "Build a box for your pet",
    "Explore the shop": "Explore the shop",
    "Shop by need": "Shop by need",
    "Food & treats": "Food & treats",
    "Care & hygiene": "Care & hygiene",
    "Toys & accessories": "Toys & accessories",
    "Grooming & spa": "Grooming & spa",
    "Made for your pet": "Made for your pet",
    "Browse all products": "Browse all products",
    "Shop products selected for your pet": "Shop products selected for your pet",
    "No products are available yet.": "No products are available yet.",
    "Products could not be loaded. Please try again.": "Products could not be loaded. Please try again.",
    "Try again": "Try again",
    "Personalized boxes": "Personalized boxes",
    "Tell us about your pet and build a box around their needs.": "Tell us about your pet and build a box around their needs.",
    "Trusted grooming": "Trusted grooming",
    "Choose a service and an available time at a SenBox branch.": "Choose a service and an available time at a SenBox branch.",
    "SENBOX · CARE, DELIVERED": "SENBOX · CARE, DELIVERED",
    "100% authentic": "100% authentic",
    "Carefully packed": "Carefully packed",
  },
  vi: {
    "A happier, healthier life for your pet": "Khỏe vui hơn mỗi ngày cùng thú cưng",
    "Thoughtfully chosen essentials, personalized boxes, and trusted grooming—all in one place.": "Sản phẩm thiết yếu được chọn lọc, hộp cá nhân hóa và dịch vụ chăm sóc đáng tin cậy trong một nơi.",
    "Build a box for your pet": "Tạo hộp riêng cho bé",
    "Explore the shop": "Khám phá cửa hàng",
    "Shop by need": "Mua sắm theo nhu cầu",
    "Food & treats": "Thức ăn & bánh thưởng",
    "Care & hygiene": "Chăm sóc & vệ sinh",
    "Toys & accessories": "Đồ chơi & phụ kiện",
    "Grooming & spa": "Grooming & Spa",
    "Made for your pet": "Dành riêng cho thú cưng",
    "Browse all products": "Xem tất cả sản phẩm",
    "Shop products selected for your pet": "Khám phá sản phẩm phù hợp cho bé",
    "No products are available yet.": "Chưa có sản phẩm nào.",
    "Products could not be loaded. Please try again.": "Không tải được sản phẩm. Vui lòng thử lại.",
    "Try again": "Thử lại",
    "Personalized boxes": "Hộp cá nhân hóa",
    "Tell us about your pet and build a box around their needs.": "Chia sẻ về bé để tạo hộp phù hợp với nhu cầu.",
    "Trusted grooming": "Grooming đáng tin cậy",
    "Choose a service and an available time at a SenBox branch.": "Chọn dịch vụ và khung giờ còn trống tại chi nhánh SenBox.",
    "SENBOX · CARE, DELIVERED": "SENBOX · Chăm sóc tận tâm",
    "100% authentic": "Chính hãng 100%",
    "Carefully packed": "Đóng gói cẩn thận",
  },
}

export default function HomePage() {
  const t = useTranslations(translations)
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  async function loadProducts() {
    setLoading(true)
    setError(false)
    try {
      setProducts((await listProducts()).slice(0, 4))
    } catch (cause: unknown) {
      console.error("Could not load home products.", cause)
      setError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadProducts() }, [])

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 pb-12 sm:px-6">
      <section className="grid overflow-hidden border border-border bg-muted lg:grid-cols-2">
        <div className="flex flex-col items-start justify-center p-7 sm:p-12">
          <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800 dark:bg-orange-950 dark:text-orange-200">
            {t("SENBOX · CARE, DELIVERED")}
          </span>
          <h1 className="mt-5 max-w-xl text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl">
            {t("A happier, healthier life for your pet")}
          </h1>
          <p className="mt-4 max-w-lg text-base leading-7 text-muted-foreground">
            {t("Thoughtfully chosen essentials, personalized boxes, and trusted grooming—all in one place.")}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button render={<Link to="/pet-box" />} className="h-11 rounded-none bg-[#fb4b1f] px-5 text-white hover:bg-[#e64018]">
              {t("Build a box for your pet")}<ArrowRight className="ml-2 size-4" />
            </Button>
            <Button render={<Link to="/products" />} variant="outline" className="h-11 rounded-none px-5">
              {t("Explore the shop")}
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap gap-5 text-xs text-muted-foreground">
            <span className="flex items-center gap-2"><BadgeCheck className="size-4 text-emerald-600" />{t("100% authentic")}</span>
            <span className="flex items-center gap-2"><PackageCheck className="size-4 text-emerald-600" />{t("Carefully packed")}</span>
          </div>
        </div>
        <div className="min-h-64 bg-[#fff0e8] dark:bg-orange-950/30">
          <img src={heroImage} alt="A pet enjoying a SenBox delivery" className="h-full max-h-[460px] w-full object-cover" />
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold">{t("Shop by need")}</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: "Food & treats", icon: "🥣", href: "/products?category=food" },
            { label: "Care & hygiene", icon: "🧼", href: "/products?category=care" },
            { label: "Toys & accessories", icon: "🧸", href: "/products?category=toys" },
            { label: "Grooming & spa", icon: "✂️", href: "/grooming/book" },
          ].map((item) => (
            <Link key={item.label} to={item.href}>
              <Card className="flex min-h-28 items-center gap-3 border-border bg-card p-4 shadow-none transition hover:border-[#fb4b1f]">
                <span className="grid size-12 place-items-center rounded-full bg-muted text-2xl">{item.icon}</span>
                <span className="text-sm font-semibold">{t(item.label)}</span>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">{t("Made for your pet")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("Shop products selected for your pet")}</p>
          </div>
          <Link to="/products" className="hidden items-center gap-1 text-sm font-semibold text-[#fb4b1f] sm:flex">
            {t("Browse all products")} <ArrowRight className="size-4" />
          </Link>
        </div>
        {loading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => <div key={index} className="aspect-[3/4] animate-pulse bg-muted" />)}
          </div>
        ) : error ? (
          <div role="alert" className="border border-destructive/30 bg-destructive/5 p-5 text-sm">
            {t("Products could not be loaded. Please try again.")}
            <Button variant="link" onClick={() => void loadProducts()}>{t("Try again")}</Button>
          </div>
        ) : products.length === 0 ? (
          <div className="border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{t("No products are available yet.")}</div>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {products.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        )}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card className="border-border bg-card p-6 shadow-none">
          <HeartHandshake className="size-7 text-[#fb4b1f]" />
          <h2 className="mt-4 text-xl font-bold">{t("Personalized boxes")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("Tell us about your pet and build a box around their needs.")}</p>
          <Link to="/pet-box" className="mt-4 inline-flex text-sm font-semibold text-[#fb4b1f]">{t("Build a box for your pet")} →</Link>
        </Card>
        <Card className="border-border bg-card p-6 shadow-none">
          <Search className="size-7 text-[#fb4b1f]" />
          <h2 className="mt-4 text-xl font-bold">{t("Trusted grooming")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("Choose a service and an available time at a SenBox branch.")}</p>
          <Link to="/grooming/book" className="mt-4 inline-flex text-sm font-semibold text-[#fb4b1f]">{t("Grooming & spa")} →</Link>
        </Card>
      </section>
    </div>
  )
}
