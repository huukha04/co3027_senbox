import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"
import type { SortDirection } from "@/api/pagination"
import { TableHead } from "@/components/ui/table"
import { cn } from "@/lib/utils"

export type SortState<K extends string> = { by: K; dir: SortDirection }

/** Clicking the active column flips direction; a new column starts with its natural direction. */
export function nextSort<K extends string>(current: SortState<K>, key: K, firstDir: SortDirection = "asc"): SortState<K> {
  return current.by === key ? { by: key, dir: current.dir === "asc" ? "desc" : "asc" } : { by: key, dir: firstDir }
}

/** Table header cell that sorts its column server-side. */
export function SortableHead<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  firstDir = "asc",
  className,
  align = "left",
}: {
  label: string
  sortKey: K
  sort: SortState<K>
  onSort: (next: SortState<K>) => void
  firstDir?: SortDirection
  className?: string
  align?: "left" | "right"
}) {
  const active = sort.by === sortKey
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown
  return (
    <TableHead
      className={cn(align === "right" && "text-right", className)}
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(nextSort(sort, sortKey, firstDir))}
        className={cn(
          "-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 font-medium transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          align === "right" && "flex-row-reverse",
          active ? "text-primary" : "text-muted-foreground",
        )}
      >
        {label}
        <Icon className={cn("size-3.5", !active && "opacity-50")} aria-hidden="true" />
      </button>
    </TableHead>
  )
}
