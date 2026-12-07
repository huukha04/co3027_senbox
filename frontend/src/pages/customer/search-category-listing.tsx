import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { getProductFilterOptions, listProducts, type Product, type ProductFilterOptions } from "@/api/products"
import ProductCard from "@/components/common/product-card"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { breadcrumbJsonLd, useSeo } from "@/components/common/seo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const translations: PageTranslations = {
  en: {
    "Shop pet supplies": "Shop pet supplies",
    "Search results for \"{query}\"": "Search results for \"{query}\"",
    "Authentic food, litter, toys, and care products for dogs and cats, delivered in Ho Chi Minh City.": "Authentic food, litter, toys, and care products for dogs and cats, delivered in Ho Chi Minh City.",
    "Shop {category} for dogs and cats at SenBox: authentic products, clear prices, delivery in Ho Chi Minh City.": "Shop {category} for dogs and cats at SenBox: authentic products, clear prices, delivery in Ho Chi Minh City.",
    "Home / Shop": "Home / Shop",
    "Find your pet's essentials": "Find your pet's essentials",
    "Search products": "Search products",
    Search: "Search",
    "All pets": "All pets",
    Dogs: "Dogs",
    Cats: "Cats",
    Category: "Category",
    "All categories": "All categories",
    "{count} categories": "{count} categories",
    Brand: "Brand",
    "All brands": "All brands",
    "Price range": "Price range",
    "Minimum price": "Minimum price",
    "Maximum price": "Maximum price",
    Apply: "Apply",
    "Minimum price cannot exceed maximum price.": "Minimum price cannot exceed maximum price.",
    "In stock only": "In stock only",
    "Sort by": "Sort by",
    "Name A to Z": "Name A to Z",
    "Price: low to high": "Price: low to high",
    "Price: high to low": "Price: high to low",
    Newest: "Newest",
    "Product filters could not be loaded.": "Product filters could not be loaded.",
    "Retry loading filters": "Retry loading filters",
    "Loading products...": "Loading products...",
    "Loading more products...": "Loading more products...",
    "Could not load more products.": "Could not load more products.",
    "Retry loading more": "Retry loading more",
    "You've reached the end of the catalog.": "You've reached the end of the catalog.",
    "Loaded {count} products": "Loaded {count} products",
    "No products match these filters.": "No products match these filters.",
    "Products could not be loaded.": "Products could not be loaded.",
    "Try again": "Try again",
    "Clear filters": "Clear filters",
    "Create a personalized box": "Create a personalized box",
  },
  vi: {
    "Shop pet supplies": "Mua sắm đồ cho thú cưng",
    "Search results for \"{query}\"": "Kết quả tìm kiếm cho \"{query}\"",
    "Authentic food, litter, toys, and care products for dogs and cats, delivered in Ho Chi Minh City.": "Thức ăn, cát vệ sinh, đồ chơi và sản phẩm chăm sóc chính hãng cho chó mèo, giao tại TP. Hồ Chí Minh.",
    "Shop {category} for dogs and cats at SenBox: authentic products, clear prices, delivery in Ho Chi Minh City.": "Mua {category} cho chó mèo tại SenBox: hàng chính hãng, giá rõ ràng, giao tại TP. Hồ Chí Minh.",
    "Home / Shop": "Trang chủ / Cửa hàng",
    "Find your pet's essentials": "Tìm sản phẩm thiết yếu cho thú cưng",
    "Search products": "Tìm sản phẩm",
    Search: "Tìm",
    "All pets": "Tất cả",
    Dogs: "Chó",
    Cats: "Mèo",
    Category: "Danh mục",
    "All categories": "Tất cả danh mục",
    "{count} categories": "{count} danh mục",
    Brand: "Thương hiệu",
    "All brands": "Tất cả thương hiệu",
    "Price range": "Khoảng giá (₫)",
    "Minimum price": "Giá từ",
    "Maximum price": "Đến giá",
    Apply: "Áp dụng",
    "Minimum price cannot exceed maximum price.": "Giá tối thiểu không được lớn hơn giá tối đa.",
    "In stock only": "Chỉ xem sản phẩm còn hàng",
    "Sort by": "Sắp xếp",
    "Name A to Z": "Tên A–Z",
    "Price: low to high": "Giá thấp đến cao",
    "Price: high to low": "Giá cao đến thấp",
    Newest: "Mới nhất",
    "Product filters could not be loaded.": "Không thể tải tùy chọn bộ lọc.",
    "Retry loading filters": "Tải lại bộ lọc",
    "Loading products...": "Đang tải sản phẩm...",
    "Loading more products...": "Đang tải thêm sản phẩm...",
    "Could not load more products.": "Không thể tải thêm sản phẩm.",
    "Retry loading more": "Tải lại",
    "You've reached the end of the catalog.": "Bạn đã xem hết sản phẩm.",
    "Loaded {count} products": "Đã tải {count} sản phẩm",
    "No products match these filters.": "Không có sản phẩm phù hợp bộ lọc.",
    "Products could not be loaded.": "Không thể tải sản phẩm.",
    "Try again": "Thử lại",
    "Clear filters": "Xóa bộ lọc",
    "Create a personalized box": "Tạo hộp cá nhân hóa",
  },
}

