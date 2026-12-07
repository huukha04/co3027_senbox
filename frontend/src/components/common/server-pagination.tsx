import { useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"

const translations: PageTranslations = {
  en: {
    "Showing {start}-{end} of {total}": "Showing {start}-{end} of {total}",
    "Page {page} of {totalPages}": "Page {page} of {totalPages}",
    Pagination: "Pagination",
    Previous: "Previous",
    Next: "Next",
  },
  vi: {
    "Showing {start}-{end} of {total}": "Đang hiển thị {start}-{end} trên {total}",
    "Page {page} of {totalPages}": "Trang {page}/{totalPages}",
    Pagination: "Phân trang",
    Previous: "Trước",
    Next: "Sau",
  },
}

type ServerPaginationProps = {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
}

export function ServerPagination({
  page,
  pageSize,
  total,
  onPageChange,
}: ServerPaginationProps) {
  const t = useTranslations(translations)
  if (total === 0) return null

  const totalPages = Math.ceil(total / pageSize)
  const start = page * pageSize + 1
  const end = Math.min(start + pageSize - 1, total)

  return (
    <nav aria-label={t("Pagination")} className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted-foreground">
        {t("Showing {start}-{end} of {total}", { start, end, total })}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page === 0}
          onClick={() => onPageChange(page - 1)}
        >
          {t("Previous")}
        </Button>
        <span className="min-w-20 text-center text-muted-foreground">
          {t("Page {page} of {totalPages}", { page: page + 1, totalPages })}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page + 1 >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          {t("Next")}
        </Button>
      </div>
    </nav>
  )
}
