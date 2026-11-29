import { RouterProvider } from "react-router-dom"
import { CustomerAuthProvider } from "@/components/common/customer-auth-provider"
import { LanguageProvider } from "@/components/common/language-provider"
import ThemeProvider from "@/components/common/theme-provider"
import { router } from "@/routes"

export default function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <CustomerAuthProvider>
          <RouterProvider router={router} />
        </CustomerAuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  )
}