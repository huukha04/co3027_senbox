import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import {
  getAdminGroomingBookings,
  getGroomingBookingErrorMessage,
  type GroomingBooking,
  type GroomingBookingStatus,
} from "@/api/grooming-bookings"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
  type TranslationKey,
} from "@/components/common/language-context"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
    "Admin / Dashboard": "Admin / Dashboard",
    Dashboard: "Dashboard",
    "Overview of sales, orders and issues that need attention today.": "Overview of sales, orders and issues that need attention today.",
    "Sales dashboard data is not connected yet.": "Sales dashboard data is not connected yet.",
    "Revenue today": "Revenue today",
    "Orders today": "Orders today",
    "Active subscriptions": "Active subscriptions",
    "Payment issues": "Payment issues",
    "Revenue · last 7 days": "Revenue · last 7 days",
    "No revenue data to display.": "No revenue data to display.",
    "Needs attention": "Needs attention",
    "No attention items to display.": "No attention items to display.",
    "Recent transactions": "Recent transactions",
    "No transactions to display.": "No transactions to display.",
    Transaction: "Transaction",
    Customer: "Customer",
    Method: "Method",
    Amount: "Amount",
    Gateway: "Gateway",
    Order: "Order",
    Time: "Time",
    "Grooming overview": "Grooming overview",
    "Manage grooming bookings": "Manage grooming bookings",
    "Total appointments": "Total appointments",
    Booked: "Booked",
    Accepted: "Accepted",
    Completed: "Completed",
    Cancelled: "Cancelled",
    "Recent grooming bookings": "Recent grooming bookings",
    "No grooming bookings yet.": "No grooming bookings yet.",
    "Loading grooming data...": "Loading grooming data...",
    "Could not load grooming bookings.": "Could not load grooming bookings.",
    Booking: "Booking",
    Service: "Service",
    Pet: "Pet",
    Status: "Status",
    "Appointment time": "Appointment time",
  },
  vi: {
    "Admin / Dashboard": "Quản trị / Tổng quan",
    Dashboard: "Tổng quan",
    "Overview of sales, orders and issues that need attention today.": "Tổng quan doanh thu, đơn hàng và các vấn đề cần xử lý hôm nay.",
    "Sales dashboard data is not connected yet.": "Dữ liệu doanh thu và đơn hàng chưa được kết nối.",
    "Revenue today": "Doanh thu hôm nay",
    "Orders today": "Đơn hàng hôm nay",
    "Active subscriptions": "Gói đăng ký đang hoạt động",
    "Payment issues": "Sự cố thanh toán",
    "Revenue · last 7 days": "Doanh thu · 7 ngày qua",
    "No revenue data to display.": "Chưa có dữ liệu doanh thu để hiển thị.",
    "Needs attention": "Cần xử lý",
    "No attention items to display.": "Chưa có mục nào cần xử lý.",
    "Recent transactions": "Giao dịch gần đây",
    "No transactions to display.": "Chưa có giao dịch để hiển thị.",
    Transaction: "Giao dịch",
    Customer: "Khách hàng",
    Method: "Phương thức",
    Amount: "Số tiền",
    Gateway: "Cổng thanh toán",
    Order: "Đơn hàng",
    Time: "Thời gian",
    "Grooming overview": "Tổng quan chăm sóc thú cưng",
    "Manage grooming bookings": "Quản lý lịch grooming",
    "Total appointments": "Tổng lịch hẹn",
    Booked: "Đã đặt",
    Accepted: "Đã tiếp nhận",
    Completed: "Hoàn thành",
    Cancelled: "Đã hủy",
    "Recent grooming bookings": "Lịch grooming gần đây",
    "No grooming bookings yet.": "Chưa có lịch grooming nào.",
    "Loading grooming data...": "Đang tải dữ liệu grooming...",
    "Could not load grooming bookings.": "Không thể tải lịch grooming.",
    Booking: "Mã lịch",
    Service: "Dịch vụ",
    Pet: "Thú cưng",
    Status: "Trạng thái",
    "Appointment time": "Thời gian hẹn",
  },
}

const statusStyles: Record<GroomingBookingStatus, string> = {
  pending: "border-transparent bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  accepted: "border-transparent bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  completed: "border-transparent bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  cancelled: "border-transparent bg-muted text-muted-foreground",
}

const statusLabels: Record<GroomingBookingStatus, TranslationKey> = {
  pending: "Booked",
  accepted: "Accepted",
  completed: "Completed",
  cancelled: "Cancelled",
}

