import { useCallback, useEffect, useState, type FormEvent } from "react"
import {
  CircleCheck,
  MapPin,
} from "lucide-react"
import { Link } from "react-router-dom"
import {
  getAddressErrorMessage,
  getCustomerAddresses,
  type CustomerAddress,
} from "@/api/addresses"
import {
  getCustomerProfile,
  getCustomerProfileErrorMessage,
  saveCustomerProfile,
} from "@/api/customer-profile"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import {
  useLanguage,
  useTranslations,
  type PageTranslations,
} from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

const translations: PageTranslations = {
  en: {
    "Home / My account / Overview": "Home / My account / Overview",
    "My Account": "My Account",
    "Manage your profile, saved addresses, and payment methods.": "Manage your profile, saved addresses, and payment methods.",
    "My account": "My account",
    Overview: "Overview",
    Subscriptions: "Subscriptions",
    "Pet profiles": "Pet profiles",
    Address: "Address",
    "Payment method": "Payment method",
    "Account overview": "Account overview",
    "Edit profile": "Edit profile",
    "Contact information": "Contact information",
    "Full name": "Full name",
    Phone: "Phone",
    "Save contact information": "Save contact information",
    "Cancel editing": "Cancel editing",
    "Loading profile...": "Loading profile...",
    "Could not load profile.": "Could not load profile.",
    "Could not save profile.": "Could not save profile.",
    "Profile saved.": "Profile saved.",
    "Add your name and phone once to use them for grooming bookings.": "Add your name and phone once to use them for grooming bookings.",
    "Your account email": "Your account email",
    "Saved addresses": "Saved addresses",
    "Manage addresses": "Manage addresses",
    "Manage payment methods": "Manage payment methods",
    Default: "Default",
    "Loading addresses...": "Loading addresses...",
    "No saved addresses yet": "No saved addresses yet",
    "Add your first address to use it for delivery.": "Add your first address to use it for delivery.",
    "Could not load addresses.": "Could not load addresses.",
    Retry: "Retry",
    "No default address is set. Choose one to display it here.": "No default address is set. Choose one to display it here.",
    "Payment methods": "Payment methods",
    "Payment methods are not connected yet.": "Payment methods are not connected yet.",
  },
  vi: {
    "Home / My account / Overview": "Trang chủ / Tài khoản / Tổng quan",
    "My Account": "Tài khoản của tôi",
    "Manage your profile, saved addresses, and payment methods.": "Quản lý hồ sơ, địa chỉ đã lưu và phương thức thanh toán.",
    "My account": "Tài khoản của tôi",
    Overview: "Tổng quan",
    Subscriptions: "Gói định kỳ",
    "Pet profiles": "Hồ sơ thú cưng",
    Address: "Địa chỉ",
    "Payment method": "Phương thức thanh toán",
    "Account overview": "Tổng quan tài khoản",
    "Edit profile": "Chỉnh sửa hồ sơ",
    "Contact information": "Thông tin liên hệ",
    "Full name": "Họ và tên",
    Phone: "Số điện thoại",
    "Save contact information": "Lưu thông tin liên hệ",
    "Cancel editing": "Hủy chỉnh sửa",
    "Loading profile...": "Đang tải hồ sơ...",
    "Could not load profile.": "Không thể tải hồ sơ.",
    "Could not save profile.": "Không thể lưu hồ sơ.",
    "Profile saved.": "Đã lưu hồ sơ.",
    "Add your name and phone once to use them for grooming bookings.": "Thêm họ tên và số điện thoại một lần để dùng khi đặt lịch chăm sóc.",
    "Your account email": "Email tài khoản",
    "Saved addresses": "Địa chỉ đã lưu",
    "Manage addresses": "Quản lý địa chỉ",
    "Manage payment methods": "Quản lý phương thức thanh toán",
    Default: "Mặc định",
    "Loading addresses...": "Đang tải địa chỉ...",
    "No saved addresses yet": "Chưa có địa chỉ nào",
    "Add your first address to use it for delivery.": "Thêm địa chỉ đầu tiên để sử dụng khi giao hàng.",
    "Could not load addresses.": "Không thể tải địa chỉ.",
    Retry: "Thử lại",
    "No default address is set. Choose one to display it here.": "Chưa có địa chỉ mặc định. Hãy chọn một địa chỉ để hiển thị tại đây.",
    "Payment methods": "Phương thức thanh toán",
    "Payment methods are not connected yet.": "Phương thức thanh toán chưa được kết nối.",
  },
}

const navigation = [
  { label: "Overview", to: "/account" },
  { label: "Subscriptions", to: "/account/subscriptions" },
  { label: "Pet profiles", to: "/account/pets" },
  { label: "Address", to: "/account/addresses" },
  { label: "Payment method", to: "/account/payment-methods" },
] as const

