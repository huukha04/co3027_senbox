import { useEffect, useState, type FormEvent } from "react"
import { listAdminProductCategories, type ProductCategory } from "@/api/product-categories"
import { getAdminProduct, saveAdminProduct, type Product } from "@/api/products"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

const translations: PageTranslations = {
  en: {
    "Add product": "Add product",
    "Edit product": "Edit product",
    "Add product details and initial stock.": "Add product details and initial stock.",
    "Update product details. Manage quantities in inventory adjustments.": "Update product details. Manage quantities in inventory adjustments.",
    Name: "Name",
    Slug: "Slug",
    Category: "Category",
    "Select a category": "Select a category",
    "Could not load categories.": "Could not load categories.",
    Species: "Species",
    "All pets": "All pets",
    Dog: "Dog",
    Cat: "Cat",
    Brand: "Brand",
    "Price (VND)": "Price (VND)",
    "Initial stock quantity": "Initial stock quantity",
    "Image URL": "Image URL",
    Active: "Active",
    Description: "Description",
    "Allergen tags (comma separated)": "Allergen tags (comma separated)",
    "Product image preview": "Product image preview",
    "Loading product...": "Loading product...",
    "Could not load product.": "Could not load product.",
    "Could not save product.": "Could not save product.",
    Save: "Save",
    Saving: "Saving...",
    Cancel: "Cancel",
  },
  vi: {
    "Add product": "Thêm sản phẩm",
    "Edit product": "Sửa sản phẩm",
    "Add product details and initial stock.": "Nhập thông tin sản phẩm và tồn kho ban đầu.",
    "Update product details. Manage quantities in inventory adjustments.": "Cập nhật thông tin sản phẩm. Điều chỉnh số lượng trong phần quản lý tồn kho.",
    Name: "Tên sản phẩm",
    Slug: "Slug",
    Category: "Danh mục",
    "Select a category": "Chọn danh mục",
    "Could not load categories.": "Không thể tải danh mục.",
    Species: "Loài",
    "All pets": "Tất cả thú cưng",
    Dog: "Chó",
    Cat: "Mèo",
    Brand: "Thương hiệu",
    "Price (VND)": "Giá (VND)",
    "Initial stock quantity": "Tồn kho ban đầu",
    "Image URL": "Đường dẫn ảnh",
    Active: "Đang bán",
    Description: "Mô tả",
    "Allergen tags (comma separated)": "Thành phần dị ứng (cách nhau bằng dấu phẩy)",
    "Product image preview": "Xem trước ảnh sản phẩm",
    "Loading product...": "Đang tải sản phẩm...",
    "Could not load product.": "Không thể tải thông tin sản phẩm.",
    "Could not save product.": "Không thể lưu sản phẩm.",
    Save: "Lưu",
    Saving: "Đang lưu...",
    Cancel: "Hủy",
  },
}

type ProductFormState = {
  name: string
  slug: string
  category_id: string
  species: Product["species"]
  brand: string
  description: string
  allergen_tags: string
  image_url: string
  price_vnd: string
  stock_quantity: string
  is_active: boolean
}

const emptyForm: ProductFormState = {
  name: "",
  slug: "",
  category_id: "",
  species: "ALL",
  brand: "",
  description: "",
  allergen_tags: "",
  image_url: "",
  price_vnd: "0",
  stock_quantity: "0",
  is_active: true,
}

