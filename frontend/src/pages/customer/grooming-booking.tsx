import { useEffect, useRef, useState } from "react"
import { Check, Clock3, Scissors, Sparkles, ChevronLeft, ChevronRight } from "lucide-react"
import { Link } from "react-router-dom"
import {
  cancelCustomerGroomingBooking,
  createCustomerGroomingBooking,
  getCustomerAvailableDates,
  getCustomerAvailableSlots,
  getCustomerGroomingBookings,
  getGroomingBookingErrorMessage,
  getGroomingBranches,
  type CustomerGroomingSlot,
  type GroomingBooking,
  type GroomingBookingStatus,
  type GroomingBranch,
} from "@/api/grooming-bookings"
import { getCustomerProfile, type CustomerProfile } from "@/api/customer-profile"
import {
  getCustomerGroomingServices,
  getGroomingServiceErrorMessage,
  type GroomingService,
} from "@/api/grooming-services"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
  type TranslationKey,
} from "@/components/common/language-context"

const translations: PageTranslations = {
  en: {
    "Home / Grooming / Book a service": "Home / Grooming / Book a service",
    "Book pet care services": "Book pet care services",
    "Choose a service and a real open appointment slot at your selected branch.": "Choose a service and a real open appointment slot at your selected branch.",
    "SenBox Grooming": "SenBox Grooming",
    "Professional care, less stress for your pet": "Professional care, less stress for your pet",
    "Explore services": "Explore services",
    "Gentle care, every visit": "Gentle care, every visit",
    "Choose a service": "Choose a service",
    "Select one service to update duration, price, and available times.": "Select one service to update duration, price, and available times.",
    "{minutes} min · {description}": "{minutes} min · {description}",
    "From {price}": "From {price}",
    "Appointment details": "Appointment details",
    "Complete the fields below. Availability updates after choosing a branch and date.": "Complete the fields below. Availability updates after choosing a branch and date.",
    "Select service": "Select service",
    Service: "Service",
    "Branch / location": "Branch / location",
    Date: "Date",
    "Available times": "Available times",
    "Remaining: {count}": "Remaining: {count}",
    "Times shown are available at {branch}.": "Times shown are available at {branch}.",
    "Booking note": "Booking note",
    "Add coat condition, behavior notes, or special requests...": "Add coat condition, behavior notes, or special requests...",
    "{service} details": "{service} details",
    Duration: "Duration",
    "{minutes} minutes": "{minutes} minutes",
    Price: "Price",
    "Before your visit": "Before your visit",
    "Please arrive 10 minutes early. Bring {pet}'s vaccination record and mention any skin sensitivities.": "Please arrive 10 minutes early. Bring {pet}'s vaccination record and mention any skin sensitivities.",
    "Booking summary": "Booking summary",
    Pet: "Pet",
    Location: "Location",
    "Date & time": "Date & time",
    "Total price": "Total price",
    "Book appointment": "Book appointment",
    "Are you sure?": "Are you sure?",
    "Please review your appointment details before confirming.": "Please review your appointment details before confirming.",
    "Confirm booking": "Confirm booking",
    "Back to edit": "Back to edit",
    "Cancel booking": "Cancel booking",
    "Cancellation reason": "Cancellation reason",
    "Could not cancel booking.": "Could not cancel booking.",
    "Not provided": "Not provided",
    "Loading...": "Loading...",
    "Pet name": "Pet name",
    "Customer name": "Customer name",
    "Phone number": "Phone number",
    Email: "Email",
    "Email (optional)": "Email (optional)",
    "Choose date": "Choose date",
    "No branches available.": "No branches available.",
    "No available dates.": "No available dates.",
    "No available times for this service.": "No available time slots.",
    "Availability could not be loaded.": "Availability could not be loaded.",
    "Profile information is incomplete.": "Profile information is incomplete.",
    "Save your name and phone in Account Overview before booking.": "Save your name and phone in Account Overview before booking.",
    "Manage profile": "Manage profile",
    "My grooming bookings": "My grooming bookings",
    "No bookings yet.": "No bookings yet.",
    "Loading bookings...": "Loading bookings...",
    "Booking confirmed. Your appointment details are below.": "Booking confirmed. Your appointment details are below.",
    "Appointment information could not be refreshed.": "Appointment information could not be refreshed.",
    Scheduled: "Scheduled",
    Accepted: "Accepted",
    Cancelled: "Cancelled",
    Completed: "Completed",
    "Loading grooming services...": "Loading grooming services...",
    "Could not load grooming services.": "Could not load grooming services.",
    "No services are available yet.": "No services are available yet.",
    "Previous services": "Previous services",
    "Next services": "Next services",
    Retry: "Retry",
  },
  vi: {
    "Home / Grooming / Book a service": "Trang chủ / Chăm sóc thú cưng / Đặt dịch vụ",
    "Book pet care services": "Đặt dịch vụ chăm sóc thú cưng",
    "Choose a service and a real open appointment slot at your selected branch.": "Chọn dịch vụ và khung giờ thực sự còn trống tại chi nhánh.",
    "SenBox Grooming": "Dịch vụ chăm sóc SenBox",
    "Professional care, less stress for your pet": "Chăm sóc chuyên nghiệp, thú cưng ít căng thẳng",
    "Explore services": "Khám phá dịch vụ",
    "Gentle care, every visit": "Dịu dàng trong từng lần chăm sóc",
    "Choose a service": "Chọn dịch vụ",
    "Select one service to update duration, price, and available times.": "Chọn dịch vụ để xem thời lượng, giá và khung giờ còn trống.",
    "{minutes} min · {description}": "{minutes} phút · {description}",
    "From {price}": "Từ {price}",
    "Appointment details": "Thông tin lịch hẹn",
    "Complete the fields below. Availability updates after choosing a branch and date.": "Điền thông tin bên dưới. Khung giờ sẽ cập nhật theo chi nhánh và ngày đã chọn.",
    "Select service": "Chọn dịch vụ",
    Service: "Dịch vụ",
    "Branch / location": "Chi nhánh",
    Date: "Ngày",
    "Available times": "Khung giờ còn trống",
    "Remaining: {count}": "Còn: {count}",
    "Times shown are available at {branch}.": "Các khung giờ này còn trống tại {branch}.",
    "Booking note": "Ghi chú đặt lịch",
    "Add coat condition, behavior notes, or special requests...": "Ghi chú tình trạng lông, hành vi hoặc yêu cầu đặc biệt...",
    "{service} details": "Chi tiết {service}",
    Duration: "Thời lượng",
    "{minutes} minutes": "{minutes} phút",
    Price: "Giá",
    "Before your visit": "Trước buổi hẹn",
    "Please arrive 10 minutes early. Bring {pet}'s vaccination record and mention any skin sensitivities.": "Vui lòng đến trước 10 phút. Mang theo sổ tiêm của {pet} và thông báo nếu bé có da nhạy cảm.",
    "Booking summary": "Tóm tắt lịch hẹn",
    Pet: "Thú cưng",
    Location: "Địa điểm",
    "Date & time": "Ngày & giờ",
    "Total price": "Tổng giá",
    "Book appointment": "Đặt lịch hẹn",
    "Are you sure?": "Bạn có chắc chắn?",
    "Please review your appointment details before confirming.": "Vui lòng xác nhận lại thông tin lịch hẹn.",
    "Confirm booking": "Xác nhận đặt lịch",
    "Back to edit": "Quay lại chỉnh sửa",
    "Cancel booking": "Hủy lịch",
    "Cancellation reason": "Lý do hủy",
    "Could not cancel booking.": "Không thể hủy lịch.",
    "Not provided": "Chưa cung cấp",
    "Loading...": "Đang xử lý...",
    "Pet name": "Tên thú cưng",
    "Customer name": "Họ tên",
    "Phone number": "Số điện thoại",
    Email: "Email",
    "Email (optional)": "Email (không bắt buộc)",
    "Choose date": "Chọn ngày",
    "No branches available.": "Chưa có chi nhánh nào.",
    "No available dates.": "Chưa có ngày nào mở lịch.",
    "No available times for this service.": "Không còn lịch khả dụng nào.",
    "Availability could not be loaded.": "Không thể tải lịch trống.",
    "Profile information is incomplete.": "Thông tin hồ sơ chưa đầy đủ.",
    "Save your name and phone in Account Overview before booking.": "Hãy lưu họ tên và số điện thoại trong Tổng quan tài khoản trước khi đặt lịch.",
    "Manage profile": "Cập nhật hồ sơ",
    "My grooming bookings": "Lịch chăm sóc của tôi",
    "No bookings yet.": "Bạn chưa có lịch hẹn nào.",
    "Loading bookings...": "Đang tải lịch hẹn...",
    "Booking confirmed. Your appointment details are below.": "Đặt lịch thành công. Thông tin lịch hẹn ở bên dưới.",
    "Appointment information could not be refreshed.": "Không thể tải lại thông tin lịch hẹn.",
    Scheduled: "Đã đặt",
    Accepted: "Đã tiếp nhận",
    Cancelled: "Đã hủy",
    Completed: "Hoàn thành",
    "Loading grooming services...": "Đang tải dịch vụ chăm sóc...",
    "Could not load grooming services.": "Không thể tải dịch vụ chăm sóc.",
    "No services are available yet.": "Hiện chưa có dịch vụ nào.",
    "Previous services": "Dịch vụ trước",
    "Next services": "Dịch vụ tiếp theo",
    Retry: "Thử lại",
  },
}

