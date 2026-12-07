import type { SortDirection } from "@/api/pagination"
import axios from "axios"
import axiosInstance from "@/api/axiosInstance"
import type { PageResponse } from "@/api/pagination"

export type GroomingBookingStatus =
  | "pending"
  | "accepted"
  | "cancelled"
  | "completed"

export type GroomingBranch = {
  id: string
  name: string
  address: string
  phone: string
  is_active: boolean
}

export type GroomingServiceSlot = {
  id: string
  service_id: string
  service_name: string
  starts_at: string
  capacity: number
  booked_count: number
  is_enabled: boolean
}

export type CustomerGroomingSlot = {
  id: string
  starts_at: string
  capacity: number
  remaining: number
}

export type GroomingSchedule = {
  branch_id: string
  booking_date: string
  is_open: boolean
  slots: GroomingServiceSlot[]
}

export type GroomingScheduleDay = {
  booking_date: string
  is_open: boolean
}

export type GroomingBooking = {
  id: string
  customer_name: string
  customer_phone: string
  customer_email: string | null
  branch_id: string
  branch_name: string
  service_id: string
  service_name: string
  booking_date: string
  starts_at: string
  price_vnd: number
  pet_name: string
  note: string
  cancellation_reason: string | null
  status: GroomingBookingStatus
  created_at: string
}

export type AdminGroomingBookingPage = PageResponse<GroomingBooking> & {
  counts: Record<"all" | GroomingBookingStatus, number>
}

export type BranchPayload = {
  name: string
  address: string
  phone: string
}

export type CustomerBookingPayload = {
  slot_id: string
  pet_name: string
  customer_name?: string
  customer_phone?: string
  customer_email: string
  note?: string
}

export type BookingStatusPayload = {
  status: GroomingBookingStatus
  cancellation_reason?: string
}

export async function getGroomingBranches(): Promise<GroomingBranch[]> {
  const { data } = await axiosInstance.get<GroomingBranch[]>("/grooming/branches")
  return data
}

export async function getCustomerAvailableDates(
  branchId: string,
  serviceId: string,
  startDate: string,
  endDate: string,
): Promise<string[]> {
  const { data } = await axiosInstance.get<Array<{ booking_date: string }>>(
    "/grooming/availability/dates",
    {
      params: {
        branch_id: branchId,
        service_id: serviceId,
        start_date: startDate,
        end_date: endDate,
      },
    },
  )
  return data.map(({ booking_date }) => booking_date)
}

export async function getCustomerAvailableSlots(
  branchId: string,
  serviceId: string,
  bookingDate: string,
): Promise<CustomerGroomingSlot[]> {
  const { data } = await axiosInstance.get<CustomerGroomingSlot[]>(
    "/grooming/availability/slots",
    { params: { branch_id: branchId, service_id: serviceId, booking_date: bookingDate } },
  )
  return data
}

export async function createCustomerGroomingBooking(
  payload: CustomerBookingPayload,
): Promise<GroomingBooking> {
  const { data } = await axiosInstance.post<GroomingBooking>(
    "/grooming/bookings",
    payload,
  )
  return data
}

export async function getCustomerGroomingBookings(): Promise<GroomingBooking[]> {
  const { data } = await axiosInstance.get<GroomingBooking[]>("/grooming/bookings")
  return data
}

export async function cancelCustomerGroomingBooking(
  bookingId: string,
): Promise<GroomingBooking> {
  const { data } = await axiosInstance.patch<GroomingBooking>(
    `/grooming/bookings/${encodeURIComponent(bookingId)}/cancel`,
  )
  return data
}

export async function lookupGuestGroomingBooking(
  bookingId: string,
  customerPhone: string,
): Promise<GroomingBooking> {
  const { data } = await axiosInstance.post<GroomingBooking>(
    "/grooming/bookings/guest-lookup",
    { booking_id: bookingId, customer_phone: customerPhone },
  )
  return data
}

