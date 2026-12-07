import axiosInstance from "@/api/axiosInstance"
import type { Order } from "@/api/orders"

export type CustomerSubscription = {
  id: string
  pet_id: string
  initial_order_id: string
  pet_name: string
  frequency_days: 30 | 45 | 60
  status: "ACTIVE" | "PAUSED" | "CANCELLED" | "PAYMENT_FAILED" | "RENEWAL_DUE" | "FULFILLMENT_BLOCKED"
  cycles_purchased: number
  cycles_remaining: number
  cycles_delivered: number
  next_billing_at: string
  items: Array<{
    product_id: string
    name: string
    slug: string
    quantity: number
    unit_price_vnd: number
    order_type: "SUBSCRIPTION"
  }>
  payment_method: "PAYOS_MANUAL"
  created_at: string
}

export async function getCustomerSubscriptions(): Promise<CustomerSubscription[]> {
  const { data } = await axiosInstance.get<CustomerSubscription[]>("/customer/subscriptions")
  return data
}

export async function updateCustomerSubscription(
  subscriptionId: string,
  action: "skip" | "pause" | "resume" | "cancel",
): Promise<CustomerSubscription> {
  const { data } = await axiosInstance.patch<CustomerSubscription>(
    `/customer/subscriptions/${encodeURIComponent(subscriptionId)}`,
    { action },
  )
  return data
}

export async function renewCustomerSubscription(
  subscriptionId: string,
  cycles: 1 | 3 | 6 | 12,
): Promise<Order> {
  const { data } = await axiosInstance.post<Order>(
    `/customer/subscriptions/${encodeURIComponent(subscriptionId)}/renew`,
    { cycles },
  )
  return data
}
