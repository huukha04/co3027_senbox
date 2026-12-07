import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"
import { seoFilesPlugin } from "./seo/sitemap-plugin.ts"

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_")
  return {
  plugins: [
    react(),
    tailwindcss(),
    seoFilesPlugin({ siteUrl: env.VITE_SITE_URL, apiUrl: env.VITE_SEO_API_URL || env.VITE_API_URL }),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    host: true,   // cần khi chạy trong Docker
    port: 5173,
  },
}
})
