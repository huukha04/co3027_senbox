import { useCallback, useEffect, useState, type SubmitEvent } from "react"
import { CircleCheck, MapPin, Pencil, Plus, Trash2 } from "lucide-react"
import { Link } from "react-router-dom"
import {
  createCustomerAddress,
  deleteCustomerAddress,
  getAddressErrorMessage,
  getCustomerAddresses,
  setCustomerDefaultAddress,
  updateCustomerAddress,
  type AddressPayload,
  type CustomerAddress,
} from "@/api/addresses"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"

const translations: PageTranslations = {
  en: {
    "Home / My account / Address": "Home / My account / Address",
    "My Account": "My Account",
    "Manage your saved delivery addresses.": "Manage your saved delivery addresses.",
    "My account": "My account",
    Overview: "Overview",
    Subscriptions: "Subscriptions",
    "Pet profiles": "Pet profiles",
    Address: "Address",
    "Payment method": "Payment method",
    "Saved addresses": "Saved addresses",
    "Add address": "Add address",
    "Loading addresses...": "Loading addresses...",
    "No saved addresses yet": "No saved addresses yet",
    "Add your first address to use it for delivery.": "Add your first address to use it for delivery.",
    Default: "Default",
    "Make default": "Make default",
    "Edit address": "Edit address",
    Remove: "Remove",
    Retry: "Retry",
    "Add a delivery address": "Add a delivery address",
    "Edit delivery address": "Edit delivery address",
    "Enter the recipient details for this delivery address.": "Enter the recipient details for this delivery address.",
    "Recipient name": "Recipient name",
    "Full address": "Full address",
    "Phone number": "Phone number",
    "Set as default address": "Set as default address",
    "This will be your default delivery address.": "This will be your default delivery address.",
    "Only one address can be the default.": "Only one address can be the default.",
    "Please complete all address fields.": "Please complete all address fields.",
    "Save address": "Save address",
    "Saving...": "Saving...",
    "Address added.": "Address added.",
    "Address updated.": "Address updated.",
    "Default address updated.": "Default address updated.",
    "Address removed.": "Address removed.",
    "Remove address?": "Remove address?",
    "This address will be removed from your account.": "This address will be removed from your account.",
    "Keep address": "Keep address",
    "Remove address": "Remove address",
    "Removing...": "Removing...",
    Cancel: "Cancel",
  },
  vi: {
    "Home / My account / Address": "Trang chủ / Tài khoản / Địa chỉ",
    "My Account": "Tài khoản của tôi",
    "Manage your saved delivery addresses.": "Quản lý các địa chỉ giao hàng đã lưu.",
    "My account": "Tài khoản của tôi",
    Overview: "Tổng quan",
    Subscriptions: "Gói định kỳ",
    "Pet profiles": "Hồ sơ thú cưng",
    Address: "Địa chỉ",
    "Payment method": "Phương thức thanh toán",
    "Saved addresses": "Địa chỉ đã lưu",
    "Add address": "Thêm địa chỉ",
    "Loading addresses...": "Đang tải địa chỉ...",
    "No saved addresses yet": "Chưa có địa chỉ nào",
    "Add your first address to use it for delivery.": "Thêm địa chỉ đầu tiên để sử dụng khi giao hàng.",
    Default: "Mặc định",
    "Make default": "Đặt làm mặc định",
    "Edit address": "Sửa địa chỉ",
    Remove: "Xóa",
    Retry: "Thử lại",
    "Add a delivery address": "Thêm địa chỉ giao hàng",
    "Edit delivery address": "Sửa địa chỉ giao hàng",
    "Enter the recipient details for this delivery address.": "Nhập thông tin người nhận cho địa chỉ giao hàng này.",
    "Recipient name": "Tên người nhận",
    "Full address": "Địa chỉ đầy đủ",
    "Phone number": "Số điện thoại",
    "Set as default address": "Đặt làm địa chỉ mặc định",
    "This will be your default delivery address.": "Địa chỉ này sẽ được dùng làm địa chỉ giao hàng mặc định.",
    "Only one address can be the default.": "Chỉ có thể có một địa chỉ mặc định.",
    "Please complete all address fields.": "Vui lòng điền đầy đủ thông tin địa chỉ.",
    "Save address": "Lưu địa chỉ",
    "Saving...": "Đang lưu...",
    "Address added.": "Đã thêm địa chỉ.",
    "Address updated.": "Đã cập nhật địa chỉ.",
    "Default address updated.": "Đã cập nhật địa chỉ mặc định.",
    "Address removed.": "Đã xóa địa chỉ.",
    "Remove address?": "Xóa địa chỉ này?",
    "This address will be removed from your account.": "Địa chỉ này sẽ được xóa khỏi tài khoản của bạn.",
    "Keep address": "Giữ lại",
    "Remove address": "Xóa địa chỉ",
    "Removing...": "Đang xóa...",
    Cancel: "Hủy",
  },
}

