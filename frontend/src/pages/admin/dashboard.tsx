import { useEffect, useState, type ComponentType } from "react"
import { Link } from "react-router-dom"
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  Package,
  RefreshCw,
  Scissors,
  ShoppingBag,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react"
import {
  getAdminDashboardErrorMessage,
  getAdminDashboardRevenueByType,
  getAdminDashboardSummary,
  type AdminDashboardRevenueByType,
  type AdminDashboardSummary,
  type DashboardRevenuePeriod,
  type DashboardScheduleGap,
} from "@/api/admin-dashboard"
import { getGroomingBookingErrorMessage, updateAdminGroomingDay } from "@/api/grooming-bookings"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
  type TranslationKey,
} from "@/components/common/language-context"
import { StatusBadge } from "@/components/common/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatVnd } from "@/api/products"

const translations: PageTranslations = {
  en: {
    "Admin / Dashboard": "Admin / Dashboard",
    Dashboard: "Dashboard",
    "A live snapshot of sales and daily operations.": "A live snapshot of sales and daily operations.",
    "Updated {time}": "Updated {time}",
    Refresh: "Refresh",
    "Loading dashboard...": "Loading dashboard...",
    "Could not load dashboard.": "Could not load dashboard.",
    "Key metrics": "Key metrics",
    "Revenue today": "Revenue today",
    "Paid payments: {count}": "Paid payments: {count}",
    "Product orders today": "Product orders today",
    "Orders created today": "Orders created today",
    "Payments awaiting": "Payments awaiting",
    "Needs payment confirmation": "Needs payment confirmation",
    "Active Box subscriptions": "Active Box subscriptions",
    "Recurring customers": "Recurring customers",
    "Revenue trend": "Revenue trend",
    "Revenue by category": "Revenue by category",
    "Period total": "Period total",
    "Revenue range": "Revenue range",
    "Date range": "Date range",
    From: "From",
    To: "To",
    "Box subscriptions": "Box subscriptions",
    "Retail products": "Retail products",
    "Grooming services": "Grooming services",
    "End date must be on or after start date.": "End date must be on or after start date.",
    "No revenue in the selected date range.": "No revenue in the selected date range.",
    "Loading revenue breakdown...": "Loading revenue breakdown...",
    "7 days": "7 days",
    "1 month": "1 month",
    "3 months": "3 months",
    "Loading revenue...": "Loading revenue...",
    "No paid revenue in this period.": "No paid revenue in this period.",
    "Attention needed": "Attention needed",
    "All caught up": "All caught up",
    "No urgent operations need attention.": "No urgent operations need attention.",
    "You have {count} orders to deliver today": "You have {count} orders to deliver today",
    "Grooming schedule not opened for {count} branch-days in the next 3 days": "Grooming schedule not opened for {count} branch-days in the next 3 days",
    "Overdue shipments": "Overdue shipments",
    "Failed deliveries": "Failed deliveries",
    "Payments pending": "Payments pending",
    "Failed payments · 7 days": "Failed payments · 7 days",
    "Low or out of stock": "Low or out of stock",
    "Grooming to confirm": "Grooming to confirm",
    "Open grooming schedule": "Open grooming schedule",
    "You have not opened appointments for {count} days at {branch}": "You have not opened appointments for {count} days at {branch}",
    "Open {date}": "Open {date}",
    "Open all": "Open all",
    "Opening...": "Opening...",
    "Could not open the schedule.": "Could not open the schedule.",
    "Opens 08:00–16:00 slots for every active service.": "Opens 08:00–16:00 slots for every active service.",
    "Manage deliveries": "Manage deliveries",
    "View transactions": "View transactions",
    "Manage inventory": "Manage inventory",
    "Manage grooming": "Manage grooming",
    "Delivery operations": "Delivery operations",
    "Processing shipments": "Processing shipments",
    "Due today": "Due today",
    Overdue: "Overdue",
    "Delivery failures": "Delivery failures",
    "Inventory health": "Inventory health",
    "Low stock": "Low stock",
    "Out of stock": "Out of stock",
    "Available units": "Available units",
    "Grooming overview": "Grooming overview",
    "Appointments today": "Appointments today",
    "Upcoming · 7 days": "Upcoming · 7 days",
    "Awaiting confirmation": "Awaiting confirmation",
    Accepted: "Accepted",
    Completed: "Completed",
    Cancelled: "Cancelled",
    "Recent transactions": "Recent transactions",
    "Recent grooming bookings": "Recent grooming bookings",
    "No transactions yet.": "No transactions yet.",
    "No grooming bookings yet.": "No grooming bookings yet.",
    "Payment code": "Payment code",
    Customer: "Customer",
    Orders: "Orders",
    Status: "Status",
    Amount: "Amount",
    Time: "Time",
    Booking: "Booking",
    Pet: "Pet",
    Service: "Service",
    Branch: "Branch",
    Appointment: "Appointment",
    Paid: "Paid",
    Pending: "Pending",
    Failed: "Failed",
    Booked: "Booked",
    "No date": "No date",
    "Revenue for {date}: {amount}": "Revenue for {date}: {amount}",
  },
  vi: {
    "Admin / Dashboard": "Quản trị / Tổng quan",
    Dashboard: "Tổng quan",
    "A live snapshot of sales and daily operations.": "Theo dõi doanh thu và hoạt động vận hành trong ngày.",
    "Updated {time}": "Cập nhật lúc {time}",
    Refresh: "Làm mới",
    "Loading dashboard...": "Đang tải tổng quan...",
    "Could not load dashboard.": "Không thể tải dữ liệu tổng quan.",
    "Key metrics": "Chỉ số chính",
    "Revenue today": "Doanh thu hôm nay",
    "Paid payments: {count}": "Giao dịch đã thanh toán: {count}",
    "Product orders today": "Đơn sản phẩm hôm nay",
    "Orders created today": "Số đơn được tạo hôm nay",
    "Payments awaiting": "Thanh toán chờ xử lý",
    "Needs payment confirmation": "Cần xác nhận thanh toán",
    "Active Box subscriptions": "Gói Box đang hoạt động",
    "Recurring customers": "Khách hàng đăng ký định kỳ",
    "Revenue trend": "Biểu đồ doanh thu",
    "Revenue by category": "Doanh thu theo loại",
    "Period total": "Tổng kỳ",
    "Revenue range": "Khoảng thời gian biểu đồ",
    "Date range": "Khoảng ngày",
    From: "Từ ngày",
    To: "Đến ngày",
    "Box subscriptions": "Box định kỳ",
    "Retail products": "Sản phẩm bán lẻ",
    "Grooming services": "Dịch vụ Grooming",
    "End date must be on or after start date.": "Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.",
    "No revenue in the selected date range.": "Không có doanh thu trong khoảng ngày đã chọn.",
    "Loading revenue breakdown...": "Đang tải doanh thu theo loại...",
    "7 days": "7 ngày",
    "1 month": "1 tháng",
    "3 months": "3 tháng",
    "Loading revenue...": "Đang tải doanh thu...",
    "No paid revenue in this period.": "Chưa có thanh toán thành công trong giai đoạn này.",
    "Attention needed": "Cần xử lý",
    "All caught up": "Đã xử lý hết",
    "No urgent operations need attention.": "Hiện không có vấn đề vận hành khẩn cấp.",
    "You have {count} orders to deliver today": "Bạn có {count} đơn cần giao trong hôm nay",
    "Grooming schedule not opened for {count} branch-days in the next 3 days": "Lịch Grooming chưa mở cho {count} lượt chi nhánh trong 3 ngày tới",
    "Overdue shipments": "Đơn giao quá hạn",
    "Failed deliveries": "Giao hàng thất bại",
    "Payments pending": "Thanh toán đang chờ",
    "Failed payments · 7 days": "Thanh toán thất bại · 7 ngày",
    "Low or out of stock": "Tồn kho thấp hoặc hết",
    "Grooming to confirm": "Lịch grooming chờ xác nhận",
    "Open grooming schedule": "Mở lịch grooming",
    "You have not opened appointments for {count} days at {branch}": "Bạn chưa mở lịch hẹn cho {count} ngày ở chi nhánh {branch}",
    "Open {date}": "Mở {date}",
    "Open all": "Mở tất cả",
    "Opening...": "Đang mở...",
    "Could not open the schedule.": "Không mở được lịch hẹn.",
    "Opens 08:00–16:00 slots for every active service.": "Mở các khung 08:00–16:00 cho mọi dịch vụ đang hoạt động.",
    "Manage deliveries": "Quản lý vận đơn",
    "View transactions": "Xem giao dịch",
    "Manage inventory": "Quản lý tồn kho",
    "Manage grooming": "Quản lý grooming",
    "Delivery operations": "Vận hành giao hàng",
    "Processing shipments": "Đơn đang xử lý",
    "Due today": "Đến hạn hôm nay",
    Overdue: "Quá hạn",
    "Delivery failures": "Giao thất bại",
    "Inventory health": "Tình trạng tồn kho",
    "Low stock": "Tồn kho thấp",
    "Out of stock": "Hết hàng",
    "Available units": "Sản phẩm khả dụng",
    "Grooming overview": "Tổng quan grooming",
    "Appointments today": "Lịch hẹn hôm nay",
    "Upcoming · 7 days": "Sắp tới · 7 ngày",
    "Awaiting confirmation": "Chờ xác nhận",
    Accepted: "Đã tiếp nhận",
    Completed: "Hoàn thành",
    Cancelled: "Đã hủy",
    "Recent transactions": "Giao dịch gần đây",
    "Recent grooming bookings": "Lịch grooming mới",
    "No transactions yet.": "Chưa có giao dịch.",
    "No grooming bookings yet.": "Chưa có lịch grooming.",
    "Payment code": "Mã thanh toán",
    Customer: "Khách hàng",
    Orders: "Đơn hàng",
    Status: "Trạng thái",
    Amount: "Số tiền",
    Time: "Thời gian",
    Booking: "Mã lịch",
    Pet: "Thú cưng",
    Service: "Dịch vụ",
    Branch: "Chi nhánh",
    Appointment: "Lịch hẹn",
    Paid: "Đã thanh toán",
    Pending: "Đang chờ",
    Failed: "Thất bại",
    Booked: "Đã đặt",
    "No date": "Chưa có ngày",
    "Revenue for {date}: {amount}": "Doanh thu ngày {date}: {amount}",
  },
}

