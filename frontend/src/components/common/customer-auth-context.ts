import { createContext, useContext } from "react"
import type { CustomerAuthUser } from "@/api/auth"

export type CustomerUser = CustomerAuthUser

type CustomerAuthContextValue = {
  user: CustomerUser | null
  isSessionLoading: boolean
  signIn: (user: CustomerUser, accessToken: string) => void
  signOut: () => void
}

export const CustomerAuthContext = createContext<CustomerAuthContextValue | null>(null)

export function useCustomerAuth() {
  const context = useContext(CustomerAuthContext)
  if (!context) {
    throw new Error("useCustomerAuth must be used within CustomerAuthProvider.")
  }
  return context
}
