import { useEffect, useRef, useState } from "react"
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  Scissors,
  Sparkles,
} from "lucide-react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import groomingHero from "@/assets/grooming-hero.svg"
import {
  cancelCustomerGroomingBooking,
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
import { getCustomerPets, type PetProfile } from "@/api/pet-profiles"
import { createCheckout, getSavedPaymentIdFromError } from "@/api/orders"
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
import { useSeo } from "@/components/common/seo"

const translations: PageTranslations = {
  en: {
    "Book pet grooming": "Book pet grooming",
    "Book bathing, haircuts, and nail care for your dog or cat at a SenBox branch in Ho Chi Minh City, with clear prices and open time slots.": "Book bathing, haircuts, and nail care for your dog or cat at a SenBox branch in Ho Chi Minh City, with clear prices and open time slots.",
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
    "Fully booked": "Fully booked",
    "Checking availability...": "Checking availability...",
    "No available dates for this service at this branch.": "No available dates for this service at this branch.",
    "Choose another branch or service to find an open date.": "Choose another branch or service to find an open date.",
    "{count} time slots available for {date}.": "{count} time slots available for {date}.",
    "No time slots available for {date}. Choose another date, branch, or service.": "No time slots available for {date}. Choose another date, branch, or service.",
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
    "Contact information": "Contact information",
    Pet: "Pet",
    Location: "Location",
    "Date & time": "Date & time",
    "Total price": "Total price",
    "Book appointment": "Book appointment and pay",
    "Review and confirm appointment": "Review and confirm appointment",
    "Please review your appointment details before confirming.": "Review the appointment details, then continue to QR bank transfer payment. Availability is checked again before the booking is saved.",
    "Payment method": "Payment method",
    "QR bank transfer": "QR bank transfer",
    "Grooming appointments are paid by QR bank transfer.": "Grooming appointments are paid by QR bank transfer.",
    "Confirm booking": "Confirm and pay",
    "Back to edit": "Back to edit",
    "Cancel booking": "Cancel booking",
    "Cancellation reason": "Cancellation reason",
    "Could not cancel booking.": "Could not cancel booking.",
    "Not provided": "Not provided",
    "Loading...": "Loading...",
    "Pet name": "Pet name",
    "Choose pet": "Choose pet",
    "Pet type": "Pet type",
    Dog: "Dog",
    Cat: "Cat",
    "Add a pet before booking.": "Add a pet before booking.",
    "Add pet": "Add pet",
    "Could not load pets.": "Could not load pets.",
    "Loading pets...": "Loading pets...",
    "Customer name": "Customer name",
    "Phone number": "Phone number",
    Email: "Email",
    "Email address": "Email address",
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
    "Image credit: {credit}": "Image credit: {credit}",
    "Previous services": "Previous services",
    "Next services": "Next services",
    Retry: "Retry",
  },
  vi: {
    "Book pet grooming": "Đặt lịch grooming cho thú cưng",
    "Book bathing, haircuts, and nail care for your dog or cat at a SenBox branch in Ho Chi Minh City, with clear prices and open time slots.": "Đặt lịch tắm, cắt tỉa lông và cắt móng cho chó mèo tại chi nhánh SenBox ở TP. Hồ Chí Minh, giá rõ ràng và chọn khung giờ còn trống.",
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
    "Fully booked": "Đã kín",
    "Checking availability...": "Đang kiểm tra lịch trống...",
    "No available dates for this service at this branch.": "Dịch vụ này hiện không có ngày trống tại chi nhánh.",
    "Choose another branch or service to find an open date.": "Hãy chọn chi nhánh hoặc dịch vụ khác để tìm ngày còn lịch.",
    "{count} time slots available for {date}.": "Còn {count} khung giờ vào ngày {date}.",
    "No time slots available for {date}. Choose another date, branch, or service.": "Ngày {date} đã hết khung giờ. Hãy chọn ngày, chi nhánh hoặc dịch vụ khác.",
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
    "Contact information": "Thông tin khách hàng",
    Pet: "Thú cưng",
    Location: "Địa điểm",
    "Date & time": "Ngày & giờ",
    "Total price": "Tổng giá",
    "Book appointment": "Đặt lịch và thanh toán",
    "Review and confirm appointment": "Kiểm tra và xác nhận lịch hẹn",
    "Please review your appointment details before confirming.": "Vui lòng kiểm tra thông tin lịch hẹn, sau đó tiếp tục thanh toán bằng chuyển khoản QR. Khung giờ sẽ được kiểm tra lại trước khi lưu lịch.",
    "Payment method": "Phương thức thanh toán",
    "QR bank transfer": "Chuyển khoản QR",
    "Grooming appointments are paid by QR bank transfer.": "Lịch chăm sóc thú cưng được thanh toán bằng chuyển khoản QR.",
    "Confirm booking": "Xác nhận thanh toán",
    "Back to edit": "Quay lại chỉnh sửa",
    "Cancel booking": "Hủy lịch",
    "Cancellation reason": "Lý do hủy",
    "Could not cancel booking.": "Không thể hủy lịch.",
    "Not provided": "Chưa cung cấp",
    "Loading...": "Đang xử lý...",
    "Pet name": "Tên thú cưng",
    "Choose pet": "Chọn thú cưng",
    "Pet type": "Loài thú cưng",
    Dog: "Chó",
    Cat: "Mèo",
    "Add a pet before booking.": "Hãy thêm thú cưng trước khi đặt lịch.",
    "Add pet": "Thêm thú cưng",
    "Could not load pets.": "Không thể tải thú cưng.",
    "Loading pets...": "Đang tải thú cưng...",
    "Customer name": "Họ tên",
    "Phone number": "Số điện thoại",
    Email: "Email",
    "Email address": "Email",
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
    "Image credit: {credit}": "Ảnh: {credit}",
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
    <label className="block text-xs font-semibold uppercase tracking-wide text-foreground/80">
      {t(label)}
      <Select
        value={value}
        onValueChange={(nextValue) => {
          if (nextValue) onChange(nextValue)
        }}
      >
        <SelectTrigger className={`mt-2 h-11 w-full border-foreground/25 bg-background px-3 text-sm font-medium normal-case text-foreground ${emphasized ? "border-brand" : ""}`}>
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
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const t = useTranslations(translations)
  useSeo({
    title: t("Book pet grooming"),
    description: t("Book bathing, haircuts, and nail care for your dog or cat at a SenBox branch in Ho Chi Minh City, with clear prices and open time slots."),
    path: "/grooming/book",
  })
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
  const [pets, setPets] = useState<PetProfile[]>([])
  const [selectedPetId, setSelectedPetId] = useState("")
  const [petsLoading, setPetsLoading] = useState(Boolean(user))
  const [petsError, setPetsError] = useState("")
  const [guestSpecies, setGuestSpecies] = useState<"DOG" | "CAT">("DOG")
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
  const selectedPet = pets.find((pet) => pet.id === selectedPetId) ?? null
  const petName = user
    ? selectedPet?.name ?? ""
    : t(guestSpecies === "DOG" ? "Dog" : "Cat")
  const service = services.find((item) => item.id === selectedServiceId) ?? null
  const branch = branches.find((item) => item.id === selectedBranchId) ?? null
  const selectedSlot =
    availableSlots.find((slot) => slot.id === selectedSlotId && slot.remaining > 0) ?? null
  const availableSlotCount = availableSlots.filter((slot) => slot.remaining > 0).length
  const bookingCustomerName = user ? (profile?.full_name.trim() ?? "") : customerName.trim()
  const bookingCustomerPhone = user ? (profile?.phone.trim() ?? "") : customerPhone.trim()
  const bookingCustomerEmail = customerEmail.trim() || user?.email || ""
  const carouselRef = useRef<HTMLDivElement>(null)
  const serviceOptions = services.map((item) => ({ value: item.id, label: item.name }))
  const branchOptions = branches.map((item) => ({ value: item.id, label: item.name }))
  const dateOptions = availableDates.map((item) => ({
    value: item,
    label: new Date(`${item}T00:00:00`).toLocaleDateString(language === "vi" ? "vi-VN" : "en-US"),
  }))
  const petOptions = pets.map((pet) => ({
    value: pet.id,
    label: `${pet.name} · ${t(pet.species === "DOG" ? "Dog" : "Cat")}`,
  }))
  const speciesOptions = [
    { value: "DOG", label: t("Dog") },
    { value: "CAT", label: t("Cat") },
  ]

  useEffect(() => {
    if (user?.email) {
      setCustomerEmail((current) => current || user.email)
    }
  }, [user?.email])

  useEffect(() => {
    if (!user || searchParams.get("resume") !== "1") return
    const savedDraft = sessionStorage.getItem("senbox_grooming_draft")
    if (!savedDraft) return
    try {
      const draft: unknown = JSON.parse(savedDraft)
      if (typeof draft !== "object" || draft === null) {
        throw new Error("Invalid grooming booking draft")
      }
      const values = draft as Record<string, unknown>
      if (values.petSpecies === "DOG" || values.petSpecies === "CAT") setGuestSpecies(values.petSpecies)
      if (typeof values.petId === "string") setSelectedPetId(values.petId)
      if (typeof values.note === "string") setNote(values.note)
      if (typeof values.branchId === "string") setSelectedBranchId(values.branchId)
      if (typeof values.serviceId === "string") setSelectedServiceId(values.serviceId)
      if (typeof values.date === "string") setSelectedDate(values.date)
      if (typeof values.slotId === "string") setSelectedSlotId(values.slotId)
      if (typeof values.customerName === "string") setCustomerName(values.customerName)
      if (typeof values.customerPhone === "string") setCustomerPhone(values.customerPhone)
      if (typeof values.customerEmail === "string") setCustomerEmail(values.customerEmail)
      sessionStorage.removeItem("senbox_grooming_draft")
    } catch (error: unknown) {
      console.error("Could not restore the guest grooming booking draft.", error)
      setBookingError(t("Availability could not be loaded."))
    }
  }, [user, searchParams, language])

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
      setPets([])
      setPetsLoading(false)
      setPetsError("")
      return () => {
        cancelled = true
      }
    }

    setPetsLoading(true)
    setPetsError("")
    getCustomerPets()
      .then((loadedPets) => {
        if (cancelled) return
        setPets(loadedPets)
        setSelectedPetId((current) =>
          loadedPets.some((pet) => pet.id === current) ? current : loadedPets[0]?.id ?? "",
        )
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          console.error("Could not load customer pets.", error)
          setPetsError(t("Could not load pets."))
        }
      })
      .finally(() => {
        if (!cancelled) setPetsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user?.id, language])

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
          slots.some((slot) => slot.id === current && slot.remaining > 0)
            ? current
            : slots.find((slot) => slot.remaining > 0)?.id ?? "",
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
    if (!service || !branch || !selectedSlot || selectedSlot.remaining <= 0 || !petName.trim()) return
    if (user && !selectedPet) return
    if (!bookingCustomerName || !bookingCustomerPhone || !bookingCustomerEmail) {
      setBookingError(t("Profile information is incomplete."))
      return
    }
    setIsBooking(true)
    setBookingError("")
    setNotice("")
    try {
      const payment = await createCheckout({
        payment_method: "PAYOS",
        customer_email: bookingCustomerEmail,
        grooming: {
          slot_id: selectedSlot.id,
          pet_name: petName.trim(),
          note,
          customer_name: bookingCustomerName,
          customer_phone: bookingCustomerPhone,
          customer_email: bookingCustomerEmail,
        },
      })
      sessionStorage.removeItem("senbox_grooming_draft")
      setIsBookingConfirmationOpen(false)
      navigate(`/payment/${encodeURIComponent(payment.id)}`)
    } catch (error: unknown) {
      const savedPaymentId = getSavedPaymentIdFromError(error)
      if (savedPaymentId) {
        sessionStorage.removeItem("senbox_grooming_draft")
        setIsBookingConfirmationOpen(false)
        navigate(`/payment/${encodeURIComponent(savedPaymentId)}`)
      } else {
        setBookingError(
          getGroomingBookingErrorMessage(error, t("Availability could not be loaded.")),
        )
      }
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
            refreshedSlots.some((slot) => slot.id === current && slot.remaining > 0)
              ? current
              : refreshedSlots.find((slot) => slot.remaining > 0)?.id ?? "",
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
    <div className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
      <p className="text-xs text-muted-foreground">{t("Home / Grooming / Book a service")}</p>

      <section className="mt-3 grid overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-tint-leaf via-tint-sky to-tint-rose sm:grid-cols-[1.25fr_0.75fr]">
        <div className="flex flex-col justify-center p-6 sm:p-8">
          <span className="w-fit rounded-full bg-card/80 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-ink-leaf">
            {t("SenBox Grooming")}
          </span>
          <h1 className="mt-3 text-2xl font-extrabold sm:text-3xl">{t("Professional care, less stress for your pet")}</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-foreground/75">
            {t("Choose a trusted care service, branch, and time that works for you and your pet.")}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href="#choose-service"
              className="inline-flex w-fit items-center gap-2 rounded-[10px] bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              {t("Explore services")} <Sparkles size={16} aria-hidden="true" />
            </a>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground/70">
              <Check className="size-4 text-ink-leaf" aria-hidden="true" />
              {t("Gentle care, every visit")}
            </span>
          </div>
        </div>
        <div className="hidden items-center justify-center p-4 sm:flex">
          <img src={groomingHero} alt="" className="h-44 w-full object-contain lg:h-52" />
        </div>
      </section>

      <section id="choose-service" className="mt-6 scroll-mt-28 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-tint-sky text-sm text-ink-sky">1</span>
              {t("Choose a service")}
            </h2>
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
          className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth p-1 pb-3"
        >
          {services.map((item) => {
            const selected = item.id === selectedServiceId
            return (
              <Card
                key={item.id}
                className={`relative min-h-36 w-[min(85vw,280px)] shrink-0 snap-start gap-0 rounded-2xl bg-card p-3 transition hover:shadow-md ${
                  selected ? "border-brand shadow-md ring-2 ring-brand" : "border-border hover:border-brand/60"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setSelectedServiceId(item.id)
                    setNotice("")
                  }}
                  className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  {selected && (
                    <span aria-hidden="true" className="absolute right-5 top-5 z-10 grid size-6 place-items-center rounded-full bg-brand text-white shadow">
                      <Check className="size-4" strokeWidth={3} />
                    </span>
                  )}
                  <span className="block h-36 overflow-hidden rounded-xl bg-tint-sky">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-muted-foreground">
                        {selected ? <Scissors size={24} /> : <Sparkles size={24} />}
                      </span>
                    )}
                  </span>
                  <span className="mt-3 block font-semibold">{item.name}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {t("{minutes} min · {description}", {
                      minutes: item.duration_minutes,
                      description: item.description,
                    })}
                  </span>
                  <span className="mt-2 inline-block rounded-full bg-tint-rose px-2.5 py-0.5 text-sm font-bold text-ink-rose">
                    {formatPrice(item.price_vnd, language)}
                  </span>
                </button>
                {item.image_attribution && item.image_source_url && (
                  <a
                    href={item.image_source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 block text-xs text-muted-foreground underline-offset-4 hover:underline"
                  >
                    {t("Image credit: {credit}", { credit: item.image_attribution })}
                  </a>
                )}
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
        <Card className="rounded-2xl border-border bg-card p-5 shadow-none sm:p-6">
          <CardHeader className="p-0">
            <CardTitle className="flex items-center gap-2 text-xl">
              <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-tint-leaf text-sm text-ink-leaf">2</span>
              {t("Appointment details")}
            </CardTitle>
            <CardDescription>
              {t("Complete the fields below. Availability updates after choosing a branch and date.")}
            </CardDescription>
          </CardHeader>

          <CardContent className="mt-5 grid gap-4 p-0 sm:grid-cols-2">
            {user ? (
              petsLoading ? (
                <p className="text-sm text-muted-foreground">{t("Loading pets...")}</p>
              ) : petsError ? (
                <p role="alert" className="text-sm text-destructive">{petsError}</p>
              ) : pets.length === 0 ? (
                <div className="text-sm">
                  <p>{t("Add a pet before booking.")}</p>
                  <Link to="/pet-profile/create" className="mt-1 inline-block font-medium text-primary underline">
                    {t("Add pet")}
                  </Link>
                </div>
              ) : (
                <BookingSelect
                  label="Choose pet"
                  value={selectedPetId}
                  options={petOptions}
                  onChange={setSelectedPetId}
                />
              )
            ) : (
              <BookingSelect
                label="Pet type"
                value={guestSpecies}
                options={speciesOptions}
                onChange={(value) => {
                  if (value === "DOG" || value === "CAT") setGuestSpecies(value)
                }}
              />
            )}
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
                setAvailabilityError("")
                setNotice("")
              }}
            />
          </CardContent>

          <fieldset className="mt-5">
            <legend className="text-xs font-semibold uppercase tracking-wide text-foreground/80">
              {t("Available times")}
            </legend>
            {availabilityLoading && (
              <p
                role="status"
                className="mt-3 flex items-center gap-2 rounded-xl bg-tint-sky p-3 text-sm font-medium text-ink-sky"
              >
                <Clock3 aria-hidden="true" className="size-4 animate-pulse" />
                {t("Checking availability...")}
              </p>
            )}
            {!availabilityLoading && availabilityError && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm font-medium text-destructive"
              >
                {availabilityError}
              </p>
            )}
            {!availabilityLoading && !availabilityError && selectedBranchId && selectedServiceId && !selectedDate && availableDates.length === 0 && (
              <div
                role="status"
                className="mt-3 rounded-xl bg-tint-sun p-3 text-sm text-foreground"
              >
                <p className="font-semibold">{t("No available dates for this service at this branch.")}</p>
                <p className="mt-1 text-muted-foreground">{t("Choose another branch or service to find an open date.")}</p>
              </div>
            )}
            {!availabilityLoading && !availabilityError && selectedDate && (
              <p
                role="status"
                className={`mt-3 flex items-center gap-2 rounded-xl p-3 text-sm font-semibold ${
                  availableSlotCount > 0
                    ? "bg-tint-leaf text-ink-leaf"
                    : "bg-tint-sun text-ink-sun"
                }`}
              >
                {availableSlotCount > 0 ? (
                  <Check aria-hidden="true" className="size-4 shrink-0" />
                ) : (
                  <Clock3 aria-hidden="true" className="size-4 shrink-0" />
                )}
                {availableSlotCount > 0
                  ? t("{count} time slots available for {date}.", {
                      count: availableSlotCount,
                      date: dateOptions.find((option) => option.value === selectedDate)?.label ?? selectedDate,
                    })
                  : t("No time slots available for {date}. Choose another date, branch, or service.", {
                      date: dateOptions.find((option) => option.value === selectedDate)?.label ?? selectedDate,
                    })}
              </p>
            )}
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {availableSlots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  disabled={slot.remaining <= 0}
                  aria-pressed={slot.id === selectedSlotId}
                  aria-label={`${slot.starts_at.slice(0, 5)} · ${
                    slot.remaining > 0
                      ? t("Remaining: {count}", { count: slot.remaining })
                      : t("Fully booked")
                  }`}
                  onClick={() => {
                    setSelectedSlotId(slot.id)
                    setNotice("")
                  }}
                  className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-sm transition ${
                    slot.id === selectedSlotId && slot.remaining > 0
                      ? "border-primary bg-primary font-semibold text-primary-foreground shadow-sm"
                      : slot.remaining > 0
                        ? "border-border bg-card text-foreground hover:border-ink-leaf hover:bg-tint-leaf"
                        : "cursor-not-allowed border-dashed border-border bg-muted/60 text-muted-foreground"
                  }`}
                >
                  <span className="font-semibold">{slot.starts_at.slice(0, 5)}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium leading-none ${
                      slot.id === selectedSlotId && slot.remaining > 0
                        ? "bg-white/20 text-white"
                        : slot.remaining > 0
                          ? "bg-tint-leaf text-ink-leaf"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {slot.remaining > 0
                      ? t("Remaining: {count}", { count: slot.remaining })
                      : t("Fully booked")}
                  </span>
                </button>
              ))}
            </div>
            {branch && availableSlotCount > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                <Clock3 className="mr-1 inline size-3.5" />
                {t("Times shown are available at {branch}.", { branch: branch.name })}
              </p>
            )}
          </fieldset>

          {user && !profileLoading && (!profile || !bookingCustomerName || !bookingCustomerPhone) && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>{profileError || t("Save your name and phone in Account Overview before booking.")}</span>
              <Link to="/account" className="font-medium text-primary underline">
                {t("Manage profile")}
              </Link>
            </div>
          )}

          <label className="mt-5 block text-xs font-semibold uppercase tracking-wide text-foreground/80">
            {t("Booking note")}
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t("Add coat condition, behavior notes, or special requests...")}
              rows={3}
              className="mt-2 w-full resize-y rounded-md border border-input bg-card p-3 text-sm font-normal normal-case text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>

          <Card className="mt-5 gap-0 rounded-2xl border-0 bg-tint-sky p-4 shadow-none">
            <h3 className="font-semibold">{t("{service} details", { service: service.name })}</h3>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="block text-xs font-medium uppercase text-foreground/75">{t("Duration")}</span>
                <span className="mt-1 block font-medium">{t("{minutes} minutes", { minutes: service.duration_minutes })}</span>
              </div>
              <div>
                <span className="block text-xs font-medium uppercase text-foreground/75">{t("Price")}</span>
                <span className="mt-1 block font-medium text-primary">{formatPrice(service.price_vnd, language)}</span>
              </div>
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-foreground/80">{t("Before your visit")}</p>
            <p className="mt-2 text-sm leading-6">
              {t("Please arrive 10 minutes early. Bring {pet}'s vaccination record and mention any skin sensitivities.", { pet: petName })}
            </p>
          </Card>
        </Card>

        <Card className="gap-0 overflow-hidden rounded-2xl border-border bg-card p-0 shadow-none lg:sticky lg:top-28">
          <CardHeader className="bg-gradient-to-r from-tint-rose to-tint-sun px-5 py-4 sm:px-6">
            <CardTitle className="flex items-center gap-2 text-xl">
              <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-card text-sm text-ink-rose">3</span>
              {t("Booking summary")}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
          <dl className="mt-5 space-y-4 text-sm">
            <div><dt className="text-xs font-medium uppercase text-foreground/75">{t("Pet")}</dt><dd className="mt-1 font-medium">{petName || "—"}</dd></div>
            <div><dt className="text-xs font-medium uppercase text-foreground/75">{t("Service")}</dt><dd className="mt-1 font-medium">{service.name}</dd></div>
            <div><dt className="text-xs font-medium uppercase text-foreground/75">{t("Location")}</dt><dd className="mt-1 font-medium">{branch?.name ?? "—"}</dd></div>
            <div><dt className="text-xs font-medium uppercase text-foreground/75">{t("Date & time")}</dt><dd className="mt-1 font-medium">{selectedDate || "—"} · {selectedSlot?.starts_at.slice(0, 5) ?? "—"}</dd></div>
            <div><dt className="text-xs font-medium uppercase text-foreground/75">{t("Duration")}</dt><dd className="mt-1 font-medium">{t("{minutes} minutes", { minutes: service.duration_minutes })}</dd></div>
          </dl>
          <div className="mt-5 border-t border-border pt-4">
            <span className="text-xs font-medium uppercase text-foreground/75">{t("Total price")}</span>
            <p className="mt-1 text-2xl font-bold text-primary">{formatPrice(service.price_vnd, language)}</p>
          </div>
          {notice && (
            <p role="status" className="mt-4 flex gap-2 rounded-xl bg-tint-leaf p-3 text-sm text-ink-leaf">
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
              || selectedSlot.remaining <= 0
              || !petName.trim()
              || petsLoading
              || Boolean(petsError)
              || profileLoading
              || Boolean(user && (!profile || !bookingCustomerName || !bookingCustomerPhone))
            }
            className="mt-5 h-11 w-full bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {isBooking ? t("Loading...") : t("Book appointment")}
          </Button>
          </CardContent>
        </Card>
      </div>
      ) : (
        <Card className="mt-6 rounded-2xl p-5 text-sm text-muted-foreground shadow-none" role={servicesError ? "alert" : "status"}>
          {servicesError || (isLoadingServices ? t("Loading grooming services...") : t("No services are available yet."))}
        </Card>
      )}

      <Dialog
        open={isBookingConfirmationOpen}
        onOpenChange={(open) => {
          if (!isBooking) setIsBookingConfirmationOpen(open)
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("Review and confirm appointment")}</DialogTitle>
            <DialogDescription>
              {t("Please review your appointment details before confirming.")}
            </DialogDescription>
          </DialogHeader>
          <section className="rounded-md bg-muted/50 p-4">
            <h3 className="mb-3 text-sm font-semibold">{t("Contact information")}</h3>
            {user ? (
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">{t("Customer name")}</dt>
                  <dd className="mt-1 font-medium">{profile?.full_name || "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">{t("Phone number")}</dt>
                  <dd className="mt-1 font-medium">{profile?.phone || "—"}</dd>
                </div>
                <div className="sm:col-span-2">
                  <label className="grid gap-1.5 text-xs font-medium text-foreground">
                    {t("Email address")}
                    <Input
                      required
                      type="email"
                      maxLength={255}
                      autoComplete="email"
                      value={customerEmail}
                      onChange={(event) => setCustomerEmail(event.target.value)}
                      className="h-10 text-sm"
                    />
                  </label>
                </div>
              </dl>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-medium text-foreground">
                  {t("Customer name")}
                  <Input
                    required
                    maxLength={120}
                    autoComplete="name"
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                    className="h-10 text-sm"
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-medium text-foreground">
                  {t("Phone number")}
                  <Input
                    required
                    type="tel"
                    minLength={6}
                    maxLength={32}
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(event) => setCustomerPhone(event.target.value)}
                    className="h-10 text-sm"
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-medium text-foreground sm:col-span-2">
                  {t("Email address")}
                  <Input
                    required
                    type="email"
                    maxLength={255}
                    autoComplete="email"
                    value={customerEmail}
                    onChange={(event) => setCustomerEmail(event.target.value)}
                    className="h-10 text-sm"
                  />
                </label>
              </div>
            )}
          </section>
          <dl className="grid gap-3 rounded-md border border-border p-4 text-sm sm:grid-cols-2">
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
              <dd className="mt-1 font-medium text-primary">
                {service ? formatPrice(service.price_vnd, language) : "—"}
              </dd>
            </div>
          </dl>
          <div className="flex items-start gap-3 rounded-md border border-primary/30 bg-primary/5 p-3">
            <CreditCard aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <p className="text-xs font-medium text-muted-foreground">{t("Payment method")}</p>
              <p className="mt-1 font-semibold">{t("QR bank transfer")}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("Grooming appointments are paid by QR bank transfer.")}
              </p>
            </div>
          </div>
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
              className="bg-primary text-primary-foreground hover:bg-primary/90"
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
                        <span className="text-primary">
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
