import { useEffect, useState, type SubmitEvent } from "react"
import { Plus } from "lucide-react"
import {
  createAdminGroomingBranch,
  deleteAdminGroomingBranch,
  getAdminGroomingBranchesPage,
  getGroomingBookingErrorMessage,
  updateAdminGroomingBranch,
  type BranchPayload,
  type GroomingBranch,
} from "@/api/grooming-bookings"
import { ServerPagination } from "@/components/common/server-pagination"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"
import { StatusBadge } from "@/components/common/status-badge"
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
    "Admin / Grooming": "Admin / Grooming",
    "Branch management": "Branch management",
    "Manage real grooming locations.": "Manage real grooming locations.",
    "Add branch": "Add branch",
    Branch: "Branch",
    Address: "Address",
    Phone: "Phone",
    Status: "Status",
    Active: "Active",
    Inactive: "Inactive",
    Edit: "Edit",
    Delete: "Delete",
    "Delete branch": "Delete branch",
    "Delete this branch?": "Delete this branch?",
    "This removes the branch from new bookings while keeping historical records.": "This removes the branch from new bookings while keeping historical records.",
    "Could not delete branch.": "Could not delete branch.",
    "Branch not found": "Branch not found",
    "Add a branch": "Add a branch",
    "Edit branch": "Edit branch",
    "Branch name": "Branch name",
    Cancel: "Cancel",
    "Save branch": "Save branch",
    "Saving...": "Saving...",
    "Branch saved.": "Branch saved.",
    "No branches yet. Add a real branch to start configuring bookings.": "No branches yet. Add a real branch to start configuring bookings.",
    "Could not load branches.": "Could not load branches.",
    "Could not save branch.": "Could not save branch.",
    "Loading branches...": "Loading branches...",
    "Retry": "Retry",
  },
  vi: {
    "Admin / Grooming": "Quản trị / Chăm sóc thú cưng",
    "Branch management": "Quản lý chi nhánh",
    "Manage real grooming locations.": "Quản lý các chi nhánh dịch vụ thực tế.",
    "Add branch": "Thêm chi nhánh",
    Branch: "Chi nhánh",
    Address: "Địa chỉ",
    Phone: "Điện thoại",
    Status: "Trạng thái",
    Active: "Đang hoạt động",
    Inactive: "Ngừng hoạt động",
    Edit: "Chỉnh sửa",
    Delete: "Xóa",
    "Delete branch": "Xóa chi nhánh",
    "Delete this branch?": "Bạn muốn xóa chi nhánh này?",
    "This removes the branch from new bookings while keeping historical records.": "Chi nhánh sẽ không còn nhận lịch mới; dữ liệu lịch sử vẫn được giữ lại.",
    "Could not delete branch.": "Không thể xóa chi nhánh.",
    "Branch not found": "Không tìm thấy chi nhánh.",
    "Add a branch": "Thêm chi nhánh",
    "Edit branch": "Chỉnh sửa chi nhánh",
    "Branch name": "Tên chi nhánh",
    Cancel: "Hủy",
    "Save branch": "Lưu chi nhánh",
    "Saving...": "Đang lưu...",
    "Branch saved.": "Đã lưu chi nhánh.",
    "No branches yet. Add a real branch to start configuring bookings.": "Chưa có chi nhánh. Hãy thêm chi nhánh thật để bắt đầu cấu hình lịch đặt.",
    "Could not load branches.": "Không thể tải danh sách chi nhánh.",
    "Could not save branch.": "Không thể lưu chi nhánh.",
    "Loading branches...": "Đang tải chi nhánh...",
    Retry: "Thử lại",
  },
}

type BranchForm = BranchPayload & { is_active: boolean }

const blankBranch: BranchForm = {
  name: "",
  address: "",
  phone: "",
  is_active: true,
}

const PAGE_SIZE = 20