function BookingSelect({
  label,
  value,
  options,
  onChange,
  emphasized = false,
}: {
  label: TranslationKey
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
  emphasized?: boolean
}) {
  const t = useTranslations(translations)
  const selectedLabel = options.find((option) => option.value === value)?.label
  return (
    <label className="block text-xs font-medium uppercase text-muted-foreground">
      {t(label)}
      <Select
        value={value}
        onValueChange={(nextValue) => {
          if (nextValue) onChange(nextValue)
        }}
      >
        <SelectTrigger className={`mt-2 h-11 w-full rounded-none bg-background px-3 text-sm font-medium normal-case text-foreground ${emphasized ? "border-[#fb4b1f]" : ""}`}>
          <SelectValue>{selectedLabel}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  )
}

function formatPrice(price: number, language: "en" | "vi") {
  const locale = language === "vi" ? "vi-VN" : "en-US"
  return `${price.toLocaleString(locale)} ₫`
}

function formatLocalDate(value: Date) {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, "0")
  const day = String(value.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export default function CustomerGroomingPage() {
  const { language } = useLanguage()
  const { user } = useCustomerAuth()
  const t = useTranslations(translations)
  const [services, setServices] = useState<GroomingService[]>([])
  const [branches, setBranches] = useState<GroomingBranch[]>([])
  const [selectedServiceId, setSelectedServiceId] = useState("")
  const [selectedBranchId, setSelectedBranchId] = useState("")
  const [isLoadingServices, setIsLoadingServices] = useState(true)
  const [servicesError, setServicesError] = useState("")
  const [servicesRefresh, setServicesRefresh] = useState(0)
  const [branchesError, setBranchesError] = useState("")
  const [profile, setProfile] = useState<CustomerProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(Boolean(user))
  const [profileError, setProfileError] = useState("")
  const [availableDates, setAvailableDates] = useState<string[]>([])
  const [selectedDate, setSelectedDate] = useState("")
  const [availableSlots, setAvailableSlots] = useState<CustomerGroomingSlot[]>([])
  const [selectedSlotId, setSelectedSlotId] = useState("")
  const [availabilityLoading, setAvailabilityLoading] = useState(false)
  const [availabilityError, setAvailabilityError] = useState("")
  const [petName, setPetName] = useState("")
  const [customerName, setCustomerName] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [customerEmail, setCustomerEmail] = useState("")
  const [note, setNote] = useState("")
  const [notice, setNotice] = useState("")
  const [bookingError, setBookingError] = useState("")
  const [isBooking, setIsBooking] = useState(false)
  const [isBookingConfirmationOpen, setIsBookingConfirmationOpen] = useState(false)
  const [bookings, setBookings] = useState<GroomingBooking[]>([])
  const [bookingsLoading, setBookingsLoading] = useState(Boolean(user))
  const [bookingsError, setBookingsError] = useState("")
  const [cancellingBookingId, setCancellingBookingId] = useState<string | null>(null)
  const service = services.find((item) => item.id === selectedServiceId) ?? null
  const branch = branches.find((item) => item.id === selectedBranchId) ?? null
  const selectedSlot = availableSlots.find((slot) => slot.id === selectedSlotId) ?? null
  const carouselRef = useRef<HTMLDivElement>(null)
  const serviceOptions = services.map((item) => ({ value: item.id, label: item.name }))
  const branchOptions = branches.map((item) => ({ value: item.id, label: item.name }))
  const dateOptions = availableDates.map((item) => ({
    value: item,
    label: new Date(`${item}T00:00:00`).toLocaleDateString(language === "vi" ? "vi-VN" : "en-US"),
  }))

  useEffect(() => {
    let cancelled = false
    getCustomerGroomingServices()
      .then((loadedServices) => {
        if (cancelled) return
        setServices(loadedServices)
        setSelectedServiceId((current) =>
          loadedServices.some((item) => item.id === current)
            ? current
            : loadedServices[0]?.id ?? "",
        )
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setServicesError(
            getGroomingServiceErrorMessage(
              error,
              translations[language]["Could not load grooming services."],
            ),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingServices(false)
      })
    return () => {
      cancelled = true
    }
  }, [servicesRefresh, language])

  useEffect(() => {
    let cancelled = false
    getGroomingBranches()
      .then((loadedBranches) => {
        if (cancelled) return
        setBranches(loadedBranches)
        setSelectedBranchId((current) =>
          loadedBranches.some((item) => item.id === current)
            ? current
            : loadedBranches[0]?.id ?? "",
        )
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setBranchesError(
            getGroomingBookingErrorMessage(error, t("Availability could not be loaded.")),
          )
        }
      })
    return () => {
      cancelled = true
    }
  }, [language])

  useEffect(() => {
    let cancelled = false
    if (!user) {
      setProfile(null)
      setProfileLoading(false)
      return () => {
        cancelled = true
      }
    }

    setProfileLoading(true)
    getCustomerProfile()
      .then((loadedProfile) => {
        if (cancelled) return
        setProfile(loadedProfile)
        setCustomerName(loadedProfile?.full_name ?? "")
        setCustomerPhone(loadedProfile?.phone ?? "")
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setProfileError(
            getGroomingBookingErrorMessage(error, t("Profile information is incomplete.")),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id, language])

  useEffect(() => {
    let cancelled = false
    if (!user) {
      setBookings([])
      setBookingsLoading(false)
      return () => {
        cancelled = true
      }
    }
    setBookingsLoading(true)
    getCustomerGroomingBookings()
      .then((loadedBookings) => {
        if (!cancelled) setBookings(loadedBookings)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setBookingsError(
            getGroomingBookingErrorMessage(error, t("Loading bookings...")),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setBookingsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id, language])

  useEffect(() => {
    let cancelled = false
    setAvailableDates([])
    setSelectedDate("")
    setAvailableSlots([])
    setSelectedSlotId("")
    setAvailabilityError("")
    if (!selectedBranchId || !selectedServiceId) return

    const start = new Date()
    const end = new Date()
    end.setDate(end.getDate() + 90)
    setAvailabilityLoading(true)
    getCustomerAvailableDates(
      selectedBranchId,
      selectedServiceId,
      formatLocalDate(start),
      formatLocalDate(end),
    )
      .then((dates) => {
        if (cancelled) return
        setAvailableDates(dates)
        setSelectedDate((current) => dates.includes(current) ? current : dates[0] ?? "")
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setAvailabilityError(
            getGroomingBookingErrorMessage(error, t("Availability could not be loaded.")),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setAvailabilityLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedBranchId, selectedServiceId, language])

  useEffect(() => {
    let cancelled = false
    setAvailableSlots([])
    setSelectedSlotId("")
    if (!selectedBranchId || !selectedServiceId || !selectedDate) return

    setAvailabilityLoading(true)
    getCustomerAvailableSlots(selectedBranchId, selectedServiceId, selectedDate)
      .then((slots) => {
        if (cancelled) return
        setAvailableSlots(slots)
        setSelectedSlotId((current) =>
          slots.some((slot) => slot.id === current) ? current : slots[0]?.id ?? "",
        )
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setAvailabilityError(
            getGroomingBookingErrorMessage(error, t("Availability could not be loaded.")),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setAvailabilityLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedBranchId, selectedServiceId, selectedDate, language])

  async function submitBooking() {
    if (!service || !branch || !selectedSlot || !petName.trim()) return
    setIsBooking(true)
    setBookingError("")
    setNotice("")
    try {
      const booking = await createCustomerGroomingBooking({
        slot_id: selectedSlot.id,
        pet_name: petName.trim(),
        note,
        ...(user
          ? {}
          : {
              customer_name: customerName,
              customer_phone: customerPhone,
              customer_email: customerEmail || undefined,
            }),
      })
      setIsBookingConfirmationOpen(false)
      setNotice(t("Booking confirmed. Your appointment details are below."))
      setAvailabilityLoading(true)
      setAvailabilityError("")
      try {
        const refreshedSlots = await getCustomerAvailableSlots(
          branch.id,
          service.id,
          selectedDate,
        )
        setAvailableSlots(refreshedSlots)
        setSelectedSlotId((current) =>
          refreshedSlots.some((slot) => slot.id === current) ? current : "",
        )
      } catch (refreshError: unknown) {
        setAvailabilityError(
          getGroomingBookingErrorMessage(
            refreshError,
            t("Availability could not be loaded."),
          ),
        )
      } finally {
        setAvailabilityLoading(false)
      }

      if (user) {
        setBookingsLoading(true)
        setBookingsError("")
        try {
          setBookings(await getCustomerGroomingBookings())
        } catch (refreshError: unknown) {
          setBookings((current) => [
            booking,
            ...current.filter((item) => item.id !== booking.id),
          ])
          setBookingsError(
            getGroomingBookingErrorMessage(
              refreshError,
              t("Appointment information could not be refreshed."),
            ),
          )
        } finally {
          setBookingsLoading(false)
        }
      }
    } catch (error: unknown) {
      setBookingError(
        getGroomingBookingErrorMessage(error, t("Availability could not be loaded.")),
      )
    } finally {
      setIsBooking(false)
    }
  }

  async function cancelBooking(bookingId: string) {
    const bookingToCancel = bookings.find((booking) => booking.id === bookingId)
    setCancellingBookingId(bookingId)
    setBookingsError("")
    try {
      const saved = await cancelCustomerGroomingBooking(bookingId)
      setBookings((current) =>
        current.map((booking) => booking.id === saved.id ? saved : booking),
      )
      if (
        bookingToCancel
        && branch?.id === bookingToCancel.branch_id
        && service?.id === bookingToCancel.service_id
        && selectedDate === bookingToCancel.booking_date
      ) {
        setAvailabilityLoading(true)
        setAvailabilityError("")
        try {
          const refreshedSlots = await getCustomerAvailableSlots(
            branch.id,
            service.id,
            selectedDate,
          )
          setAvailableSlots(refreshedSlots)
          setSelectedSlotId((current) =>
            refreshedSlots.some((slot) => slot.id === current)
              ? current
              : refreshedSlots[0]?.id ?? "",
          )
        } catch (error: unknown) {
          setAvailabilityError(
            getGroomingBookingErrorMessage(
              error,
              t("Availability could not be loaded."),
            ),
          )
        } finally {
          setAvailabilityLoading(false)
        }
      }
    } catch (error: unknown) {
      setBookingsError(
        getGroomingBookingErrorMessage(error, t("Could not cancel booking.")),
      )
    } finally {
      setCancellingBookingId(null)
    }
  }

  const statusLabels: Record<GroomingBookingStatus, TranslationKey> = {
    pending: "Scheduled",
    accepted: "Accepted",
    cancelled: "Cancelled",
    completed: "Completed",
  }

  function scrollServices(direction: -1 | 1) {
    const carousel = carouselRef.current
    if (!carousel) return
    carousel.scrollBy({ left: direction * carousel.clientWidth * 0.8, behavior: "smooth" })
  }

  function retryServices() {
    setServices([])
    setSelectedServiceId("")
    setServicesError("")
    setIsLoadingServices(true)
    setServicesRefresh((current) => current + 1)
  }

  return (
    <div className="mx-auto max-w-6xl pb-12">
      <p className="text-xs text-muted-foreground">{t("Home / Grooming / Book a service")}</p>
      <div className="mt-3">
        <h1 className="text-3xl font-bold tracking-tight">{t("Book pet care services")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Choose a trusted care service, branch, and time that works for you and your pet.")}
        </p>
      </div>

      <section className="mt-6 grid overflow-hidden bg-[#263238] text-white sm:grid-cols-[1.3fr_0.7fr]">
        <div className="flex flex-col justify-center p-6 sm:p-8">
          <span className="text-xs font-semibold uppercase tracking-widest text-[#ff6844]">
            {t("SenBox Grooming")}
          </span>
          <h2 className="mt-3 text-2xl font-semibold">{t("Professional care, less stress for your pet")}</h2>
          <p className="mt-2 max-w-xl text-sm text-slate-300">
            {t("Choose a service and a real open appointment slot at your selected branch.")}
          </p>
          <a
            href="#choose-service"
            className="mt-5 inline-flex w-fit items-center gap-2 border border-[#fb4b1f] bg-white px-5 py-3 text-sm font-medium text-[#fb4b1f] transition hover:bg-orange-50"
          >
            {t("Explore services")} <Sparkles size={16} aria-hidden="true" />
          </a>
        </div>
        <div
          aria-hidden="true"
          className="relative hidden min-h-48 items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_75%_35%,#dfb68f_0%,#8d7865_25%,transparent_26%),linear-gradient(120deg,#d9e3df,#aab8ad_45%,#75877b)] sm:flex"
        >
          <div className="absolute inset-y-0 left-0 w-1/3 bg-white/25 blur-2xl" />
          <div className="rounded-full bg-white/30 p-8 text-6xl shadow-xl backdrop-blur-sm">🐕</div>
          <span className="absolute bottom-4 right-5 rounded-full bg-white/85 px-3 py-1 text-xs font-medium text-slate-700">
            {t("Gentle care, every visit")}
          </span>
        </div>
      </section>

      <section id="choose-service" className="mt-8 scroll-mt-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">{t("Choose a service")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("Select one service to update duration, price, and available times.")}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={t("Previous services")}
              onClick={() => scrollServices(-1)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={t("Next services")}
              onClick={() => scrollServices(1)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </div>
        {servicesError && (
          <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <span>{servicesError}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={retryServices}
            >
              {t("Retry")}
            </Button>
          </div>
        )}
        <div
          ref={carouselRef}
          className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-3"
        >
          {services.map((item) => {
            const selected = item.id === selectedServiceId
            return (
              <Card
                key={item.id}
                className={`min-h-36 w-[min(85vw,300px)] shrink-0 snap-start p-4 transition hover:border-[#fb4b1f] ${
                  selected ? "border-[#fb4b1f] bg-orange-50 dark:bg-orange-950/30" : "bg-card"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setSelectedServiceId(item.id)
                    setNotice("")
                  }}
                  className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fb4b1f]"
                >
                  <span
                    className={`flex h-12 items-center justify-center ${
                      selected ? "bg-background text-[#fb4b1f]" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {selected ? <Scissors size={20} /> : <Sparkles size={20} />}
                  </span>
                  <span className="mt-3 block font-semibold">{item.name}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t("{minutes} min · {description}", {
                      minutes: item.duration_minutes,
                      description: item.description,
                    })}
                  </span>
                  <span className={`mt-2 block text-sm font-medium ${selected ? "text-[#fb4b1f]" : ""}`}>
                    {formatPrice(item.price_vnd, language)}
                  </span>
                </button>
              </Card>
            )
          })}
          {isLoadingServices && (
            <p className="self-center text-sm text-muted-foreground">{t("Loading grooming services...")}</p>
          )}
          {!isLoadingServices && services.length === 0 && !servicesError && (
            <p className="self-center text-sm text-muted-foreground">{t("No services are available yet.")}</p>
          )}
        </div>
      </section>

      {service ? (
      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[1.8fr_0.95fr]">
        <Card className="rounded-none bg-card p-5 shadow-none sm:p-6">
          <CardHeader className="p-0">
            <CardTitle className="text-xl">{t("Appointment details")}</CardTitle>
            <CardDescription>
              {t("Complete the fields below. Availability updates after choosing a branch and date.")}
            </CardDescription>
          </CardHeader>

          <CardContent className="mt-5 grid gap-4 p-0 sm:grid-cols-2">
            <label className="block text-xs font-medium uppercase text-muted-foreground">
              {t("Pet name")}
              <Input
                required
                maxLength={120}
                value={petName}
                onChange={(event) => setPetName(event.target.value)}
                className="mt-2 h-11 rounded-none px-3 text-sm font-medium"
              />
            </label>
            <BookingSelect
              label="Select service"
              value={selectedServiceId}
              options={serviceOptions}
              onChange={(value) => {
                setSelectedServiceId(value)
                setNotice("")
              }}
              emphasized
            />
            {branches.length > 0 ? (
              <BookingSelect
                label="Branch / location"
                value={selectedBranchId}
                options={branchOptions}
                onChange={(value) => {
                  setSelectedBranchId(value)
                  setNotice("")
                }}
              />
            ) : (
              <p role={branchesError ? "alert" : "status"} className="text-sm text-muted-foreground">
                {branchesError || t("No branches available.")}
              </p>
            )}
            <BookingSelect
              label="Choose date"
              value={selectedDate}
              options={dateOptions}
              onChange={(value) => {
                setSelectedDate(value)
                setNotice("")
              }}
            />
          </CardContent>

          <fieldset className="mt-5">
            <legend className="text-xs font-medium uppercase text-muted-foreground">
              {t("Available times")}
            </legend>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {availableSlots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  aria-pressed={slot.id === selectedSlotId}
                  onClick={() => {
                    setSelectedSlotId(slot.id)
                    setNotice("")
                  }}
                  className={`flex min-h-14 flex-col items-center justify-center gap-1 border px-1 py-2 text-sm transition ${
                    slot.id === selectedSlotId
                      ? "border-[#fb4b1f] bg-[#fb4b1f] font-semibold text-white"
                      : "border-border bg-background text-foreground hover:border-[#fb4b1f]"
                  }`}
                >
                   <span className="font-semibold">{slot.starts_at.slice(0, 5)}</span>
                   <span
                     className={`rounded-full px-2 py-0.5 text-[11px] font-medium leading-none ${
                       slot.id === selectedSlotId
                         ? "bg-white/20 text-white"
                         : "bg-muted text-muted-foreground"
                     }`}
                   >
                     {t("Remaining: {count}", { count: slot.remaining })}
                   </span>
                </button>
              ))}
            </div>
            {availabilityLoading && (
              <p className="mt-2 text-xs text-muted-foreground">{t("Loading grooming services...")}</p>
            )}
            {!availabilityLoading && availableDates.length === 0 && (
              <p className="mt-2 text-xs text-muted-foreground">{t("No available dates.")}</p>
            )}
            {!availabilityLoading && availableDates.length > 0 && availableSlots.length === 0 && (
              <p className="mt-2 text-xs text-muted-foreground">{t("No available times for this service.")}</p>
            )}
            {availabilityError && (
              <p role="alert" className="mt-2 text-xs text-destructive">{availabilityError}</p>
            )}
            {branch && (
              <p className="mt-2 text-xs text-muted-foreground">
                <Clock3 className="mr-1 inline size-3.5" />
                {t("Times shown are available at {branch}.", { branch: branch.name })}
              </p>
            )}
          </fieldset>

          {user ? (
            profileLoading ? (
              <p className="mt-5 text-sm text-muted-foreground">{t("Loading profile...")}</p>
            ) : profile ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-medium uppercase text-muted-foreground">
                  {t("Customer name")}
                  <Input
                    readOnly
                    value={profile.full_name}
                    className="mt-2 h-11 rounded-none px-3 text-sm font-medium normal-case text-foreground"
                  />
                </label>
                <label className="block text-xs font-medium uppercase text-muted-foreground">
                  {t("Phone number")}
                  <Input
                    readOnly
                    value={profile.phone}
                    className="mt-2 h-11 rounded-none px-3 text-sm font-medium normal-case text-foreground"
                  />
                </label>
                <label className="block text-xs font-medium uppercase text-muted-foreground sm:col-span-2">
                  {t("Email")}
                  <Input
                    readOnly
                    type="email"
                    value={user.email}
                    className="mt-2 h-11 rounded-none px-3 text-sm font-medium normal-case text-foreground"
                  />
                </label>
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>{profileError || t("Save your name and phone in Account Overview before booking.")}</span>
                <Link to="/account" className="font-medium text-[#fb4b1f] underline">
                  {t("Manage profile")}
                </Link>
              </div>
            )
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium uppercase text-muted-foreground">
                {t("Customer name")}
                <Input
                  required
                  maxLength={120}
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  className="mt-2 h-11 rounded-none px-3 text-sm font-medium"
                />
              </label>
              <label className="block text-xs font-medium uppercase text-muted-foreground">
                {t("Phone number")}
                <Input
                  required
                  type="tel"
                  minLength={6}
                  maxLength={32}
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  className="mt-2 h-11 rounded-none px-3 text-sm font-medium"
                />
              </label>
              <label className="block text-xs font-medium uppercase text-muted-foreground sm:col-span-2">
                {t("Email (optional)")}
                <Input
                  type="email"
                  maxLength={255}
                  value={customerEmail}
                  onChange={(event) => setCustomerEmail(event.target.value)}
                  className="mt-2 h-11 rounded-none px-3 text-sm font-medium"
                />
              </label>
            </div>
          )}

          <label className="mt-5 block text-xs font-medium uppercase text-muted-foreground">
            {t("Booking note")}
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t("Add coat condition, behavior notes, or special requests...")}
              rows={3}
              className="mt-2 w-full resize-y rounded-md border border-input bg-background p-3 text-sm font-normal normal-case text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>

          <Card className="mt-5 rounded-none bg-muted/50 p-4 shadow-none">
            <h3 className="font-semibold">{t("{service} details", { service: service.name })}</h3>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="block text-xs uppercase text-muted-foreground">{t("Duration")}</span>
                <span className="mt-1 block font-medium">{t("{minutes} minutes", { minutes: service.duration_minutes })}</span>
              </div>
              <div>
                <span className="block text-xs uppercase text-muted-foreground">{t("Price")}</span>
                <span className="mt-1 block font-medium text-[#fb4b1f]">{formatPrice(service.price_vnd, language)}</span>
              </div>
            </div>
            <p className="mt-4 text-xs font-medium uppercase text-muted-foreground">{t("Before your visit")}</p>
            <p className="mt-2 text-sm leading-6">
              {t("Please arrive 10 minutes early. Bring {pet}'s vaccination record and mention any skin sensitivities.", { pet: petName })}
            </p>
          </Card>
        </Card>

        <Card className="border-border bg-card p-5 shadow-none sm:p-6 lg:sticky lg:top-5">
          <CardHeader className="p-0">
            <CardTitle className="text-xl">{t("Booking summary")}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
          <dl className="mt-5 space-y-4 text-sm">
            <div><dt className="text-xs uppercase text-muted-foreground">{t("Pet")}</dt><dd className="mt-1 font-medium">{petName || "—"}</dd></div>
            <div><dt className="text-xs uppercase text-muted-foreground">{t("Service")}</dt><dd className="mt-1 font-medium">{service.name}</dd></div>
            <div><dt className="text-xs uppercase text-muted-foreground">{t("Location")}</dt><dd className="mt-1 font-medium">{branch?.name ?? "—"}</dd></div>
            <div><dt className="text-xs uppercase text-muted-foreground">{t("Date & time")}</dt><dd className="mt-1 font-medium">{selectedDate || "—"} · {selectedSlot?.starts_at.slice(0, 5) ?? "—"}</dd></div>
            <div><dt className="text-xs uppercase text-muted-foreground">{t("Duration")}</dt><dd className="mt-1 font-medium">{t("{minutes} minutes", { minutes: service.duration_minutes })}</dd></div>
          </dl>
          <div className="mt-5 border-t border-border pt-4">
            <span className="text-xs uppercase text-muted-foreground">{t("Total price")}</span>
            <p className="mt-1 text-2xl font-bold text-[#fb4b1f]">{formatPrice(service.price_vnd, language)}</p>
          </div>
          {notice && (
            <p role="status" className="mt-4 flex gap-2 border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
              <Check className="size-4 shrink-0" /> {notice}
            </p>
          )}
          {bookingError && (
            <p role="alert" className="mt-4 border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {bookingError}
            </p>
          )}
          <Button
            type="button"
            onClick={() => {
              setBookingError("")
              setIsBookingConfirmationOpen(true)
            }}
            disabled={
              isBooking
              || !branch
              || !selectedSlot
              || !petName.trim()
              || profileLoading
              || (user ? !profile : !customerName.trim() || !customerPhone.trim())
            }
            className="mt-5 h-11 w-full rounded-none bg-[#fb4b1f] text-white hover:bg-[#e64018]"
          >
            {isBooking ? t("Loading...") : t("Book appointment")}
          </Button>
          </CardContent>
        </Card>
      </div>
      ) : (
        <Card className="mt-6 p-5 text-sm text-muted-foreground shadow-none" role={servicesError ? "alert" : "status"}>
          {servicesError || (isLoadingServices ? t("Loading grooming services...") : t("No services are available yet."))}
        </Card>
      )}

      <Dialog
        open={isBookingConfirmationOpen}
        onOpenChange={(open) => {
          if (!isBooking) setIsBookingConfirmationOpen(open)
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("Are you sure?")}</DialogTitle>
            <DialogDescription>
              {t("Please review your appointment details before confirming.")}
            </DialogDescription>
          </DialogHeader>
          <dl className="grid gap-3 rounded-md bg-muted/50 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">{t("Customer name")}</dt>
              <dd className="mt-1 font-medium">{user ? profile?.full_name : customerName}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("Phone number")}</dt>
              <dd className="mt-1 font-medium">{user ? profile?.phone : customerPhone}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("Email")}</dt>
              <dd className="mt-1 font-medium">{user?.email || customerEmail || t("Not provided")}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("Pet")}</dt>
              <dd className="mt-1 font-medium">{petName}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("Service")}</dt>
              <dd className="mt-1 font-medium">{service?.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("Location")}</dt>
              <dd className="mt-1 font-medium">{branch?.name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("Date & time")}</dt>
              <dd className="mt-1 font-medium">
                {selectedDate} · {selectedSlot?.starts_at.slice(0, 5)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("Total price")}</dt>
              <dd className="mt-1 font-medium text-[#fb4b1f]">
                {service ? formatPrice(service.price_vnd, language) : "—"}
              </dd>
            </div>
          </dl>
          {bookingError && (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {bookingError}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isBooking}
              onClick={() => setIsBookingConfirmationOpen(false)}
            >
              {t("Back to edit")}
            </Button>
            <Button
              type="button"
              disabled={isBooking}
              className="bg-[#fb4b1f] text-white hover:bg-[#e64018]"
              onClick={() => void submitBooking()}
            >
              {isBooking ? t("Loading...") : t("Confirm booking")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {user && (
        <section className="mt-8">
          <Card className="p-5 shadow-none">
            <CardTitle>{t("My grooming bookings")}</CardTitle>
            {bookingsError && (
              <p role="alert" className="mt-3 text-sm text-destructive">{bookingsError}</p>
            )}
            {bookingsLoading ? (
              <p className="mt-3 text-sm text-muted-foreground">{t("Loading bookings...")}</p>
            ) : bookings.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">{t("No bookings yet.")}</p>
            ) : (
              <div className="mt-3 space-y-3">
                {bookings.map((booking) => (
                  <div key={booking.id} className="border-t border-border pt-3 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <strong>{booking.service_name} · {booking.pet_name}</strong>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {booking.branch_name} · {booking.booking_date} · {booking.starts_at.slice(0, 5)}
                        </p>
                        {booking.status === "cancelled" && booking.cancellation_reason && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {t("Cancellation reason")}: {booking.cancellation_reason}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className="text-[#fb4b1f]">
                          {t(statusLabels[booking.status] ?? "Scheduled")}
                        </span>
                        {(booking.status === "pending" || booking.status === "accepted") && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={cancellingBookingId === booking.id}
                            onClick={() => void cancelBooking(booking.id)}
                          >
                            {t("Cancel booking")}
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </section>
      )}
    </div>
  )
}
