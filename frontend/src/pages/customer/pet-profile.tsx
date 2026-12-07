import { useEffect, useState, type FormEvent } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { getCustomerPet, saveCustomerPet, type PetProfile, type PetProfilePayload } from "@/api/pet-profiles"
import { useCustomerAuth } from "@/components/common/customer-auth-context"
import { useLanguage, useTranslations, type PageTranslations } from "@/components/common/language-context"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const translations: PageTranslations = {
  en: {
    "Home / Pet profile / Create profile": "Home / Pet profile / Create profile",
    "Create a pet profile": "Create a pet profile",
    "A few details help us filter products to match your pet.": "A few details help us filter products to match your pet.",
    "Pet name": "Pet name",
    Species: "Species",
    Dog: "Dog",
    Cat: "Cat",
    Breed: "Breed",
    "Age in months": "Age in months",
    "Weight (kg)": "Weight (kg)",
    "Coat type": "Coat type",
    "Short coat": "Short coat",
    "Medium coat": "Medium coat",
    "Long coat": "Long coat",
    "Double coat": "Double coat",
    Curly: "Curly",
    Hairless: "Hairless",
    "Known allergies": "Known allergies",
    "No known allergies": "No known allergies",
    Chicken: "Chicken",
    Beef: "Beef",
    "Fish & seafood": "Fish & seafood",
    "Grain / gluten": "Grain / gluten",
    Dairy: "Dairy",
    Soy: "Soy",
    Corn: "Corn",
    Egg: "Egg",
    "Artificial colors": "Artificial colors",
    "Health notes": "Health notes",
    "Save profile & see recommendations": "Save profile & see recommendations",
    "Saving profile...": "Saving profile...",
    "Could not save your profile.": "Could not save your profile.",
    "Could not load profile.": "Could not load profile.",
    "Edit pet profile": "Edit pet profile",
    "Loading profile...": "Loading profile...",
  },
  vi: {
    "Home / Pet profile / Create profile": "Trang chủ / Hồ sơ thú cưng / Tạo hồ sơ",
    "Create a pet profile": "Tạo hồ sơ thú cưng",
    "A few details help us filter products to match your pet.": "Một vài thông tin giúp lọc sản phẩm phù hợp với bé.",
    "Pet name": "Tên thú cưng",
    Species: "Loài",
    Dog: "Chó",
    Cat: "Mèo",
    Breed: "Giống",
    "Age in months": "Tuổi (tháng)",
    "Weight (kg)": "Cân nặng (kg)",
    "Coat type": "Loại lông",
    "Short coat": "Lông ngắn",
    "Medium coat": "Lông trung bình",
    "Long coat": "Lông dài",
    "Double coat": "Lông kép",
    Curly: "Lông xoăn",
    Hairless: "Không lông",
    "Known allergies": "Dị ứng đã biết",
    "No known allergies": "Không có dị ứng",
    Chicken: "Thịt gà",
    Beef: "Thịt bò",
    "Fish & seafood": "Cá & hải sản",
    "Grain / gluten": "Ngũ cốc / gluten",
    Dairy: "Sữa",
    Soy: "Đậu nành",
    Corn: "Ngô",
    Egg: "Trứng",
    "Artificial colors": "Hương liệu / phẩm màu",
    "Health notes": "Ghi chú sức khỏe",
    "Save profile & see recommendations": "Lưu hồ sơ & xem gợi ý",
    "Saving profile...": "Đang lưu hồ sơ...",
    "Could not save your profile.": "Không thể lưu hồ sơ.",
    "Could not load profile.": "Không thể tải hồ sơ.",
    "Edit pet profile": "Chỉnh sửa hồ sơ",
    "Loading profile...": "Đang tải hồ sơ...",
  },
}

