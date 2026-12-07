import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react"
import { Link } from "react-router-dom"
import {
  getAddressErrorMessage,
  getCustomerAddresses,
  type CustomerAddress,
} from "@/api/addresses"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { isSupportedDeliveryAddress } from "@/api/vn-locations"
import { VnAddressInput } from "@/components/common/vn-address-input"

export type DeliveryAddressValue = {
  recipient_name: string
  recipient_phone: string
  shipping_address: string
}

const translations: PageTranslations = {
  en: {
    "Saved delivery address": "Saved delivery address",
    "Enter delivery details manually": "Enter delivery details manually",
    "Default": "Default",
    "Recipient name": "Recipient name",
    "Phone number": "Phone number",
    "Shipping address": "Shipping address",
    "Manage saved addresses": "Manage saved addresses",
    "Loading saved addresses...": "Loading saved addresses...",
    "No saved addresses yet.": "No saved addresses yet.",
    "Outside the delivery area": "Outside the delivery area",
  },
  vi: {
    "Saved delivery address": "Địa chỉ giao hàng đã lưu",
    "Enter delivery details manually": "Nhập thông tin giao hàng khác",
    "Default": "Mặc định",
    "Recipient name": "Tên người nhận",
    "Phone number": "Số điện thoại",
    "Shipping address": "Địa chỉ giao hàng",
    "Manage saved addresses": "Quản lý địa chỉ đã lưu",
    "Loading saved addresses...": "Đang tải địa chỉ đã lưu...",
    "No saved addresses yet.": "Bạn chưa lưu địa chỉ nào.",
    "Outside the delivery area": "Ngoài khu vực giao hàng",
  },
}

export function DeliveryAddressFields({
  value,
  onChange,
}: {
  value: DeliveryAddressValue
  onChange: Dispatch<SetStateAction<DeliveryAddressValue>>
}) {
  const { user } = useCustomerAuth()
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const [addresses, setAddresses] = useState<CustomerAddress[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState("")
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null)
  const [error, setError] = useState<unknown>(null)
  const editedDetailsRef = useRef(false)
  const visibleAddresses = user ? addresses : []
  const selectedAddress = visibleAddresses.find((address) => address.id === selectedAddressId)
  const loading = Boolean(user && loadedUserId !== user.id)

  useEffect(() => {
    if (!user) return
    let active = true
    getCustomerAddresses()
      .then((savedAddresses) => {
        if (!active) return
        setAddresses(savedAddresses)
        setError(null)
        const deliverable = savedAddresses.filter((address) => isSupportedDeliveryAddress(address.address))
        const preferredAddress = deliverable.find((address) => address.is_default)
          ?? deliverable[0]
        if (preferredAddress && !editedDetailsRef.current) {
          setSelectedAddressId(preferredAddress.id)
          onChange({
            recipient_name: preferredAddress.recipient_name,
            recipient_phone: preferredAddress.phone,
            shipping_address: preferredAddress.address,
          })
        }
      })
      .catch((cause: unknown) => {
        if (!active) return
        console.error("Could not load customer delivery addresses.", cause)
        setError(cause)
      })
      .finally(() => {
        if (active) setLoadedUserId(user.id)
      })
    return () => {
      active = false
    }
  }, [user, onChange])

  function chooseAddress(addressId: string) {
    editedDetailsRef.current = false
    setSelectedAddressId(addressId)
    if (!addressId) {
      onChange({
        recipient_name: "",
        recipient_phone: "",
        shipping_address: "",
      })
      return
    }
    const address = addresses.find((item) => item.id === addressId)
    if (!address) return
    onChange({
      recipient_name: address.recipient_name,
      recipient_phone: address.phone,
      shipping_address: address.address,
    })
  }

  function updateField(field: keyof DeliveryAddressValue, fieldValue: string) {
    editedDetailsRef.current = true
    setSelectedAddressId("")
    onChange((current) => ({ ...current, [field]: fieldValue }))
  }

  return (
    <div className="grid min-w-0 gap-4">
      {visibleAddresses.length > 0 && (
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          {t("Saved delivery address")}
          <Select value={selectedAddressId || "manual"} onValueChange={(next) => chooseAddress(next && next !== "manual" ? next : "")}>
            <SelectTrigger className="h-10 w-full font-normal">
              <SelectValue>
                <span className="truncate">
                  {selectedAddress
                    ? `${selectedAddress.recipient_name} · ${selectedAddress.address}`
                    : t("Enter delivery details manually")}
                </span>
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="manual">{t("Enter delivery details manually")}</SelectItem>
              {visibleAddresses.map((address) => {
                const supported = isSupportedDeliveryAddress(address.address)
                return (
                  <SelectItem key={address.id} value={address.id} disabled={!supported}>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">
                        {address.recipient_name}
                        {address.is_default ? ` · ${t("Default")}` : ""}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">{address.address}</span>
                      {!supported && <span className="text-xs text-destructive">{t("Outside the delivery area")}</span>}
                    </span>
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
        </label>
      )}
      {loading && <p role="status" className="text-sm text-muted-foreground">{t("Loading saved addresses...")}</p>}
      {user && error !== null && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{getAddressErrorMessage(error, language)}</p>}
      {user && !loading && !error && visibleAddresses.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("No saved addresses yet.")}</p>
      )}
      <div className="grid min-w-0 gap-4">
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          {t("Recipient name")}
          <Input
            autoComplete="name"
            minLength={2}
            maxLength={120}
            required
            value={value.recipient_name}
            onChange={(event) => updateField("recipient_name", event.target.value)}
          />
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          {t("Phone number")}
          <Input
            type="tel"
            autoComplete="tel"
            minLength={9}
            maxLength={32}
            required
            value={value.recipient_phone}
            onChange={(event) => updateField("recipient_phone", event.target.value)}
          />
        </label>
        <fieldset className="grid min-w-0 gap-2">
          <legend className="mb-1.5 text-sm font-medium">{t("Shipping address")}</legend>
          <VnAddressInput
            idPrefix="delivery"
            value={value.shipping_address}
            onChange={(address) => updateField("shipping_address", address)}
          />
        </fieldset>
      </div>
      {user && (
        <Button
          render={<Link to="/account/addresses" />}
          variant="link"
          className="h-auto justify-start p-0 text-sm text-primary"
        >
          {t("Manage saved addresses")}
        </Button>
      )}
    </div>
  )
}
