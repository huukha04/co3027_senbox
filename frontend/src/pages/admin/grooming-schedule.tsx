import { useEffect, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import {
  getAdminGroomingBranches,
  getAdminGroomingSchedule,
  getAdminGroomingScheduleDays,
  getGroomingBookingErrorMessage,
  updateAdminGroomingDay,
  updateAdminGroomingSlot,
  type GroomingBranch,
  type GroomingSchedule,
} from "@/api/grooming-bookings"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"
import { getAdminGroomingServices, type GroomingService } from "@/api/grooming-services"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"

const translations: PageTranslations = {
  en: {
    "Admin / Grooming": "Admin / Grooming",
    "Open schedule": "Open schedule",
    "Configure booking days and service-specific time slots. New days and slots are closed by default.": "Configure booking days and service-specific time slots. New days and slots are closed by default.",
    Branch: "Branch",
    Date: "Date",
    "Booking days": "Booking days",
    "Select a day to set up its booking schedule.": "Select a day to set up its booking schedule.",
    "Previous dates": "Previous dates",
    "Next dates": "Next dates",
    Today: "Today",
    Open: "Open",
    Closed: "Not open",
    "Open this day": "Open this day",
    "Close this day": "Close this day",
    "Booking day": "Booking day",
    "Open for bookings": "Open for bookings",
    "Closed by default": "Closed by default",
    "Time slots": "Time slots",
    "Fixed times run from 08:00 to 18:00 every two hours; 18:00 is closing time. Opening a day creates 08:00, 10:00, 12:00, 14:00, and 16:00 for each active service, with one place each.": "Fixed times run from 08:00 to 18:00 every two hours; 18:00 is closing time. Opening a day creates 08:00, 10:00, 12:00, 14:00, and 16:00 for each active service, with one place each.",
    Service: "Service",
    Capacity: "Capacity",
    "Saving...": "Saving...",
    "Save slot": "Save slot",
    "Lock slot": "Lock slot",
    "Unlock slot": "Unlock slot",
    "Accepting bookings": "Accepting bookings",
    Locked: "Locked",
    "Booked / capacity": "Booked / capacity",
    Enabled: "Enabled",
    Disabled: "Disabled",
    "Loading schedule...": "Loading schedule...",
    "No active branches. Add or activate a branch first.": "No active branches. Add or activate a branch first.",
    "No active services. Add and activate a service first.": "No active services. Add and activate a service first.",
    "No slots configured for this date.": "Open the day to create its fixed time slots.",
    "Open the day before enabling slots.": "Open the day before enabling slots.",
    "Could not load grooming schedule.": "Could not load grooming schedule.",
    "Could not save grooming schedule.": "Could not save grooming schedule.",
    "Could not load branches or services.": "Could not load branches or services.",
    Retry: "Retry",
  },
  vi: {
    "Admin / Grooming": "Quản trị / Chăm sóc thú cưng",
    "Open schedule": "Quản lý lịch mở",
    "Configure booking days and service-specific time slots. New days and slots are closed by default.": "Cấu hình ngày nhận lịch và khung giờ riêng theo dịch vụ. Ngày và khung giờ mới mặc định đóng.",
    Branch: "Chi nhánh",
    Date: "Ngày",
    "Booking days": "Lịch nhận đặt",
    "Select a day to set up its booking schedule.": "Chọn ngày để thiết lập lịch nhận đặt.",
    "Previous dates": "Các ngày trước",
    "Next dates": "Các ngày tiếp",
    Today: "Hôm nay",
    Open: "Đã mở",
    Closed: "Chưa mở",
    "Open this day": "Mở nhận lịch ngày này",
    "Close this day": "Đóng ngày này",
    "Booking day": "Lịch trong ngày",
    "Open for bookings": "Mở nhận đặt lịch",
    "Closed by default": "Mặc định đóng",
    "Time slots": "Khung giờ",
    "Fixed times run from 08:00 to 18:00 every two hours; 18:00 is closing time. Opening a day creates 08:00, 10:00, 12:00, 14:00, and 16:00 for each active service, with one place each.": "Khung giờ cố định cách nhau 2 tiếng từ 08:00 đến 18:00; 18:00 là giờ kết thúc. Mở ngày sẽ tạo sẵn 08:00, 10:00, 12:00, 14:00 và 16:00 cho từng dịch vụ, mỗi khung có 1 chỗ.",
    Service: "Dịch vụ",
    Capacity: "Số chỗ",
    "Saving...": "Đang lưu...",
    "Save slot": "Lưu khung giờ",
    "Lock slot": "Khóa khung giờ",
    "Unlock slot": "Mở lại khung giờ",
    "Accepting bookings": "Đang nhận đặt",
    Locked: "Đã khóa",
    "Booked / capacity": "Đã đặt / Sức chứa",
    Enabled: "Đang mở",
    Disabled: "Đang đóng",
    "Loading schedule...": "Đang tải lịch...",
    "No active branches. Add or activate a branch first.": "Chưa có chi nhánh hoạt động. Hãy thêm hoặc kích hoạt chi nhánh trước.",
    "No active services. Add and activate a service first.": "Chưa có dịch vụ hoạt động. Hãy thêm và kích hoạt dịch vụ trước.",
    "No slots configured for this date.": "Chưa cấu hình khung giờ cho ngày này.",
    "Open the day before enabling slots.": "Hãy mở ngày trước khi mở khung giờ.",
    "Could not load grooming schedule.": "Không thể tải lịch chăm sóc.",
    "Could not save grooming schedule.": "Không thể lưu lịch chăm sóc.",
    "Could not load branches or services.": "Không thể tải chi nhánh hoặc dịch vụ.",
    Retry: "Thử lại",
  },
}

type SlotEdit = { capacity: number; is_enabled: boolean }

function groupSlotsByTime(slots: GroomingSchedule["slots"]) {
  const slotsByTime = new Map<string, GroomingSchedule["slots"]>()
  for (const slot of slots) {
    const startsAt = slot.starts_at.slice(0, 5)
    const timeSlots = slotsByTime.get(startsAt)
    if (timeSlots) {
      timeSlots.push(slot)
    } else {
      slotsByTime.set(startsAt, [slot])
    }
  }
  return Array.from(slotsByTime.entries()).sort(([first], [second]) => first.localeCompare(second))
}

function localToday() {
  const now = new Date()
  return formatLocalDate(now)
}

function formatLocalDate(value: Date) {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, "0")
  const day = String(value.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function addDays(dateString: string, count: number) {
  const value = new Date(`${dateString}T00:00:00`)
  value.setDate(value.getDate() + count)
  return value
}

export default function GroomingSchedulePage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [branches, setBranches] = useState<GroomingBranch[]>([])
  const [services, setServices] = useState<GroomingService[]>([])
  const [branchId, setBranchId] = useState("")
  const [bookingDate, setBookingDate] = useState(localToday)
  const [dateWindowStart, setDateWindowStart] = useState(localToday)
  const [openDates, setOpenDates] = useState<string[] | null>(null)
  const [schedule, setSchedule] = useState<GroomingSchedule | null>(null)
  const [slotEdits, setSlotEdits] = useState<Record<string, SlotEdit>>({})
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [loadingSchedule, setLoadingSchedule] = useState(false)
  const [savingDay, setSavingDay] = useState(false)
  const [savingSlot, setSavingSlot] = useState(false)
  const [error, setError] = useState("")
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([getAdminGroomingBranches(), getAdminGroomingServices()])
      .then(([loadedBranches, loadedServices]) => {
        if (cancelled) return
        const activeBranches = loadedBranches.filter((branch) => branch.is_active)
        const activeServices = loadedServices.filter((service) => service.status === "active")
        setBranches(activeBranches)
        setServices(activeServices)
        setBranchId((current) => current || activeBranches[0]?.id || "")
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(
            getGroomingBookingErrorMessage(
              cause,
              translations[language]["Could not load branches or services."],
            ),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingOptions(false)
      })
    return () => {
      cancelled = true
    }
  }, [language, refresh])

  useEffect(() => {
    if (!branchId) return
    let cancelled = false
    const endDate = formatLocalDate(addDays(dateWindowStart, 4))
    getAdminGroomingScheduleDays(branchId, dateWindowStart, endDate)
      .then((days) => {
        if (!cancelled) {
          setOpenDates(days.filter((day) => day.is_open).map((day) => day.booking_date))
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(
            getGroomingBookingErrorMessage(
              cause,
              translations[language]["Could not load grooming schedule."],
            ),
          )
        }
      })
    return () => {
      cancelled = true
    }
  }, [branchId, dateWindowStart, language, refresh])

  useEffect(() => {
    if (!branchId || !bookingDate) {
      return
    }
    let cancelled = false
    getAdminGroomingSchedule(branchId, bookingDate)
      .then((result) => {
        if (cancelled) return
        setSchedule(result)
        setSlotEdits(Object.fromEntries(
          result.slots.map((slot) => [slot.id, { capacity: slot.capacity, is_enabled: slot.is_enabled }]),
        ))
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(
            getGroomingBookingErrorMessage(
              cause,
              translations[language]["Could not load grooming schedule."],
            ),
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSchedule(false)
      })
    return () => {
      cancelled = true
    }
  }, [branchId, bookingDate, language, refresh])

  async function reloadSchedule() {
    if (!branchId || !bookingDate) return
    const result = await getAdminGroomingSchedule(branchId, bookingDate)
    setSchedule(result)
    setSlotEdits(Object.fromEntries(
      result.slots.map((slot) => [slot.id, { capacity: slot.capacity, is_enabled: slot.is_enabled }]),
    ))
  }

  function moveDateWindow(offset: -1 | 1) {
    let nextStart = addDays(dateWindowStart, offset * 5)
    if (formatLocalDate(nextStart) < localToday()) {
      nextStart = new Date(`${localToday()}T00:00:00`)
    }
    const nextStartValue = formatLocalDate(nextStart)
    const nextEndValue = formatLocalDate(addDays(nextStartValue, 4))
    if (nextStartValue === dateWindowStart) return

    setDateWindowStart(nextStartValue)
    setOpenDates(null)
    setSchedule(null)
    setLoadingSchedule(true)
    setError("")
    if (bookingDate < nextStartValue || bookingDate > nextEndValue) {
      setBookingDate(nextStartValue)
    }
  }

  function selectBookingDate(date: string) {
    if (date === bookingDate) return
    setBookingDate(date)
    setSchedule(null)
    setLoadingSchedule(true)
    setError("")
  }

  function retryOptions() {
    setLoadingOptions(true)
    setError("")
    setRefresh((value) => value + 1)
  }

  async function changeDayOpen(isOpen: boolean) {
    setSavingDay(true)
    setError("")
    try {
      await updateAdminGroomingDay({ branch_id: branchId, booking_date: bookingDate, is_open: isOpen })
      await reloadSchedule()
      setOpenDates((current) => {
        const dates = current ?? []
        return isOpen
          ? dates.includes(bookingDate) ? dates : [...dates, bookingDate]
          : dates.filter((date) => date !== bookingDate)
      })
    } catch (cause: unknown) {
      setError(getGroomingBookingErrorMessage(cause, t("Could not save grooming schedule.")))
    } finally {
      setSavingDay(false)
    }
  }

  async function saveSlot(slotId: string, changes?: Partial<SlotEdit>) {
    const currentEdit = slotEdits[slotId]
    const edit = currentEdit ? { ...currentEdit, ...changes } : undefined
    if (!edit) return
    setSavingSlot(true)
    setError("")
    try {
      const result = await updateAdminGroomingSlot(slotId, branchId, bookingDate, edit)
      setSchedule(result)
      setSlotEdits(Object.fromEntries(
        result.slots.map((slot) => [slot.id, { capacity: slot.capacity, is_enabled: slot.is_enabled }]),
      ))
    } catch (cause: unknown) {
      setError(getGroomingBookingErrorMessage(cause, t("Could not save grooming schedule.")))
    } finally {
      setSavingSlot(false)
    }
  }

  const selectedBranch = branches.find((branch) => branch.id === branchId)
  const visibleDates = Array.from({ length: 5 }, (_, index) => {
    const date = formatLocalDate(addDays(dateWindowStart, index))
    return {
      date,
      label: new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-US", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(new Date(`${date}T00:00:00`)),
      isToday: date === localToday(),
      isOpen: openDates?.includes(date) ?? false,
    }
  })

  return (
    <div className="space-y-5">
      <header>
        <p className="text-xs text-muted-foreground">{t("Admin / Grooming")}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{t("Open schedule")}</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          {t("Configure booking days and service-specific time slots. New days and slots are closed by default.")}
        </p>
      </header>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <p role="alert">{error}</p>
          <Button type="button" size="sm" variant="outline" onClick={retryOptions}>
            {t("Retry")}
          </Button>
        </div>
      )}

      {!loadingOptions && branches.length === 0 && (
        <Card className="p-5 text-sm text-muted-foreground">{t("No active branches. Add or activate a branch first.")}</Card>
      )}
      {!loadingOptions && services.length === 0 && (
        <Card className="p-5 text-sm text-muted-foreground">{t("No active services. Add and activate a service first.")}</Card>
      )}

      <div className="max-w-md">
        <label className="grid gap-1.5 text-sm font-medium">
          {t("Branch")}
          <Select
            value={branchId}
            onValueChange={(value) => {
              if (value) {
                setSchedule(null)
                setLoadingSchedule(true)
                setError("")
                setBranchId(value)
              }
            }}
            disabled={branches.length === 0}
          >
            <SelectTrigger aria-label={selectedBranch?.name ?? t("Branch")}>
              <span className="min-w-0 flex-1 truncate">
                {selectedBranch?.name ?? t("Branch")}
              </span>
            </SelectTrigger>
            <SelectContent>
              {branches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </label>
      </div>

      <Card className="gap-4 border-border shadow-none">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">{t("Booking days")}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("Select a day to set up its booking schedule.")}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={t("Previous dates")}
              disabled={dateWindowStart === localToday()}
              onClick={() => moveDateWindow(-1)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={t("Next dates")}
              onClick={() => moveDateWindow(1)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-5 gap-2">
          {visibleDates.map(({ date, label, isToday, isOpen }) => (
            <button
              key={date}
              type="button"
              aria-pressed={bookingDate === date}
              onClick={() => selectBookingDate(date)}
              className={`min-w-0 rounded-lg border px-1.5 py-3 text-center transition-colors sm:px-3 ${
                bookingDate === date
                  ? "border-[#fb4b1f] bg-orange-500/10 ring-1 ring-[#fb4b1f]"
                  : isOpen
                    ? "border-emerald-500/50 bg-emerald-500/5 hover:bg-emerald-500/10"
                    : "border-border bg-background hover:bg-muted/50"
              }`}
            >
              {isToday && (
                <span className="block text-[10px] font-semibold text-[#fb4b1f] sm:text-xs">
                  {t("Today")}
                </span>
              )}
              <span className="block truncate text-xs font-semibold sm:text-sm">{label}</span>
              <span className={`mt-1 block truncate text-[10px] sm:text-xs ${
                isOpen ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"
              }`}>
                {t(isOpen ? "Open" : "Closed")}
              </span>
            </button>
          ))}
        </CardContent>
      </Card>

      {selectedBranch && !schedule && !error && (
        <p className="text-sm text-muted-foreground">{t("Loading schedule...")}</p>
      )}

      {selectedBranch && schedule && (
        <>
          <Card className="gap-3 border-border shadow-none">
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle className="text-base">{t("Booking day")}</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">{selectedBranch.name} · {bookingDate}</p>
              </div>
              <Badge variant={schedule.is_open ? "default" : "secondary"}>
                {t(schedule.is_open ? "Open for bookings" : "Closed by default")}
              </Badge>
            </CardHeader>
            <CardContent className="flex items-center gap-3">
              <Button
                type="button"
                disabled={savingDay || loadingSchedule}
                variant={schedule.is_open ? "outline" : "default"}
                className={schedule.is_open ? "" : "bg-orange-500 text-white hover:bg-orange-600"}
                onClick={() => void changeDayOpen(!schedule.is_open)}
              >
                {t(schedule.is_open ? "Close this day" : "Open this day")}
              </Button>
            </CardContent>
          </Card>

          <Card className="border-border shadow-none">
            <CardContent className="py-4 text-sm text-muted-foreground">
              {t("Fixed times run from 08:00 to 18:00 every two hours; 18:00 is closing time. Opening a day creates 08:00, 10:00, 12:00, 14:00, and 16:00 for each active service, with one place each.")}
            </CardContent>
          </Card>

          <section aria-label={t("Time slots")} className="space-y-3">
            {(loadingSchedule || (!schedule && Boolean(branchId) && !error)) && (
              <p className="text-sm text-muted-foreground">{t("Loading schedule...")}</p>
            )}
            {!loadingSchedule && schedule.slots.length === 0 && (
              <Card className="p-5 text-center text-sm text-muted-foreground">{t("No slots configured for this date.")}</Card>
            )}
            {!schedule.is_open && schedule.slots.length > 0 && (
              <p className="text-xs text-muted-foreground">{t("Open the day before enabling slots.")}</p>
            )}
            {groupSlotsByTime(schedule.slots).map(([startsAt, slots]) => (
              <Card key={startsAt} className="gap-3 border-border shadow-none">
                <CardHeader className="pb-0">
                  <CardTitle className="text-lg">{startsAt}</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2">
                  {slots.map((slot) => {
                    const edit = slotEdits[slot.id] ?? { capacity: slot.capacity, is_enabled: slot.is_enabled }
                    return (
                      <div key={slot.id} className="min-w-0 rounded-lg border border-border p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{slot.service_name}</p>
                          <Badge variant={edit.is_enabled ? "default" : "secondary"}>
                            {t(edit.is_enabled ? "Accepting bookings" : "Locked")}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {t("Booked / capacity")}: {slot.booked_count} / {slot.capacity}
                        </p>
                        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_auto] items-end gap-2">
                          <label className="grid min-w-0 gap-1.5 text-sm font-medium">
                            {t("Capacity")}
                            <Input
                              type="number"
                              min={Math.max(1, slot.booked_count)}
                              max={500}
                              value={edit.capacity}
                              onChange={(event) => setSlotEdits((current) => ({
                                ...current,
                                [slot.id]: { ...edit, capacity: Number(event.target.value) },
                              }))}
                            />
                          </label>
                          <Button
                            type="button"
                            variant={edit.is_enabled ? "outline" : "default"}
                            className={edit.is_enabled ? "" : "bg-orange-500 text-white hover:bg-orange-600"}
                            disabled={!schedule.is_open || savingSlot}
                            onClick={() => void saveSlot(slot.id, { is_enabled: !edit.is_enabled })}
                          >
                            {t(edit.is_enabled ? "Lock slot" : "Unlock slot")}
                          </Button>
                          <Button type="button" variant="outline" disabled={savingSlot} onClick={() => void saveSlot(slot.id)}>
                            {t("Save slot")}
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </CardContent>
              </Card>
            ))}
          </section>
        </>
      )}
      {loadingOptions && <p className="text-sm text-muted-foreground">{t("Loading schedule...")}</p>}
    </div>
  )
}