const bookingStatusLabels = {
  pending: "Booked",
  accepted: "Accepted",
  completed: "Completed",
  cancelled: "Cancelled",
} as const satisfies Record<string, TranslationKey>

function paymentStatusLabel(status: string): TranslationKey {
  if (status === "PAID") return "Paid"
  if (status === "PENDING") return "Pending"
  return "Failed"
}

function formatCompactVnd(amount: number, locale: string): string {
  if (amount >= 1_000_000) {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(amount / 1_000_000)}M`
  }
  if (amount >= 1_000) {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount / 1_000)}k`
  }
  return amount.toLocaleString(locale)
}

function getVietnamToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date())
}

function formatDate(value: string, locale: string): string {
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
  })
}

function formatDateTime(value: string, locale: string): string {
  return new Date(value).toLocaleString(locale, {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export default function DashboardPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const locale = language === "vi" ? "vi-VN" : "en-US"
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [refreshKey, setRefreshKey] = useState(0)
  const [openingDays, setOpeningDays] = useState<string[]>([])
  const [scheduleError, setScheduleError] = useState("")

  async function openScheduleDays(gap: DashboardScheduleGap, dates: string[]) {
    const keys = dates.map((date) => `${gap.branch_id}:${date}`)
    setOpeningDays((current) => [...current, ...keys])
    setScheduleError("")
    try {
      for (const date of dates) {
        await updateAdminGroomingDay({ branch_id: gap.branch_id, booking_date: date, is_open: true })
      }
    } catch (cause: unknown) {
      setScheduleError(getGroomingBookingErrorMessage(cause, t("Could not open the schedule.")))
    } finally {
      setOpeningDays((current) => current.filter((key) => !keys.includes(key)))
      setRefreshKey((current) => current + 1)
    }
  }
  const [revenuePeriod, setRevenuePeriod] = useState<DashboardRevenuePeriod>("7d")
  const [revenueStartDate, setRevenueStartDate] = useState(getVietnamToday)
  const [revenueEndDate, setRevenueEndDate] = useState(getVietnamToday)
  const [revenueByType, setRevenueByType] = useState<AdminDashboardRevenueByType | null>(null)
  const [revenueByTypeFailure, setRevenueByTypeFailure] = useState<{
    dateRange: string
    language: string
    message: string
  } | null>(null)

  useEffect(() => {
    let active = true
    getAdminDashboardSummary(revenuePeriod)
      .then((result) => {
        if (active) {
          setSummary(result)
          setError("")
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(getAdminDashboardErrorMessage(
            cause,
            translations[language]["Could not load dashboard."],
          ))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [language, refreshKey, revenuePeriod])

  useEffect(() => {
    if (revenueEndDate < revenueStartDate) return

    let active = true
    getAdminDashboardRevenueByType(revenueStartDate, revenueEndDate)
      .then((result) => {
        if (active) {
          setRevenueByType(result)
          setRevenueByTypeFailure(null)
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setRevenueByTypeFailure({
            dateRange: `${revenueStartDate}:${revenueEndDate}`,
            language,
            message: getAdminDashboardErrorMessage(
              cause,
              translations[language]["Could not load dashboard."],
            ),
          })
        }
      })
    return () => {
      active = false
    }
  }, [language, refreshKey, revenueEndDate, revenueStartDate])

  const attentionItems: Array<{
    label: TranslationKey
    count: number
    href: string
    message?: string
  }> = summary
    ? [
        { label: "Overdue shipments" as const, count: summary.deliveries.overdue, href: "/admin/deliveries" },
        { label: "Failed deliveries" as const, count: summary.deliveries.failed, href: "/admin/deliveries" },
        {
          label: "Due today",
          count: summary.deliveries.due,
          href: "/admin/deliveries",
          message: t("You have {count} orders to deliver today", {
            count: summary.deliveries.due.toLocaleString(locale),
          }),
        },
        { label: "Payments pending" as const, count: summary.pending_payments, href: "/admin/transactions" },
        { label: "Failed payments · 7 days" as const, count: summary.failed_payments_7d, href: "/admin/transactions" },
        {
          label: "Low or out of stock" as const,
          count: summary.inventory.low_stock_products + summary.inventory.out_of_stock_products,
          href: "/admin/inventory",
        },
        { label: "Grooming to confirm" as const, count: summary.grooming.pending, href: "/admin/grooming" },
      ].filter((item) => item.count > 0)
    : []

  const chartSummary = summary?.revenue_period === revenuePeriod ? summary : null
  const revenueDays = chartSummary?.revenue_chart ?? []
  const maxRevenue = Math.max(0, ...revenueDays.map((day) => day.amount_vnd))
  const totalRevenue = revenueDays.reduce((total, day) => total + day.amount_vnd, 0)
  const chartWidth = Math.max(620, revenueDays.length * 42)
  const chartHeight = 220
  const chartPadding = { top: 14, right: 16, bottom: 30, left: 58 }
  const plotWidth = chartWidth - chartPadding.left - chartPadding.right
  const plotHeight = chartHeight - chartPadding.top - chartPadding.bottom
  const chartPoints = revenueDays.map((day, index) => {
    const dayDate = new Date(`${day.date}T12:00:00`)
    const dateLabel = revenuePeriod === "90d"
      ? `${formatDate(day.date, locale)} – ${formatDate(day.end_date, locale)}`
      : formatDate(day.date, locale)
    const axisLabel = revenuePeriod === "7d"
      ? dayDate.toLocaleDateString(locale, { weekday: "short" })
      : revenuePeriod === "90d"
        ? dayDate.toLocaleDateString(locale, { day: "numeric", month: "short" })
        : dayDate.getDate() === 1 || dayDate.getDate() % 5 === 0
          ? dayDate.toLocaleDateString(locale, { day: "numeric" })
          : ""

    return {
      amount: day.amount_vnd,
      axisLabel,
      dateLabel,
      x: chartPadding.left + (
        revenueDays.length < 2 ? plotWidth / 2 : (index / (revenueDays.length - 1)) * plotWidth
      ),
      y: chartPadding.top + plotHeight * (
        1 - (maxRevenue === 0 ? 0 : day.amount_vnd / maxRevenue)
      ),
    }
  })
  const revenueLinePath = chartPoints
    .map(({ x, y }, index) => `${index === 0 ? "M" : "L"} ${x} ${y}`)
    .join(" ")
  const revenueAreaPath = chartPoints.length > 0
    ? `${revenueLinePath} L ${chartPoints[chartPoints.length - 1].x} ${chartHeight - chartPadding.bottom} L ${chartPoints[0].x} ${chartHeight - chartPadding.bottom} Z`
    : ""
  const revenueByTypeDateRange = `${revenueStartDate}:${revenueEndDate}`
  const currentRevenueByType = revenueByType?.start_date === revenueStartDate
    && revenueByType.end_date === revenueEndDate
    ? revenueByType
    : null
  const revenueByTypeDays = currentRevenueByType?.revenue_chart ?? []
  const revenueByTypeDisplayError = revenueEndDate < revenueStartDate
    ? t("End date must be on or after start date.")
    : revenueByTypeFailure?.dateRange === revenueByTypeDateRange
      && revenueByTypeFailure.language === language
      ? revenueByTypeFailure.message
      : ""
  const revenueByTypeLoading = !revenueByTypeDisplayError && currentRevenueByType === null
  const revenueByTypeSeries = [
    {
      key: "box_vnd",
      label: "Box subscriptions",
      dotClass: "bg-ink-lilac ",
    },
    {
      key: "retail_vnd",
      label: "Retail products",
      dotClass: "bg-ink-sky ",
    },
    {
      key: "grooming_vnd",
      label: "Grooming services",
      dotClass: "bg-ink-leaf ",
    },
  ] as const
  const revenueByTypeLines = revenueByTypeSeries.map((series) => ({
    ...series,
    total: revenueByTypeDays.reduce((sum, day) => sum + day[series.key], 0),
  }))
  const revenueByTypeMax = Math.max(0, ...revenueByTypeLines.map((series) => series.total))
  const revenueByTypeGrandTotal = revenueByTypeLines.reduce((sum, series) => sum + series.total, 0)
  const lastUpdated = summary
    ? new Date(summary.generated_at).toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
      })
    : ""

  const metricCards: Array<{
    label: TranslationKey
    value: string
    detail: string
    icon: ComponentType<{ className?: string }>
    tone: string
  }> = [
    {
      label: "Revenue today",
      value: summary ? formatVnd(summary.revenue_today_vnd) : "—",
      detail: summary ? t("Paid payments: {count}", { count: summary.paid_transactions_today }) : "",
      icon: Wallet,
      tone: "bg-tint-lilac text-ink-lilac ",
    },
    {
      label: "Product orders today",
      value: summary ? summary.orders_today.toLocaleString(locale) : "—",
      detail: t("Orders created today"),
      icon: ShoppingBag,
      tone: "bg-tint-sky text-ink-sky ",
    },
    {
      label: "Payments awaiting",
      value: summary ? summary.pending_payments.toLocaleString(locale) : "—",
      detail: t("Needs payment confirmation"),
      icon: CreditCard,
      tone: "bg-tint-lilac text-ink-lilac ",
    },
    {
      label: "Active Box subscriptions",
      value: summary ? summary.active_subscriptions.toLocaleString(locale) : "—",
      detail: t("Recurring customers"),
      icon: TrendingUp,
      tone: "bg-tint-leaf text-ink-leaf ",
    },
  ]

  const deliveryMetrics: Array<{ label: TranslationKey; value: number | undefined }> = [
    { label: "Processing shipments", value: summary?.deliveries.processing },
    { label: "Due today", value: summary?.deliveries.due },
    { label: "Overdue", value: summary?.deliveries.overdue },
    { label: "Delivery failures", value: summary?.deliveries.failed },
  ]

  return (
    <div className="-m-4 min-h-[calc(100vh-4rem)] space-y-6 bg-muted/40 p-4 sm:-m-7 sm:p-7">
      <header className="flex flex-col gap-4 rounded-2xl border border-border bg-gradient-to-br from-card via-card to-tint-sky p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-sky ">
            {t("Admin / Dashboard")}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">{t("Dashboard")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("A live snapshot of sales and daily operations.")}
          </p>
          {lastUpdated && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock3 className="size-3.5" aria-hidden="true" />
              {t("Updated {time}", { time: lastUpdated })}
            </p>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={loading}
          onClick={() => {
            setLoading(true)
            setError("")
            setRefreshKey((current) => current + 1)
          }}
        >
          <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          {t("Refresh")}
        </Button>
      </header>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}

      <section aria-label={t("Key metrics")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map(({ label, value, detail, icon: Icon, tone }) => (
          <Card key={label} className="overflow-hidden rounded-xl border-border shadow-sm">
            <CardContent className="flex items-start justify-between gap-3 p-4 sm:p-5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-muted-foreground">{t(label)}</p>
                <p className="mt-2 truncate text-2xl font-bold tracking-tight sm:text-3xl">
                  {value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
              </div>
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="rounded-xl border-border shadow-sm">
          <CardHeader className="flex flex-col gap-3 p-4 sm:p-5 md:flex-row md:items-start md:justify-between">
            <div>
              <CardTitle className="text-base">{t("Revenue trend")}</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">{t("Period total")}</p>
            </div>
            <div className="flex flex-col items-start gap-3 md:items-end">
              <p className="text-lg font-bold tabular-nums">
                {chartSummary ? formatVnd(totalRevenue) : "—"}
              </p>
              <div
                role="group"
                aria-label={t("Revenue range")}
                className="flex rounded-lg bg-muted p-1"
              >
                {([
                  ["7d", "7 days"],
                  ["30d", "1 month"],
                  ["90d", "3 months"],
                ] as const).map(([period, label]) => (
                  <Button
                    key={period}
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-pressed={revenuePeriod === period}
                    disabled={loading}
                    onClick={() => {
                      setLoading(true)
                      setRevenuePeriod(period)
                    }}
                    className={revenuePeriod === period
                      ? "border-ink-sky/60 bg-ink-sky text-background hover:bg-ink-sky"
                      : "border-transparent bg-transparent"}
                  >
                    {t(label)}
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-2 sm:px-5 sm:pb-5">
            {chartSummary && maxRevenue === 0 ? (
              <div className="grid h-48 place-items-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                {t("No paid revenue in this period.")}
              </div>
            ) : !chartSummary ? (
              <div className="grid h-48 place-items-center text-sm text-muted-foreground">
                {error ? t("Could not load dashboard.") : t("Loading revenue...")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <svg
                  role="img"
                  aria-label={t("Revenue trend")}
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="h-[220px] w-full"
                  style={{ minWidth: `${chartWidth}px` }}
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
                    const y = chartPadding.top + plotHeight * (1 - fraction)
                    return (
                      <g key={fraction}>
                        <line
                          x1={chartPadding.left}
                          x2={chartWidth - chartPadding.right}
                          y1={y}
                          y2={y}
                          stroke="currentColor"
                          strokeDasharray="3 5"
                          className="text-border"
                        />
                        <text
                          x={chartPadding.left - 8}
                          y={y + 4}
                          textAnchor="end"
                          className="fill-muted-foreground text-[10px]"
                        >
                          {formatCompactVnd(maxRevenue * fraction, locale)}
                        </text>
                      </g>
                    )
                  })}
                  <path
                    d={revenueAreaPath}
                    fill="currentColor"
                    className="text-ink-sky"
                  />
                  <path
                    d={revenueLinePath}
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="3"
                    className="text-ink-sky "
                  />
                  {chartPoints.map(({ amount, axisLabel, dateLabel, x, y }) => (
                    <g key={dateLabel}>
                      <circle
                        cx={x}
                        cy={y}
                        r={4}
                        fill="currentColor"
                        className="text-ink-sky "
                      >
                        <title>
                          {t("Revenue for {date}: {amount}", {
                            date: dateLabel,
                            amount: formatVnd(amount),
                          })}
                        </title>
                      </circle>
                      {axisLabel && (
                        <text
                          x={x}
                          y={chartHeight - 6}
                          textAnchor="middle"
                          className="fill-muted-foreground text-[10px]"
                        >
                          {axisLabel}
                        </text>
                      )}
                    </g>
                  ))}
                </svg>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 sm:p-5">
            <CardTitle className="text-base">{t("Attention needed")}</CardTitle>
            {attentionItems.length === 0 && summary && summary.grooming_schedule_gaps.length === 0 && (
              <CheckCircle2 className="size-5 text-ink-leaf " aria-hidden="true" />
            )}
          </CardHeader>
          <CardContent className="space-y-2 px-4 pb-4 pt-0 sm:px-5 sm:pb-5">
            {!summary ? (
              <p className="py-6 text-center text-sm text-muted-foreground">{t("Loading dashboard...")}</p>
            ) : attentionItems.length === 0 && summary.grooming_schedule_gaps.length === 0 ? (
              <div className="grid min-h-36 place-items-center text-center">
                <div>
                  <CheckCircle2 className="mx-auto size-8 text-ink-leaf " aria-hidden="true" />
                  <p className="mt-2 font-semibold">{t("All caught up")}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{t("No urgent operations need attention.")}</p>
                </div>
              </div>
            ) : (
              <>
                {scheduleError && <p role="alert" className="text-sm text-destructive">{scheduleError}</p>}
                {summary.grooming_schedule_gaps.map((gap) => {
                  const busy = gap.dates.some((date) => openingDays.includes(`${gap.branch_id}:${date}`))
                  return (
                    <div key={gap.branch_id} className="rounded-lg border border-brand/30 bg-brand-blush/60 p-3">
                      <p className="flex items-start gap-2 text-sm font-medium">
                        <CalendarDays className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                        {t("You have not opened appointments for {count} days at {branch}", {
                          count: gap.dates.length.toLocaleString(locale),
                          branch: gap.branch_name,
                        })}
                      </p>
                      <p className="mt-1 pl-6 text-xs text-muted-foreground">
                        {t("Opens 08:00–16:00 slots for every active service.")}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-6">
                        {gap.dates.map((date) => (
                          <Button
                            key={date}
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 bg-card px-2 text-xs"
                            disabled={busy}
                            onClick={() => void openScheduleDays(gap, [date])}
                          >
                            {t("Open {date}", { date: formatDate(date, locale) })}
                          </Button>
                        ))}
                        {gap.dates.length > 1 && (
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 px-2.5 text-xs"
                            disabled={busy}
                            onClick={() => void openScheduleDays(gap, gap.dates)}
                          >
                            {busy ? t("Opening...") : t("Open all")}
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
                {attentionItems.map((item) => (
              <Link
                key={item.label}
                to={item.href}
                className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                  <AlertTriangle className="size-4 shrink-0 text-ink-lilac " aria-hidden="true" />
                  <span className="truncate">{item.message ?? t(item.label)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {!item.message && (
                    <Badge variant="outline" className="tabular-nums">{item.count.toLocaleString(locale)}</Badge>
                  )}
                  <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
                </span>
              </Link>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </section>

      <section aria-label={t("Revenue by category")}>
        <Card className="rounded-xl border-border shadow-sm">
          <CardHeader className="flex flex-col gap-4 p-4 sm:p-5 md:flex-row md:items-start md:justify-between">
            <div>
              <CardTitle className="text-base">{t("Revenue by category")}</CardTitle>
              <p className="mt-2 text-sm text-muted-foreground">
                {t("Period total")}:{" "}
                <span className="font-semibold text-foreground tabular-nums">{formatVnd(revenueByTypeGrandTotal)}</span>
              </p>
            </div>
            <div
              role="group"
              aria-label={t("Date range")}
              className="grid w-full grid-cols-2 gap-3 md:w-auto"
            >
              <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                {t("From")}
                <Input
                  type="date"
                  value={revenueStartDate}
                  onChange={(event) => setRevenueStartDate(event.target.value)}
                  className="h-9 min-w-[145px] text-foreground"
                />
              </label>
              <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                {t("To")}
                <Input
                  type="date"
                  value={revenueEndDate}
                  onChange={(event) => setRevenueEndDate(event.target.value)}
                  className="h-9 min-w-[145px] text-foreground"
                />
              </label>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-2 sm:px-5 sm:pb-5">
            {revenueByTypeDisplayError ? (
              <div role="alert" className="grid h-48 place-items-center text-sm text-destructive">
                {revenueByTypeDisplayError}
              </div>
            ) : revenueByTypeLoading ? (
              <div className="grid h-48 place-items-center text-sm text-muted-foreground">
                {t("Loading revenue breakdown...")}
              </div>
            ) : revenueByType && revenueByTypeMax === 0 ? (
              <div className="grid h-48 place-items-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
                {t("No revenue in the selected date range.")}
              </div>
            ) : (
              <div role="img" aria-label={t("Revenue by category")} className="grid gap-4">
                <div className="grid h-64 grid-cols-3 items-end gap-4 border-b border-border px-2 sm:gap-10 sm:px-10">
                  {revenueByTypeLines.map((series) => {
                    const height = revenueByTypeMax === 0 ? 0 : (series.total / revenueByTypeMax) * 100
                    const share = revenueByTypeGrandTotal === 0 ? 0 : (series.total / revenueByTypeGrandTotal) * 100
                    return (
                      <div key={series.key} className="flex h-full flex-col items-center justify-end gap-2">
                        <div className="text-center">
                          <p className="text-sm font-bold tabular-nums sm:text-base">{formatVnd(series.total)}</p>
                          <p className="text-xs text-muted-foreground tabular-nums">{share.toFixed(0)}%</p>
                        </div>
                        <div
                          className={`w-full max-w-28 rounded-t-lg transition-[height] duration-500 ${series.dotClass}`}
                          style={{ height: `${Math.max(height * 0.75, series.total > 0 ? 2 : 0)}%` }}
                          title={`${t(series.label)}: ${formatVnd(series.total)}`}
                        />
                      </div>
                    )
                  })}
                </div>
                <div className="grid grid-cols-3 gap-4 px-2 text-center sm:gap-10 sm:px-10">
                  {revenueByTypeLines.map((series) => (
                    <p key={series.key} className="flex items-center justify-center gap-2 text-xs font-medium sm:text-sm">
                      <span className={`size-2.5 shrink-0 rounded-full ${series.dotClass}`} aria-hidden="true" />
                      {t(series.label)}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Card className="rounded-xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 sm:p-5">
            <CardTitle className="flex items-center gap-2 text-base">
              <Truck className="size-4 text-ink-sky " aria-hidden="true" />
              {t("Delivery operations")}
            </CardTitle>
            <Link to="/admin/deliveries" className="text-xs font-semibold text-ink-sky hover:underline ">
              {t("Manage deliveries")}
            </Link>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2 px-4 pb-4 pt-0 sm:px-5 sm:pb-5">
            {deliveryMetrics.map(({ label, value }) => (
              <div key={label} className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">{t(label)}</p>
                <p className={`mt-1 text-xl font-bold tabular-nums ${label === "Overdue" || label === "Delivery failures" ? "text-destructive" : ""}`}>
                  {value === undefined ? "—" : value.toLocaleString(locale)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 sm:p-5">
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="size-4 text-ink-sky " aria-hidden="true" />
              {t("Inventory health")}
            </CardTitle>
            <Link to="/admin/inventory" className="text-xs font-semibold text-ink-sky hover:underline ">
              {t("Manage inventory")}
            </Link>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-2 px-4 pb-4 pt-0 sm:px-5 sm:pb-5">
            <div className="rounded-lg bg-tint-sky p-3">
              <p className="text-xs text-muted-foreground">{t("Low stock")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-ink-sky ">
                {summary?.inventory.low_stock_products.toLocaleString(locale) ?? "—"}
              </p>
            </div>
            <div className="rounded-lg bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">{t("Out of stock")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {summary?.inventory.out_of_stock_products.toLocaleString(locale) ?? "—"}
              </p>
            </div>
            <div className="rounded-lg bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">{t("Available units")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {summary?.inventory.total_available.toLocaleString(locale) ?? "—"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 sm:p-5">
            <CardTitle className="flex items-center gap-2 text-base">
              <Scissors className="size-4 text-ink-lilac " aria-hidden="true" />
              {t("Grooming overview")}
            </CardTitle>
            <Link to="/admin/grooming" className="text-xs font-semibold text-ink-lilac hover:underline ">
              {t("Manage grooming")}
            </Link>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-2 px-4 pb-4 pt-0 sm:px-5 sm:pb-5">
            <div className="rounded-lg bg-tint-lilac p-3">
              <p className="text-xs text-muted-foreground">{t("Appointments today")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {summary?.grooming.appointments_today.toLocaleString(locale) ?? "—"}
              </p>
            </div>
            <div className="rounded-lg bg-tint-sky p-3">
              <p className="text-xs text-muted-foreground">{t("Upcoming · 7 days")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {summary?.grooming.upcoming_7_days.toLocaleString(locale) ?? "—"}
              </p>
            </div>
            <div className="rounded-lg bg-tint-lilac p-3">
              <p className="text-xs text-muted-foreground">{t("Awaiting confirmation")}</p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {summary?.grooming.pending.toLocaleString(locale) ?? "—"}
              </p>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 2xl:grid-cols-2">
        <Card className="overflow-hidden rounded-xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 sm:p-5">
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="size-4 text-ink-lilac " aria-hidden="true" />
              {t("Recent transactions")}
            </CardTitle>
            <Link to="/admin/transactions" className="text-xs font-semibold text-ink-lilac hover:underline ">
              {t("View transactions")}
            </Link>
          </CardHeader>
          <div className="overflow-x-auto">
            <Table className="min-w-[620px]">
              <TableHeader className="bg-muted/50">
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("Payment code")}</TableHead>
                  <TableHead>{t("Customer")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                  <TableHead className="text-right">{t("Amount")}</TableHead>
                  <TableHead>{t("Time")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary?.recent_transactions.map((transaction) => (
                  <TableRow key={transaction.id}>
                    <TableCell>
                      <Link
                        to={`/admin/transactions/${encodeURIComponent(transaction.id)}`}
                        className="font-semibold text-ink-lilac hover:underline "
                      >
                        {transaction.payment_code}
                      </Link>
                      <p className="mt-0.5 max-w-36 truncate text-xs text-muted-foreground">
                        {transaction.orders.map((order) => order.order_code).join(", ") || "—"}
                      </p>
                    </TableCell>
                    <TableCell className="max-w-40 truncate text-sm">
                      {transaction.customer_email || "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={transaction.status}>
                        {t(paymentStatusLabel(transaction.status))}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatVnd(transaction.amount_vnd)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(transaction.created_at, locale)}
                    </TableCell>
                  </TableRow>
                ))}
                {summary?.recent_transactions.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-sm text-muted-foreground">
                      {t("No transactions yet.")}
                    </TableCell>
                  </TableRow>
                )}
                {!summary && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-sm text-muted-foreground">
                      {t("Loading dashboard...")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>

        <Card className="overflow-hidden rounded-xl border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 sm:p-5">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="size-4 text-ink-lilac " aria-hidden="true" />
              {t("Recent grooming bookings")}
            </CardTitle>
            <Link to="/admin/grooming" className="text-xs font-semibold text-ink-lilac hover:underline ">
              {t("Manage grooming")}
            </Link>
          </CardHeader>
          <div className="overflow-x-auto">
            <Table className="min-w-[600px]">
              <TableHeader className="bg-muted/50">
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t("Booking")}</TableHead>
                  <TableHead>{t("Customer")}</TableHead>
                  <TableHead>{t("Service")}</TableHead>
                  <TableHead>{t("Appointment")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary?.recent_grooming_bookings.map((booking) => (
                  <TableRow key={booking.id}>
                    <TableCell className="font-semibold">{booking.id.slice(0, 8)}</TableCell>
                    <TableCell>
                      <p className="font-medium">{booking.customer_name}</p>
                      <p className="text-xs text-muted-foreground">{t("Pet")}: {booking.pet_name}</p>
                    </TableCell>
                    <TableCell>
                      <p>{booking.service_name}</p>
                      <p className="text-xs text-muted-foreground">{t("Branch")}: {booking.branch_name}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {formatDate(booking.booking_date, locale)} · {booking.starts_at.slice(0, 5)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={booking.status}>
                        {t(bookingStatusLabels[booking.status])}
                      </StatusBadge>
                    </TableCell>
                  </TableRow>
                ))}
                {summary?.recent_grooming_bookings.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-sm text-muted-foreground">
                      {t("No grooming bookings yet.")}
                    </TableCell>
                  </TableRow>
                )}
                {!summary && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-20 text-center text-sm text-muted-foreground">
                      {t("Loading dashboard...")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </section>

      {summary && (
        <p className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
          <CalendarDays className="size-3.5" aria-hidden="true" />
          {new Date(`${summary.today}T12:00:00`).toLocaleDateString(locale, {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </p>
      )}
    </div>
  )
}
