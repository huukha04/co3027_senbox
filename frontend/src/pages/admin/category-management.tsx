import { useEffect, useState, type FormEvent } from "react"
import {
  deleteAdminProductCategory,
  listAdminProductCategories,
  saveAdminProductCategory,
  type ProductCategory,
  type ProductCategoryPayload,
  type ProductCategorySlotKey,
} from "@/api/product-categories"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const translations: PageTranslations = {
  en: {
    "Category management": "Category management",
    "Manage shared categories for products and Box groups.": "Manage shared categories for products and Box groups.",
    "Add category": "Add category",
    "Select a category or create a new one.": "Select a category or create a new one.",
    "Name (English)": "Name (English)",
    "Name (Vietnamese)": "Name (Vietnamese)",
    Species: "Species",
    "All pets": "All pets",
    Dog: "Dog",
    Cat: "Cat",
    "Product mappings": "Product mappings",
    "Dry food": "Dry food",
    "Wet food / pate": "Wet food / pate",
    "Litter & hygiene": "Litter & hygiene",
    "Toys & treats": "Toys & treats",
    "Display order": "Display order",
    Active: "Active",
    Inactive: "Inactive",
    Save: "Save",
    "Saving...": "Saving...",
    Cancel: "Cancel",
    Remove: "Delete category",
    "Delete this category? It cannot be deleted while products or Box groups use it.": "Delete this category? It cannot be deleted while products or Box groups use it.",
    "Category saved.": "Category saved.",
    "Category deleted.": "Category deleted.",
    "Could not load categories.": "Could not load categories.",
    "Could not save category.": "Could not save category.",
    "Could not delete category. It may still be used by a product or Box group.": "Could not delete category. It may still be used by a product or Box group.",
    "No categories configured.": "No categories configured.",
    "Loading categories...": "Loading categories...",
  },
  vi: {
    "Category management": "Quản lý danh mục",
    "Manage shared categories for products and Box groups.": "Quản lý danh mục dùng chung cho sản phẩm và nhóm Box.",
    "Add category": "Thêm danh mục",
    "Select a category or create a new one.": "Chọn danh mục để sửa hoặc tạo mới.",
    "Name (English)": "Tên (tiếng Anh)",
    "Name (Vietnamese)": "Tên (tiếng Việt)",
    Species: "Loài thú cưng",
    "All pets": "Tất cả thú cưng",
    Dog: "Chó",
    Cat: "Mèo",
    "Product mappings": "Loại sản phẩm gợi ý",
    "Dry food": "Hạt khô",
    "Wet food / pate": "Pate / thức ăn ướt",
    "Litter & hygiene": "Cát vệ sinh & chăm sóc",
    "Toys & treats": "Đồ chơi & bánh thưởng",
    "Display order": "Thứ tự hiển thị",
    Active: "Đang hoạt động",
    Inactive: "Ngừng hoạt động",
    Save: "Lưu",
    "Saving...": "Đang lưu...",
    Cancel: "Hủy",
    Remove: "Xóa danh mục",
    "Delete this category? It cannot be deleted while products or Box groups use it.": "Xóa danh mục này? Không thể xóa khi sản phẩm hoặc nhóm Box đang sử dụng.",
    "Category saved.": "Đã lưu danh mục.",
    "Category deleted.": "Đã xóa danh mục.",
    "Could not load categories.": "Không thể tải danh mục.",
    "Could not save category.": "Không thể lưu danh mục.",
    "Could not delete category. It may still be used by a product or Box group.": "Không thể xóa danh mục. Có thể sản phẩm hoặc nhóm Box vẫn đang sử dụng.",
    "No categories configured.": "Chưa có danh mục nào.",
    "Loading categories...": "Đang tải danh mục...",
  },
}

const mappings: { key: ProductCategorySlotKey; label: string }[] = [
  { key: "DRY_FOOD", label: "Dry food" },
  { key: "WET_FOOD_PATE", label: "Wet food / pate" },
  { key: "LITTER_HYGIENE", label: "Litter & hygiene" },
  { key: "TOY_TREAT", label: "Toys & treats" },
]

const blankForm: ProductCategoryPayload = {
  name_en: "",
  name_vi: "",
  species: "ALL",
  slot_keys: [],
  is_active: true,
  display_order: 0,
}

function categoryForm(category: ProductCategory): ProductCategoryPayload {
  return {
    name_en: category.name_en,
    name_vi: category.name_vi,
    species: category.species,
    slot_keys: [...category.slot_keys],
    is_active: category.is_active,
    display_order: category.display_order,
  }
}

