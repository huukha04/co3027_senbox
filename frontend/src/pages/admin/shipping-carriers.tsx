import { useEffect, useState, type FormEvent } from "react"
import {
  createAdminShippingCarrier,
  getAdminShippingCarriers,
  getDeliveryErrorMessage,
  updateAdminShippingCarrier,
  type ShippingCarrier,
} from "@/api/admin-deliveries"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const translations: PageTranslations = {
  en: {
    "Shipping carriers": "Shipping carriers",
    "Manage the carriers available when preparing customer shipments.": "Manage the carriers available when preparing customer shipments.",
    "Carrier name": "Carrier name",
    Add: "Add",
    "Saving...": "Saving...",
    Active: "Active",
    Inactive: "Inactive",
    Activate: "Activate",
    Deactivate: "Deactivate",
    "No carriers configured.": "No carriers configured.",
    "Loading carriers...": "Loading carriers...",
    "Could not load shipping carriers.": "Could not load shipping carriers.",
    "Could not save shipping carrier.": "Could not save shipping carrier.",
    "Carrier name is already in use": "Carrier name is already in use",
    "Carrier saved.": "Carrier saved.",
  },
  vi: {
    "Shipping carriers": "Đơn vị vận chuyển",
    "Manage the carriers available when preparing customer shipments.": "Quản lý các đơn vị có thể chọn khi xử lý vận đơn của khách hàng.",
    "Carrier name": "Tên đơn vị vận chuyển",
    Add: "Thêm",
    "Saving...": "Đang lưu...",
    Active: "Đang hoạt động",
    Inactive: "Đã tắt",
    Activate: "Kích hoạt",
    Deactivate: "Ngừng hoạt động",
    "No carriers configured.": "Chưa có đơn vị vận chuyển.",
    "Loading carriers...": "Đang tải đơn vị vận chuyển...",
    "Could not load shipping carriers.": "Không thể tải đơn vị vận chuyển.",
    "Could not save shipping carrier.": "Không thể lưu đơn vị vận chuyển.",
    "Carrier name is already in use": "Tên đơn vị vận chuyển đã tồn tại",
    "Carrier saved.": "Đã lưu đơn vị vận chuyển.",
  },
}

export default function ShippingCarriersPage() {
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [carriers, setCarriers] = useState<ShippingCarrier[]>([])
  const [name, setName] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingId, setSavingId] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    let active = true
    getAdminShippingCarriers()
      .then((result) => {
        if (active) {
          setCarriers(result)
          setError("")
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(getDeliveryErrorMessage(
            requestError,
            translations[language]["Could not load shipping carriers."],
          ))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [language])

  async function addCarrier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) return
    setSaving(true)
    setError("")
    setNotice("")
    try {
      const carrier = await createAdminShippingCarrier(trimmedName)
      setCarriers((current) => [...current, carrier].sort((a, b) => a.name.localeCompare(b.name)))
      setName("")
      setNotice(t("Carrier saved."))
    } catch (requestError: unknown) {
      setError(t(getDeliveryErrorMessage(requestError, t("Could not save shipping carrier."))))
    } finally {
      setSaving(false)
    }
  }

  async function toggleCarrier(carrier: ShippingCarrier) {
    setSavingId(carrier.id)
    setError("")
    setNotice("")
    try {
      const updated = await updateAdminShippingCarrier(carrier.id, {
        name: carrier.name,
        is_active: !carrier.is_active,
      })
      setCarriers((current) => current.map((item) => item.id === updated.id ? updated : item))
      setNotice(t("Carrier saved."))
    } catch (requestError: unknown) {
      setError(t(getDeliveryErrorMessage(requestError, t("Could not save shipping carrier."))))
    } finally {
      setSavingId("")
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{t("Shipping carriers")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Manage the carriers available when preparing customer shipments.")}
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("Add")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(event) => void addCarrier(event)}>
            <Input
              required
              minLength={1}
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("Carrier name")}
              aria-label={t("Carrier name")}
              className="rounded-md"
            />
            <Button type="submit" disabled={saving}>
              {saving ? t("Saving...") : t("Add")}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && <p role="alert" className="text-sm text-destructive">{t(error)}</p>}
      {notice && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{notice}</p>}

      <Card>
        <CardContent className="divide-y divide-border p-0">
          {loading ? (
            <p className="p-6 text-center text-sm text-muted-foreground">{t("Loading carriers...")}</p>
          ) : carriers.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">{t("No carriers configured.")}</p>
          ) : carriers.map((carrier) => (
            <div key={carrier.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <span className="font-medium">{carrier.name}</span>
                <Badge className={carrier.is_active
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
                  : "border-border bg-muted text-muted-foreground"}
                >
                  {t(carrier.is_active ? "Active" : "Inactive")}
                </Badge>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={savingId === carrier.id}
                onClick={() => void toggleCarrier(carrier)}
              >
                {t(carrier.is_active ? "Deactivate" : "Activate")}
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
