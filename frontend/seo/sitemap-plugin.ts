import type { Plugin } from "vite"

/**
 * Writes sitemap.xml and robots.txt into the build output. See .docs/seo/README.md.
 * Static routes are listed here; product URLs are fetched from the API when it is
 * reachable at build time (the build still succeeds without them).
 */

const STATIC_ROUTES: ReadonlyArray<{ path: string; priority: string; changefreq: string }> = [
  { path: "/", priority: "1.0", changefreq: "daily" },
  { path: "/products", priority: "0.9", changefreq: "daily" },
  { path: "/pet-box", priority: "0.9", changefreq: "weekly" },
  { path: "/grooming/book", priority: "0.8", changefreq: "weekly" },
  { path: "/blog", priority: "0.6", changefreq: "weekly" },
  // Keep in step with the article slugs in src/pages/customer/blog.tsx.
  { path: "/blog/senbox-name-and-logo", priority: "0.5", changefreq: "monthly" },
  { path: "/blog/why-senbox-is-orange", priority: "0.5", changefreq: "monthly" },
  { path: "/blog/how-senbox-talks", priority: "0.5", changefreq: "monthly" },
  { path: "/blog/pet-box-design", priority: "0.5", changefreq: "monthly" },
  { path: "/support", priority: "0.5", changefreq: "monthly" },
  { path: "/track-order", priority: "0.4", changefreq: "yearly" },
  { path: "/delivery-policy", priority: "0.3", changefreq: "yearly" },
  { path: "/returns", priority: "0.3", changefreq: "yearly" },
  { path: "/terms", priority: "0.2", changefreq: "yearly" },
  { path: "/privacy", priority: "0.2", changefreq: "yearly" },
]

const DISALLOWED = ["/admin", "/account", "/checkout", "/payment", "/login", "/register", "/forgot-password", "/pet-profile"]

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
}

async function fetchProductSlugs(apiUrl: string, siteUrl: string): Promise<string[]> {
  const slugs: string[] = []
  try {
    const apiBase = new URL(apiUrl, new URL(siteUrl).origin).href.replace(/\/+$/, "")
    for (let offset = 0; offset < 10_000; offset += 100) {
      const response = await fetch(`${apiBase}/products?limit=100&offset=${offset}`, {
        signal: AbortSignal.timeout(5000),
      })
      if (!response.ok) break
      const data = (await response.json()) as { items?: Array<{ slug?: unknown }> }
      const items = Array.isArray(data.items) ? data.items : []
      for (const item of items) if (typeof item.slug === "string") slugs.push(item.slug)
      if (items.length < 100) break
    }
  } catch (cause) {
    console.warn(`[seo] Products were left out of sitemap.xml: ${String(cause)}`)
  }
  return slugs
}

export function seoFilesPlugin({ siteUrl, apiUrl }: { siteUrl?: string; apiUrl?: string }): Plugin {
  return {
    name: "senbox-seo-files",
    apply: "build",
    async generateBundle() {
      if (!siteUrl) {
        console.warn("[seo] VITE_SITE_URL is not set; sitemap.xml was not generated.")
        this.emitFile({ type: "asset", fileName: "robots.txt", source: robots() })
        return
      }
      const origin = siteUrl.replace(/\/+$/, "")
      const products = apiUrl ? await fetchProductSlugs(apiUrl, origin) : []
      const today = new Date().toISOString().slice(0, 10)
      const urls = [
        ...STATIC_ROUTES.map((route) => ({ ...route, lastmod: today })),
        ...products.map((slug) => ({
          path: `/products/${encodeURIComponent(slug)}`,
          priority: "0.7",
          changefreq: "weekly",
          lastmod: today,
        })),
      ]
      const sitemap = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...urls.map((url) => [
          "  <url>",
          `    <loc>${escapeXml(origin + url.path)}</loc>`,
          `    <lastmod>${url.lastmod}</lastmod>`,
          `    <changefreq>${url.changefreq}</changefreq>`,
          `    <priority>${url.priority}</priority>`,
          "  </url>",
        ].join("\n")),
        "</urlset>",
        "",
      ].join("\n")
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemap })
      this.emitFile({ type: "asset", fileName: "robots.txt", source: robots(`${origin}/sitemap.xml`) })
    },
  }
}

function robots(sitemapUrl?: string): string {
  return [
    "User-agent: *",
    "Allow: /",
    ...DISALLOWED.map((path) => `Disallow: ${path}`),
    ...(sitemapUrl ? ["", `Sitemap: ${sitemapUrl}`] : []),
    "",
  ].join("\n")
}
