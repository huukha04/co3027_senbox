import { useEffect, useState, type FormEvent } from "react"
import {
  adjustAdminInventory,
  getAdminInventory,
  getAdminInventoryMovements,
  getInventoryErrorMessage,
  type InventoryItem,
  type InventoryMovement,
  type InventorySummary,
} from "@/api/inventory"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { SortableHead, type SortState } from "@/components/common/sortable-head"
import type { InventorySortKey } from "@/api/inventory"
import { StatusBadge } from "@/components/common/status-badge"
import { ServerPagination } from "@/components/common/server-pagination"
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
    Inventory: "Inventory",
    "Inventory management": "Inventory management",
    "Track on-hand, reserved, and available stock. Adjustments are recorded with an audit history.": "Track on-hand, reserved, and available stock. Adjustments are recorded with an audit history.",
    "Search products": "Search products",
    Search: "Search",
    "Stock status": "Stock status",
    "All stock": "All stock",
    "Low stock": "Low stock",
    "Out of stock": "Out of stock",
    "Low-stock threshold": "Low-stock threshold",
    "Total products": "Total products",
    "Units on hand": "Units on hand",
    Reserved: "Reserved",
    Available: "Available",
    "Low stock products": "Low stock products",
    "Out of stock products": "Out of stock products",
    Product: "Product",
    Category: "Category",
    "On hand": "On hand",
    Status: "Status",
    Actions: "Actions",
    Adjust: "Adjust",
    History: "History",
    "Loading inventory...": "Loading inventory...",
    "No products found.": "No products found.",
    "Could not load inventory.": "Could not load inventory.",
    Retry: "Retry",
    "Adjust stock": "Adjust stock",
    "Adjust stock for {name}": "Adjust stock for {name}",
    "Current on-hand quantity": "Current on-hand quantity",
    "Quantity adjustment": "Quantity adjustment",
    "Use a positive number to receive stock or a negative number to remove it.": "Use a positive number to receive stock or a negative number to remove it.",
    Reason: "Reason",
    "Reason required for audit history": "Reason required for audit history",
    "Enter a reason with at least 3 characters.": "Enter a reason with at least 3 characters.",
    "Stock adjustment cannot be zero.": "Stock adjustment cannot be zero.",
    "Stock cannot be reduced below the quantity reserved for orders.": "Stock cannot be reduced below the quantity reserved for orders.",
    "Stock cannot exceed 1,000,000 units.": "Stock cannot exceed 1,000,000 units.",
    "Could not adjust stock.": "Could not adjust stock.",
    "Save adjustment": "Save adjustment",
    "Saving...": "Saving...",
    Cancel: "Cancel",
    "Stock updated.": "Stock updated.",
    "Stock movement history": "Stock movement history",
    "No stock adjustments recorded.": "No stock adjustments recorded.",
    "Loading history...": "Loading history...",
    "Could not load stock history.": "Could not load stock history.",
    Date: "Date",
    Change: "Change",
    Before: "Before",
    After: "After",
    Admin: "Admin",
    System: "System",
  },
  vi: {
    Inventory: "Kho hàng",
    "Inventory management": "Quản lý kho hàng",
    "Track on-hand, reserved, and available stock. Adjustments are recorded with an audit history.": "Theo dõi tồn hiện có, số lượng đã giữ và số lượng khả dụng. Mọi lần điều chỉnh đều được lưu lịch sử.",
    "Search products": "Tìm sản phẩm",
    Search: "Tìm",
    "Stock status": "Tình trạng tồn",
    "All stock": "Tất cả",
    "Low stock": "Sắp hết",
    "Out of stock": "Hết hàng",
    "Low-stock threshold": "Ngưỡng sắp hết",
    "Total products": "Tổng sản phẩm",
    "Units on hand": "Tồn hiện có",
    Reserved: "Đã giữ",
    Available: "Khả dụng",
    "Low stock products": "Sắp hết hàng",
    "Out of stock products": "Hết hàng",
    Product: "Sản phẩm",
    Category: "Danh mục",
    "On hand": "Tồn hiện có",
    Status: "Tình trạng",
    Actions: "Thao tác",
    Adjust: "Điều chỉnh",
    History: "Lịch sử",
    "Loading inventory...": "Đang tải kho hàng...",
    "No products found.": "Không tìm thấy sản phẩm.",
    "Could not load inventory.": "Không thể tải dữ liệu kho hàng.",
    Retry: "Thử lại",
    "Adjust stock": "Điều chỉnh tồn kho",
    "Adjust stock for {name}": "Điều chỉnh tồn kho: {name}",
    "Current on-hand quantity": "Tồn hiện có",
    "Quantity adjustment": "Số lượng thay đổi",
    "Use a positive number to receive stock or a negative number to remove it.": "Nhập số dương để tăng tồn hoặc số âm để giảm tồn.",
    Reason: "Lý do",
    "Reason required for audit history": "Lý do (bắt buộc để lưu lịch sử)",
    "Enter a reason with at least 3 characters.": "Nhập lý do tối thiểu 3 ký tự.",
    "Stock adjustment cannot be zero.": "Số lượng điều chỉnh không được bằng 0.",
    "Stock cannot be reduced below the quantity reserved for orders.": "Không thể giảm tồn thấp hơn số lượng đang được giữ cho đơn hàng.",
    "Stock cannot exceed 1,000,000 units.": "Tồn kho không được vượt quá 1.000.000 sản phẩm.",
    "Could not adjust stock.": "Không thể điều chỉnh tồn kho.",
    "Save adjustment": "Lưu điều chỉnh",
    "Saving...": "Đang lưu...",
    Cancel: "Hủy",
    "Stock updated.": "Đã cập nhật tồn kho.",
    "Stock movement history": "Lịch sử biến động kho",
    "No stock adjustments recorded.": "Chưa có lịch sử điều chỉnh tồn kho.",
    "Loading history...": "Đang tải lịch sử...",
    "Could not load stock history.": "Không thể tải lịch sử tồn kho.",
    Date: "Ngày",
    Change: "Thay đổi",
    Before: "Trước",
    After: "Sau",
    Admin: "Quản trị viên",
    System: "Hệ thống",
  },
}

