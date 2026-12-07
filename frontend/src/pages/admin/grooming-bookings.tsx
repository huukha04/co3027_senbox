import { useEffect, useState, type FormEvent } from "react"
import { CalendarDays } from "lucide-react"
import { Link } from "react-router-dom"
import {
  getAdminGroomingBookingsPage,
  getGroomingBookingErrorMessage,
  updateAdminGroomingBooking,
  type GroomingBooking,
  type GroomingBookingStatus,
} from "@/api/grooming-bookings"
import { ServerPagination } from "@/components/common/server-pagination"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
  type TranslationKey,
} from "@/components/common/language-context"
import { SortableHead, type SortState } from "@/components/common/sortable-head"
import type { AdminGroomingBookingSortKey } from "@/api/grooming-bookings"
import { StatusBadge } from "@/components/common/status-badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
    "Grooming / Service Booking": "Grooming / Service Booking",
    "Manage grooming bookings synchronized with customer reservations.": "Manage grooming bookings synchronized with customer reservations.",
    "Manage branches and schedule": "Manage branches and schedule",
    Bookings: "Bookings",
    "Synced with customer bookings": "Synced with customer bookings",
    "Booked appointments": "Booked appointments",
    "Accepted appointments": "Accepted appointments",
    "Available slots are accepted immediately.": "Available slots are accepted immediately.",
    "From database bookings": "From database bookings",
    Filters: "Filters",
    "Search bookings": "Search bookings",
    "Search by customer, phone, pet, service, or branch": "Search by customer, phone, pet, service, or branch",
    Search: "Search",
    "Clear search": "Clear search",
    All: "All",
    Booked: "Booked",
    Accepted: "Accepted",
    Completed: "Completed",
    Cancelled: "Cancelled",
    Accept: "Accept",
    Complete: "Complete",
    Cancel: "Cancel",
    Booking: "Booking",
    "Customer / Pet": "Customer / Pet",
    Service: "Service",
    Branch: "Branch",
    Time: "Time",
    Status: "Status",
    Actions: "Actions",
    "No grooming bookings yet.": "No grooming bookings yet.",
    "Loading bookings...": "Loading bookings...",
    "Could not load grooming bookings.": "Could not load grooming bookings.",
    "Could not update grooming booking.": "Could not update grooming booking.",
    "Cancel booking": "Cancel booking",
    "Enter the reason for cancelling this booking.": "Enter the reason for cancelling this booking.",
    "Cancellation reason": "Cancellation reason",
    "This reason will be included in the cancellation email.": "This reason will be included in the cancellation email.",
    Back: "Back",
    "Confirm cancellation": "Confirm cancellation",
    "No reason recorded": "No reason recorded",
  },
  vi: {
    "Admin / Grooming": "Quản trị / Chăm sóc thú cưng",
    "Grooming / Service Booking": "Chăm sóc thú cưng / Lịch đặt",
    "Manage grooming bookings synchronized with customer reservations.": "Quản lý lịch chăm sóc được đồng bộ với lịch khách hàng đặt.",
    "Manage branches and schedule": "Quản lý chi nhánh và lịch mở",
    Bookings: "Lịch đặt",
    "Synced with customer bookings": "Đồng bộ lịch đặt của khách hàng",
    "Booked appointments": "Lịch đã đặt",
    "Accepted appointments": "Lịch đã tiếp nhận",
    "Available slots are accepted immediately.": "Khung giờ còn chỗ được nhận đặt ngay.",
    "From database bookings": "Dữ liệu từ database",
    Filters: "Bộ lọc",
    "Search bookings": "Tìm lịch đặt",
    "Search by customer, phone, pet, service, or branch": "Tìm theo khách hàng, số điện thoại, thú cưng, dịch vụ hoặc chi nhánh",
    Search: "Tìm kiếm",
    "Clear search": "Xóa tìm kiếm",
    All: "Tất cả",
    Booked: "Đã đặt",
    Accepted: "Đã tiếp nhận",
    Completed: "Hoàn thành",
    Cancelled: "Đã hủy",
    Accept: "Tiếp nhận",
    Complete: "Hoàn thành",
    Cancel: "Hủy",
    Booking: "Mã lịch",
    "Customer / Pet": "Khách hàng / Thú cưng",
    Service: "Dịch vụ",
    Branch: "Chi nhánh",
    Time: "Thời gian",
    Status: "Trạng thái",
    Actions: "Thao tác",
    "No grooming bookings yet.": "Chưa có lịch đặt nào.",
    "Loading bookings...": "Đang tải lịch đặt...",
    "Could not load grooming bookings.": "Không thể tải lịch đặt dịch vụ.",
    "Could not update grooming booking.": "Không thể cập nhật lịch đặt.",
    "Cancel booking": "Hủy lịch",
    "Enter the reason for cancelling this booking.": "Vui lòng nhập lý do hủy lịch này.",
    "Cancellation reason": "Lý do hủy",
    "This reason will be included in the cancellation email.": "Lý do này sẽ được gửi trong email thông báo hủy.",
    Back: "Quay lại",
    "Confirm cancellation": "Xác nhận hủy",
    "No reason recorded": "Không có lý do",
  },
}

