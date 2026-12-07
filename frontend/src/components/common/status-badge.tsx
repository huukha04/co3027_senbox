import type { ReactNode } from "react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export type StatusTone = "brand" | "leaf" | "sky" | "sun" | "lilac" | "danger" | "neutral"

const toneClasses: Record<StatusTone, { badge: string; dot: string }> = {
  brand: { badge: "bg-brand-blush text-primary", dot: "bg-primary" },
  leaf: { badge: "bg-tint-leaf text-ink-leaf", dot: "bg-ink-leaf" },
  sky: { badge: "bg-tint-sky text-ink-sky", dot: "bg-ink-sky" },
  sun: { badge: "bg-tint-sun text-ink-sun", dot: "bg-ink-sun" },
  lilac: { badge: "bg-tint-lilac text-ink-lilac", dot: "bg-ink-lilac" },
  danger: { badge: "bg-destructive/10 text-destructive", dot: "bg-destructive" },
  neutral: { badge: "bg-muted text-muted-foreground", dot: "bg-muted-foreground" },
}

/**
 * One visual identity per status code, shared by every admin and account page.
 * Order, payment, delivery, booking, subscription and catalog states.
 */
const statusTones: Record<string, StatusTone> = {
  // Orders and deliveries
  PENDING_PAYMENT: "sun",
  CONFIRMED: "sky",
  PACKING: "brand",
  SHIPPING: "lilac",
  DELIVERED: "leaf",
  DELIVERY_FAILED: "danger",
  CANCELLED: "neutral",
  PAYMENT_FAILED: "danger",
  // Payments
  PENDING: "sun",
  PAID: "leaf",
  FAILED: "danger",
  REVIEW_REQUIRED: "sun",
  UNPAID: "sun",
  // Grooming bookings
  pending: "sun",
  accepted: "sky",
  completed: "leaf",
  cancelled: "neutral",
  // Subscriptions
  ACTIVE: "leaf",
  PAUSED: "sun",
  EXPIRED: "neutral",
  RENEWAL_DUE: "sun",
  FULFILLMENT_BLOCKED: "danger",
  // Catalog / generic
  active: "leaf",
  draft: "neutral",
  inactive: "neutral",
  open: "leaf",
  closed: "neutral",
  locked: "neutral",
  in_stock: "leaf",
  low_stock: "sun",
  out_of_stock: "danger",
}

export function statusTone(status: string): StatusTone {
  return statusTones[status] ?? "neutral"
}

export function StatusBadge({
  status,
  tone,
  children,
  className,
}: {
  status?: string
  tone?: StatusTone
  children: ReactNode
  className?: string
}) {
  const resolved = toneClasses[tone ?? (status ? statusTone(status) : "neutral")]
  return (
    <Badge className={cn("gap-1.5 whitespace-nowrap border-transparent font-semibold", resolved.badge, className)}>
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", resolved.dot)} />
      {children}
    </Badge>
  )
}
