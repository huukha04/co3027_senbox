import { useEffect, useState } from "react"
import {
  composeAddress,
  listProvinces,
  listWards,
  parseAddress,
  SUPPORTED_PROVINCE,
  type VnProvince,
  type VnWard,
} from "@/api/vn-locations"
import { useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const translations: PageTranslations = {
  en: {
    "Province / city": "Province / city",
    "Ward / commune": "Ward / commune",
    "House number, street": "House number, street",
    "Choose a ward": "Choose a ward",
    "Loading wards...": "Loading wards...",
    "Coming soon": "Coming soon",
    "SenBox currently delivers only within Ho Chi Minh City.": "SenBox currently delivers only within Ho Chi Minh City.",
    "Could not load the ward list.": "Could not load the ward list.",
    "Try again": "Try again",
    "e.g. 12 Le Loi": "e.g. 12 Le Loi",
  },
  vi: {
    "Province / city": "Tỉnh / thành phố",
    "Ward / commune": "Phường / xã",
    "House number, street": "Số nhà, tên đường",
    "Choose a ward": "Chọn phường / xã",
    "Loading wards...": "Đang tải phường / xã...",
    "Coming soon": "Sắp hỗ trợ",
    "SenBox currently delivers only within Ho Chi Minh City.": "SenBox hiện chỉ giao hàng trong TP. Hồ Chí Minh.",
    "Could not load the ward list.": "Không tải được danh sách phường / xã.",
    "Try again": "Thử lại",
    "e.g. 12 Le Loi": "Ví dụ: 12 Lê Lợi",
  },
}

/**
 * Structured Vietnamese address input (province → ward → street) that reads and
 * writes the single address line stored by the backend. Only Ho Chi Minh City
 * can be selected for now.
 */
export function VnAddressInput({
  value,
  onChange,
  idPrefix = "address",
}: {
  value: string
  onChange: (address: string) => void
  idPrefix?: string
}) {
  const t = useTranslations(translations)
  const [provinces, setProvinces] = useState<VnProvince[]>([SUPPORTED_PROVINCE])
  const [wards, setWards] = useState<VnWard[]>([])
  const [wardsLoading, setWardsLoading] = useState(true)
  const [wardsError, setWardsError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [street, setStreet] = useState("")
  const [ward, setWard] = useState("")
  const [lastEmitted, setLastEmitted] = useState<string | null>(null)
  const [syncedKey, setSyncedKey] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    listProvinces()
      .then((items) => { if (active && items.length > 0) setProvinces(items) })
      .catch((cause: unknown) => console.warn("Could not load provinces; showing the supported city only.", cause))
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    listWards(SUPPORTED_PROVINCE.code)
      .then((items) => { if (active) setWards(items) })
      .catch((cause: unknown) => {
        console.error("Could not load wards.", cause)
        if (active) setWardsError(true)
      })
      .finally(() => { if (active) setWardsLoading(false) })
    return () => { active = false }
  }, [reloadKey])

  // Sync from the parent when the address changes outside this input (e.g. a saved address was chosen),
  // and re-parse once the ward list arrives.
  const syncKey = `${value}|${wards.length}`
  if (syncKey !== syncedKey) {
    setSyncedKey(syncKey)
    if (value !== lastEmitted) {
      const parsed = parseAddress(value, wards)
      setStreet(parsed.street)
      setWard(parsed.ward)
    }
  }

  function emit(nextStreet: string, nextWard: string) {
    const address = nextStreet.trim() && nextWard ? composeAddress(nextStreet, nextWard) : ""
    setLastEmitted(address)
    onChange(address)
  }

  return (
    // Container query: stacks the fields when the input sits in a narrow column (e.g. a checkout sidebar).
    <div className="@container min-w-0">
    <div className="grid min-w-0 gap-3 @md:grid-cols-2">
      <label className="grid min-w-0 gap-1.5 text-sm font-medium">
        {t("Province / city")}
        <Select value={String(SUPPORTED_PROVINCE.code)}>
          <SelectTrigger className="h-10 w-full">
            <SelectValue>{SUPPORTED_PROVINCE.name}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {provinces.map((province) => {
              const supported = province.code === SUPPORTED_PROVINCE.code
              return (
                <SelectItem key={province.code} value={String(province.code)} disabled={!supported}>
                  <span className="flex w-full items-center justify-between gap-3">
                    {province.name}
                    {!supported && <span className="text-xs text-muted-foreground">{t("Coming soon")}</span>}
                  </span>
                </SelectItem>
              )
            })}
          </SelectContent>
        </Select>
      </label>

      <div className="grid min-w-0 gap-1.5 text-sm font-medium">
        <span id={`${idPrefix}-ward-label`}>{t("Ward / commune")}</span>
        <Select
          value={ward}
          disabled={wardsLoading || wardsError}
          onValueChange={(next) => {
            const nextWard = next ?? ""
            setWard(nextWard)
            emit(street, nextWard)
          }}
        >
          <SelectTrigger aria-labelledby={`${idPrefix}-ward-label`} className="h-10 w-full">
            <SelectValue>
              {ward || (wardsLoading ? t("Loading wards...") : t("Choose a ward"))}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {wards.map((item) => (
              <SelectItem key={item.code} value={item.name}>{item.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {/* Lets native form validation block submit until a ward is chosen. */}
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={ward}
          onChange={() => undefined}
          className="pointer-events-none h-0 w-full opacity-0"
        />
      </div>

      <label className="grid gap-1.5 text-sm font-medium @md:col-span-2">
        {t("House number, street")}
        <Input
          id={`${idPrefix}-street`}
          required
          minLength={2}
          maxLength={300}
          autoComplete="address-line1"
          placeholder={t("e.g. 12 Le Loi")}
          value={street}
          onChange={(event) => {
            setStreet(event.target.value)
            emit(event.target.value, ward)
          }}
        />
      </label>

      {wardsError ? (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive @md:col-span-2">
          {t("Could not load the ward list.")}
          <Button type="button" variant="link" className="h-auto p-0" onClick={() => {
            setWardsLoading(true)
            setWardsError(false)
            setReloadKey((key) => key + 1)
          }}>
            {t("Try again")}
          </Button>
        </p>
      ) : (
        <p className="rounded-lg bg-tint-sky px-3 py-2 text-xs text-ink-sky @md:col-span-2">
          {t("SenBox currently delivers only within Ho Chi Minh City.")}
        </p>
      )}
    </div>
    </div>
  )
}
