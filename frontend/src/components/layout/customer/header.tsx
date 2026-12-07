import { useCallback, useEffect, useState } from "react"
import { Bell, CalendarClock, Check, CheckCheck, ChevronDown, LogOut, Scissors, ShoppingCart, Undo2, UserRound } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import { SenBoxLogo } from "@/components/common/senbox-logo"
import {
  CUSTOMER_NOTIFICATIONS_UPDATED_EVENT,
  getCustomerNotificationErrorMessage,
  getCustomerNotifications,
  markAllCustomerNotificationsRead,
  updateCustomerNotificationReadState,
  type CustomerNotification,
} from "@/api/notifications"
import type { GroomingBookingStatus } from "@/api/grooming-bookings"
import { CART_UPDATED_EVENT, getCart } from "@/api/products"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import SettingsMenu from "@/components/common/settings-menu"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
  type TranslationKey,
} from "@/components/common/language-context"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"

const translations: PageTranslations = {
  en: {
    "Caring, delivered.": "Caring, delivered.",
    "Search pet food, boxes, grooming": "Search pet food, boxes, grooming",
    Search: "Search",
    Account: "Account",
    "Account overview": "Account overview",
    Logout: "Logout",
    Login: "Login",
    Register: "Register",
    Cart: "Cart",
    "Main navigation": "Main navigation",
    Home: "Home",
    "Pet Box": "Pet Box",
    Shop: "Shop",
    Grooming: "Grooming",
    Blog: "Blog",
    Support: "Support",
    Notifications: "Notifications",
    "Account updates": "Account updates",
    "Loading notifications...": "Loading notifications...",
    "Could not load notifications.": "Could not load notifications.",
    "No notifications yet.": "No notifications yet.",
    "No unread notifications.": "No unread notifications.",
    "No read notifications.": "No read notifications.",
    "Mark all as read": "Mark all as read",
    "Mark as read": "Mark as read",
    "Mark as unread": "Mark as unread",
    "Could not save notification status.": "Could not save notification status.",
    "Notification": "Notification",
    "Grooming booking accepted": "Grooming booking accepted",
    Read: "Read",
    Unread: "Unread",
    Scheduled: "Scheduled",
    Accepted: "Accepted",
    Cancelled: "Cancelled",
    Completed: "Completed",
  },
  vi: {
    "Caring, delivered.": "Chăm sóc tận tâm, giao tận tay.",
    "Search pet food, boxes, grooming": "Tìm thức ăn, hộp quà, dịch vụ chăm sóc",
    Search: "Tìm kiếm",
    Account: "Tài khoản",
    "Account overview": "Tổng quan tài khoản",
    Logout: "Đăng xuất",
    Login: "Đăng nhập",
    Register: "Đăng ký",
    Cart: "Giỏ hàng",
    "Main navigation": "Điều hướng chính",
    Home: "Trang chủ",
    "Pet Box": "Hộp thú cưng",
    Shop: "Cửa hàng",
    Grooming: "Chăm sóc thú cưng",
    Blog: "Blog",
    Support: "Hỗ trợ",
    Notifications: "Thông báo",
    "Account updates": "Cập nhật tài khoản",
    "Loading notifications...": "Đang tải thông báo...",
    "Could not load notifications.": "Không thể tải thông báo.",
    "No notifications yet.": "Chưa có thông báo.",
    "No unread notifications.": "Không có thông báo chưa đọc.",
    "No read notifications.": "Không có thông báo đã đọc.",
    "Mark all as read": "Đánh dấu tất cả đã đọc",
    "Mark as read": "Đánh dấu đã đọc",
    "Mark as unread": "Đánh dấu chưa đọc",
    "Could not save notification status.": "Không thể lưu trạng thái thông báo.",
    "Notification": "Thông báo",
    "Grooming booking accepted": "Lịch chăm sóc đã được tiếp nhận",
    Read: "Đã đọc",
    Unread: "Chưa đọc",
    Scheduled: "Đã đặt",
    Accepted: "Đã tiếp nhận",
    Cancelled: "Đã hủy",
    Completed: "Hoàn thành",
  },
}

const navigation = [
  { label: "Home", href: "/", activeItem: "Home" },
  { label: "Pet Box", href: "/pet-box", activeItem: "Pet Box" },
  { label: "Shop", href: "/products", activeItem: "Shop" },
  { label: "Grooming", href: "/grooming/book", activeItem: "Grooming" },
  { label: "Blog", href: "/blog", activeItem: "Blog" },
  { label: "Support", href: "/support", activeItem: "Support" },
] as const

