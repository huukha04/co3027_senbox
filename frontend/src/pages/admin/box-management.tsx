import { useEffect, useState } from "react"
import {
  listAdminProductCategories,
  type ProductCategory,
} from "@/api/product-categories"
import {
  deleteAdminBoxGroup,
  listAdminBoxGroups,
  saveAdminBoxGroup,
  type BoxGroup,
  type BoxGroupCategoryPayload,
  type BoxGroupPayload,
  type BoxGroupSpecies,
  type BoxProductSlotKey,
} from "@/api/box-groups"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { StatusBadge } from "@/components/common/status-badge"
import { Cat, Dog, Plus, Trash2 } from "lucide-react"

const translations: PageTranslations = {
  en: {
    "Box management": "Box management",
    "Create customer-selectable box groups and organize their categories.": "Create customer-selectable box groups and organize their categories.",
    "Add group": "Add group",
    "Select a group to edit.": "Select a group to edit.",
    "Group name (English)": "Group name (English)",
    "Group name (Vietnamese)": "Group name (Vietnamese)",
    "Short description (English)": "Short description (English)",
    "Short description (Vietnamese)": "Short description (Vietnamese)",
    Species: "Species",
    Dog: "Dog",
    Cat: "Cat",
    "Display order": "Display order",
    "Available to customers": "Available to customers",
    Categories: "Categories",
    "Category {number}": "Category {number}",
    "Add category": "Add category",
    "Add a category to this group": "Add a category to this group",
    "Choose a shared category. It will be added to this group after confirmation.": "Choose a shared category. It will be added to this group after confirmation.",
    "No compatible category can be added without duplicating a product type.": "No compatible category can be added without duplicating a product type.",
    "Category added to this group. Save the group to keep the change.": "Category added to this group. Save the group to keep the change.",
    "Confirm add": "Confirm add",
    Cancel: "Cancel",
    "Shared category": "Shared category",
    "Select a category": "Select a category",
    "Dry food": "Dry food",
    "Wet food / pate": "Wet food / pate",
    "Litter & care": "Litter & care",
    "Toys & treats": "Toys & treats",
    "Essential category": "Essential category",
    Remove: "Remove",
    "Select an active shared category compatible with this pet and mapped to a product type.": "Select an active shared category compatible with this pet and mapped to a product type.",
    "Categories in a Box cannot map to the same product type.": "Categories in a Box cannot map to the same product type.",
    "Group names are required.": "Group names are required.",
    "Group descriptions are required.": "Group descriptions are required.",
    Save: "Save",
    "Saving...": "Saving...",
    "Delete group": "Delete group",
    "Delete this group? Customers will no longer be able to choose it.": "Delete this group? Customers will no longer be able to choose it.",
    "Group saved.": "Group saved.",
    "Group deleted.": "Group deleted.",
    "Could not load box groups.": "Could not load box groups.",
    "Could not load shared categories.": "Could not load shared categories.",
    "Could not save box group.": "Could not save box group.",
    "Could not delete box group.": "Could not delete box group.",
    "No groups configured yet.": "No groups configured yet.",
    "Loading box groups...": "Loading box groups...",
    "Delete a category": "Delete a category",
    "Box groups": "Box groups",
    "New group": "New group",
    Editing: "Editing",
    "{count} categories": "{count} categories",
    Active: "Active",
    Draft: "Draft",
    "General information": "General information",
    Essential: "Essential",
    Optional: "Optional",
    "Customers pick products for each category in this Box.": "Customers pick products for each category in this Box.",
  },
  vi: {
    "Box management": "Quản lý Box",
    "Create customer-selectable box groups and organize their categories.": "Tạo các nhóm Box để khách lựa chọn và sắp xếp danh mục trong từng nhóm.",
    "Add group": "Thêm nhóm",
    "Select a group to edit.": "Chọn nhóm cần chỉnh sửa.",
    "Group name (English)": "Tên nhóm (tiếng Anh)",
    "Group name (Vietnamese)": "Tên nhóm (tiếng Việt)",
    "Short description (English)": "Mô tả ngắn (tiếng Anh)",
    "Short description (Vietnamese)": "Mô tả ngắn (tiếng Việt)",
    Species: "Loài thú cưng",
    Dog: "Chó",
    Cat: "Mèo",
    "Display order": "Thứ tự hiển thị",
    "Available to customers": "Cho phép khách lựa chọn",
    Categories: "Danh mục",
    "Category {number}": "Danh mục {number}",
    "Add category": "Thêm danh mục",
    "Add a category to this group": "Thêm danh mục vào nhóm này",
    "Choose a shared category. It will be added to this group after confirmation.": "Chọn danh mục dùng chung. Danh mục chỉ được thêm vào nhóm sau khi xác nhận.",
    "No compatible category can be added without duplicating a product type.": "Không thể thêm danh mục phù hợp nào mà không bị trùng loại sản phẩm.",
    "Category added to this group. Save the group to keep the change.": "Đã thêm danh mục vào nhóm. Nhấn Lưu để lưu thay đổi.",
    "Confirm add": "Xác nhận thêm",
    Cancel: "Hủy",
    "Shared category": "Danh mục dùng chung",
    "Select a category": "Chọn danh mục",
    "Dry food": "Hạt khô",
    "Wet food / pate": "Pate / thức ăn ướt",
    "Litter & care": "Cát vệ sinh & chăm sóc",
    "Toys & treats": "Đồ chơi & bánh thưởng",
    "Essential category": "Danh mục thiết yếu",
    Remove: "Xóa",
    "Select an active shared category compatible with this pet and mapped to a product type.": "Chọn danh mục dùng chung đang hoạt động, phù hợp với loài thú cưng và đã được gán loại sản phẩm.",
    "Categories in a Box cannot map to the same product type.": "Các danh mục trong cùng nhóm Box không được trùng loại sản phẩm.",
    "Group names are required.": "Cần nhập tên nhóm.",
    "Group descriptions are required.": "Cần nhập mô tả ngắn bằng cả tiếng Việt và tiếng Anh.",
    Save: "Lưu",
    "Saving...": "Đang lưu...",
    "Delete group": "Xóa nhóm",
    "Delete this group? Customers will no longer be able to choose it.": "Xóa nhóm này? Khách hàng sẽ không còn chọn được nhóm.",
    "Group saved.": "Đã lưu nhóm.",
    "Group deleted.": "Đã xóa nhóm.",
    "Could not load box groups.": "Không thể tải các nhóm Box.",
    "Could not load shared categories.": "Không thể tải danh mục dùng chung.",
    "Could not save box group.": "Không thể lưu nhóm Box.",
    "Could not delete box group.": "Không thể xóa nhóm Box.",
    "No groups configured yet.": "Chưa có nhóm Box nào.",
    "Loading box groups...": "Đang tải nhóm Box...",
    "Delete a category": "Xóa danh mục",
    "Box groups": "Nhóm Box",
    "New group": "Nhóm mới",
    Editing: "Đang chỉnh sửa",
    "{count} categories": "{count} danh mục",
    Active: "Đang bán",
    Draft: "Bản nháp",
    "General information": "Thông tin chung",
    Essential: "Thiết yếu",
    Optional: "Tùy chọn",
    "Customers pick products for each category in this Box.": "Khách chọn sản phẩm cho từng danh mục trong Box này.",
  },
}

