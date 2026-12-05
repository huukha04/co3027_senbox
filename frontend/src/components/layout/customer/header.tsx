import { useCallback, useEffect, useState } from "react"
import { Bell, ChevronDown, LogOut, ShoppingCart, UserRound } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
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
import { Badge } from "@/components/ui/badge"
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
    "Caring, delivered.": "Quan tâm, giao tận nơi.",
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
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-1rem))] p-0">
        <PopoverHeader className="border-b border-border p-4">
          <PopoverTitle>{t("Notifications")}</PopoverTitle>
          <PopoverDescription>{t("Account updates")}</PopoverDescription>
        </PopoverHeader>
        {loading ? (
          <p className="p-4 text-sm text-muted-foreground">{t("Loading notifications...")}</p>
        ) : error ? (
          <p role="alert" className="p-4 text-sm text-destructive">{error}</p>
        ) : !notifications || notifications.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{t("No notifications yet.")}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 border-b border-border p-3">
              <Button
                type="button"
                size="sm"
                variant={filter === "unread" ? "secondary" : "ghost"}
                aria-pressed={filter === "unread"}
                onClick={() => setFilter("unread")}
              >
                {t("Unread")} ({unreadCount})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={filter === "read" ? "secondary" : "ghost"}
                aria-pressed={filter === "read"}
                onClick={() => setFilter("read")}
              >
                {t("Read")} ({readCount})
              </Button>
            </div>
            <div className="border-b border-border px-3 py-2 text-right">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={unreadCount === 0 || markingAllRead}
                onClick={markAllRead}
              >
                {t("Mark all as read")}
              </Button>
            </div>
            <div className="max-h-80 divide-y divide-border overflow-y-auto">
              {visibleNotifications.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">
                  {t(filter === "unread" ? "No unread notifications." : "No read notifications.")}
                </p>
              ) : visibleNotifications.map((notification) => {
                const status = payloadText(notification, "status")
                return (
                  <div
                    key={notification.id}
                    className={`p-4 ${notification.is_read ? "bg-background" : "bg-orange-50/50 dark:bg-orange-950/20"}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          {payloadText(notification, "title")
                            ?? t(notificationTypeLabels[notification.type] ?? "Notification")}
                        </p>
                        {payloadText(notification, "message") && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {payloadText(notification, "message")}
                          </p>
                        )}
                        {(payloadText(notification, "service_name") || payloadText(notification, "pet_name")) && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {[payloadText(notification, "service_name"), payloadText(notification, "pet_name")]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                        {(payloadText(notification, "booking_date") || payloadText(notification, "starts_at")) && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {[payloadText(notification, "booking_date"), payloadText(notification, "starts_at")?.slice(0, 5)]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                        {isGroomingBookingStatus(status) && (
                          <Badge
                            variant={status === "pending" ? "default" : "secondary"}
                            className="mt-2"
                          >
                            {t(bookingStatusLabels[status])}
                          </Badge>
                        )}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="shrink-0 px-2 text-xs"
                        disabled={savingNotificationId === notification.id}
                        onClick={() => updateReadState(notification, !notification.is_read)}
                      >
                        {t(notification.is_read ? "Mark as unread" : "Mark as read")}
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
    <header className="sticky top-0 z-40 bg-background dark:bg-[#263238]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:flex-nowrap">
        <Link to="/" className="min-w-36">
          <span className="block text-xl font-extrabold leading-none text-[#fb4b1f]">SENBOX</span>
          <span className="mt-1 block text-[10px] text-muted-foreground">{t("Caring, delivered.")}</span>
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
            className="h-10 rounded-l-none bg-[#fb4b1f] px-5 text-xs text-white hover:bg-[#e64018]"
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
                    className="h-9 shrink-0 rounded-md bg-[#fb4b1f] px-3 text-xs font-semibold text-white hover:bg-[#e64018] hover:text-white"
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
                className="inline-flex shrink-0 items-center rounded-md border border-[#fb4b1f] px-3 py-2 font-semibold text-[#fb4b1f] transition-colors hover:bg-orange-50 dark:hover:bg-orange-950/30"
              >
                {t("Login")}
              </Link>
              <Link
                to="/register"
                className="hidden shrink-0 items-center rounded-md bg-[#fb4b1f] px-3 py-2 font-semibold text-white transition-colors hover:bg-[#e64018] sm:inline-flex"
              >
                {t("Register")}
              </Link>
            </div>
          )}
          {user && <CustomerNotifications key={user.id} />}
          <SettingsMenu />
          <Link to="/checkout" className="flex items-center gap-1.5 font-semibold text-[#fb4b1f]">
            <ShoppingCart size={16} aria-hidden="true" />
            <span className="hidden sm:inline">{t("Cart")} · {cartCount}</span>
            <span className="sm:hidden">{cartCount}</span>
          </Link>
        </div>
      </div>

      <nav aria-label={t("Main navigation")} className="bg-[#fb4b1f] text-white dark:bg-[#263238]">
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
                    ? "bg-[#263238] dark:bg-[#fb4b1f] dark:shadow-[inset_0_-3px_0_#fff]"
                    : "hover:bg-[#e64018]"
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