const PAGE_SIZE = 20

type CatalogState = {
  key: string
  products: Product[]
  hasMore: boolean
  error: string
  loadMoreError: boolean
}

export default function SearchCategoryListingPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const { categorySlug } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const [catalog, setCatalog] = useState<CatalogState | null>(null)
  const [loadingMoreKey, setLoadingMoreKey] = useState<string | null>(null)
  const [filterOptions, setFilterOptions] = useState<ProductFilterOptions | null>(null)
  const [filterOptionsError, setFilterOptionsError] = useState(false)
  const [filterOptionsRetry, setFilterOptionsRetry] = useState(0)
  const [priceError, setPriceError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const loadingMoreRef = useRef(false)
  const requestIdRef = useRef(0)
  const query = searchParams.get("q") ?? ""
  const species = searchParams.get("species") ?? ""
  const categories = useMemo(() => {
    const values = searchParams.getAll("category").filter(Boolean)
    return values.length > 0 ? values : categorySlug ? [categorySlug] : []
  }, [categorySlug, searchParams])
  const category = categories.length === 1 ? categories[0] : ""
  const brand = searchParams.get("brand") ?? ""
  const minPrice = searchParams.get("min_price") ?? ""
  const maxPrice = searchParams.get("max_price") ?? ""
  const inStock = searchParams.get("in_stock") === "true"
  const seoTitle = query
    ? t("Search results for \"{query}\"", { query })
    : category || t("Shop pet supplies")
  useSeo({
    title: seoTitle,
    description: category
      ? t("Shop {category} for dogs and cats at SenBox: authentic products, clear prices, delivery in Ho Chi Minh City.", { category })
      : t("Authentic food, litter, toys, and care products for dogs and cats, delivered in Ho Chi Minh City."),
    path: categorySlug ? `/category/${encodeURIComponent(categorySlug)}` : "/products",
    // Search and filter combinations are crawlable but not indexed, to avoid near-duplicate pages.
    noindex: Boolean(query || species || brand || minPrice || maxPrice || inStock || categories.length > 1 || (category && !categorySlug)),
    jsonLd: breadcrumbJsonLd([
      { name: "SenBox", path: "/" },
      { name: t("Shop pet supplies"), path: "/products" },
      ...(categorySlug ? [{ name: category, path: `/category/${encodeURIComponent(categorySlug)}` }] : []),
    ]),
  })
  const sortParam = searchParams.get("sort")
  const sort = sortParam === "price_asc" || sortParam === "price_desc" || sortParam === "newest"
    ? sortParam
    : "name"
  const catalogKey = JSON.stringify([
    query,
    categories,
    species,
    brand,
    minPrice,
    maxPrice,
    inStock,
    sort,
    language,
    reloadKey,
  ])
  const currentCatalog = catalog?.key === catalogKey ? catalog : null
  const products = currentCatalog?.products ?? []
  const loading = currentCatalog === null
  const loadingMore = loadingMoreKey === catalogKey
  const hasMore = currentCatalog?.hasMore ?? false
  const error = currentCatalog?.error ?? ""
  const loadMoreError = currentCatalog?.loadMoreError ?? false
  const loadErrorMessage = translations[language]["Products could not be loaded."]

  useEffect(() => {
    let cancelled = false
    void getProductFilterOptions()
      .then((options) => {
        if (cancelled) return
        setFilterOptions(options)
        setFilterOptionsError(false)
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        console.error("Could not load catalog filter options.", cause)
        setFilterOptionsError(true)
      })
    return () => {
      cancelled = true
    }
  }, [filterOptionsRetry])

  useEffect(() => {
    requestIdRef.current += 1
    let cancelled = false
    loadingMoreRef.current = false

    void listProducts({
      q: query,
      category: categories,
      species,
      brand,
      min_price: minPrice ? Number(minPrice) : undefined,
      max_price: maxPrice ? Number(maxPrice) : undefined,
      in_stock: inStock,
      sort,
      limit: PAGE_SIZE,
      offset: 0,
    })
      .then((firstPage) => {
        if (cancelled) return
        setCatalog({
          key: catalogKey,
          products: firstPage,
          hasMore: firstPage.length === PAGE_SIZE,
          error: "",
          loadMoreError: false,
        })
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        console.error("Could not load catalog products.", cause)
        setCatalog({
          key: catalogKey,
          products: [],
          hasMore: false,
          error: loadErrorMessage,
          loadMoreError: false,
        })
      })

    return () => {
      cancelled = true
    }
  }, [brand, catalogKey, categories, inStock, language, loadErrorMessage, maxPrice, minPrice, query, sort, species])

  const loadMoreProducts = useCallback(async (retry = false) => {
    if (
      loading
      || !currentCatalog?.hasMore
      || currentCatalog.error
      || loadingMoreRef.current
      || (currentCatalog.loadMoreError && !retry)
    ) return

    loadingMoreRef.current = true
    setLoadingMoreKey(catalogKey)
    const requestId = requestIdRef.current

    try {
      const nextPage = await listProducts({
        q: query,
        category: categories,
        species,
        brand,
        min_price: minPrice ? Number(minPrice) : undefined,
        max_price: maxPrice ? Number(maxPrice) : undefined,
        in_stock: inStock,
        sort,
        limit: PAGE_SIZE,
        offset: currentCatalog.products.length,
      })
      if (requestId !== requestIdRef.current) return
      setCatalog((current) => current?.key === catalogKey
        ? {
            ...current,
            products: [...current.products, ...nextPage],
            hasMore: nextPage.length === PAGE_SIZE,
            loadMoreError: false,
          }
        : current)
    } catch (cause: unknown) {
      if (requestId !== requestIdRef.current) return
      console.error("Could not load more catalog products.", cause)
      setCatalog((current) => current?.key === catalogKey
        ? { ...current, loadMoreError: true }
        : current)
    } finally {
      if (requestId === requestIdRef.current) {
        loadingMoreRef.current = false
        setLoadingMoreKey(null)
      }
    }
  }, [brand, catalogKey, categories, currentCatalog, inStock, loading, maxPrice, minPrice, query, sort, species])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || loading || error || !hasMore || loadMoreError) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void loadMoreProducts()
      },
      { rootMargin: "200px 0px" },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [error, hasMore, loadMoreError, loadMoreProducts, loading])

  function setFilters(updates: Record<string, string>) {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    if (categorySlug) {
      const search = next.toString()
      navigate({ pathname: "/products", search: search ? `?${search}` : "" })
    } else {
      setSearchParams(next)
    }
  }

  function clearFilters() {
    setPriceError(false)
    if (categorySlug) navigate("/products")
    else setSearchParams({})
  }

  function applyPriceRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const minimum = String(data.get("min_price") ?? "").trim()
    const maximum = String(data.get("max_price") ?? "").trim()
    if (minimum && maximum && Number(minimum) > Number(maximum)) {
      setPriceError(true)
      return
    }
    setPriceError(false)
    setFilters({ min_price: minimum, max_price: maximum })
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
      <p className="text-xs text-muted-foreground">{t("Home / Shop")}</p>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{t("Find your pet's essentials")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Loaded {count} products", { count: products.length })}
          </p>
        </div>
        <form
          className="flex w-full max-w-md gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            const formData = new FormData(event.currentTarget)
            const value = String(formData.get("q") ?? "").trim()
            setFilters({ q: value })
          }}
        >
          <Input name="q" type="search" defaultValue={query} placeholder={t("Search products")} />
          <Button type="submit" className="bg-primary text-primary-foreground hover:bg-primary/90">{t("Search")}</Button>
        </form>
      </div>

      <div className="mt-6 rounded-xl border border-border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="grid gap-1.5 text-sm font-medium">
            {t("Category")}
            <Select value={category || "all"} onValueChange={(value) => {
              if (value !== null) setFilters({ category: value === "all" ? "" : value })
            }}>
              <SelectTrigger className="w-full bg-card">
                <SelectValue>
                  {categories.length > 1
                    ? t("{count} categories", { count: categories.length })
                    : category
                      ? filterOptions?.categories.find((value) => value === category) ?? category
                      : t("All categories")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("All categories")}</SelectItem>
                {(filterOptions?.categories ?? []).map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>

          <label className="grid gap-1.5 text-sm font-medium">
            {t("Brand")}
            <Select value={brand || "all"} onValueChange={(value) => {
              if (value !== null) setFilters({ brand: value === "all" ? "" : value })
            }}>
              <SelectTrigger className="w-full bg-card">
                <SelectValue>
                  {brand
                    ? filterOptions?.brands.find((value) => value === brand) ?? brand
                    : t("All brands")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("All brands")}</SelectItem>
                {(filterOptions?.brands ?? []).map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
              </SelectContent>
            </Select>
          </label>

          <label className="grid gap-1.5 text-sm font-medium">
            {t("Sort by")}
            <Select value={sort} onValueChange={(value) => {
              if (value === "name" || value === "price_asc" || value === "price_desc" || value === "newest") {
                setFilters({ sort: value === "name" ? "" : value })
              }
            }}>
              <SelectTrigger className="w-full bg-card">
                <SelectValue>{t(sort === "price_asc"
                  ? "Price: low to high"
                  : sort === "price_desc"
                    ? "Price: high to low"
                    : sort === "newest"
                      ? "Newest"
                      : "Name A to Z")}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name">{t("Name A to Z")}</SelectItem>
                <SelectItem value="price_asc">{t("Price: low to high")}</SelectItem>
                <SelectItem value="price_desc">{t("Price: high to low")}</SelectItem>
                <SelectItem value="newest">{t("Newest")}</SelectItem>
              </SelectContent>
            </Select>
          </label>

          <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(event) => setFilters({ in_stock: event.target.checked ? "true" : "" })}
              className="size-4 accent-primary"
            />
            {t("In stock only")}
          </label>

          <form
            key={`${minPrice}:${maxPrice}`}
            onSubmit={applyPriceRange}
            className="grid gap-2 sm:col-span-2 xl:col-span-3"
          >
            <span className="text-sm font-medium">{t("Price range")}</span>
            <div className="flex flex-wrap items-end gap-2">
              <label className="grid min-w-32 flex-1 gap-1 text-xs text-muted-foreground">
                {t("Minimum price")}
                <Input name="min_price" type="number" min={0} defaultValue={minPrice} />
              </label>
              <label className="grid min-w-32 flex-1 gap-1 text-xs text-muted-foreground">
                {t("Maximum price")}
                <Input name="max_price" type="number" min={0} defaultValue={maxPrice} />
              </label>
              <Button type="submit" variant="outline">{t("Apply")}</Button>
            </div>
            {priceError && <p role="alert" className="text-xs text-destructive">{t("Minimum price cannot exceed maximum price.")}</p>}
          </form>

          <div className="flex flex-wrap items-end gap-2 xl:col-span-4">
            {[
              ["", "All pets"],
              ["DOG", "Dogs"],
              ["CAT", "Cats"],
            ].map(([value, label]) => (
              <Button
                key={value}
                type="button"
                variant={species === value ? "default" : "outline"}
                aria-pressed={species === value}
                onClick={() => setFilters({ species: value })}
                className={species === value ? "rounded-lg bg-primary text-primary-foreground hover:bg-primary/90" : "rounded-lg"}
              >
                {t(label)}
              </Button>
            ))}
            {(query || categories.length > 0 || species || brand || minPrice || maxPrice || inStock || sort !== "name") && (
              <Button type="button" variant="link" onClick={clearFilters}>
                {t("Clear filters")}
              </Button>
            )}
          </div>
          {filterOptionsError && (
            <div role="alert" className="flex items-center gap-2 text-sm text-destructive sm:col-span-2 xl:col-span-4">
              <span>{t("Product filters could not be loaded.")}</span>
              <Button type="button" variant="link" onClick={() => setFilterOptionsRetry((value) => value + 1)}>
                {t("Retry loading filters")}
              </Button>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <p className="mt-8 text-sm text-muted-foreground">{t("Loading products...")}</p>
      ) : error ? (
        <div role="alert" className="mt-8 border border-destructive/30 bg-destructive/5 p-5 text-sm">
          {error}
          <Button variant="link" onClick={() => setReloadKey((current) => current + 1)}>{t("Try again")}</Button>
        </div>
      ) : products.length === 0 ? (
        <div className="mt-8 border border-dashed border-border p-10 text-center">
          <p className="text-sm text-muted-foreground">{t("No products match these filters.")}</p>
          <Button render={<Link to="/pet-box" />} variant="link" className="mt-2 text-primary">
            {t("Create a personalized box")}
          </Button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      )}
      {!loading && !error && products.length > 0 && (
        <div ref={sentinelRef} className="mt-8 flex min-h-10 items-center justify-center">
          {loadingMore && (
            <p role="status" className="text-sm text-muted-foreground">{t("Loading more products...")}</p>
          )}
          {loadMoreError && (
            <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
              <span>{t("Could not load more products.")}</span>
              <Button type="button" variant="link" onClick={() => void loadMoreProducts(true)}>
                {t("Retry loading more")}
              </Button>
            </div>
          )}
          {!hasMore && (
            <p className="text-sm text-muted-foreground">{t("You've reached the end of the catalog.")}</p>
          )}
        </div>
      )}
    </div>
  )
}