const slotLabels: Record<BoxProductSlotKey, string> = {
  DRY_FOOD: "Dry food",
  WET_FOOD_PATE: "Wet food / pate",
  LITTER_HYGIENE: "Litter & care",
  TOY_TREAT: "Toys & treats",
}

function toPayload(group: BoxGroup): BoxGroupPayload {
  return {
    name_en: group.name_en,
    name_vi: group.name_vi,
    description_en: group.description_en,
    description_vi: group.description_vi,
    species: group.species,
    is_active: group.is_active,
    display_order: group.display_order,
    categories: group.categories.map((category) => ({
      category_id: category.category_id,
      required: category.required,
      display_order: category.display_order,
    })),
  }
}

function initialCategory(): BoxGroupCategoryPayload {
  return {
    category_id: "",
    required: false,
    display_order: 0,
  }
}

function isValidSharedCategory(
  category: ProductCategory | undefined,
  species: BoxGroupSpecies,
): boolean {
  return Boolean(
    category
    && category.is_active
    && (category.species === "ALL" || category.species === species)
    && category.slot_keys.length > 0,
  )
}

function categoryOverlapsOtherEntry(
  categoryId: string,
  entries: BoxGroupCategoryPayload[],
  categories: ProductCategory[],
  excludedIndex?: number,
): boolean {
  const category = categories.find((item) => item.id === categoryId)
  if (!category) return false
  return entries.some((entry, index) => {
    if (index === excludedIndex) return false
    const otherCategory = categories.find((item) => item.id === entry.category_id)
    return Boolean(
      otherCategory
      && category.slot_keys.some((slot) => otherCategory.slot_keys.includes(slot)),
    )
  })
}