export type CustomerNavItem = (typeof navigation)[number]["activeItem"]

type CustomerHeaderProps = {
  activeItem?: CustomerNavItem
}

const bookingStatusLabels: Record<GroomingBookingStatus, TranslationKey> = {
  pending: "Scheduled",
  accepted: "Accepted",
  cancelled: "Cancelled",
  completed: "Completed",
}

const notificationTypeLabels: Record<string, TranslationKey> = {
  "grooming.booking_accepted": "Grooming booking accepted",
}

function isGroomingBookingStatus(
  status: string | undefined,
): status is GroomingBookingStatus {
  return status !== undefined
    && Object.prototype.hasOwnProperty.call(bookingStatusLabels, status)
}

function CustomerNotifications() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState<"unread" | "read">("unread")
  const [notifications, setNotifications] = useState<CustomerNotification[] | null>(null)
  const [savingNotificationId, setSavingNotificationId] = useState<string | null>(null)
  const [markingAllRead, setMarkingAllRead] = useState(false)
  const unreadCount = notifications?.filter((item) => !item.is_read).length ?? 0
  const readCount = (notifications?.length ?? 0) - unreadCount
  const visibleNotifications = notifications?.filter((item) =>
    filter === "unread" ? !item.is_read : item.is_read,
  ) ?? []

  const loadNotifications = useCallback(async () => {
    try {
      const latestNotifications = await getCustomerNotifications()
      setNotifications(latestNotifications)
    } catch (cause: unknown) {
      setError(
        getCustomerNotificationErrorMessage(
          cause,
          translations[language]["Could not load notifications."],
        ),
      )
    } finally {
      setLoading(false)
    }
  }, [language])

  const refreshNotifications = useCallback(() => {
    setLoading(true)
    setError("")
    void loadNotifications()
  }, [loadNotifications])

  useEffect(() => {
    let active = true
    const handleNotificationsUpdated = () => refreshNotifications()
    window.addEventListener(
      CUSTOMER_NOTIFICATIONS_UPDATED_EVENT,
      handleNotificationsUpdated,
    )
    getCustomerNotifications()
      .then((latestNotifications) => {
        if (active) setNotifications(latestNotifications)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            getCustomerNotificationErrorMessage(
              cause,
              translations[language]["Could not load notifications."],
            ),
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      window.removeEventListener(
        CUSTOMER_NOTIFICATIONS_UPDATED_EVENT,
        handleNotificationsUpdated,
      )
    }
  }, [language, refreshNotifications])

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (nextOpen) refreshNotifications()
  }

  async function updateReadState(notification: CustomerNotification, isRead: boolean) {
    setSavingNotificationId(notification.id)
    try {
      const saved = await updateCustomerNotificationReadState(notification.id, isRead)
      setNotifications((current) => current?.map((item) =>
        item.id === saved.id ? saved : item,
      ) ?? null)
      setError("")
    } catch (cause: unknown) {
      setError(
        getCustomerNotificationErrorMessage(cause, t("Could not save notification status.")),
      )
    } finally {
      setSavingNotificationId(null)
    }
  }

  async function markAllRead() {
    setMarkingAllRead(true)
    try {
      await markAllCustomerNotificationsRead()
      setNotifications((current) => current?.map((item) => ({ ...item, is_read: true })) ?? null)
      setError("")
    } catch (cause: unknown) {
      setError(
        getCustomerNotificationErrorMessage(cause, t("Could not save notification status.")),
      )
    } finally {
      setMarkingAllRead(false)
    }
  }

  function payloadText(notification: CustomerNotification, key: string): string | undefined {
    const value = notification.payload[key]
    return typeof value === "string" ? value : undefined
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative rounded-full text-foreground"
            aria-label={t("Notifications")}
            title={t("Notifications")}
          >
            <Bell aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Button>
        }
      />
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1rem))] gap-0 overflow-hidden p-0">
        <PopoverHeader className="flex-row items-center justify-between gap-3 px-4 pb-3 pt-4">
          <div>
            <PopoverTitle className="font-heading text-base font-bold">{t("Notifications")}</PopoverTitle>
            <PopoverDescription className="sr-only">{t("Account updates")}</PopoverDescription>
          </div>
          {notifications && notifications.length > 0 && (
            <button
              type="button"
              disabled={unreadCount === 0 || markingAllRead}
              onClick={markAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline disabled:pointer-events-none disabled:opacity-40"
            >
              <CheckCheck className="size-3.5" aria-hidden="true" />
              {t("Mark all as read")}
            </button>
          )}
        </PopoverHeader>
        {loading ? (
          <p className="px-4 pb-4 text-sm text-muted-foreground">{t("Loading notifications...")}</p>
        ) : error ? (
          <p role="alert" className="px-4 pb-4 text-sm text-destructive">{error}</p>
        ) : !notifications || notifications.length === 0 ? (
          <div className="grid place-items-center gap-2 px-4 pb-8 pt-4 text-center">
            <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground"><Bell className="size-5" /></span>
            <p className="text-sm text-muted-foreground">{t("No notifications yet.")}</p>
          </div>
        ) : (
          <>
            <div role="tablist" className="mx-4 mb-3 grid grid-cols-2 rounded-lg bg-muted p-1 text-xs font-medium">
              {(["unread", "read"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={filter === value}
                  onClick={() => setFilter(value)}
                  className={`rounded-md px-3 py-1.5 transition-colors ${
                    filter === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t(value === "unread" ? "Unread" : "Read")}
                  <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                    value === "unread" && unreadCount > 0 ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground"
                  }`}>
                    {value === "unread" ? unreadCount : readCount}
                  </span>
                </button>
              ))}
            </div>
            <div className="max-h-96 overflow-y-auto border-t border-border">
              {visibleNotifications.length === 0 ? (
                <div className="grid place-items-center gap-2 px-4 py-8 text-center">
                  <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-tint-leaf text-ink-leaf"><CheckCheck className="size-5" /></span>
                  <p className="text-sm text-muted-foreground">
                    {t(filter === "unread" ? "No unread notifications." : "No read notifications.")}
                  </p>
                </div>
              ) : visibleNotifications.map((notification) => {
                const status = payloadText(notification, "status")
                const isGrooming = notification.type.startsWith("grooming.")
                const bookingDate = payloadText(notification, "booking_date")
                const startsAt = payloadText(notification, "starts_at")?.slice(0, 5)
                const when = [
                  bookingDate
                    ? new Date(`${bookingDate}T12:00:00`).toLocaleDateString(language === "vi" ? "vi-VN" : "en-US", {
                        weekday: "short",
                        day: "2-digit",
                        month: "2-digit",
                      })
                    : undefined,
                  startsAt,
                ].filter(Boolean).join(" · ")
                const details = [payloadText(notification, "service_name"), payloadText(notification, "pet_name")]
                  .filter(Boolean)
                  .join(" · ")
                const statusTone = status === "accepted" || status === "completed"
                  ? "bg-tint-leaf text-ink-leaf"
                  : status === "cancelled"
                    ? "bg-destructive/10 text-destructive"
                    : "bg-tint-sun text-ink-sun"
                return (
                  <div
                    key={notification.id}
                    className={`group relative flex gap-3 border-b border-border px-4 py-3 last:border-b-0 ${
                      notification.is_read ? "" : "bg-brand-blush/50"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-9 shrink-0 place-items-center rounded-full ${
                        isGrooming ? "bg-tint-lilac text-ink-lilac" : "bg-tint-sky text-ink-sky"
                      }`}
                    >
                      {isGrooming ? <Scissors className="size-4" /> : <Bell className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm leading-5 ${notification.is_read ? "font-medium text-foreground/80" : "font-semibold"}`}>
                        {payloadText(notification, "title")
                          ?? t(notificationTypeLabels[notification.type] ?? "Notification")}
                      </p>
                      {payloadText(notification, "message") && (
                        <p className="mt-0.5 text-xs text-muted-foreground">{payloadText(notification, "message")}</p>
                      )}
                      {details && <p className="mt-0.5 truncate text-xs text-muted-foreground">{details}</p>}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        {when && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <CalendarClock className="size-3.5" aria-hidden="true" />
                            {when}
                          </span>
                        )}
                        {isGroomingBookingStatus(status) && (
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusTone}`}>
                            {t(bookingStatusLabels[status])}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      {!notification.is_read && <span aria-hidden="true" className="mt-1.5 size-2 rounded-full bg-primary" />}
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-7 rounded-full text-muted-foreground opacity-70 hover:opacity-100 group-hover:opacity-100"
                        disabled={savingNotificationId === notification.id}
                        onClick={() => updateReadState(notification, !notification.is_read)}
                        aria-label={t(notification.is_read ? "Mark as unread" : "Mark as read")}
                        title={t(notification.is_read ? "Mark as unread" : "Mark as read")}
                      >
                        {notification.is_read ? <Undo2 className="size-3.5" /> : <Check className="size-3.5" />}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

export default function CustomerHeader({ activeItem }: CustomerHeaderProps) {
  const { user, isSessionLoading, signOut } = useCustomerAuth()
  const t = useTranslations(translations)
  const navigate = useNavigate()
  const [cartCount, setCartCount] = useState(
    () => getCart().reduce((total, item) => total + item.quantity, 0),
  )

  useEffect(() => {
    const updateCartCount = () => {
      setCartCount(getCart().reduce((total, item) => total + item.quantity, 0))
    }
    window.addEventListener(CART_UPDATED_EVENT, updateCartCount)
    window.addEventListener("storage", updateCartCount)
    return () => {
      window.removeEventListener(CART_UPDATED_EVENT, updateCartCount)
      window.removeEventListener("storage", updateCartCount)
    }
  }, [])

  function handleLogout() {
    signOut()
    navigate("/", { replace: true })
  }

  return (
    <header className="sticky top-0 z-40 bg-background dark:bg-brand-ink">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:flex-nowrap">
        <Link to="/" className="min-w-36">
          <SenBoxLogo className="text-2xl" />
          <span className="mt-1 block pl-[2.3rem] text-[10px] text-muted-foreground">{t("Caring, delivered.")}</span>
        </Link>

        <form action="/products" className="order-3 flex w-full min-w-0 lg:order-none lg:flex-1 lg:px-8">
          <label className="sr-only" htmlFor="store-search">
            {t("Search pet food, boxes, grooming")}
          </label>
          <Input
            id="store-search"
            name="q"
            type="search"
            placeholder={`${t("Search pet food, boxes, grooming")}...`}
            className="h-10 rounded-r-none border-input text-xs"
          />
          <Button
            type="submit"
            className="h-10 rounded-l-none bg-primary px-5 text-xs text-primary-foreground hover:bg-primary/90"
          >
            {t("Search")}
          </Button>
        </form>

        <div className="flex shrink-0 items-center gap-3 text-xs text-foreground sm:gap-4">
          {isSessionLoading ? (
            <span className="h-9 w-20 animate-pulse rounded-md bg-muted" aria-hidden="true" />
          ) : user ? (
            <Popover>
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-9 shrink-0 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  >
                    <UserRound size={16} aria-hidden="true" />
                    {t("Account")}
                    <ChevronDown size={14} aria-hidden="true" />
                  </Button>
                }
              />
              <PopoverContent align="end" className="w-52 gap-1 p-2">
                <Link
                  to="/account"
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
                >
                  <UserRound size={16} aria-hidden="true" />
                  {t("Account overview")}
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full justify-start"
                  onClick={handleLogout}
                >
                  <LogOut size={16} aria-hidden="true" />
                  {t("Logout")}
                </Button>
              </PopoverContent>
            </Popover>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="inline-flex shrink-0 items-center rounded-md border border-brand px-3 py-2 font-semibold text-primary transition-colors hover:bg-brand-blush "
              >
                {t("Login")}
              </Link>
              <Link
                to="/register"
                className="hidden shrink-0 items-center rounded-md bg-primary px-3 py-2 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:inline-flex"
              >
                {t("Register")}
              </Link>
            </div>
          )}
          {user && <CustomerNotifications key={user.id} />}
          <SettingsMenu />
          <Link to="/checkout" className="flex items-center gap-1.5 font-semibold text-primary">
            <ShoppingCart size={16} aria-hidden="true" />
            <span className="hidden sm:inline">{t("Cart")} · {cartCount}</span>
            <span className="sm:hidden">{cartCount}</span>
          </Link>
        </div>
      </div>

      <nav aria-label={t("Main navigation")} className="bg-primary text-white dark:bg-brand-ink">
        <div className="mx-auto flex max-w-7xl overflow-x-auto px-4 sm:px-6">
          {navigation.map(({ label, href, activeItem: item }) => {
            const active = item === activeItem

            return (
              <Link
                key={label}
                to={href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 px-4 py-3 text-[11px] font-semibold uppercase transition-colors sm:px-6 ${
                  active
                    ? "bg-brand-ink dark:bg-brand dark:text-brand-ink"
                    : "hover:bg-black/15 dark:hover:bg-white/10"
                }`}
              >
                {t(label)}
              </Link>
            )
          })}
        </div>
      </nav>
    </header>
  )
}