const allergyOptions = [
  ["CHICKEN", "Chicken"],
  ["BEEF", "Beef"],
  ["FISH_SEAFOOD", "Fish & seafood"],
  ["GRAIN_GLUTEN", "Grain / gluten"],
  ["DAIRY", "Dairy"],
  ["SOY", "Soy"],
  ["CORN", "Corn"],
  ["EGG", "Egg"],
  ["ARTIFICIAL_COLOR", "Artificial colors"],
] as const

const coatOptions = [
  ["SHORT", "Short coat"],
  ["MEDIUM", "Medium coat"],
  ["LONG", "Long coat"],
  ["DOUBLE_COAT", "Double coat"],
  ["CURLY", "Curly"],
  ["HAIRLESS", "Hairless"],
] as const

const GUEST_PET_KEY = "senbox_guest_pet_draft"

function readGuestPet(): { id: string; profile: PetProfilePayload } | null {
  try {
    const stored = localStorage.getItem(GUEST_PET_KEY)
    if (!stored) return null
    const parsed: unknown = JSON.parse(stored)
    if (typeof parsed !== "object" || parsed === null || !("profile" in parsed) || !("id" in parsed)) return null
    return parsed as { id: string; profile: PetProfilePayload }
  } catch (error: unknown) {
    console.error("Could not read the guest pet draft.", error)
    return null
  }
}

