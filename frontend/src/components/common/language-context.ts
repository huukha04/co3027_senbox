import { createContext, useContext } from "react"

export type Language = "en" | "vi"
export type TranslationKey = string
export type PageTranslations = Record<Language, Record<string, string>>

type LanguageContextValue = {
  language: Language
  setLanguage: (language: Language) => void
}

export const LanguageContext = createContext<LanguageContextValue | null>(null)

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider.")
  }
  return context
}

export function useTranslations(translations: PageTranslations) {
  const { language } = useLanguage()
  return (key: TranslationKey, values: Record<string, string | number> = {}) => {
    const template = translations[language][key] ?? key
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      Object.hasOwn(values, name) ? String(values[name]) : match,
    )
  }
}