export default function CategoryManagementPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [selectedId, setSelectedId] = useState<string>()
  const [form, setForm] = useState<ProductCategoryPayload>(blankForm)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    let cancelled = false
    listAdminProductCategories()
      .then((result) => {
        if (cancelled) return
        setCategories(result)
        if (result[0]) {
          setSelectedId(result[0].id)
          setForm(categoryForm(result[0]))
        }
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        console.error("Could not load shared product categories.", cause)
        setError(translations[language]["Could not load categories."])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [language])

  function chooseCategory(category: ProductCategory) {
    setSelectedId(category.id)
    setForm(categoryForm(category))
    setError("")
    setNotice("")
  }

  function addCategory() {
    setSelectedId(undefined)
    setForm({ ...blankForm, display_order: categories.length + 1 })
    setError("")
    setNotice("")
  }

  function toggleMapping(key: ProductCategorySlotKey, enabled: boolean) {
    setForm((current) => ({
      ...current,
      slot_keys: enabled
        ? [...new Set([...current.slot_keys, key])]
        : current.slot_keys.filter((item) => item !== key),
    }))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError("")
    setNotice("")
    try {
      const saved = await saveAdminProductCategory(form, selectedId)
      setCategories((current) => {
        const exists = current.some((category) => category.id === saved.id)
        return (exists
          ? current.map((category) => category.id === saved.id ? saved : category)
          : [...current, saved]
        ).sort((left, right) =>
          left.display_order - right.display_order
          || left.name_vi.localeCompare(right.name_vi),
        )
      })
      setSelectedId(saved.id)
      setForm(categoryForm(saved))
      setNotice(t("Category saved."))
    } catch (cause: unknown) {
      console.error("Could not save shared product category.", cause)
      setError(t("Could not save category."))
    } finally {
      setSaving(false)
    }
  }

  async function removeCategory() {
    if (!selectedId) return
    if (!window.confirm(t("Delete this category? It cannot be deleted while products or Box groups use it."))) return
    setSaving(true)
    setError("")
    setNotice("")
    try {
      await deleteAdminProductCategory(selectedId)
      const remaining = categories.filter((category) => category.id !== selectedId)
      setCategories(remaining)
      if (remaining[0]) chooseCategory(remaining[0])
      else {
        setSelectedId(undefined)
        setForm(blankForm)
      }
      setNotice(t("Category deleted."))
    } catch (cause: unknown) {
      console.error("Could not delete shared product category.", cause)
      setError(t("Could not delete category. It may still be used by a product or Box group."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("Category management")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Manage shared categories for products and Box groups.")}
          </p>
        </div>
        <Button type="button" onClick={addCategory}>{t("Add category")}</Button>
      </header>

      {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("Loading categories...")}</p>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <Card className="overflow-hidden border-border p-0 shadow-none">
            <p className="border-b border-border bg-muted/30 px-4 py-3 text-sm font-semibold">
              {t("Select a category or create a new one.")}
            </p>
            <div className="max-h-[60vh] space-y-1 overflow-y-auto p-2">
              {categories.length === 0 && (
                <p className="px-2 py-3 text-sm text-muted-foreground">{t("No categories configured.")}</p>
              )}
              {categories.map((category) => {
                const selected = category.id === selectedId
                return (
                  <Button
                    key={category.id}
                    type="button"
                    variant="ghost"
                    aria-pressed={selected}
                    className={selected
                      ? "h-auto min-h-10 w-full justify-start rounded-lg border-l-2 border-sky-600 bg-sky-50 px-3 py-2 text-left text-sky-900 hover:bg-sky-100 hover:text-sky-950 dark:border-sky-400 dark:bg-sky-950/50 dark:text-sky-100 dark:hover:bg-sky-950"
                      : "h-auto min-h-10 w-full justify-start rounded-lg border-l-2 border-transparent px-3 py-2 text-left text-foreground/80 hover:bg-muted hover:text-foreground"}
                    onClick={() => chooseCategory(category)}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {language === "vi" ? category.name_vi : category.name_en}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {category.species === "ALL"
                        ? t("All pets")
                        : category.species === "DOG"
                          ? t("Dog")
                          : t("Cat")}
                      {!category.is_active && ` · ${t("Inactive")}`}
                    </span>
                  </Button>
                )
              })}
            </div>
          </Card>

          <Card className="border-border p-5 shadow-none">
            <form onSubmit={submit} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-medium">
                  {t("Name (Vietnamese)")}
                  <Input
                    required
                    maxLength={120}
                    value={form.name_vi}
                    onChange={(event) => setForm({ ...form, name_vi: event.target.value })}
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  {t("Name (English)")}
                  <Input
                    required
                    maxLength={120}
                    value={form.name_en}
                    onChange={(event) => setForm({ ...form, name_en: event.target.value })}
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  {t("Species")}
                  <select
                    value={form.species}
                    onChange={(event) => {
                      const species = event.target.value
                      if (species !== "ALL" && species !== "DOG" && species !== "CAT") return
                      setForm({ ...form, species })
                    }}
                    className="h-10 rounded-md border border-input bg-background px-3 text-foreground"
                  >
                    <option value="ALL">{t("All pets")}</option>
                    <option value="DOG">{t("Dog")}</option>
                    <option value="CAT">{t("Cat")}</option>
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  {t("Display order")}
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    value={form.display_order}
                    onChange={(event) => setForm({ ...form, display_order: Number(event.target.value) })}
                  />
                </label>
              </div>

              <fieldset className="grid gap-2">
                <legend className="mb-1 text-sm font-medium">{t("Product mappings")}</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {mappings.map(({ key, label }) => (
                    <label key={key} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={form.slot_keys.includes(key)}
                        onChange={(event) => toggleMapping(key, event.target.checked)}
                      />
                      {t(label)}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(event) => setForm({ ...form, is_active: event.target.checked })}
                />
                {t("Active")}
              </label>

              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={saving}>
                  {saving ? t("Saving...") : t("Save")}
                </Button>
                {selectedId && (
                  <Button type="button" variant="destructive" disabled={saving} onClick={() => void removeCategory()}>
                    {t("Remove")}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => {
                    const selected = categories.find((category) => category.id === selectedId)
                    if (selected) chooseCategory(selected)
                    else addCategory()
                  }}
                >
                  {t("Cancel")}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  )
}
