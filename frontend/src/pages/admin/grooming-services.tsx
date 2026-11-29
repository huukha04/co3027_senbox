import { useEffect, useState, type SubmitEvent } from "react"
import { Plus } from "lucide-react"
import {
  createAdminGroomingService,
  getAdminGroomingServices,
  getGroomingServiceErrorMessage,
  updateAdminGroomingService,
  type GroomingService,
  type GroomingServicePayload,
} from "@/api/grooming-services"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"
import { Badge } from "@/components/ui/badge"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const translations: PageTranslations = {
  en: {
    "Admin / Grooming": "Admin / Grooming",
    "Service management": "Service management",
    "Manage grooming services and prices.": "Manage grooming services and prices.",
    "Add service": "Add service",
    Order: "Order",
    Service: "Service",
    Duration: "Duration",
    minutes: "minutes",
    Price: "Price",
    Branches: "Branches",
    Status: "Status",
    Active: "Active",
    Draft: "Draft",
    Edit: "Edit",
    "Add a service": "Add a service",
    "Edit service": "Edit service",
    "Create a service that can be booked by customers.": "Create a service that can be booked by customers.",
    "Update the service details and availability.": "Update the service details and availability.",
    "Service name": "Service name",
    Description: "Description",
    "Duration (minutes)": "Duration (minutes)",
    "Price (₫)": "Price (₫)",
    "Display order": "Display order",
    "Branch availability": "Branch availability",
    "Service status": "Service status",
    Cancel: "Cancel",
    "Save service": "Save service",
    "Saving...": "Saving...",
    "Could not load grooming services.": "Could not load grooming services.",
    "Could not save grooming service.": "Could not save grooming service.",
    "No services yet. Add your first service.": "No services yet. Add your first service.",
    "Loading services...": "Loading services...",
    Retry: "Retry",
  },
  vi: {
    "Admin / Grooming": "Quản trị / Chăm sóc thú cưng",
    "Service management": "Quản lý dịch vụ",
    "Manage grooming services and prices.": "Quản lý dịch vụ và giá chăm sóc thú cưng.",
    "Add service": "Thêm dịch vụ",
    Order: "Thứ tự",
    Service: "Dịch vụ",
    Duration: "Thời lượng",
    minutes: "phút",
    Price: "Giá",
    Branches: "Chi nhánh",
    Status: "Trạng thái",
    Active: "Đang hoạt động",
    Draft: "Bản nháp",
    Edit: "Chỉnh sửa",
    "Add a service": "Thêm dịch vụ",
    "Edit service": "Chỉnh sửa dịch vụ",
    "Create a service that can be booked by customers.": "Tạo dịch vụ để khách hàng có thể đặt lịch.",
    "Update the service details and availability.": "Cập nhật thông tin và tình trạng dịch vụ.",
    "Service name": "Tên dịch vụ",
    Description: "Mô tả",
    "Duration (minutes)": "Thời lượng (phút)",
    "Price (₫)": "Giá (₫)",
    "Display order": "Thứ tự hiển thị",
    "Branch availability": "Chi nhánh áp dụng",
    "Service status": "Trạng thái dịch vụ",
    Cancel: "Hủy",
    "Save service": "Lưu dịch vụ",
    "Saving...": "Đang lưu...",
    "Could not load grooming services.": "Không thể tải dịch vụ chăm sóc.",
    "Could not save grooming service.": "Không thể lưu dịch vụ chăm sóc.",
    "No services yet. Add your first service.": "Chưa có dịch vụ. Hãy thêm dịch vụ đầu tiên.",
    "Loading services...": "Đang tải dịch vụ...",
    Retry: "Thử lại",
  },
}

const blankService: GroomingServicePayload = {
  name: "",
  description: "",
  duration_minutes: 30,
  price_vnd: 0,
  branch_availability: "Managed by schedule",
  status: "active",
  display_order: 0,
}

function formatPrice(price: number) {
  return `${price.toLocaleString("vi-VN")} ₫`
}