type ProductFormDialogProps = {
  open: boolean
  productId?: string
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

export default function ProductFormDialog({
  open,
  productId,
  onOpenChange,
  onSaved,
}: ProductFormDialogProps) {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [form, setForm] = useState<ProductFormState>(emptyForm)
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [categoriesLoaded, setCategoriesLoaded] = useState(false)
  const [loadedProductId, setLoadedProductId] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState("")
  const categoriesLoading = open && !categoriesLoaded
  const loading = Boolean(productId) && loadedProductId !== productId

  useEffect(() => {
    if (!open || !productId) return

    let cancelled = false
    getAdminProduct(productId)
      .then((product) => {
        if (cancelled) return
        setForm({
          name: product.name,
          slug: product.slug,
          category_id: product.category_id ?? "",
          species: product.species,
          brand: product.brand,
          description: product.description,
          allergen_tags: product.allergen_tags.join(", "),
          image_url: product.image_url,
          price_vnd: String(product.price_vnd),
          stock_quantity: String(product.stock_quantity),
          is_active: product.is_active,
        })
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        console.error("Could not load admin product.", cause)
        setFormError(translations[language]["Could not load product."])
      })
      .finally(() => {
        if (!cancelled) setLoadedProductId(productId)
      })
    return () => {
      cancelled = true
    }
  }, [language, open, productId])

  useEffect(() => {
    if (!open || categoriesLoaded) return
    let cancelled = false
    listAdminProductCategories()
      .then((result) => {
        if (cancelled) return
        setCategories(result)
        setCategoriesLoaded(true)
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        console.error("Could not load product categories.", cause)
        setFormError(translations[language]["Could not load categories."])
      })
    return () => {
      cancelled = true
    }
  }, [categoriesLoaded, language, open])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setFormError("")
    try {
      const productFields = {
        name: form.name,
        slug: form.slug,
        category_id: form.category_id || null,
        category: categories.find((category) => category.id === form.category_id)?.name_vi ?? "",
        species: form.species,
        brand: form.brand,
        description: form.description,
        allergen_tags: form.allergen_tags.split(",").map((tag) => tag.trim()).filter(Boolean),
        price_vnd: Number(form.price_vnd),
        image_url: form.image_url,
        is_active: form.is_active,
      }
      if (productId) {
        await saveAdminProduct(productFields, productId)
      } else {
        await saveAdminProduct({
          ...productFields,
          stock_quantity: Number(form.stock_quantity),
        })
      }
      onSaved()
    } catch (cause: unknown) {
      console.error("Could not save admin product.", cause)
      setFormError(t("Could not save product."))
    } finally {
      setSaving(false)
    }
  }

  function field(key: "name" | "slug" | "brand" | "price_vnd" | "stock_quantity" | "image_url", label: string, type = "text") {
    return (
      <label key={key} className="grid gap-1.5 text-sm font-medium">
        {t(label)}
        <Input
          type={type}
          required={key === "name" || key === "slug" || key === "price_vnd" || key === "stock_quantity"}
          min={type === "number" ? 0 : undefined}
          max={key === "price_vnd" ? 2_000_000_000 : key === "stock_quantity" ? 1_000_000 : undefined}
          value={form[key]}
          onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}
        />
      </label>
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (saving) return
        if (!nextOpen) {
          setForm(emptyForm)
          setFormError("")
        }
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t(productId ? "Edit product" : "Add product")}</DialogTitle>
          <DialogDescription>
            {t(productId
              ? "Update product details. Manage quantities in inventory adjustments."
              : "Add product details and initial stock.")}
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{t("Loading product...")}</p>
        ) : (
          <form id="inventory-product-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            {field("name", "Name")}
            {field("slug", "Slug")}
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Category")}
              <select
                required
                disabled={categoriesLoading}
                value={form.category_id}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  category_id: event.target.value,
                }))}
                className="h-9 rounded-md border border-input bg-background px-3 text-foreground"
              >
                <option value="">{t("Select a category")}</option>
                {categories
                  .filter((category) =>
                    category.is_active
                    && (category.species === "ALL" || category.species === form.species)
                    || category.id === form.category_id,
                  )
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {language === "vi" ? category.name_vi : category.name_en}
                    </option>
                  ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Species")}
              <select
                value={form.species}
                onChange={(event) => {
                  const species = event.target.value
                  if (species !== "ALL" && species !== "DOG" && species !== "CAT") return
                  setForm((current) => ({
                    ...current,
                    species,
                    category_id: categories.some((category) =>
                      category.id === current.category_id
                      && (category.species === "ALL" || category.species === species),
                    ) ? current.category_id : "",
                  }))
                }}
                className="h-9 rounded-md border border-input bg-background px-3 text-foreground"
              >
                <option value="ALL">{t("All pets")}</option>
                <option value="DOG">{t("Dog")}</option>
                <option value="CAT">{t("Cat")}</option>
              </select>
            </label>
            {field("brand", "Brand")}
            {field("price_vnd", "Price (VND)", "number")}
            {!productId && field("stock_quantity", "Initial stock quantity", "number")}
            {field("image_url", "Image URL", "url")}
            <label className="flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  is_active: event.target.checked,
                }))}
              />
              {t("Active")}
            </label>
            {form.image_url && (
              <div className="flex items-center gap-3 sm:col-span-2">
                <img
                  src={form.image_url}
                  alt={form.name || t("Product image preview")}
                  className="size-20 rounded-md border border-border object-cover"
                />
                <span className="text-sm text-muted-foreground">{t("Product image preview")}</span>
              </div>
            )}
            <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">
              {t("Description")}
              <textarea
                rows={3}
                value={form.description}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))}
                className="w-full resize-y rounded-md border border-input bg-background p-3 text-sm font-normal text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">
              {t("Allergen tags (comma separated)")}
              <Input
                value={form.allergen_tags}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  allergen_tags: event.target.value,
                }))}
              />
            </label>
            {formError && <p role="alert" className="text-sm text-destructive sm:col-span-2">{formError}</p>}
          </form>
        )}
        {formError && loading && <p role="alert" className="text-sm text-destructive">{formError}</p>}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            {t("Cancel")}
          </Button>
          {!loading && (
            <Button
              type="submit"
              form="inventory-product-form"
              disabled={saving || categoriesLoading || Boolean(formError)}
            >
              {saving ? t("Saving") : t("Save")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
