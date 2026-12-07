import { useEffect, useState, type ReactNode } from "react"
import { getCurrentSession } from "@/api/auth"
import { CustomerAuthContext, type CustomerUser } from "@/components/common/customer-auth-context"

const storageKey = "senbox.customer.user"

function isCustomerUser(value: unknown): value is CustomerUser {
  if (typeof value !== "object" || value === null) {
    return false
  }

  const user = value as Record<string, unknown>
  return (
    typeof user.id === "string" &&
    typeof user.name === "string" &&
    typeof user.email === "string"
  )
}

function getStoredUser(): CustomerUser | null {
  const storedUser = localStorage.getItem(storageKey)
  if (!storedUser) {
    return null
  }

  try {
    const parsedUser: unknown = JSON.parse(storedUser)
    if (isCustomerUser(parsedUser)) {
      return parsedUser
    }
  } catch (error) {
    console.error("Could not parse the saved customer session.", error)
  }

  localStorage.removeItem(storageKey)
  return null
}

type CustomerAuthProviderProps = {
  children: ReactNode
}

export function CustomerAuthProvider({ children }: CustomerAuthProviderProps) {
  const [user, setUser] = useState<CustomerUser | null>(null)
  const [isSessionLoading, setIsSessionLoading] = useState(true)

  useEffect(() => {
    let active = true
    const accessToken = localStorage.getItem("accessToken")
    const storedUser = accessToken ? getStoredUser() : null
    getCurrentSession()
      .then((sessionUser) => {
        if (!active || localStorage.getItem("accessToken") !== accessToken) return
        if (!sessionUser) {
          localStorage.removeItem(storageKey)
          localStorage.removeItem("accessToken")
          return
        }

        const verifiedUser = {
          ...sessionUser,
          name: storedUser?.id === sessionUser.id ? storedUser.name : sessionUser.name,
        }
        localStorage.setItem(storageKey, JSON.stringify(verifiedUser))
        setUser(verifiedUser)
      })
      .catch((error: unknown) => {
        if (!active || localStorage.getItem("accessToken") !== accessToken) return
        console.error("Could not verify the saved customer session.", error)
      })
      .finally(() => {
        if (active && localStorage.getItem("accessToken") === accessToken) {
          setIsSessionLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  function signIn(nextUser: CustomerUser, accessToken: string) {
    localStorage.setItem(storageKey, JSON.stringify(nextUser))
    localStorage.setItem("accessToken", accessToken)
    setUser(nextUser)
    setIsSessionLoading(false)
  }

  function signOut() {
    localStorage.removeItem(storageKey)
    localStorage.removeItem("accessToken")
    setUser(null)
    setIsSessionLoading(false)
  }

  return (
    <CustomerAuthContext.Provider value={{ user, isSessionLoading, signIn, signOut }}>
      {children}
    </CustomerAuthContext.Provider>
  )
}