export default function GroomingBranchesPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [branches, setBranches] = useState<GroomingBranch[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [saveError, setSaveError] = useState("")
  const [saving, setSaving] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [branchToDelete, setBranchToDelete] = useState<GroomingBranch | null>(null)
  const [deleteError, setDeleteError] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [form, setForm] = useState<BranchForm>(blankBranch)

  useEffect(() => {
    let cancelled = false
    getAdminGroomingBranchesPage(PAGE_SIZE, page * PAGE_SIZE)
      .then((result) => {
        if (!cancelled) {
          setBranches(result.items)
          setTotal(result.total)
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(
            getGroomingBookingErrorMessage(
              error,
              translations[language]["Could not load branches."],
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

  function openCreate() {
    setEditingId(null)
    setForm(blankBranch)
    setSaveError("")
    setDialogOpen(true)
  }

  function retryBranches() {
    setLoading(true)
    setLoadError("")
    setRefresh((value) => value + 1)
  }

  function openEdit(branch: GroomingBranch) {
    setEditingId(branch.id)
    setForm({
      name: branch.name,
      address: branch.address,
      phone: branch.phone,
      is_active: branch.is_active,
    })
    setSaveError("")
    setDialogOpen(true)
  }

  async function saveBranch(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setSaveError("")
    try {
      const payload = {
        name: form.name.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
      }
      if (editingId) {
        await updateAdminGroomingBranch(editingId, { ...payload, is_active: form.is_active })
      } else {
        await createAdminGroomingBranch(payload)
      }
      setDialogOpen(false)
      setLoading(true)
      if (!editingId) setPage(0)
      setRefresh((current) => current + 1)
    } catch (error: unknown) {
      setSaveError(
        getGroomingBookingErrorMessage(error, t("Could not save branch.")),
      )
    } finally {
      setSaving(false)
    }
  }

  async function deleteBranch() {
    if (!branchToDelete) return
    setDeleting(true)
    setDeleteError("")
    try {
      await deleteAdminGroomingBranch(branchToDelete.id)
      setBranchToDelete(null)
      setLoading(true)
      if (branches.length === 1 && page > 0) setPage((current) => current - 1)
      setRefresh((current) => current + 1)
    } catch (error: unknown) {
      setDeleteError(t(getGroomingBookingErrorMessage(error, t("Could not delete branch."))))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="text-xs text-muted-foreground">{t("Admin / Grooming")}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{t("Branch management")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("Manage real grooming locations.")}</p>
        </div>
        <Button type="button" onClick={openCreate} className="bg-primary text-background hover:bg-primary">
          <Plus aria-hidden="true" />
          {t("Add branch")}
        </Button>
      </header>

      {loadError && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <p role="alert">{loadError}</p>
          <Button type="button" size="sm" variant="outline" onClick={retryBranches}>
            {t("Retry")}
          </Button>
        </div>
      )}

      <Card className="gap-0 overflow-hidden rounded-xl border-border p-0 shadow-none">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow className="hover:bg-transparent">
              <TableHead>{t("Branch")}</TableHead>
              <TableHead>{t("Address")}</TableHead>
              <TableHead>{t("Phone")}</TableHead>
              <TableHead>{t("Status")}</TableHead>
              <TableHead className="text-right" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {branches.map((branch) => (
              <TableRow key={branch.id}>
                <TableCell className="font-semibold">{branch.name}</TableCell>
                <TableCell className="text-muted-foreground">{branch.address}</TableCell>
                <TableCell className="text-muted-foreground">{branch.phone || "—"}</TableCell>
                <TableCell>
                  <StatusBadge status={branch.is_active ? "active" : "inactive"}>
                    {t(branch.is_active ? "Active" : "Inactive")}
                  </StatusBadge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => openEdit(branch)}>
                      {t("Edit")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        setDeleteError("")
                        setBranchToDelete(branch)
                      }}
                    >
                      {t("Delete")}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {branches.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                  {loading
                    ? t("Loading branches...")
                    : loadError
                      ? "—"
                      : t("No branches yet. Add a real branch to start configuring bookings.")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(editingId ? "Edit branch" : "Add a branch")}</DialogTitle>
            <DialogDescription>{t("Manage real grooming locations.")}</DialogDescription>
          </DialogHeader>
          <form id="branch-form" onSubmit={saveBranch} className="grid gap-4">
            {saveError && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{saveError}</p>}
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Branch name")}
              <Input required maxLength={120} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Address")}
              <Input required maxLength={300} value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              {t("Phone")}
              <Input maxLength={32} value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} />
            </label>
            {editingId && (
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={form.is_active} onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))} />
                {t("Active")}
              </label>
            )}
          </form>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>{t("Cancel")}</Button>
            <Button type="submit" form="branch-form" disabled={saving} className="bg-primary text-background hover:bg-primary">
              {saving ? t("Saving...") : t("Save branch")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={branchToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setBranchToDelete(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Delete branch")}</DialogTitle>
            <DialogDescription>
              {t("Delete this branch?")} {branchToDelete?.name}
              <span className="mt-2 block">{t("This removes the branch from new bookings while keeping historical records.")}</span>
            </DialogDescription>
          </DialogHeader>
          {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={deleting} onClick={() => setBranchToDelete(null)}>
              {t("Cancel")}
            </Button>
            <Button type="button" variant="destructive" disabled={deleting} onClick={() => void deleteBranch()}>
              {deleting ? t("Saving...") : t("Delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
