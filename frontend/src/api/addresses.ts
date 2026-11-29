import axios from "axios"
import axiosInstance from "@/api/axiosInstance"
import type { Language } from "@/components/common/language-context"

export type CustomerAddress = {
  id: string
  user_id: string
  recipient_name: string
  address: string
  phone: string
  is_default: boolean
  created_at: string
  updated_at: string
}

export type AddressPayload = {
  recipient_name: string
  address: string
  phone: string
}

export type CreateAddressPayload = AddressPayload & {
  is_default: boolean
}

export async function getCustomerAddresses(): Promise<CustomerAddress[]> {
  const { data } = await axiosInstance.get<CustomerAddress[]>("/customer/addresses")
  return data
}

export async function createCustomerAddress(
  payload: CreateAddressPayload,
): Promise<CustomerAddress> {
  const { data } = await axiosInstance.post<CustomerAddress>(
    "/customer/addresses",
    payload,
  )
  return data
}

export async function updateCustomerAddress(
  addressId: string,
  payload: AddressPayload,
): Promise<CustomerAddress> {
  const { data } = await axiosInstance.put<CustomerAddress>(
    `/customer/addresses/${encodeURIComponent(addressId)}`,
    payload,
  )
  return data
}

export async function setCustomerDefaultAddress(
  addressId: string,
): Promise<CustomerAddress> {
  const { data } = await axiosInstance.patch<CustomerAddress>(
    `/customer/addresses/${encodeURIComponent(addressId)}/default`,
  )
  return data
}

export async function deleteCustomerAddress(addressId: string): Promise<void> {
  await axiosInstance.delete(`/customer/addresses/${encodeURIComponent(addressId)}`)
}

export function getAddressErrorMessage(error: unknown, language: Language): string {
  const fallback = language === "vi"
    ? "Không thể hoàn tất thao tác địa chỉ. Vui lòng thử lại."
    : "Could not complete the address request. Please try again."
  const network = language === "vi"
    ? "Không thể kết nối máy chủ. Hãy kiểm tra kết nối và thử lại."
    : "Cannot connect to the server. Check your connection and try again."
  const signInRequired = language === "vi"
    ? "Vui lòng đăng nhập để quản lý địa chỉ."
    : "Please sign in to manage your addresses."
  const notFound = language === "vi"
    ? "Không tìm thấy địa chỉ."
    : "Address not found."
  const conflict = language === "vi"
    ? "Địa chỉ mặc định vừa thay đổi. Hãy tải lại và thử lại."
    : "The default address changed concurrently. Refresh and try again."
  const invalid = language === "vi"
    ? "Thông tin địa chỉ chưa hợp lệ. Vui lòng kiểm tra lại."
    : "Address information is invalid. Please check your entries."

  if (!axios.isAxiosError<{ detail?: unknown }>(error)) {
    return fallback
  }
  if (!error.response) {
    return network
  }

  const detail = error.response.data?.detail
  if (detail === "Invalid or missing access token") {
    return signInRequired
  }
  if (detail === "Address not found") {
    return notFound
  }
  if (
    detail === "The default address changed concurrently. Refresh and try again."
  ) {
    return conflict
  }
  if (error.response.status === 422 || Array.isArray(detail)) {
    return invalid
  }
  return typeof detail === "string" && detail ? detail : fallback
}
