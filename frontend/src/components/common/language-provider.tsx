import { useEffect, useState, type ReactNode } from "react"
import { LanguageContext, type Language } from "@/components/common/language-context"

const storageKey = "senbox-language"

function getInitialLanguage(): Language {
  const savedLanguage = localStorage.getItem(storageKey)
  return savedLanguage === "en" || savedLanguage === "vi" ? savedLanguage : "vi"
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage)

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  function setLanguage(nextLanguage: Language) {
    localStorage.setItem(storageKey, nextLanguage)
    setLanguageState(nextLanguage)
  }

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  )
}