export default function DashboardPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [groomingBookings, setGroomingBookings] = useState<GroomingBooking[]>([])
  const [groomingLoading, setGroomingLoading] = useState(true)
  const [groomingError, setGroomingError] = useState("")

  useEffect(() => {
    let cancelled = false
    setGroomingLoading(true)
    getAdminGroomingBookings()
      .then((bookings) => {
        if (!cancelled) setGroomingBookings(bookings)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setGroomingError(
            getGroomingBookingErrorMessage(
              error,
              translations[language]["Could not load grooming bookings."],
            ),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setGroomingLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [language])

  const groomingStatusCounts: Record<GroomingBookingStatus, number> = {
    pending: groomingBookings.filter((booking) => booking.status === "pending").length,
    accepted: groomingBookings.filter((booking) => booking.status === "accepted").length,
    completed: groomingBookings.filter((booking) => booking.status === "completed").length,
    cancelled: groomingBookings.filter((booking) => booking.status === "cancelled").length,
  }
  const groomingMetrics: Array<{ label: TranslationKey; value: number }> = [
    { label: "Total appointments", value: groomingBookings.length },
    { label: "Booked", value: groomingStatusCounts.pending },
    { label: "Accepted", value: groomingStatusCounts.accepted },
    { label: "Completed", value: groomingStatusCounts.completed },
    { label: "Cancelled", value: groomingStatusCounts.cancelled },
  ]
  const recentGroomingBookings = [...groomingBookings]
    .sort((left, right) => right.created_at.localeCompare(left.created_at))
    .slice(0, 5)

  return (
    <div className="-m-4 min-h-[calc(100vh-4rem)] space-y-5 bg-muted/40 p-4 sm:-m-7 sm:p-7">
      <header>
        <p className="text-xs text-muted-foreground">{t("Admin / Dashboard")}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{t("Dashboard")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Overview of sales, orders and issues that need attention today.")}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">{t("Sales dashboard data is not connected yet.")}</p>
      </header>

      <section aria-label={t("Dashboard")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="gap-1 rounded-xl border-border p-4 shadow-none">
          <p className="text-xs font-medium text-muted-foreground">{t("Revenue today")}</p>
          <p className="text-2xl font-bold tracking-tight">—</p>
        </Card>
        <Card className="gap-1 rounded-xl border-border p-4 shadow-none">
          <p className="text-xs font-medium text-muted-foreground">{t("Orders today")}</p>
          <p className="text-2xl font-bold tracking-tight">—</p>
        </Card>
        <Card className="gap-1 rounded-xl border-border p-4 shadow-none">
          <p className="text-xs font-medium text-muted-foreground">{t("Active subscriptions")}</p>
          <p className="text-2xl font-bold tracking-tight">—</p>
        </Card>
        <Card className="gap-1 rounded-xl border-border p-4 shadow-none">
          <p className="text-xs font-medium text-muted-foreground">{t("Payment issues")}</p>
          <p className="text-2xl font-bold tracking-tight text-muted-foreground">—</p>
        </Card>
      </section>

      <section aria-label={t("Grooming overview")} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{t("Grooming overview")}</h2>
          <Link
            to="/admin/grooming"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            {t("Manage grooming bookings")}
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {groomingMetrics.map(({ label, value }) => (
            <Card key={label} className="gap-1 rounded-xl border-border p-4 shadow-none">
              <p className="text-xs font-medium text-muted-foreground">{t(label)}</p>
              <p className="text-2xl font-bold tracking-tight">
                {groomingLoading || groomingError ? "—" : value}
              </p>
            </Card>
          ))}
        </div>
        <Card className="gap-0 overflow-hidden rounded-xl border-border p-0 shadow-none">
          <CardHeader className="p-4 sm:p-5">
            <CardTitle className="text-base">{t("Recent grooming bookings")}</CardTitle>
          </CardHeader>
          {groomingError ? (
            <CardContent className="p-4 pt-0 text-sm text-destructive" role="alert">
              {groomingError}
            </CardContent>
          ) : (
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("Booking")}</TableHead>
                  <TableHead>{t("Customer")}</TableHead>
                  <TableHead>{t("Service")}</TableHead>
                  <TableHead>{t("Appointment time")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentGroomingBookings.map((booking) => (
                  <TableRow key={booking.id}>
                    <TableCell className="font-medium">{booking.id.slice(0, 8)}</TableCell>
                    <TableCell>
                      <p>{booking.customer_name}</p>
                      <p className="text-xs text-muted-foreground">{t("Pet")}: {booking.pet_name}</p>
                    </TableCell>
                    <TableCell>{booking.service_name}</TableCell>
                    <TableCell>
                      {booking.booking_date} · {booking.starts_at.slice(0, 5)}
                    </TableCell>
                    <TableCell>
                      <Badge className={statusStyles[booking.status]}>
                        {t(statusLabels[booking.status])}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {recentGroomingBookings.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-sm text-muted-foreground">
                      {groomingLoading ? t("Loading grooming data...") : t("No grooming bookings yet.")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </Card>
      </section>

      <section className="grid gap-3 lg:grid-cols-[1.7fr_0.9fr]">
        <Card className="gap-3 rounded-xl border-border p-4 shadow-none sm:p-5">
          <CardHeader className="p-0">
            <CardTitle className="text-base">{t("Revenue · last 7 days")}</CardTitle>
          </CardHeader>
          <CardContent className="grid h-48 place-items-center p-0 text-sm text-muted-foreground">
            {t("No revenue data to display.")}
          </CardContent>
        </Card>

        <Card className="gap-3 rounded-xl border-border p-4 shadow-none sm:p-5">
          <CardHeader className="p-0">
            <CardTitle className="text-base">{t("Needs attention")}</CardTitle>
          </CardHeader>
          <CardContent className="grid min-h-40 place-items-center p-0 text-center text-sm text-muted-foreground">
            {t("No attention items to display.")}
          </CardContent>
        </Card>
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold">{t("Recent transactions")}</h2>
        <Card className="gap-0 overflow-hidden rounded-xl border-border p-0 shadow-none">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent">
                <TableHead>{t("Transaction")}</TableHead>
                <TableHead>{t("Customer")}</TableHead>
                <TableHead>{t("Method")}</TableHead>
                <TableHead>{t("Amount")}</TableHead>
                <TableHead>{t("Gateway")}</TableHead>
                <TableHead>{t("Order")}</TableHead>
                <TableHead>{t("Time")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-sm text-muted-foreground">
                  {t("No transactions to display.")}
                </TableCell>
                </TableRow>
            </TableBody>
          </Table>
        </Card>
      </section>
    </div>
  )
}