export default function PetProfilePage() {
  const { user } = useCustomerAuth()
  const { language } = useLanguage()
  const t = useTranslations(translations)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const editPetId = params.get("editPetId") ?? undefined
  const [loading, setLoading] = useState(Boolean(editPetId && user))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [petId, setPetId] = useState("")
  const [form, setForm] = useState<PetProfilePayload>({
    name: "",
    species: "DOG",
    breed: "",
    age_months: 12,
    weight_kg: 5,
    coat_type: "SHORT",
    allergy_tags: [],
    health_notes: "",
    is_neutered: false,
  })

  useEffect(() => {
    if (editPetId && user) {
      getCustomerPet(editPetId)
        .then((pet: PetProfile) => {
          setPetId(pet.id)
          setForm({
            name: pet.name,
            species: pet.species,
            breed: pet.breed,
            age_months: pet.age_months,
            weight_kg: pet.weight_kg,
            coat_type: pet.coat_type,
            allergy_tags: pet.allergy_tags,
            health_notes: pet.health_notes,
            is_neutered: pet.is_neutered,
          })
        })
        .catch((cause: unknown) => {
          console.error("Could not load pet profile for editing.", cause)
          setError(t("Could not load profile."))
        })
        .finally(() => setLoading(false))
      return
    }
    if (!editPetId) {
      const guest = readGuestPet()
      if (guest) {
        setPetId(guest.id)
        setForm(guest.profile)
      }
    }
  }, [editPetId, user, language])

  function toggleAllergy(tag: string) {
    setForm((current) => ({
      ...current,
      allergy_tags: current.allergy_tags.includes(tag)
        ? current.allergy_tags.filter((value) => value !== tag)
        : [...current.allergy_tags.filter((value) => value !== "NONE"), tag],
    }))
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSaving(true)
    try {
      let nextPetId = petId
      if (user) {
        const saved = await saveCustomerPet(form, editPetId)
        nextPetId = saved.id
      } else {
        nextPetId = petId || crypto.randomUUID()
        localStorage.setItem(GUEST_PET_KEY, JSON.stringify({ id: nextPetId, profile: form }))
      }
      if (user && !editPetId) {
        const existingDraft = readGuestPet()
        if (existingDraft) {
          localStorage.setItem(GUEST_PET_KEY, JSON.stringify({
            ...existingDraft,
            customerPetId: nextPetId,
            profile: form,
          }))
        }
      }
      navigate(`/pet-profile/build-box?${user ? `petId=${encodeURIComponent(nextPetId)}` : `draftId=${encodeURIComponent(nextPetId)}`}`)
    } catch (cause: unknown) {
      console.error("Could not save pet profile.", cause)
      setError(t("Could not save your profile."))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="mx-auto max-w-3xl px-4 py-10">{t("Loading profile...")}</p>

  return (
    <div className="mx-auto max-w-5xl px-4 pb-12 sm:px-6">
      <p className="text-xs text-muted-foreground">{t("Home / Pet profile / Create profile")}</p>
      <div className="mt-4">
        <h1 className="text-3xl font-bold">{editPetId ? t("Edit pet profile") : t("Create a pet profile")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("A few details help us filter products to match your pet.")}</p>
      </div>
      <form onSubmit={submit} className="mt-6 grid items-start gap-5 lg:grid-cols-[1fr_260px]">
        <Card className="grid gap-5 border-border p-5 shadow-none sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">{t("Pet name")}
            <Input required minLength={1} maxLength={50} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
          </label>
          <fieldset className="grid gap-2 text-sm font-medium">
            <legend>{t("Species")}</legend>
            <div className="flex gap-2">
              {(["DOG", "CAT"] as const).map((species) => (
                <Button key={species} type="button" variant={form.species === species ? "default" : "outline"} onClick={() => setForm((current) => ({ ...current, species, breed: "" }))} className={form.species === species ? "bg-primary text-primary-foreground hover:bg-primary/90" : ""}>{t(species === "DOG" ? "Dog" : "Cat")}</Button>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-1.5 text-sm font-medium">{t("Breed")}
            <Input maxLength={100} value={form.breed} onChange={(event) => setForm((current) => ({ ...current, breed: event.target.value }))} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">{t("Age in months")}
            <Input type="number" min={1} max={300} required value={form.age_months} onChange={(event) => setForm((current) => ({ ...current, age_months: Number(event.target.value) }))} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">{t("Weight (kg)")}
            <Input type="number" min={0.1} max={90} step={0.1} required value={form.weight_kg} onChange={(event) => setForm((current) => ({ ...current, weight_kg: Number(event.target.value) }))} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">{t("Coat type")}
            <select value={form.coat_type} onChange={(event) => setForm((current) => ({ ...current, coat_type: event.target.value as PetProfilePayload["coat_type"] }))} className="h-9 border border-input bg-background px-2">
              {coatOptions.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
            </select>
          </label>
          <fieldset className="grid gap-3 sm:col-span-2">
            <legend className="text-sm font-medium">{t("Known allergies")}</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.allergy_tags.length === 0 || form.allergy_tags.includes("NONE")} onChange={() => setForm((current) => ({ ...current, allergy_tags: current.allergy_tags.length ? [] : ["NONE"] }))} />
              {t("No known allergies")}
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {allergyOptions.map(([tag, label]) => (
                <label key={tag} className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={form.allergy_tags.includes(tag)} onChange={() => toggleAllergy(tag)} />
                  {t(label)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="grid gap-1.5 text-sm font-medium sm:col-span-2">{t("Health notes")}
            <textarea maxLength={300} rows={3} value={form.health_notes} onChange={(event) => setForm((current) => ({ ...current, health_notes: event.target.value }))} className="border border-input bg-background p-2 text-sm" />
          </label>
          {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving} className="h-11 bg-primary px-5 text-primary-foreground hover:bg-primary/90">
              {saving ? t("Saving profile...") : t("Save profile & see recommendations")}
            </Button>
          </div>
        </Card>
        <Card className="border-border p-5 shadow-none">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{form.species === "DOG" ? t("Dog") : t("Cat")} · {form.age_months} mo</p>
          <p className="mt-2 text-xl font-bold">{form.name || t("Pet name")}</p>
          <p className="mt-1 text-sm text-muted-foreground">{form.breed || "—"} · {form.weight_kg} kg</p>
          <p className="mt-4 text-xs text-muted-foreground">{form.allergy_tags.length ? form.allergy_tags.map((tag) => t(allergyOptions.find(([value]) => value === tag)?.[1] ?? tag)).join(", ") : t("No known allergies")}</p>
        </Card>
      </form>
    </div>
  )
}