type AddressFormState = {
  recipient_name: string
  address: string
  phone: string
  is_default: boolean
}

const emptyAddressForm: AddressFormState = {
  recipient_name: "",
  address: "",
  phone: "",
  is_default: false,
}

const navigation = [
  { label: "Overview", to: "/account" },
  { label: "Subscriptions", to: "/account/subscriptions" },
  { label: "Pet profiles", to: "/account/pets" },
  { label: "Address", to: "/account/addresses" },
  { label: "Payment method", to: "/account/payment-methods" },
] as const

export default function AccountAddressesPage() {
  const t = useTranslations(translations)
  const { language } = useLanguage()
  const [addresses, setAddresses] = useState<CustomerAddress[]>([])
  const [addressesLoading, setAddressesLoading] = useState(true)
  const [addressError, setAddressError] = useState("")
  const [status, setStatus] = useState("")
  const [addressFormOpen, setAddressFormOpen] = useState(false)
  const [addressForm, setAddressForm] = useState(emptyAddressForm)
  const [addressFormError, setAddressFormError] = useState("")
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null)
  const [addressToRemoveId, setAddressToRemoveId] = useState<string | null>(null)
  const [isSavingAddress, setIsSavingAddress] = useState(false)
  const [isRemovingAddress, setIsRemovingAddress] = useState(false)

  const loadAddresses = useCallback(async () => {
    setAddressesLoading(true)
    setAddressError("")
    try {
      setAddresses(await getCustomerAddresses())
    } catch (error: unknown) {
      setAddressError(getAddressErrorMessage(error, language))
    } finally {
      setAddressesLoading(false)
    }
  }, [language])

  useEffect(() => {
    let active = true
    getCustomerAddresses()
      .then((savedAddresses) => {
        if (active) setAddresses(savedAddresses)
      })
      .catch((error: unknown) => {
        if (active) setAddressError(getAddressErrorMessage(error, language))
      })
      .finally(() => {
        if (active) setAddressesLoading(false)
      })
    return () => {
      active = false
    }
  }, [language])

  function openNewAddress() {
    setEditingAddressId(null)
    setAddressForm({ ...emptyAddressForm, is_default: addresses.length === 0 })
    setAddressFormError("")
    setAddressFormOpen(true)
  }

  function openEditAddress(address: CustomerAddress) {
    setEditingAddressId(address.id)
    setAddressForm({
      recipient_name: address.recipient_name,
      address: address.address,
      phone: address.phone,
      is_default: address.is_default,
    })
    setAddressFormError("")
    setAddressFormOpen(true)
  }

  async function saveAddress(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setAddressError("")
    const payload: AddressPayload = {
      recipient_name: addressForm.recipient_name.trim(),
      address: addressForm.address.trim(),
      phone: addressForm.phone.trim(),
    }
    if (!payload.recipient_name || !payload.address || !payload.phone) {
      setAddressFormError(t("Please complete all address fields."))
      return
    }

    setAddressFormError("")
    setIsSavingAddress(true)
    try {
      const savedAddress = editingAddressId
        ? await updateCustomerAddress(editingAddressId, payload)
        : await createCustomerAddress({ ...payload, is_default: addressForm.is_default })

      setAddresses((current) => {
        const nextAddresses = editingAddressId
          ? current.map((address) => address.id === savedAddress.id ? savedAddress : address)
          : [...current, savedAddress]
        return nextAddresses
          .map((address) => ({
            ...address,
            is_default: address.id === savedAddress.id
              ? savedAddress.is_default
              : savedAddress.is_default ? false : address.is_default,
          }))
          .sort((left, right) => Number(right.is_default) - Number(left.is_default))
      })
      setAddressFormOpen(false)
      setStatus(t(editingAddressId ? "Address updated." : "Address added."))
    } catch (error: unknown) {
      setAddressFormError(getAddressErrorMessage(error, language))
    } finally {
      setIsSavingAddress(false)
    }
  }

  async function makeDefaultAddress(addressId: string) {
    setAddressError("")
    try {
      const savedAddress = await setCustomerDefaultAddress(addressId)
      setAddresses((current) =>
        current
          .map((address) => ({ ...address, is_default: address.id === savedAddress.id }))
          .sort((left, right) => Number(right.is_default) - Number(left.is_default)),
      )
      setStatus(t("Default address updated."))
    } catch (error: unknown) {
      setAddressError(getAddressErrorMessage(error, language))
    }
  }

  async function removeAddress() {
    if (!addressToRemoveId) return
    const removingDefault = addresses.some(
      (address) => address.id === addressToRemoveId && address.is_default,
    )
    setAddressError("")
    setIsRemovingAddress(true)
    try {
      await deleteCustomerAddress(addressToRemoveId)
      setAddresses((current) => {
        const remaining = current.filter((address) => address.id !== addressToRemoveId)
        if (removingDefault && remaining.length > 0) {
          return remaining.map((address, index) => ({ ...address, is_default: index === 0 }))
        }
        return remaining
      })
      setAddressToRemoveId(null)
      setStatus(t("Address removed."))
    } catch (error: unknown) {
      setAddressError(getAddressErrorMessage(error, language))
    } finally {
      setIsRemovingAddress(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl pb-12">
      <p className="text-xs text-muted-foreground">{t("Home / My account / Address")}</p>
      <div className="mt-3">
        <h1 className="text-3xl font-bold tracking-tight">{t("My Account")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("Manage your saved delivery addresses.")}</p>
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[210px_1fr]">
        <nav aria-label={t("My account")}>
          <Card className="border-border bg-card p-3 shadow-none">
            <h2 className="px-2 py-2 text-xs font-medium uppercase text-muted-foreground">{t("My account")}</h2>
            <div className="mt-1 space-y-1">
              {navigation.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  aria-current={item.label === "Address" ? "page" : undefined}
                  className={`flex min-h-10 items-center border px-3 text-sm transition ${
                    item.label === "Address"
                      ? "border-[#fb4b1f] bg-orange-50 font-medium text-[#fb4b1f] dark:bg-orange-950/30"
                      : "border-border hover:border-[#fb4b1f] hover:text-[#fb4b1f]"
                  }`}
                >
                  {t(item.label)}
                </Link>
              ))}
            </div>
          </Card>
        </nav>

        <main className="min-w-0">
          <Card className="border-border bg-card p-5 shadow-none">
            <CardHeader className="flex flex-row items-center justify-between gap-3 p-0">
              <div>
                <CardTitle>{t("Saved addresses")}</CardTitle>
                <CardDescription className="mt-1">{t("Manage your saved delivery addresses.")}</CardDescription>
              </div>
              <Button
                type="button"
                onClick={openNewAddress}
                className="h-9 shrink-0 rounded-none bg-[#fb4b1f] text-xs text-white hover:bg-[#e64018]"
              >
                <Plus aria-hidden="true" />
                {t("Add address")}
              </Button>
            </CardHeader>
            <CardContent className="mt-4 space-y-4 px-0 pb-0">
              {addressError && (
                <div role="alert" className="flex items-center justify-between gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                  <span>{addressError}</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => void loadAddresses()}>
                    {t("Retry")}
                  </Button>
                </div>
              )}
              {status && (
                <p role="status" className="flex items-center gap-2 border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
                  <CircleCheck size={16} aria-hidden="true" /> {status}
                </p>
              )}
              {addressesLoading ? (
                <p className="py-8 text-center text-sm text-muted-foreground">{t("Loading addresses...")}</p>
              ) : addressError ? null : addresses.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-10 text-center">
                  <MapPin className="size-5 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm font-medium">{t("No saved addresses yet")}</p>
                  <p className="text-xs text-muted-foreground">{t("Add your first address to use it for delivery.")}</p>
                </div>
              ) : (
                <div className="grid gap-3">
                  {addresses.map((address) => (
                    <div key={address.id} className="rounded-lg border border-border p-4">
                      <div className="flex items-start gap-3">
                        <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-medium">{address.recipient_name}</p>
                            {address.is_default && (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                {t("Default")}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 whitespace-pre-line text-sm leading-5 text-muted-foreground">{address.address}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{address.phone}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap justify-end gap-2">
                        {!address.is_default && (
                          <Button type="button" size="sm" variant="outline" onClick={() => void makeDefaultAddress(address.id)}>
                            {t("Make default")}
                          </Button>
                        )}
                        <Button type="button" size="sm" variant="outline" onClick={() => openEditAddress(address)}>
                          <Pencil aria-hidden="true" />
                          {t("Edit address")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            setAddressError("")
                            setAddressToRemoveId(address.id)
                          }}
                          aria-label={`${t("Remove")} ${address.recipient_name}`}
                        >
                          <Trash2 aria-hidden="true" />
                          {t("Remove")}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Dialog open={addressFormOpen} onOpenChange={setAddressFormOpen}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>{t(editingAddressId ? "Edit delivery address" : "Add a delivery address")}</DialogTitle>
                <DialogDescription>{t("Enter the recipient details for this delivery address.")}</DialogDescription>
              </DialogHeader>
              <form id="address-form" onSubmit={saveAddress} className="grid gap-4">
                <label className="grid gap-1.5 text-sm font-medium">
                  {t("Recipient name")}
                  <Input
                    required
                    maxLength={120}
                    autoComplete="name"
                    value={addressForm.recipient_name}
                    onChange={(event) => setAddressForm((current) => ({ ...current, recipient_name: event.target.value }))}
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  {t("Full address")}
                  <Input
                    required
                    maxLength={1000}
                    autoComplete="street-address"
                    value={addressForm.address}
                    onChange={(event) => setAddressForm((current) => ({ ...current, address: event.target.value }))}
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  {t("Phone number")}
                  <Input
                    required
                    type="tel"
                    minLength={5}
                    maxLength={32}
                    autoComplete="tel"
                    value={addressForm.phone}
                    onChange={(event) => setAddressForm((current) => ({ ...current, phone: event.target.value }))}
                  />
                </label>
                {editingAddressId === null && (
                  <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
                    <div>
                      <p className="text-sm font-medium">{t("Set as default address")}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t(addresses.length === 0 ? "This will be your default delivery address." : "Only one address can be the default.")}
                      </p>
                    </div>
                    <Switch
                      checked={addressForm.is_default || addresses.length === 0}
                      disabled={addresses.length === 0}
                      onCheckedChange={(checked) => setAddressForm((current) => ({ ...current, is_default: checked }))}
                      aria-label={t("Set as default address")}
                    />
                  </div>
                )}
                {addressFormError && <p role="alert" className="text-sm text-destructive">{addressFormError}</p>}
              </form>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAddressFormOpen(false)} disabled={isSavingAddress}>
                  {t("Cancel")}
                </Button>
                <Button
                  type="submit"
                  form="address-form"
                  disabled={isSavingAddress}
                  className="bg-[#fb4b1f] text-white hover:bg-[#e64018]"
                >
                  {isSavingAddress ? t("Saving...") : t("Save address")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog
            open={addressToRemoveId !== null}
            onOpenChange={(open) => {
              if (!open && !isRemovingAddress) setAddressToRemoveId(null)
            }}
          >
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>{t("Remove address?")}</DialogTitle>
                <DialogDescription>{t("This address will be removed from your account.")}</DialogDescription>
              </DialogHeader>
              <p className="rounded-lg bg-muted/50 p-3 text-sm font-medium">
                {addresses.find((address) => address.id === addressToRemoveId)?.recipient_name}
              </p>
              {addressError && <p role="alert" className="text-sm text-destructive">{addressError}</p>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAddressToRemoveId(null)} disabled={isRemovingAddress}>
                  {t("Keep address")}
                </Button>
                <Button type="button" variant="destructive" onClick={() => void removeAddress()} disabled={isRemovingAddress}>
                  {isRemovingAddress ? t("Removing...") : t("Remove address")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </main>
      </div>
    </div>
  )
}