export default function AccountOverviewPage() {
  const t = useTranslations(translations)
  const { language } = useLanguage()
  const { user } = useCustomerAuth()
  const [status, setStatus] = useState("")
  const [addresses, setAddresses] = useState<CustomerAddress[]>([])
  const [addressesLoading, setAddressesLoading] = useState(true)
  const [addressError, setAddressError] = useState("")
  const [profileName, setProfileName] = useState("")
  const [profilePhone, setProfilePhone] = useState("")
  const [profileLoading, setProfileLoading] = useState(Boolean(user))
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState("")
  const [editingProfile, setEditingProfile] = useState(false)
  const defaultAddress = addresses.find((address) => address.is_default) ?? null
  const profileUserId = user?.id
  const profileUserName = user?.name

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
    if (!profileUserId) {
      return
    }

    getCustomerProfile()
      .then((profile) => {
        if (!active) return
        setProfileName(profile?.full_name ?? profileUserName ?? "")
        setProfilePhone(profile?.phone ?? "")
        setEditingProfile(profile === null)
      })
      .catch((error: unknown) => {
        if (active) {
          setProfileError(
            getCustomerProfileErrorMessage(
              error,
              translations[language]["Could not load profile."],
            ),
          )
        }
      })
      .finally(() => {
        if (active) setProfileLoading(false)
      })
    return () => {
      active = false
    }
  }, [profileUserId, profileUserName, language])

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

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileSaving(true)
    setProfileError("")
    try {
      const savedProfile = await saveCustomerProfile({
        full_name: profileName,
        phone: profilePhone,
      })
      setProfileName(savedProfile.full_name)
      setProfilePhone(savedProfile.phone)
      setEditingProfile(false)
      setStatus(t("Profile saved."))
    } catch (error: unknown) {
      setProfileError(
        getCustomerProfileErrorMessage(error, t("Could not save profile.")),
      )
    } finally {
      setProfileSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl pb-12">
      <p className="text-xs text-muted-foreground">{t("Home / My account / Overview")}</p>
      <div className="mt-3">
        <h1 className="text-3xl font-bold tracking-tight">{t("My Account")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Manage your profile, addresses, payments, notifications, and privacy preferences.")}
        </p>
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
                aria-current={item.label === "Overview" ? "page" : undefined}
                className={`flex min-h-10 items-center border px-3 text-sm transition ${
                  item.label === "Overview"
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
          <div className="grid gap-4">
            <Card className="border-border bg-card p-5 shadow-none">
              <CardHeader className="p-0">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("Account overview")}</p>
                <CardTitle className="mt-2 text-2xl">
                  {profileLoading ? t("Loading profile...") : profileName || user?.name}
                </CardTitle>
                <CardDescription>
                  {user?.email ?? t("Your account email")}
                  {profilePhone ? ` · ${profilePhone}` : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {!editingProfile ? (
                  <>
                    <p className="mt-3 text-xs text-muted-foreground">
                      {t("Add your name and phone once to use them for grooming bookings.")}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setEditingProfile(true)}
                      className="mt-4 h-10 min-w-32 rounded-none border-[#fb4b1f] text-[#fb4b1f] hover:bg-orange-50"
                    >
                      {t("Edit profile")}
                    </Button>
                  </>
                ) : (
                  <form onSubmit={saveProfile} className="mt-4 grid gap-3">
                    {profileError && (
                      <p role="alert" className="text-sm text-destructive">{profileError}</p>
                    )}
                    <label className="grid gap-1.5 text-xs font-medium">
                      {t("Full name")}
                      <Input
                        required
                        maxLength={120}
                        value={profileName}
                        onChange={(event) => setProfileName(event.target.value)}
                      />
                    </label>
                    <label className="grid gap-1.5 text-xs font-medium">
                      {t("Phone")}
                      <Input
                        required
                        type="tel"
                        minLength={6}
                        maxLength={32}
                        value={profilePhone}
                        onChange={(event) => setProfilePhone(event.target.value)}
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="submit"
                        disabled={profileSaving || profileLoading}
                        className="h-10 rounded-none bg-[#fb4b1f] text-white hover:bg-[#e64018]"
                      >
                        {t("Save contact information")}
                      </Button>
                      {profilePhone && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setEditingProfile(false)}
                        >
                          {t("Cancel editing")}
                        </Button>
                      )}
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Card id="addresses" className="flex min-h-44 flex-col border-border bg-card p-5 shadow-none">
              <CardTitle>{t("Saved addresses")}</CardTitle>
              {addressError && (
                <div role="alert" className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-destructive/10 p-3 text-xs text-destructive">
                  <span>{addressError}</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => void loadAddresses()}>
                    {t("Retry")}
                  </Button>
                </div>
              )}
              {addressesLoading ? (
                <p className="mt-4 text-sm text-muted-foreground">{t("Loading addresses...")}</p>
              ) : addressError ? null : addresses.length === 0 ? (
                <div className="my-4 flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-5 text-center">
                  <MapPin className="size-5 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm font-medium">{t("No saved addresses yet")}</p>
                  <p className="text-xs text-muted-foreground">
                    {t("Add your first address to use it for delivery.")}
                  </p>
                </div>
              ) : defaultAddress ? (
                <div className="mt-3 rounded-lg border border-border p-3">
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{defaultAddress.recipient_name}</p>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          {t("Default")}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-xs leading-5 text-muted-foreground">
                        {defaultAddress.address}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">{defaultAddress.phone}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <p role="status" className="mt-3 text-xs text-amber-700 dark:text-amber-300">
                  {t("No default address is set. Choose one to display it here.")}
                </p>
              )}
              <Link
                to="/account/addresses"
                className="mt-auto inline-flex h-9 items-center justify-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                {t("Manage addresses")}
              </Link>
            </Card>
            <Card id="payments" className="flex min-h-44 flex-col border-border bg-card p-5 shadow-none">
              <CardTitle>{t("Payment methods")}</CardTitle>
              <p className="mt-3 text-xs text-muted-foreground">
                {t("Payment methods are not connected yet.")}
              </p>
              <Link
                to="/account/payment-methods"
                className="mt-auto inline-flex h-9 items-center justify-center rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                {t("Manage payment methods")}
              </Link>
            </Card>
          </div>

          {status && (
            <p role="status" className="mt-4 flex items-center gap-2 border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
              <CircleCheck size={16} aria-hidden="true" /> {status}
            </p>
          )}
        </main>
      </div>
    </div>
  )
}
