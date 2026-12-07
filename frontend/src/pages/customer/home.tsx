import { useEffect, useState } from "react"
import { ArrowRight, BadgeCheck, HeartHandshake, PackageCheck, Search } from "lucide-react"
import { categoryHref, needGroups } from "@/lib/shop-categories"
import { Link } from "react-router-dom"
import heroImage from "@/assets/hero-senbox.svg"
import { listProducts, type Product } from "@/api/products"
import ProductCard from "@/components/common/product-card"
import { useTranslations, type PageTranslations } from "@/components/common/language-context"
import { organizationJsonLd, siteUrl, useSeo } from "@/components/common/seo"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"


const translations: PageTranslations = {
  en: {
    "SenBox delivers monthly pet care boxes, authentic pet supplies, and grooming appointments across Ho Chi Minh City.": "SenBox delivers monthly pet care boxes, authentic pet supplies, and grooming appointments across Ho Chi Minh City.",
    "A happier, healthier life for your pet": "A happier, healthier life for your pet",
    "Thoughtfully chosen essentials, personalized boxes, and trusted grooming—all in one place.": "Thoughtfully chosen essentials, personalized boxes, and trusted grooming—all in one place.",
    "Build a box for your pet": "Build a box for your pet",
    "Explore the shop": "Explore the shop",
    "Shop by need": "Shop by need",
    "Food & treats": "Food & treats",
    "Care & hygiene": "Care & hygiene",
    "Toys & accessories": "Toys & accessories",
    "Grooming & spa": "Grooming & spa",
    "Best sellers": "Best sellers",
    "Browse all products": "Browse all products",
    "Most ordered by SenBox customers": "Most ordered by SenBox customers",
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
    "A dog and a cat beside a smiling SenBox box": "A dog and a cat beside a smiling SenBox box",
  },
  vi: {
    "SenBox delivers monthly pet care boxes, authentic pet supplies, and grooming appointments across Ho Chi Minh City.": "SenBox giao hộp chăm sóc thú cưng định kỳ, sản phẩm chính hãng và đặt lịch grooming tại TP. Hồ Chí Minh.",
    "A happier, healthier life for your pet": "Khỏe vui hơn mỗi ngày cùng thú cưng",
    "Thoughtfully chosen essentials, personalized boxes, and trusted grooming—all in one place.": "Sản phẩm thiết yếu được chọn lọc, hộp cá nhân hóa và dịch vụ chăm sóc đáng tin cậy trong một nơi.",
    "Build a box for your pet": "Tạo hộp riêng cho bé",
    "Explore the shop": "Khám phá cửa hàng",
    "Shop by need": "Mua sắm theo nhu cầu",
    "Food & treats": "Thức ăn & bánh thưởng",
    "Care & hygiene": "Chăm sóc & vệ sinh",
    "Toys & accessories": "Đồ chơi & phụ kiện",
    "Grooming & spa": "Grooming & Spa",
    "Best sellers": "Sản phẩm bán chạy",
    "Browse all products": "Xem tất cả sản phẩm",
    "Most ordered by SenBox customers": "Được khách SenBox đặt mua nhiều nhất",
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
    "A dog and a cat beside a smiling SenBox box": "Chó và mèo bên chiếc hộp SenBox đang mỉm cười",
  },
}

export default function HomePage() {
  const t = useTranslations(translations)
  useSeo({
    description: t("SenBox delivers monthly pet care boxes, authentic pet supplies, and grooming appointments across Ho Chi Minh City."),
    path: "/",
    jsonLd: [
      organizationJsonLd(),
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "SenBox",
        url: siteUrl(),
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl()}/products?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  })
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  async function loadProducts() {
    setLoading(true)
    setError(false)
    try {
      setProducts(await listProducts({ sort: "best_selling", limit: 4 }).catch((cause: unknown) => {
        // An API deployed before best_selling existed rejects the sort; show the catalog instead.
        console.warn("Best-selling sort unavailable; showing catalog products.", cause)
        return listProducts({ limit: 4 })
      }))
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
      <section className="grid overflow-hidden rounded-2xl border border-border bg-muted sm:grid-cols-[1.3fr_0.7fr]">
        <div className="flex flex-col items-start justify-center p-4 sm:p-5 lg:p-6">
          <span className="rounded-full bg-brand-blush px-2.5 py-0.5 text-[11px] font-semibold text-primary">
            {t("SENBOX · CARE, DELIVERED")}
          </span>
          <h1 className="mt-3 max-w-xl text-xl font-extrabold text-foreground sm:text-2xl lg:text-3xl">
            {t("A happier, healthier life for your pet")}
          </h1>
          <p className="mt-2 max-w-lg text-xs leading-5 text-muted-foreground sm:text-sm sm:leading-6">
            {t("Thoughtfully chosen essentials, personalized boxes, and trusted grooming—all in one place.")}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button render={<Link to="/pet-box" />} className="h-9 bg-primary px-4 text-xs text-primary-foreground hover:bg-primary/90">
              {t("Build a box for your pet")}<ArrowRight className="ml-2 size-4" />
            </Button>
            <Button render={<Link to="/products" />} variant="outline" className="h-9 px-4 text-xs">
              {t("Explore the shop")}
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-2"><BadgeCheck className="size-4 text-brand-leaf" />{t("100% authentic")}</span>
            <span className="flex items-center gap-2"><PackageCheck className="size-4 text-brand-leaf" />{t("Carefully packed")}</span>
          </div>
        </div>
        <div className="flex items-center justify-center bg-brand-blush">
          <img src={heroImage} alt={t("A dog and a cat beside a smiling SenBox box")} className="h-28 w-full object-contain sm:h-full sm:max-h-44" />
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold">{t("Shop by need")}</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: "Food & treats", icon: "🥣", href: categoryHref(needGroups.food), tone: "bg-tint-sun" },
            { label: "Care & hygiene", icon: "🧼", href: categoryHref(needGroups.care), tone: "bg-tint-sky" },
            { label: "Toys & accessories", icon: "🧸", href: categoryHref(needGroups.toys), tone: "bg-tint-lilac" },
            { label: "Grooming & spa", icon: "✂️", href: "/grooming/book", tone: "bg-tint-leaf" },
          ].map((item) => (
            <Link key={item.label} to={item.href}>
              <Card className="flex min-h-28 items-center gap-3 border-border bg-card p-4 shadow-none transition hover:border-brand">
                <span className={`grid size-12 place-items-center rounded-full text-2xl ${item.tone}`}>{item.icon}</span>
                <span className="text-sm font-semibold">{t(item.label)}</span>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">{t("Best sellers")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("Most ordered by SenBox customers")}</p>
          </div>
          <Link to="/products" className="hidden items-center gap-1 text-sm font-semibold text-primary sm:flex">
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
          <HeartHandshake className="size-7 text-primary" />
          <h2 className="mt-4 text-xl font-bold">{t("Personalized boxes")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("Tell us about your pet and build a box around their needs.")}</p>
          <Link to="/pet-box" className="mt-4 inline-flex text-sm font-semibold text-primary">{t("Build a box for your pet")} →</Link>
        </Card>
        <Card className="border-border bg-card p-6 shadow-none">
          <Search className="size-7 text-primary" />
          <h2 className="mt-4 text-xl font-bold">{t("Trusted grooming")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("Choose a service and an available time at a SenBox branch.")}</p>
          <Link to="/grooming/book" className="mt-4 inline-flex text-sm font-semibold text-primary">{t("Grooming & spa")} →</Link>
        </Card>
      </section>
    </div>
  )
}
