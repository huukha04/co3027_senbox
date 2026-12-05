import { useEffect, useState } from "react"
import {
  listAdminProducts,
  type AdminProductSort,
  type Product,
} from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { ServerPagination } from "@/components/common/server-pagination"
import ProductFormDialog from "@/pages/admin/product-form-dialog"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

const translations: PageTranslations = {
  en: {
    "Product management": "Product management",
    "Create and update product details shown in the store.": "Create and update product details shown in the store.",
    "Add product": "Add product",
    Image: "Image",
    Product: "Product",
    Category: "Category",
    "Price (VND)": "Price (VND)",
    Stock: "Stock",
    Status: "Status",
    Active: "Active",
    Draft: "Draft",
    Edit: "Edit",
    "Loading products...": "Loading products...",
    "No products found.": "No products found.",
    "Could not load products.": "Could not load products.",
    Retry: "Retry",
    "Product saved.": "Product saved.",
    "Sort products": "Sort products",
    "Newest first": "Newest first",
    "Name A to Z": "Name A to Z",
    "Name Z to A": "Name Z to A",
  },
  vi: {
    "Product management": "Quản lý sản phẩm",
    "Create and update product details shown in the store.": "Thêm và cập nhật thông tin sản phẩm hiển thị trên cửa hàng.",
    "Add product": "Thêm sản phẩm",
    Image: "Ảnh",
    Product: "Sản phẩm",
    Category: "Danh mục",
    "Price (VND)": "Giá (VND)",
    Stock: "Tồn kho",
    Status: "Trạng thái",
    Active: "Đang bán",
    Draft: "Bản nháp",
    Edit: "Sửa",
    "Loading products...": "Đang tải sản phẩm...",
    "No products found.": "Không tìm thấy sản phẩm.",
    "Could not load products.": "Không thể tải sản phẩm.",
    Retry: "Thử lại",
    "Product saved.": "Đã lưu sản phẩm.",
    "Sort products": "Sắp xếp sản phẩm",
    "Newest first": "Mới nhất",
    "Name A to Z": "Tên A đến Z",
    "Name Z to A": "Tên Z đến A",
  },
}

const PAGE_SIZE = 20

export default function ProductsPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [products, setProducts] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState<AdminProductSort>("newest")
  const [refresh, setRefresh] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [productDialogOpen, setProductDialogOpen] = useState(false)
  const [editingProductId, setEditingProductId] = useState<string>()

  useEffect(() => {
    let cancelled = false
    listAdminProducts(PAGE_SIZE, page * PAGE_SIZE, sort)
      .then((result) => {
        if (cancelled) return
        setProducts(result.items)
        setTotal(result.total)
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        console.error("Could not load admin products.", cause)
        setError(translations[language]["Could not load products."])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [language, page, refresh, sort])

  function openCreateProduct() {
    setEditingProductId(undefined)
    setProductDialogOpen(true)
  }

  function productSaved() {
    const creating = !editingProductId
    setProductDialogOpen(false)
    setNotice(t("Product saved."))
    setError("")
    setLoading(true)
    if (creating) setPage(0)
    setRefresh((current) => current + 1)
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("Product management")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Create and update product details shown in the store.")}
          </p>
        </div>
        <Button type="button" onClick={openCreateProduct}>{t("Add product")}</Button>
      </header>

      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <p>{error}</p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setError("")
              setLoading(true)
              setRefresh((current) => current + 1)
            }}
          >
            {t("Retry")}
          </Button>
        </div>
      )}

      <label className="flex w-fit items-center gap-2 text-sm font-medium">
        {t("Sort products")}
        <select
          value={sort}
          onChange={(event) => {
            const value = event.target.value
            if (value !== "newest" && value !== "name_asc" && value !== "name_desc") return
            setError("")
            setLoading(true)
            setPage(0)
            setSort(value)
          }}
          className="h-9 rounded-md border border-input bg-background px-3 text-foreground"
        >
          <option value="newest">{t("Newest first")}</option>
          <option value="name_asc">{t("Name A to Z")}</option>
          <option value="name_desc">{t("Name Z to A")}</option>
        </select>
      </label>

      <Card className="overflow-x-auto rounded-xl border-border p-0 shadow-none">
        {loading ? (
          <p className="p-5 text-sm text-muted-foreground">{t("Loading products...")}</p>
        ) : error ? null : products.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">{t("No products found.")}</p>
        ) : (
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent">
                <TableHead>{t("Image")}</TableHead>
                <TableHead>{t("Product")}</TableHead>
                <TableHead>{t("Category")}</TableHead>
                <TableHead className="text-right">{t("Price (VND)")}</TableHead>
                <TableHead className="text-right">{t("Stock")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        loading="lazy"
                        className="size-11 rounded-md border border-border object-cover"
                      />
                    ) : (
                      <span className="grid size-11 place-items-center rounded-md border border-border bg-muted text-sm text-muted-foreground">
                        —
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">
                    {product.name}
                    <span className="block text-xs text-muted-foreground">{product.slug}</span>
                  </TableCell>
                  <TableCell>{product.category || "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {new Intl.NumberFormat(language === "vi" ? "vi-VN" : "en-US").format(product.price_vnd)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{product.stock_quantity}</TableCell>
                  <TableCell>{t(product.is_active ? "Active" : "Draft")}</TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingProductId(product.id)
                        setProductDialogOpen(true)
                      }}
                    >
                      {t("Edit")}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {!loading && !error && (
        <ServerPagination
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          onPageChange={(nextPage) => {
            setLoading(true)
            setError("")
            setPage(nextPage)
          }}
        />
      )}

      {productDialogOpen && (
        <ProductFormDialog
          key={editingProductId ?? "new"}
          open={productDialogOpen}
          productId={editingProductId}
          onOpenChange={setProductDialogOpen}
          onSaved={productSaved}
        />
      )}
    </div>
  )
}