export async function getAdminGroomingBookings(): Promise<GroomingBooking[]> {
  const { data } = await axiosInstance.get<GroomingBooking[]>("/admin/grooming/bookings")
  return data
}

export type AdminGroomingBookingSortKey = "appointment" | "customer" | "pet" | "service" | "branch" | "status" | "created_at"

export async function getAdminGroomingBookingsPage(
  limit: number,
  offset: number,
  status?: GroomingBookingStatus,
  search?: string,
  sort?: { sort_by: AdminGroomingBookingSortKey; sort_dir: SortDirection },
): Promise<AdminGroomingBookingPage> {
  const { data } = await axiosInstance.get<AdminGroomingBookingPage>(
    "/admin/grooming/bookings/page",
    { params: { limit, offset, status, search, ...sort } },
  )
  return data
}

export async function updateAdminGroomingBooking(
  bookingId: string,
  payload: BookingStatusPayload,
): Promise<GroomingBooking> {
  const { data } = await axiosInstance.patch<GroomingBooking>(
    `/admin/grooming/bookings/${encodeURIComponent(bookingId)}`,
    payload,
  )
  return data
}

export async function getAdminGroomingBranches(): Promise<GroomingBranch[]> {
  const { data } = await axiosInstance.get<GroomingBranch[]>("/admin/grooming/branches")
  return data
}

export async function getAdminGroomingBranchesPage(
  limit: number,
  offset: number,
): Promise<PageResponse<GroomingBranch>> {
  const { data } = await axiosInstance.get<PageResponse<GroomingBranch>>(
    "/admin/grooming/branches/page",
    { params: { limit, offset } },
  )
  return data
}

export async function createAdminGroomingBranch(
  payload: BranchPayload,
): Promise<GroomingBranch> {
  const { data } = await axiosInstance.post<GroomingBranch>(
    "/admin/grooming/branches",
    payload,
  )
  return data
}

export async function updateAdminGroomingBranch(
  branchId: string,
  payload: BranchPayload & { is_active: boolean },
): Promise<GroomingBranch> {
  const { data } = await axiosInstance.patch<GroomingBranch>(
    `/admin/grooming/branches/${encodeURIComponent(branchId)}`,
    payload,
  )
  return data
}

export async function deleteAdminGroomingBranch(branchId: string): Promise<void> {
  await axiosInstance.delete(
    `/admin/grooming/branches/${encodeURIComponent(branchId)}`,
  )
}

export async function getAdminGroomingSchedule(
  branchId: string,
  bookingDate: string,
): Promise<GroomingSchedule> {
  const { data } = await axiosInstance.get<GroomingSchedule>(
    "/admin/grooming/schedule",
    { params: { branch_id: branchId, booking_date: bookingDate } },
  )
  return data
}

export async function getAdminGroomingScheduleDays(
  branchId: string,
  startDate: string,
  endDate: string,
): Promise<GroomingScheduleDay[]> {
  const { data } = await axiosInstance.get<GroomingScheduleDay[]>(
    "/admin/grooming/schedule/days",
    { params: { branch_id: branchId, start_date: startDate, end_date: endDate } },
  )
  return data
}

export async function updateAdminGroomingDay(
  payload: { branch_id: string; booking_date: string; is_open: boolean },
): Promise<void> {
  await axiosInstance.put("/admin/grooming/schedule/day", payload)
}

export async function updateAdminGroomingSlot(
  slotId: string,
  branchId: string,
  bookingDate: string,
  payload: { capacity: number; is_enabled: boolean },
): Promise<GroomingSchedule> {
  const { data } = await axiosInstance.patch<GroomingSchedule>(
    `/admin/grooming/schedule/slot/${encodeURIComponent(slotId)}`,
    payload,
    { params: { branch_id: branchId, booking_date: bookingDate } },
  )
  return data
}

export function getGroomingBookingErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError<{ detail?: unknown }>(error)) return fallback
  if (!error.response) return fallback
  const detail = error.response.data?.detail
  return typeof detail === "string" && detail ? detail : fallback
}