export default function BoxManagementPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [groups, setGroups] = useState<BoxGroup[]>([])
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [selectedGroupId, setSelectedGroupId] = useState<string>()
  const [draft, setDraft] = useState<BoxGroupPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [addCategoryDialogOpen, setAddCategoryDialogOpen] = useState(false)
  const [pendingCategoryId, setPendingCategoryId] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    let cancelled = false
    Promise.all([listAdminBoxGroups(), listAdminProductCategories()])
      .then(([result, categoryResult]) => {
        if (cancelled) return
        setGroups(result)
        setCategories(categoryResult)
        if (result[0]) {
          setSelectedGroupId(result[0].id)
          setDraft(toPayload(result[0]))
        }
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        console.error("Could not load admin box groups and shared categories.", cause)
        setError(translations[language]["Could not load box groups."])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [language])

  const addableCategories = draft
    ? categories.filter((category) =>
        category.is_active
        && (category.species === "ALL" || category.species === draft.species)
        && category.slot_keys.length > 0
        && !draft.categories.some((entry) => entry.category_id === category.id)
        && !categoryOverlapsOtherEntry(category.id, draft.categories, categories),
      )
    : []
  const hasOverlappingProductTypes = draft
    ? draft.categories.some((category, index) =>
        categoryOverlapsOtherEntry(
          category.category_id,
          draft.categories,
          categories,
          index,
        ),
      )
    : false
  const hasInvalidCategory = draft?.categories.some((category, index) =>
    !isValidSharedCategory(
      categories.find((item) => item.id === category.category_id),
      draft.species,
    )
    || categoryOverlapsOtherEntry(
      category.category_id,
      draft.categories,
      categories,
      index,
    ),
  ) ?? false
  const hasMissingName = draft
    ? !draft.name_en.trim()
      || !draft.name_vi.trim()
    : false
  const hasMissingDescription = draft
    ? !draft.description_en.trim() || !draft.description_vi.trim()
    : false
  function chooseGroup(group: BoxGroup) {
    setSelectedGroupId(group.id)
    setDraft(toPayload(group))
    setError("")
    setNotice("")
  }

  function addGroup() {
    setSelectedGroupId(undefined)
    setDraft({
      name_en: "",
      name_vi: "",
      description_en: "",
      description_vi: "",
      species: "DOG",
      is_active: true,
      display_order: groups.length + 1,
      categories: [{
        ...initialCategory(),
        category_id: categories.find((category) =>
          category.is_active
          && (category.species === "ALL" || category.species === "DOG")
          && category.slot_keys.includes("DRY_FOOD"),
        )?.id ?? "",
        required: true,
      }],
    })
    setError("")
    setNotice("")
  }

  function updateCategory(index: number, patch: Partial<BoxGroupCategoryPayload>) {
    setDraft((current) => current ? {
      ...current,
      categories: current.categories.map((category, categoryIndex) =>
        categoryIndex === index ? { ...category, ...patch } : category,
      ),
    } : current)
  }

  function openAddCategoryDialog() {
    setPendingCategoryId(addableCategories[0]?.id ?? "")
    setAddCategoryDialogOpen(true)
  }

  function confirmAddCategory() {
    const category = addableCategories.find((item) => item.id === pendingCategoryId)
    if (!category) return
    setDraft((current) => {
      if (!current || current.categories.some((entry) => entry.category_id === category.id)) {
        return current
      }
      return {
        ...current,
        categories: [
          ...current.categories,
          {
            ...initialCategory(),
            category_id: category.id,
            display_order: current.categories.length,
          },
        ],
      }
    })
    setAddCategoryDialogOpen(false)
    setError("")
    setNotice(t("Category added to this group. Save the group to keep the change."))
  }

  function removeCategory(index: number) {
    setDraft((current) => {
      if (!current || current.categories.length <= 1) return current
      const categories = current.categories.filter((_, categoryIndex) => categoryIndex !== index)
      return {
        ...current,
        categories: categories.map((category, categoryIndex) => ({
          ...category,
          display_order: categoryIndex,
        })),
      }
    })
  }

  async function saveGroup() {
    if (!draft) return
    if (hasInvalidCategory) {
      setError(t(
        hasOverlappingProductTypes
          ? "Categories in a Box cannot map to the same product type."
          : "Select an active shared category compatible with this pet and mapped to a product type.",
      ))
      return
    }
    if (hasMissingName) {
      setError(t("Group names are required."))
      return
    }
    if (hasMissingDescription) {
      setError(t("Group descriptions are required."))
      return
    }
    setSaving(true)
    setError("")
    setNotice("")
    try {
      const saved = await saveAdminBoxGroup(draft, selectedGroupId)
      setGroups((current) => {
        const existing = current.some((group) => group.id === saved.id)
        return (existing
          ? current.map((group) => group.id === saved.id ? saved : group)
          : [...current, saved]
        ).sort((left, right) => left.display_order - right.display_order)
      })
      setSelectedGroupId(saved.id)
      setDraft(toPayload(saved))
      setNotice(t("Group saved."))
    } catch (cause: unknown) {
      console.error("Could not save admin box group.", cause)
      setError(t("Could not save box group."))
    } finally {
      setSaving(false)
    }
  }

  async function deleteGroup() {
    if (!selectedGroupId) {
      setDraft(null)
      return
    }
    if (!window.confirm(t("Delete this group? Customers will no longer be able to choose it."))) return
    setSaving(true)
    setError("")
    setNotice("")
    try {
      await deleteAdminBoxGroup(selectedGroupId)
      const remaining = groups.filter((group) => group.id !== selectedGroupId)
      setGroups(remaining)
      if (remaining[0]) chooseGroup(remaining[0])
      else {
        setSelectedGroupId(undefined)
        setDraft(null)
      }
      setNotice(t("Group deleted."))
    } catch (cause: unknown) {
      console.error("Could not delete admin box group.", cause)
      setError(t("Could not delete box group."))
    } finally {
      setSaving(false)
    }
  }

  const changeSpecies = (species: BoxGroupSpecies) => {
    if (!draft) return
    const compatible = (item: ProductCategory) => item.is_active
      && (item.species === "ALL" || item.species === species)
      && item.slot_keys.length > 0
    setDraft({
      ...draft,
      species,
      categories: draft.categories.map((category) =>
        categories.some((item) => item.id === category.category_id && compatible(item))
          ? category
          : { ...category, category_id: categories.find(compatible)?.id ?? "" },
      ),
    })
  }

  const draftTitle = draft ? (language === "vi" ? draft.name_vi : draft.name_en) || draft.name_vi || draft.name_en : ""

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("Box management")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Create customer-selectable box groups and organize their categories.")}
          </p>
        </div>
        <Button type="button" className="rounded-lg" onClick={addGroup}>
          <Plus aria-hidden="true" />
          {t("Add group")}
        </Button>
      </header>

      {notice && <p role="status" className="rounded-lg bg-tint-leaf px-3 py-2 text-sm text-ink-leaf">{notice}</p>}
      {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      {loading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("Loading box groups...")}</p>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <Card className="gap-0 overflow-hidden border-border p-0 shadow-none">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="font-heading text-sm font-semibold">{t("Box groups")}</p>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{groups.length}</span>
            </div>
            <div className="max-h-[65vh] space-y-1 overflow-y-auto p-2">
              {groups.length === 0 && (
                <p className="px-2 py-3 text-sm text-muted-foreground">{t("No groups configured yet.")}</p>
              )}
              {groups.map((group) => {
                const selected = group.id === selectedGroupId
                const SpeciesIcon = group.species === "DOG" ? Dog : Cat
                return (
                  <button
                    key={group.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => chooseGroup(group)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${selected ? "bg-brand-blush ring-1 ring-primary/30" : "hover:bg-muted"}`}
                  >
                    <span className={`grid size-9 shrink-0 place-items-center rounded-full ${group.species === "DOG" ? "bg-tint-sun text-ink-sun" : "bg-tint-lilac text-ink-lilac"}`}>
                      <SpeciesIcon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-sm font-semibold ${selected ? "text-primary" : "text-foreground"}`}>
                        {(language === "vi" ? group.name_vi : group.name_en) || group.name_vi || group.name_en}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {group.species === "DOG" ? t("Dog") : t("Cat")} · {t("{count} categories", { count: group.categories.length })}
                      </span>
                    </span>
                    <StatusBadge status={group.is_active ? "active" : "draft"} className="shrink-0">
                      {group.is_active ? t("Active") : t("Draft")}
                    </StatusBadge>
                  </button>
                )
              })}
            </div>
          </Card>

          {draft && (
            <Card className="gap-0 overflow-hidden border-border p-0 shadow-none">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-brand-blush px-5 py-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                    {selectedGroupId ? t("Editing") : t("New group")}
                  </p>
                  <h2 className="truncate text-lg font-bold">{draftTitle || t("New group")}</h2>
                </div>
                <label className="flex items-center gap-2 text-sm font-medium">
                  <Switch
                    checked={draft.is_active}
                    onCheckedChange={(checked) => setDraft({ ...draft, is_active: checked })}
                  />
                  {t("Available to customers")}
                </label>
              </div>

              <div className="space-y-6 p-5">
                <section className="space-y-3">
                  <h3 className="text-sm font-semibold text-muted-foreground">{t("General information")}</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="grid gap-1.5 text-sm font-medium">
                      {t("Species")}
                      <select
                        value={draft.species}
                        onChange={(event) => changeSpecies(event.target.value === "CAT" ? "CAT" : "DOG")}
                        className="h-10 rounded-lg border border-input bg-background px-3 text-foreground"
                      >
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
                        value={draft.display_order}
                        onChange={(event) => setDraft({ ...draft, display_order: Number(event.target.value) })}
                      />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium">
                      {t("Group name (Vietnamese)")}
                      <Input
                        required
                        value={draft.name_vi}
                        onChange={(event) => setDraft({ ...draft, name_vi: event.target.value })}
                      />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium">
                      {t("Group name (English)")}
                      <Input
                        required
                        value={draft.name_en}
                        onChange={(event) => setDraft({ ...draft, name_en: event.target.value })}
                      />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium">
                      {t("Short description (Vietnamese)")}
                      <Input
                        required
                        maxLength={240}
                        value={draft.description_vi}
                        onChange={(event) => setDraft({ ...draft, description_vi: event.target.value })}
                      />
                    </label>
                    <label className="grid gap-1.5 text-sm font-medium">
                      {t("Short description (English)")}
                      <Input
                        required
                        maxLength={240}
                        value={draft.description_en}
                        onChange={(event) => setDraft({ ...draft, description_en: event.target.value })}
                      />
                    </label>
                  </div>
                </section>

                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-muted-foreground">
                        {t("Categories")} ({draft.categories.length})
                      </h3>
                      <p className="text-xs text-muted-foreground">{t("Customers pick products for each category in this Box.")}</p>
                    </div>
                    <Button type="button" size="sm" variant="outline" className="rounded-lg" onClick={openAddCategoryDialog}>
                      <Plus aria-hidden="true" />
                      {t("Add category")}
                    </Button>
                  </div>
                  {draft.categories.map((category, index) => {
                    const sharedCategory = categories.find((item) => item.id === category.category_id)
                    const categoryOverlaps = categoryOverlapsOtherEntry(
                      category.category_id,
                      draft.categories,
                      categories,
                      index,
                    )
                    const categoryInvalid = !isValidSharedCategory(sharedCategory, draft.species)
                      || categoryOverlaps
                    const categoryName = sharedCategory
                      ? language === "vi" ? sharedCategory.name_vi : sharedCategory.name_en
                      : t("Select a category")
                    const accent = categoryInvalid
                      ? "border-l-destructive"
                      : category.required ? "border-l-primary" : "border-l-ink-sky"
                    return (
                      <div
                        key={`${selectedGroupId ?? "new"}-${index}`}
                        className={`space-y-3 rounded-xl border border-l-4 p-4 ${categoryInvalid ? "border-destructive/50" : "border-border"} ${accent}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-medium text-muted-foreground">
                                {t("Category {number}", { number: index + 1 })}
                              </span>
                              <StatusBadge tone={category.required ? "brand" : "neutral"}>
                                {category.required ? t("Essential") : t("Optional")}
                              </StatusBadge>
                            </div>
                            <p className="mt-1 truncate font-semibold">{categoryName}</p>
                          </div>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            className="rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            disabled={draft.categories.length <= 1}
                            aria-label={t("Delete a category")}
                            title={t("Remove")}
                            onClick={() => removeCategory(index)}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                        {sharedCategory && sharedCategory.slot_keys.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {sharedCategory.slot_keys.map((key) => (
                              <span key={key} className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                                {t(slotLabels[key])}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                          <select
                            required
                            value={category.category_id}
                            aria-label={`${t("Category {number}", { number: index + 1 })}: ${t("Shared category")}`}
                            aria-invalid={categoryInvalid}
                            aria-describedby={categoryInvalid ? `box-category-error-${index}` : undefined}
                            onChange={(event) => updateCategory(index, { category_id: event.target.value })}
                            className="h-9 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                          >
                            <option value="">{t("Select a category")}</option>
                            {categories.filter((item) => {
                              const compatible = item.is_active
                                && (item.species === "ALL" || item.species === draft.species)
                                && item.slot_keys.length > 0
                              const overlaps = categoryOverlapsOtherEntry(item.id, draft.categories, categories, index)
                              return item.id === category.category_id || (compatible && !overlaps)
                            }).map((item) => (
                              <option key={item.id} value={item.id}>
                                {language === "vi" ? item.name_vi : item.name_en}
                              </option>
                            ))}
                          </select>
                          <label className="flex items-center gap-2 whitespace-nowrap text-sm font-medium">
                            <Switch
                              size="sm"
                              checked={category.required}
                              onCheckedChange={(checked) => updateCategory(index, { required: checked })}
                            />
                            {t("Essential category")}
                          </label>
                        </div>
                        {categoryInvalid && (
                          <p id={`box-category-error-${index}`} role="alert" className="text-xs text-destructive">
                            {t(
                              categoryOverlaps
                                ? "Categories in a Box cannot map to the same product type."
                                : "Select an active shared category compatible with this pet and mapped to a product type.",
                            )}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </section>
              </div>

              <div className="space-y-3 border-t border-border bg-muted/30 px-5 py-4">
                {hasInvalidCategory && (
                  <p className="text-sm text-destructive">{t("Select an active shared category compatible with this pet and mapped to a product type.")}</p>
                )}
                {hasMissingName && <p className="text-sm text-destructive">{t("Group names are required.")}</p>}
                {hasMissingDescription && <p className="text-sm text-destructive">{t("Group descriptions are required.")}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {selectedGroupId ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="rounded-lg text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={saving}
                      onClick={() => void deleteGroup()}
                    >
                      <Trash2 aria-hidden="true" />
                      {t("Delete group")}
                    </Button>
                  ) : <span />}
                  <Button
                    type="button"
                    className="rounded-lg"
                    disabled={saving || hasInvalidCategory || hasMissingName || hasMissingDescription}
                    onClick={() => void saveGroup()}
                  >
                    {saving ? t("Saving...") : t("Save")}
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}
      <Dialog open={addCategoryDialogOpen} onOpenChange={setAddCategoryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Add a category to this group")}</DialogTitle>
            <DialogDescription>
              {t("Choose a shared category. It will be added to this group after confirmation.")}
            </DialogDescription>
          </DialogHeader>
          {addableCategories.length > 0 ? (
            <div className="grid gap-4">
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Shared category")}
                <select
                  autoFocus
                  value={pendingCategoryId}
                  onChange={(event) => setPendingCategoryId(event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-foreground"
                >
                  {addableCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {language === "vi" ? category.name_vi : category.name_en}
                      {" · "}
                      {category.slot_keys.map((key) => t(slotLabels[key])).join(", ")}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("No compatible category can be added without duplicating a product type.")}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddCategoryDialogOpen(false)}
            >
              {t("Cancel")}
            </Button>
            <Button
              type="button"
              disabled={!pendingCategoryId || addableCategories.length === 0}
              onClick={confirmAddCategory}
            >
              {t("Confirm add")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
