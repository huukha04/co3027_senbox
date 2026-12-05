import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { getCustomerPets, type PetProfile } from "@/api/pet-profiles"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

const translations: PageTranslations = {
  en: {
    "Home / My account / Pet profiles": "Home / My account / Pet profiles",
    "My account": "My account",
    Overview: "Overview",
    Subscriptions: "Subscriptions",
    "Pet profiles": "Pet profiles",
    Address: "Address",
    "Payment method": "Payment method",
    "Manage your pets and their care details.": "Manage your pets and their care details.",
    "Add pet profile": "Add pet profile",
    "Create a profile to get personalized box recommendations.": "Create a profile to get personalized box recommendations.",
    "No pet profiles yet.": "No pet profiles yet.",
    "Loading pet profiles...": "Loading pet profiles...",
    "Could not load pet profiles.": "Could not load pet profiles.",
    "Breed not specified": "Breed not specified",
    Retry: "Retry",
    Dog: "Dog",
    Cat: "Cat",
    "Age: {months} months": "Age: {months} months",
    "Weight: {weight} kg": "Weight: {weight} kg",
    "Build a box": "Build a box",
    Edit: "Edit",
  },
  vi: {
    "Home / My account / Pet profiles": "Trang chủ / Tài khoản / Hồ sơ thú cưng",
    "My account": "Tài khoản của tôi",
    Overview: "Tổng quan",
    Subscriptions: "Gói định kỳ",
    "Pet profiles": "Hồ sơ thú cưng",
    Address: "Địa chỉ",
    "Payment method": "Phương thức thanh toán",
    "Manage your pets and their care details.": "Quản lý thú cưng và thông tin chăm sóc của các bé.",
    "Add pet profile": "Thêm hồ sơ thú cưng",
    "Create a profile to get personalized box recommendations.": "Tạo hồ sơ để nhận gợi ý hộp dành riêng cho thú cưng.",
    "No pet profiles yet.": "Chưa có hồ sơ thú cưng.",
    "Loading pet profiles...": "Đang tải hồ sơ thú cưng...",
    "Could not load pet profiles.": "Không tải được hồ sơ thú cưng.",
    "Breed not specified": "Chưa cập nhật giống",
    Retry: "Thử lại",
    Dog: "Chó",
    Cat: "Mèo",
    "Age: {months} months": "Tuổi: {months} tháng",
    "Weight: {weight} kg": "Cân nặng: {weight} kg",
    "Build a box": "Gợi ý hộp",
    Edit: "Chỉnh sửa",
  },
}

const accountNavigation = [
  { label: "Overview", to: "/account" },
  { label: "Subscriptions", to: "/account/subscriptions" },
  { label: "Pet profiles", to: "/account/pets" },
  { label: "Address", to: "/account/addresses" },
  { label: "Payment method", to: "/account/payment-methods" },
] as const

export default function PetProfilesPage() {
  const { language } = useLanguage()
  const { user } = useCustomerAuth()
  const userId = user?.id
  const t = useTranslations(translations)
  const [pets, setPets] = useState<PetProfile[]>([])
  const [error, setError] = useState("")
  const [retryToken, setRetryToken] = useState(0)
  const [completedRequest, setCompletedRequest] = useState<{ userId: string; token: number } | null>(null)
  const loading = userId
    ? completedRequest?.userId !== userId || completedRequest?.token !== retryToken
    : false

  useEffect(() => {
    if (!userId) return
    let active = true
    getCustomerPets()
      .then((customerPets) => {
        if (!active) return
        setPets(customerPets)
        setError("")
      })
      .catch((cause: unknown) => {
        if (!active) return
        console.error("Could not load pet profiles.", cause)
        setError(translations[language]["Could not load pet profiles."])
      })
      .finally(() => {
        if (active) setCompletedRequest({ userId, token: retryToken })
      })
    return () => {
      active = false
    }
  }, [userId, language, retryToken])

  return (
    <div className="mx-auto max-w-6xl pb-12">
      <p className="text-xs text-muted-foreground">{t("Home / My account / Pet profiles")}</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t("Pet profiles")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {t("Manage your pets and their care details.")}
          </p>
        </div>
        <Button
          render={<Link to="/pet-profile/create" />}
          className="rounded-lg bg-[#fb4b1f] text-white hover:bg-[#e64018]"
        >
          {t("Add pet profile")}
        </Button>
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[210px_1fr]">
        <nav aria-label={t("My account")}>
            <Card className="border-border bg-card p-3 shadow-none">
              <h2 className="px-2 py-2 text-xs font-medium uppercase text-muted-foreground">
                {t("My account")}
              </h2>
              <div className="mt-1 space-y-1">
                {accountNavigation.map((item) => {
                  const active = item.label === "Pet profiles"
                  return (
                    <Link
                      key={item.label}
                      to={item.to}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-10 items-center rounded-lg border px-3 text-sm transition ${
                        active
                          ? "border-[#fb4b1f] bg-orange-50 font-medium text-[#fb4b1f] dark:bg-orange-950/30"
                          : "border-border hover:border-[#fb4b1f] hover:text-[#fb4b1f]"
                      }`}
                    >
                      {t(item.label)}
                    </Link>
                  )
                })}
              </div>
            </Card>
        </nav>

        <section>
          {user && error && (
            <div role="alert" className="mt-6 flex items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
              <span>{error}</span>
              <Button variant="outline" onClick={() => setRetryToken((token) => token + 1)}>{t("Retry")}</Button>
            </div>
          )}

          {user && loading ? (
            <p className="mt-6 text-sm text-muted-foreground">{t("Loading pet profiles...")}</p>
          ) : user && !error && pets.length === 0 ? (
            <Card className="mt-6 border-dashed border-border p-8 text-center shadow-none">
              <p className="font-semibold">{t("No pet profiles yet.")}</p>
              <p className="mt-2 text-sm text-muted-foreground">{t("Create a profile to get personalized box recommendations.")}</p>
              <Button
                render={<Link to="/pet-profile/create" />}
                className="mx-auto mt-4 rounded-lg bg-[#fb4b1f] text-white hover:bg-[#e64018]"
              >
                {t("Add pet profile")}
              </Button>
            </Card>
          ) : user && !error ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pets.map((pet) => (
                <Card key={pet.id} className="flex flex-col border-border p-5 shadow-none">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#fb4b1f]">
                    {t(pet.species === "DOG" ? "Dog" : "Cat")}
                  </p>
                  <h2 className="mt-2 text-xl font-bold">{pet.name}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {pet.breed || t("Breed not specified")} · {t("Age: {months} months", { months: pet.age_months })}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("Weight: {weight} kg", { weight: pet.weight_kg })}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-5">
                    <Button
                      render={<Link to={`/pet-profile/build-box?petId=${encodeURIComponent(pet.id)}`} />}
                      className="rounded-lg bg-[#fb4b1f] text-white hover:bg-[#e64018]"
                    >
                      {t("Build a box")}
                    </Button>
                    <Button
                      render={<Link to={`/pet-profile/create?editPetId=${encodeURIComponent(pet.id)}`} />}
                      variant="outline"
                      className="rounded-lg"
                    >
                      {t("Edit")}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  )
}
