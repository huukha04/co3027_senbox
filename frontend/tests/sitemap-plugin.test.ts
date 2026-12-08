// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest"
import { seoFilesPlugin } from "../seo/sitemap-plugin"

afterEach(() => { vi.unstubAllGlobals() })

it.each([
  ["/api", "https://senbox.id.vn", "https://senbox.id.vn/api/products?limit=100&offset=0"],
  ["api/", "https://senbox.id.vn/shop/", "https://senbox.id.vn/api/products?limit=100&offset=0"],
  ["https://api.example.test/v1/", "https://senbox.id.vn", "https://api.example.test/v1/products?limit=100&offset=0"],
])("fetches sitemap products from %s relative to the site origin when needed", async (apiUrl, siteUrl, expectedUrl) => {
  const fetchProducts = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: [{ slug: "test-item" }] }), {
    headers: { "Content-Type": "application/json" },
  }))
  vi.stubGlobal("fetch", fetchProducts)
  const emitFile = vi.fn((asset: { fileName: string; source: string }) => asset.fileName)
  const generateBundle = seoFilesPlugin({ apiUrl, siteUrl }).generateBundle
  if (typeof generateBundle !== "function") throw new Error("Sitemap build hook is missing")

  await Reflect.apply(generateBundle, { emitFile }, [])

  expect(fetchProducts).toHaveBeenCalledWith(expectedUrl, expect.objectContaining({ signal: expect.any(AbortSignal) }))
  const sitemap = emitFile.mock.calls.find(([asset]) => asset.fileName === "sitemap.xml")?.[0].source
  expect(sitemap).toContain("/products/test-item</loc>")
  const robots = emitFile.mock.calls.find(([asset]) => asset.fileName === "robots.txt")?.[0].source
  expect(robots).toContain("Disallow: /forgot-password")
})
