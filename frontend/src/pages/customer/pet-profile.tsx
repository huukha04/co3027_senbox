import { useTranslations, type PageTranslations } from "@/components/common/language-context"

const translations: PageTranslations = {
  en: { "Pet Profile / Onboarding": "Pet Profile / Onboarding" },
  vi: { "Pet Profile / Onboarding": "Hồ sơ thú cưng / Bắt đầu" },
}

export default function PetProfilePage() {
  const t = useTranslations(translations)
  return <div>{t("Pet Profile / Onboarding")}</div>
}