const PAGE_SIZE = 20
const DEFAULT_LOW_STOCK_THRESHOLD = 10
type StockFilter = "all" | "low" | "out"
function formatQuantity(value: number, language: string) {
  return value.toLocaleString(language === "vi" ? "vi-VN" : "en-US")
}

function formatDate(value: string, language: string) {
  return new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))
}

function SummaryCard({ label, value, language, tone = "neutral" }: {
  label: string
  value: number
  language: string
  tone?: "neutral" | "warning" | "danger"
}) {
  const toneClasses = {
    neutral: {
      card: "border-border",
      value: "",
    },
    warning: {
      card: "border-ink-sun/30 bg-tint-sun ",
      value: "text-ink-sun ",
    },
    danger: {
      card: "border-destructive/30 bg-destructive/10 ",
      value: "text-destructive ",
    },
  }[tone]

  return (
    <Card className={`gap-1 rounded-xl p-4 shadow-none ${toneClasses.card}`}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-2xl font-bold ${toneClasses.value}`}>
        {formatQuantity(value, language)}
      </p>
    </Card>
  )
}

export default function InventoryPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [items, setItems] = useState<InventoryItem[]>([])
  const [summary, setSummary] = useState<InventorySummary | null>(null)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState<SortState<InventorySortKey>>({ by: "name", dir: "asc" })
  const [queryInput, setQueryInput] = useState("")
  const [query, setQuery] = useState("")
  const [filterInput, setFilterInput] = useState<StockFilter>("all")
  const [stockFilter, setStockFilter] = useState<StockFilter>("all")
  const [thresholdInput, setThresholdInput] = useState(String(DEFAULT_LOW_STOCK_THRESHOLD))
  const [threshold, setThreshold] = useState(DEFAULT_LOW_STOCK_THRESHOLD)
  const [refresh, setRefresh] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const [adjustingItem, setAdjustingItem] = useState<InventoryItem | null>(null)
  const [quantityDelta, setQuantityDelta] = useState("")
  const [reason, setReason] = useState("")
  const [adjustmentError, setAdjustmentError] = useState("")
  const [savingAdjustment, setSavingAdjustment] = useState(false)

  const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null)
  const [history, setHistory] = useState<InventoryMovement[]>([])
  const [historyTotal, setHistoryTotal] = useState(0)
  const [historyPage, setHistoryPage] = useState(0)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState("")

  useEffect(() => {
    let cancelled = false
    getAdminInventory({
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
      q: query,
      stock_filter: stockFilter,
      low_stock_threshold: threshold,
      sort_by: sort.by,
      sort_dir: sort.dir,
    })
      .then((result) => {
        if (!cancelled) {
          setItems(result.items)
          setTotal(result.total)
          setSummary(result.summary)
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          console.error("Could not load inventory.", cause)
          setError(getInventoryErrorMessage(cause, translations[language]["Could not load inventory."]))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [language, page, query, refresh, sort, stockFilter, threshold])

  function changeSort(next: SortState<InventorySortKey>) {
    setLoading(true)
    setPage(0)
    setSort(next)
  }

  useEffect(() => {
    if (!historyItem) return
    let cancelled = false
    getAdminInventoryMovements(historyItem.id, PAGE_SIZE, historyPage * PAGE_SIZE)
      .then((result) => {
        if (!cancelled) {
          setHistory(result.items)
          setHistoryTotal(result.total)
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          console.error("Could not load inventory movement history.", cause)
          setHistoryError(
            getInventoryErrorMessage(cause, translations[language]["Could not load stock history."]),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [historyItem, historyPage, language])

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextThreshold = Number(thresholdInput)
    if (!Number.isInteger(nextThreshold) || nextThreshold < 0 || nextThreshold > 1_000_000) {
      return
    }
    setError("")
    setNotice("")
    setLoading(true)
    setPage(0)
    setQuery(queryInput.trim())
    setStockFilter(filterInput)
    setThreshold(nextThreshold)
    setRefresh((current) => current + 1)
  }

  function openAdjustment(item: InventoryItem) {
    setAdjustingItem(item)
    setQuantityDelta("")
    setReason("")
    setAdjustmentError("")
  }

  async function submitAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!adjustingItem) return

    const delta = Number(quantityDelta)
    if (!Number.isInteger(delta) || delta === 0) {
      setAdjustmentError(t("Stock adjustment cannot be zero."))
      return
    }
    if (adjustingItem.stock_quantity + delta < adjustingItem.reserved_quantity) {
      setAdjustmentError(t("Stock cannot be reduced below the quantity reserved for orders."))
      return
    }
    if (adjustingItem.stock_quantity + delta > 1_000_000) {
      setAdjustmentError(t("Stock cannot exceed 1,000,000 units."))
      return
    }
    if (reason.trim().length < 3) {
      setAdjustmentError(t("Enter a reason with at least 3 characters."))
      return
    }

    setSavingAdjustment(true)
    setAdjustmentError("")
    try {
      await adjustAdminInventory(adjustingItem.id, {
        quantity_delta: delta,
        reason: reason.trim(),
      })
      setAdjustingItem(null)
      setNotice(t("Stock updated."))
      setLoading(true)
      setPage(0)
      setRefresh((current) => current + 1)
    } catch (cause: unknown) {
      console.error("Could not adjust inventory.", cause)
      const message = getInventoryErrorMessage(
        cause,
        translations[language]["Could not adjust stock."],
      )
      if (message === "Stock cannot exceed 1,000,000 units.") {
        setAdjustmentError(t("Stock cannot exceed 1,000,000 units."))
      } else if (message === "Stock cannot be reduced below the quantity already reserved for orders") {
        setAdjustmentError(t("Stock cannot be reduced below the quantity reserved for orders."))
      } else {
        setAdjustmentError(message)
      }
    } finally {
      setSavingAdjustment(false)
    }
  }

  function openHistory(item: InventoryItem) {
    setHistoryItem(item)
    setHistory([])
    setHistoryTotal(0)
    setHistoryPage(0)
    setHistoryError("")
    setHistoryLoading(true)
  }

  const summaryCards = summary ? [
    { label: t("Total products"), value: summary.total_products },
    { label: t("Units on hand"), value: summary.total_on_hand },
    { label: t("Reserved"), value: summary.total_reserved },
    { label: t("Available"), value: summary.total_available },
    { label: t("Low stock products"), value: summary.low_stock_products, tone: "warning" as const },
    { label: t("Out of stock products"), value: summary.out_of_stock_products, tone: "danger" as const },
  ] : []

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">{t("Inventory management")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Track on-hand, reserved, and available stock. Adjustments are recorded with an audit history.")}
        </p>
      </header>

      {summary && (
        <section aria-label={t("Inventory")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {summaryCards.map((card) => (
            <SummaryCard key={card.label} language={language} {...card} />
          ))}
        </section>
      )}

      <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4">
        <label className="grid min-w-48 flex-1 gap-1.5 text-sm font-medium">
          {t("Search products")}
          <Input
            type="search"
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
          />
        </label>
        <label className="grid min-w-40 gap-1.5 text-sm font-medium">
          {t("Stock status")}
          <select
            value={filterInput}
            onChange={(event) => {
              const value = event.target.value
              if (value === "all" || value === "low" || value === "out") setFilterInput(value)
            }}
            className="h-9 rounded-md border border-input bg-background px-3 text-foreground"
          >
            <option value="all">{t("All stock")}</option>
            <option value="low">{t("Low stock")}</option>
            <option value="out">{t("Out of stock")}</option>
          </select>
        </label>
        <label className="grid w-36 gap-1.5 text-sm font-medium">
          {t("Low-stock threshold")}
          <Input
            type="number"
            min={0}
            max={1_000_000}
            step={1}
            required
            value={thresholdInput}
            onChange={(event) => setThresholdInput(event.target.value)}
          />
        </label>
        <Button
          type="submit"
          className="bg-ink-sky text-background hover:bg-ink-sky "
        >
          {t("Search")}
        </Button>
      </form>

      {notice && <p role="status" className="text-sm text-ink-leaf">{notice}</p>}
      {error && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <p role="alert">{error}</p>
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

      <Card className="gap-0 overflow-x-auto rounded-xl border-border p-0 shadow-none">
        {loading ? (
          <p className="p-5 text-sm text-muted-foreground">{t("Loading inventory...")}</p>
        ) : error ? null : (
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent">
                <SortableHead label={t("Product")} sortKey="name" sort={sort} onSort={changeSort} />
                <SortableHead label={t("Category")} sortKey="category" sort={sort} onSort={changeSort} />
                <SortableHead label={t("On hand")} sortKey="on_hand" sort={sort} onSort={changeSort} align="right" firstDir="desc" />
                <SortableHead label={t("Reserved")} sortKey="reserved" sort={sort} onSort={changeSort} align="right" firstDir="desc" />
                <SortableHead label={t("Available")} sortKey="available" sort={sort} onSort={changeSort} align="right" />
                <TableHead>{t("Status")}</TableHead>
                <TableHead>{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const status = item.available_quantity === 0
                  ? "Out of stock"
                  : item.is_low_stock
                    ? "Low stock"
                    : "Available"
                return (
                  <TableRow key={item.id}>
                    <TableCell className="min-w-[18rem] max-w-[30rem] whitespace-normal">
                      <div className="flex min-w-0 items-center gap-3">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt=""
                            loading="lazy"
                            className="size-11 rounded-md border border-border object-cover"
                          />
                        ) : (
                          <span className="size-11 rounded-md border border-border bg-muted" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="whitespace-normal break-words font-semibold">{item.name}</p>
                          <p className="truncate text-xs text-muted-foreground" title={item.slug}>{item.slug}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-40 whitespace-normal break-words text-muted-foreground">{item.category || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatQuantity(item.stock_quantity, language)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatQuantity(item.reserved_quantity, language)}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{formatQuantity(item.available_quantity, language)}</TableCell>
                    <TableCell>
                      <StatusBadge status={status === "Out of stock" ? "out_of_stock" : status === "Low stock" ? "low_stock" : "in_stock"}>
                        {t(status)}
                      </StatusBadge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="border-ink-sky/30 bg-tint-sky text-ink-sky hover:bg-tint-sky hover:text-ink-sky "
                          onClick={() => openAdjustment(item)}
                        >
                          {t("Adjust")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-ink-lilac hover:bg-tint-lilac hover:text-ink-lilac "
                          onClick={() => openHistory(item)}
                        >
                          {t("History")}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
              {items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                    {t("No products found.")}
                  </TableCell>
                </TableRow>
              )}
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
            setError("")
            setLoading(true)
            setPage(nextPage)
          }}
        />
      )}

      <Dialog
        open={adjustingItem !== null}
        onOpenChange={(open) => {
          if (!open && !savingAdjustment) setAdjustingItem(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Adjust stock")}</DialogTitle>
            <DialogDescription>
              {adjustingItem ? t("Adjust stock for {name}", { name: adjustingItem.name }) : ""}
            </DialogDescription>
          </DialogHeader>
          {adjustingItem && (
            <form id="inventory-adjustment-form" onSubmit={submitAdjustment} className="grid gap-4">
              <div className="grid grid-cols-3 gap-3 rounded-lg bg-muted/50 p-3 text-sm">
                <div><p className="text-xs text-muted-foreground">{t("On hand")}</p><p className="font-semibold">{formatQuantity(adjustingItem.stock_quantity, language)}</p></div>
                <div><p className="text-xs text-muted-foreground">{t("Reserved")}</p><p className="font-semibold">{formatQuantity(adjustingItem.reserved_quantity, language)}</p></div>
                <div><p className="text-xs text-muted-foreground">{t("Available")}</p><p className="font-semibold">{formatQuantity(adjustingItem.available_quantity, language)}</p></div>
              </div>
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Quantity adjustment")}
                <Input
                  type="number"
                  step={1}
                  required
                  value={quantityDelta}
                  onChange={(event) => setQuantityDelta(event.target.value)}
                />
                <span className="text-xs font-normal text-muted-foreground">
                  {t("Use a positive number to receive stock or a negative number to remove it.")}
                </span>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Reason required for audit history")}
                <textarea
                  required
                  minLength={3}
                  maxLength={500}
                  rows={3}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  className="w-full resize-y rounded-md border border-input bg-background p-3 text-sm font-normal text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </label>
              {adjustmentError && <p role="alert" className="text-sm text-destructive">{adjustmentError}</p>}
            </form>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={savingAdjustment}
              onClick={() => setAdjustingItem(null)}
            >
              {t("Cancel")}
            </Button>
            <Button type="submit" form="inventory-adjustment-form" disabled={savingAdjustment}>
              {savingAdjustment ? t("Saving...") : t("Save adjustment")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={historyItem !== null}
        onOpenChange={(open) => {
          if (!open) setHistoryItem(null)
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{t("Stock movement history")}</DialogTitle>
            <DialogDescription>{historyItem?.name}</DialogDescription>
          </DialogHeader>
          {historyError ? (
            <p role="alert" className="text-sm text-destructive">{historyError}</p>
          ) : historyLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("Loading history...")}</p>
          ) : history.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("No stock adjustments recorded.")}</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Date")}</TableHead>
                    <TableHead>{t("Change")}</TableHead>
                    <TableHead>{t("Before")}</TableHead>
                    <TableHead>{t("After")}</TableHead>
                    <TableHead>{t("Reason")}</TableHead>
                    <TableHead>{t("Admin")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((movement: InventoryMovement) => (
                    <TableRow key={movement.id}>
                      <TableCell className="whitespace-nowrap">{formatDate(movement.created_at, language)}</TableCell>
                      <TableCell className={`font-semibold tabular-nums ${movement.quantity_delta > 0 ? "text-ink-leaf" : "text-destructive"}`}>
                        {movement.quantity_delta > 0 ? "+" : ""}{formatQuantity(movement.quantity_delta, language)}
                      </TableCell>
                      <TableCell>{formatQuantity(movement.quantity_before, language)}</TableCell>
                      <TableCell>{formatQuantity(movement.quantity_after, language)}</TableCell>
                      <TableCell className="max-w-56 whitespace-normal">{movement.reason}</TableCell>
                      <TableCell>{movement.admin_username ?? t("System")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {!historyLoading && !historyError && (
            <ServerPagination
              page={historyPage}
              pageSize={PAGE_SIZE}
              total={historyTotal}
              onPageChange={(nextPage) => {
                setHistoryError("")
                setHistoryLoading(true)
                setHistoryPage(nextPage)
              }}
            />
          )}
        </DialogContent>
      </Dialog>

    </div>
  )
}
