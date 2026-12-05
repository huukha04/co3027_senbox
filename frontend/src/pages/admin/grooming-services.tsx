import { useEffect, useState, type SubmitEvent } from "react"
import { Plus } from "lucide-react"
import {
  createAdminGroomingService,
  deleteAdminGroomingService,
  getAdminGroomingServicesPage,
  getGroomingServiceErrorMessage,
  updateAdminGroomingService,
  type GroomingService,
  type GroomingServicePayload,
} from "@/api/grooming-services"
import { ServerPagination } from "@/components/common/server-pagination"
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
    Delete: "Delete",
    "Delete service": "Delete service",
    "Delete this service?": "Delete this service?",
    "This hides the service from new bookings while preserving past booking records.": "This hides the service from new bookings while preserving past booking records.",
    "Could not delete grooming service.": "Could not delete grooming service.",
    "Grooming service not found": "Grooming service not found",
    "Add a service": "Add a service",
    "Edit service": "Edit service",
    "Create a service that can be booked by customers.": "Create a service that can be booked by customers.",
    "Update the service details and availability.": "Update the service details and availability.",
    "Service name": "Service name",
    "Service image URL": "Service image URL",
    "Image attribution": "Image attribution",
    "Image source URL": "Image source URL",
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
    Delete: "Xóa",
    "Delete service": "Xóa dịch vụ",
    "Delete this service?": "Bạn muốn xóa dịch vụ này?",
    "This hides the service from new bookings while preserving past booking records.": "Dịch vụ sẽ không còn được đặt mới; dữ liệu lịch sử vẫn được giữ lại.",
    "Could not delete grooming service.": "Không thể xóa dịch vụ chăm sóc.",
    "Grooming service not found": "Không tìm thấy dịch vụ chăm sóc.",
    "Add a service": "Thêm dịch vụ",
    "Edit service": "Chỉnh sửa dịch vụ",
    "Create a service that can be booked by customers.": "Tạo dịch vụ để khách hàng có thể đặt lịch.",
    "Update the service details and availability.": "Cập nhật thông tin và tình trạng dịch vụ.",
    "Service name": "Tên dịch vụ",
    "Service image URL": "URL ảnh dịch vụ",
    "Image attribution": "Thông tin ghi nguồn ảnh",
    "Image source URL": "URL nguồn ảnh",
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
  image_url: "",
  image_attribution: "",
  image_source_url: "",
  duration_minutes: 30,
  price_vnd: 0,
  branch_availability: "Managed by schedule",
  status: "active",
  display_order: 0,
}

const PAGE_SIZE = 20

function formatPrice(price: number) {
  return `${price.toLocaleString("vi-VN")} ₫`
}

export default function GroomingServicesPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [services, setServices] = useState<GroomingService[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [saveError, setSaveError] = useState("")
  const [saving, setSaving] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [serviceToDelete, setServiceToDelete] = useState<GroomingService | null>(null)
  const [deleteError, setDeleteError] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState<GroomingServicePayload>(blankService)

  useEffect(() => {
    let cancelled = false
    getAdminGroomingServicesPage(PAGE_SIZE, page * PAGE_SIZE)
      .then((result) => {
        if (!cancelled) {
          setServices(result.items)
          setTotal(result.total)
        }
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
  }, [language, page, refresh])

  function retryServices() {
    setLoading(true)
    setLoadError("")
    setRefresh((value) => value + 1)
  }

  function openCreate() {
    setEditingId(null)
    setForm({ ...blankService, display_order: total })
    setSaveError("")
    setDialogOpen(true)
  }

  function openEdit(service: GroomingService) {
    setEditingId(service.id)
    setForm({
      name: service.name,
      description: service.description,
      image_url: service.image_url,
      image_attribution: service.image_attribution,
      image_source_url: service.image_source_url,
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
      if (editingId) {
        await updateAdminGroomingService(editingId, payload)
      } else {
        await createAdminGroomingService(payload)
      }
      setDialogOpen(false)
      setLoading(true)
      if (!editingId) setPage(0)
      setRefresh((current) => current + 1)
    } catch (error: unknown) {
      setSaveError(getGroomingServiceErrorMessage(error, t("Could not save grooming service.")))
    } finally {
      setSaving(false)
    }
  }

  async function deleteService() {
    if (!serviceToDelete) return
    setDeleting(true)
    setDeleteError("")
    try {
      await deleteAdminGroomingService(serviceToDelete.id)
      setServiceToDelete(null)
      setLoading(true)
      if (services.length === 1 && page > 0) setPage((current) => current - 1)
      setRefresh((current) => current + 1)
    } catch (error: unknown) {
      setDeleteError(t(getGroomingServiceErrorMessage(error, t("Could not delete grooming service."))))
    } finally {
      setDeleting(false)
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
                {service.image_url && (
                  <img
                    src={service.image_url}
                    alt=""
                    loading="lazy"
                    className="h-16 w-20 shrink-0 rounded-md object-cover"
                  />
                )}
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
                <div className="flex shrink-0 gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => openEdit(service)}>
                    {t("Edit")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      setDeleteError("")
                      setServiceToDelete(service)
                    }}
                  >
                    {t("Delete")}
                  </Button>
                </div>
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
      {!loading && !loadError && (
        <ServerPagination
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          onPageChange={(nextPage) => {
            setLoadError("")
            setLoading(true)
            setPage(nextPage)
          }}
        />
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
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Service image URL")}
              <Input
                type="url"
                maxLength={2048}
                value={form.image_url}
                onChange={(event) => setForm((current) => ({ ...current, image_url: event.target.value }))}
              />
              {form.image_url && (
                <img
                  src={form.image_url}
                  alt=""
                  className="mt-1 h-32 w-full rounded-md object-cover"
                />
              )}
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Image attribution")}
              <Input
                maxLength={255}
                value={form.image_attribution}
                onChange={(event) => setForm((current) => ({ ...current, image_attribution: event.target.value }))}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Image source URL")}
              <Input
                type="url"
                maxLength={2048}
                value={form.image_source_url}
                onChange={(event) => setForm((current) => ({ ...current, image_source_url: event.target.value }))}
              />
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

      <Dialog
        open={serviceToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setServiceToDelete(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Delete service")}</DialogTitle>
            <DialogDescription>
              {t("Delete this service?")} {serviceToDelete?.name}
              <span className="mt-2 block">{t("This hides the service from new bookings while preserving past booking records.")}</span>
            </DialogDescription>
          </DialogHeader>
          {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={deleting} onClick={() => setServiceToDelete(null)}>
              {t("Cancel")}
            </Button>
            <Button type="button" variant="destructive" disabled={deleting} onClick={() => void deleteService()}>
              {deleting ? t("Saving...") : t("Delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