export default function GroomingServicesPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [services, setServices] = useState<GroomingService[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [saveError, setSaveError] = useState("")
  const [saving, setSaving] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<GroomingServicePayload>(blankService)

  useEffect(() => {
    let cancelled = false
    getAdminGroomingServices()
      .then((result) => {
        if (!cancelled) setServices(result)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(
            getGroomingServiceErrorMessage(
              error,
              translations[language]["Could not load grooming services."],
            ),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [language, refresh])

  function retryServices() {
    setLoading(true)
    setLoadError("")
    setRefresh((value) => value + 1)
  }

  function openCreate() {
    setEditingId(null)
    setForm({ ...blankService, display_order: services.length })
    setSaveError("")
    setDialogOpen(true)
  }

  function openEdit(service: GroomingService) {
    setEditingId(service.id)
    setForm({
      name: service.name,
      description: service.description,
      duration_minutes: service.duration_minutes,
      price_vnd: service.price_vnd,
      branch_availability: service.branch_availability,
      status: service.status,
      display_order: service.display_order,
    })
    setSaveError("")
    setDialogOpen(true)
  }

  async function saveService(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setSaveError("")
    try {
      const payload = { ...form, name: form.name.trim() }
      const saved = editingId
        ? await updateAdminGroomingService(editingId, payload)
        : await createAdminGroomingService(payload)
      setServices((current) =>
        [...current.filter((service) => service.id !== saved.id), saved]
          .sort((left, right) =>
            left.display_order - right.display_order
            || left.created_at.localeCompare(right.created_at)
            || left.id.localeCompare(right.id),
          ),
      )
      setDialogOpen(false)
    } catch (error: unknown) {
      setSaveError(getGroomingServiceErrorMessage(error, t("Could not save grooming service.")))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="-m-4 min-h-[calc(100vh-4rem)] space-y-5 bg-muted/40 p-4 sm:-m-7 sm:p-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="text-xs text-muted-foreground">{t("Admin / Grooming")}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{t("Service management")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("Manage grooming services and prices.")}</p>
        </div>
        <Button type="button" onClick={openCreate} className="bg-orange-500 text-white hover:bg-orange-600">
          <Plus aria-hidden="true" />
          {t("Add service")}
        </Button>
      </header>

      {loadError && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <p role="alert">{loadError}</p>
          <Button type="button" size="sm" variant="outline" onClick={retryServices}>{t("Retry")}</Button>
        </div>
      )}

      {services.length === 0 ? (
        <Card className="rounded-xl border-border p-8 text-center text-sm text-muted-foreground shadow-none">
          {loading
            ? t("Loading services...")
            : loadError
              ? "—"
              : t("No services yet. Add your first service.")}
        </Card>
      ) : (
        <div className="space-y-3">
          {services.map((service) => (
            <Card
              key={service.id}
              className="grid min-w-0 gap-4 rounded-xl border-border p-4 shadow-none sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-1 shrink-0 text-xs text-muted-foreground">{service.display_order}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">{service.name}</h2>
                    <Badge className={service.status === "active"
                      ? "border-transparent bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                      : "border-transparent bg-muted text-muted-foreground"}
                    >
                      {t(service.status === "active" ? "Active" : "Draft")}
                    </Badge>
                  </div>
                  <p className="mt-1 break-words text-sm text-muted-foreground">{service.description}</p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => openEdit(service)}>
                  {t("Edit")}
                </Button>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border pt-3 text-sm sm:grid-cols-3 sm:border-0 sm:pt-0">
                <div>
                  <dt className="text-xs text-muted-foreground">{t("Duration")}</dt>
                  <dd className="mt-0.5">{service.duration_minutes} {t("minutes")}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t("Price")}</dt>
                  <dd className="mt-0.5">{formatPrice(service.price_vnd)}</dd>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs text-muted-foreground">{t("Branches")}</dt>
                  <dd className="mt-0.5 break-words">{service.branch_availability}</dd>
                </div>
              </dl>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t(editingId ? "Edit service" : "Add a service")}</DialogTitle>
            <DialogDescription>
              {t(editingId
                ? "Update the service details and availability."
                : "Create a service that can be booked by customers.")}
            </DialogDescription>
          </DialogHeader>
          <form id="service-form" onSubmit={saveService} className="grid gap-4">
            {saveError && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{saveError}</p>}
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Service name")}
              <Input required maxLength={120} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Description")}
              <Input value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Duration (minutes)")}
                <Input required type="number" min={1} value={form.duration_minutes} onChange={(event) => setForm((current) => ({ ...current, duration_minutes: Number(event.target.value) }))} />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">
                {t("Price (₫)")}
                <Input required type="number" min={0} value={form.price_vnd} onChange={(event) => setForm((current) => ({ ...current, price_vnd: Number(event.target.value) }))} />
              </label>
            </div>
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Display order")}
              <Input required type="number" min={0} value={form.display_order} onChange={(event) => setForm((current) => ({ ...current, display_order: Number(event.target.value) }))} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Branch availability")}
              <Input required maxLength={255} value={form.branch_availability} onChange={(event) => setForm((current) => ({ ...current, branch_availability: event.target.value }))} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Service status")}
              <Select
                value={form.status}
                onValueChange={(value) => {
                  if (value === "active" || value === "draft") {
                    setForm((current) => ({ ...current, status: value }))
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue>{t(form.status === "active" ? "Active" : "Draft")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{t("Active")}</SelectItem>
                  <SelectItem value="draft">{t("Draft")}</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </form>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>{t("Cancel")}</Button>
            <Button type="submit" form="service-form" disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">
              {saving ? t("Saving...") : t("Save service")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