type BookingStatus = GroomingBookingStatus
type BookingFilter = "all" | BookingStatus

type BookingAction = {
  status: BookingStatus
  label: TranslationKey
}

const bookingActions: Record<BookingStatus, BookingAction[]> = {
  pending: [
    { status: "accepted", label: "Accept" },
    { status: "cancelled", label: "Cancel" },
  ],
  accepted: [
    { status: "completed", label: "Complete" },
    { status: "cancelled", label: "Cancel" },
  ],
  completed: [],
  cancelled: [],
}

const PAGE_SIZE = 20

export default function GroomingBookingsPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [bookings, setBookings] = useState<GroomingBooking[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState<SortState<AdminGroomingBookingSortKey>>({ by: "appointment", dir: "desc" })
  const [refresh, setRefresh] = useState(0)
  const [counts, setCounts] = useState<Record<BookingFilter, number>>({
    all: 0,
    pending: 0,
    accepted: 0,
    completed: 0,
    cancelled: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [activeFilter, setActiveFilter] = useState<BookingFilter>("pending")
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [cancellationBooking, setCancellationBooking] = useState<GroomingBooking | null>(null)
  const [cancellationReason, setCancellationReason] = useState("")

  useEffect(() => {
    let cancelled = false
    getAdminGroomingBookingsPage(
      PAGE_SIZE,
      page * PAGE_SIZE,
      activeFilter === "all" ? undefined : activeFilter,
      search || undefined,
      { sort_by: sort.by, sort_dir: sort.dir },
    )
      .then((result) => {
        if (!cancelled) {
          setBookings(result.items)
          setTotal(result.total)
          setCounts(result.counts)
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(
            getGroomingBookingErrorMessage(
              cause,
              translations[language]["Could not load grooming bookings."],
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
  }, [activeFilter, language, page, refresh, search, sort])

  function changeSort(next: SortState<AdminGroomingBookingSortKey>) {
    setLoading(true)
    setPage(0)
    setSort(next)
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextSearch = searchInput.trim()
    if (nextSearch === search) return
    setError("")
    setLoading(true)
    setPage(0)
    setSearch(nextSearch)
  }

  function clearSearch() {
    setSearchInput("")
    if (!search) return
    setError("")
    setLoading(true)
    setPage(0)
    setSearch("")
  }

  async function changeBookingStatus(
    bookingId: string,
    status: BookingStatus,
    cancellationReason?: string,
  ): Promise<boolean> {
    setUpdatingId(bookingId)
    setError("")
    try {
      const saved = await updateAdminGroomingBooking(bookingId, {
        status,
        ...(cancellationReason ? { cancellation_reason: cancellationReason } : {}),
      })
      setBookings((current) =>
        current.map((booking) => booking.id === saved.id ? saved : booking),
      )
      setLoading(true)
      setRefresh((current) => current + 1)
      return true
    } catch (cause: unknown) {
      setError(
        getGroomingBookingErrorMessage(
          cause,
          translations[language]["Could not update grooming booking."],
        ),
      )
      return false
    } finally {
      setUpdatingId(null)
    }
  }

  async function confirmCancellation() {
    if (!cancellationBooking || !cancellationReason.trim()) return
    const updated = await changeBookingStatus(
      cancellationBooking.id,
      "cancelled",
      cancellationReason.trim(),
    )
    if (updated) {
      setCancellationBooking(null)
      setCancellationReason("")
    }
  }

  const statusLabels: Record<BookingStatus, TranslationKey> = {
    pending: "Booked",
    accepted: "Accepted",
    completed: "Completed",
    cancelled: "Cancelled",
  }
  const filters: Array<{ value: BookingFilter; label: TranslationKey }> = [
    { value: "all", label: "All" },
    { value: "pending", label: "Booked" },
    { value: "accepted", label: "Accepted" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
  ]
  return (
    <div className="-m-4 min-h-[calc(100vh-4rem)] space-y-5 bg-muted/40 p-4 sm:-m-7 sm:p-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <p className="text-xs text-muted-foreground">{t("Admin / Grooming")}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{t("Grooming / Service Booking")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Manage grooming bookings synchronized with customer reservations.")}
          </p>
        </div>
        <Link
          to="/admin/grooming/schedule"
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-md border border-border bg-background px-4 text-sm font-medium hover:bg-muted"
        >
          <CalendarDays aria-hidden="true" />
          {t("Manage branches and schedule")}
        </Link>
      </header>

      <section aria-label={t("Bookings")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="gap-1 rounded-xl border-border p-4 shadow-none">
          <p className="text-xs text-muted-foreground">{t("Bookings")}</p>
          <p className="text-2xl font-bold">{counts.all}</p>
          <p className="text-xs text-muted-foreground">{t("Synced with customer bookings")}</p>
        </Card>
        <Card className="gap-1 rounded-xl border-border p-4 shadow-none">
          <p className="text-xs text-muted-foreground">{t("Booked appointments")}</p>
          <p className="text-2xl font-bold">{counts.pending}</p>
          <p className="text-xs text-muted-foreground">{t("Available slots are accepted immediately.")}</p>
        </Card>
        <Card className="gap-1 rounded-xl border-border p-4 shadow-none">
          <p className="text-xs text-muted-foreground">{t("Accepted appointments")}</p>
          <p className="text-2xl font-bold">{counts.accepted}</p>
          <p className="text-xs text-muted-foreground">{t("From database bookings")}</p>
        </Card>
        <Card className="gap-1 rounded-xl border-border p-4 shadow-none">
          <p className="text-xs text-muted-foreground">{t("Cancelled")}</p>
          <p className="text-2xl font-bold text-destructive">{counts.cancelled}</p>
          <p className="text-xs text-muted-foreground">{t("From database bookings")}</p>
        </Card>
      </section>

      <section aria-label={t("Bookings")}>
        <form className="mb-3 flex max-w-2xl gap-2" onSubmit={submitSearch}>
          <Input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder={t("Search by customer, phone, pet, service, or branch")}
            aria-label={t("Search bookings")}
            maxLength={120}
          />
          <Button type="submit">{t("Search")}</Button>
          {search && (
            <Button type="button" variant="outline" onClick={clearSearch}>
              {t("Clear search")}
            </Button>
          )}
        </form>
        <p className="mb-2 text-sm font-semibold text-foreground">{t("Filters")}</p>
        <div role="group" aria-label={t("Filters")} className="mb-3 flex gap-2 overflow-x-auto pb-1">
          {filters.map(({ value, label }) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={activeFilter === value ? "default" : "outline"}
              onClick={() => {
                if (activeFilter === value) return
                setError("")
                setLoading(true)
                setPage(0)
                setActiveFilter(value)
              }}
              className={activeFilter === value ? "bg-primary text-background hover:bg-primary" : "bg-card"}
              aria-pressed={activeFilter === value}
            >
              {t(label)} · {counts[value]}
            </Button>
          ))}
        </div>
        {error && <p role="alert" className="mb-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
        <Card className="gap-0 overflow-hidden rounded-xl border-border p-0 shadow-none">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent">
                <SortableHead label={t("Booking")} sortKey="created_at" sort={sort} onSort={changeSort} firstDir="desc" />
                <SortableHead label={t("Customer / Pet")} sortKey="customer" sort={sort} onSort={changeSort} />
                <SortableHead label={t("Service")} sortKey="service" sort={sort} onSort={changeSort} />
                <SortableHead label={t("Branch")} sortKey="branch" sort={sort} onSort={changeSort} />
                <SortableHead label={t("Time")} sortKey="appointment" sort={sort} onSort={changeSort} />
                <SortableHead label={t("Status")} sortKey="status" sort={sort} onSort={changeSort} />
                <TableHead>{t("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookings.map((booking) => (
                <TableRow key={booking.id}>
                  <TableCell className="font-medium">{booking.id.slice(0, 8)}</TableCell>
                  <TableCell>
                    <p className="font-semibold">{booking.customer_name}</p>
                    <p className="text-xs text-muted-foreground">{booking.customer_email ?? booking.customer_phone}</p>
                    <p className="text-xs text-muted-foreground">{booking.pet_name}</p>
                  </TableCell>
                  <TableCell>{booking.service_name}</TableCell>
                  <TableCell className="text-muted-foreground">{booking.branch_name}</TableCell>
                  <TableCell className="text-muted-foreground">{booking.booking_date} · {booking.starts_at.slice(0, 5)}</TableCell>
                  <TableCell>
                    <StatusBadge status={booking.status}>
                      {t(statusLabels[booking.status] ?? "Booked")}
                    </StatusBadge>
                  </TableCell>
                  <TableCell className="min-w-52">
                    <div className="flex flex-wrap gap-2">
                      {booking.status === "cancelled" ? (
                        <span className="text-sm text-muted-foreground">
                          {booking.cancellation_reason || t("No reason recorded")}
                        </span>
                      ) : (
                        (bookingActions[booking.status] ?? []).map(({ status, label }) => (
                          <Button
                            key={status}
                            type="button"
                            size="sm"
                            variant={status === "cancelled" ? "outline" : "default"}
                            disabled={updatingId === booking.id}
                            onClick={() => {
                              if (status === "cancelled") {
                                setCancellationBooking(booking)
                                setCancellationReason("")
                                setError("")
                              } else {
                                void changeBookingStatus(booking.id, status)
                              }
                            }}
                          >
                            {t(label)}
                          </Button>
                        ))
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {bookings.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    {loading ? t("Loading bookings...") : t("No grooming bookings yet.")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
        {!loading && !error && (
          <div className="mt-3">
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
          </div>
        )}
      </section>
      <Dialog
        open={cancellationBooking !== null}
        onOpenChange={(open) => {
          if (!open && !updatingId) {
            setCancellationBooking(null)
            setCancellationReason("")
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Cancel booking")}</DialogTitle>
            <DialogDescription>
              {t("Enter the reason for cancelling this booking.")}
            </DialogDescription>
          </DialogHeader>
          <label htmlFor="grooming-cancellation-reason" className="grid gap-2 text-sm font-medium">
            {t("Cancellation reason")}
            <textarea
              id="grooming-cancellation-reason"
              required
              maxLength={500}
              rows={4}
              value={cancellationReason}
              onChange={(event) => setCancellationReason(event.target.value)}
              disabled={Boolean(updatingId)}
              className="w-full resize-y rounded-md border border-input bg-background p-3 text-sm font-normal text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>
          <p className="-mt-2 text-xs text-muted-foreground">
            {t("This reason will be included in the cancellation email.")}
          </p>
          {error && (
            <p role="alert" className="text-sm text-destructive">{error}</p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={Boolean(updatingId)}
              onClick={() => {
                setCancellationBooking(null)
                setCancellationReason("")
              }}
            >
              {t("Back")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!cancellationReason.trim() || Boolean(updatingId)}
              onClick={() => void confirmCancellation()}
            >
              {t("Confirm cancellation")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
