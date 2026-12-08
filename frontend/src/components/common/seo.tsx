import { useEffect, useLayoutEffect } from "react"
import { useLocation } from "react-router-dom"
import { useLanguage } from "@/components/common/language-context"

/**
 * Client-side SEO for the SPA: title, description, canonical, robots, Open Graph,
 * Twitter card, and JSON-LD. See .docs/seo/README.md for the rules.
 */

export const SITE_NAME = "SenBox"
const DEFAULT_IMAGE = "/og-image.png"
const JSON_LD_ID = "seo-json-ld"

/** Public origin used in canonical and Open Graph URLs. */
export function siteUrl(): string {
  const configured = import.meta.env.VITE_SITE_URL as string | undefined
  return (configured || window.location.origin).replace(/\/+$/, "")
}

export function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  return `${siteUrl()}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`
}

type JsonLd = Record<string, unknown>

export type SeoOptions = {
  /** Page title without the brand suffix. Omit on the home page. */
  title?: string
  description: string
  /** Canonical path; defaults to the current path without query or hash. */
  path?: string
  image?: string
  type?: "website" | "article" | "product"
  noindex?: boolean
  jsonLd?: JsonLd | JsonLd[]
}

function setMeta(attribute: "name" | "property", key: string, content: string | null) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (content === null) {
    element?.remove()
    return
  }
  if (!element) {
    element = document.createElement("meta")
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.content = content
}

function setCanonical(href: string | null) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (href === null) {
    element?.remove()
    return
  }
  if (!element) {
    element = document.createElement("link")
    element.rel = "canonical"
    document.head.appendChild(element)
  }
  element.href = href
}

function setJsonLd(data: JsonLd | JsonLd[] | null) {
  let element = document.getElementById(JSON_LD_ID)
  if (data === null) {
    element?.remove()
    return
  }
  if (!element) {
    element = document.createElement("script")
    element.id = JSON_LD_ID
    element.setAttribute("type", "application/ld+json")
    document.head.appendChild(element)
  }
  element.textContent = JSON.stringify(data)
}

function applySeo(options: SeoOptions, pathname: string, language: string) {
  const title = options.title ? `${options.title} | ${SITE_NAME}` : `${SITE_NAME} – Caring, delivered.`
  const url = absoluteUrl(options.path ?? pathname)
  const image = absoluteUrl(options.image || DEFAULT_IMAGE)
  const description = options.description.replace(/\s+/g, " ").trim().slice(0, 300)

  document.title = title
  setMeta("name", "description", description)
  setMeta("name", "robots", options.noindex ? "noindex, nofollow" : "index, follow")
  setCanonical(options.noindex ? null : url)
  setMeta("property", "og:site_name", SITE_NAME)
  setMeta("property", "og:type", options.type === "article" ? "article" : options.type === "product" ? "product" : "website")
  setMeta("property", "og:title", title)
  setMeta("property", "og:description", description)
  setMeta("property", "og:url", url)
  setMeta("property", "og:image", image)
  setMeta("property", "og:locale", language === "vi" ? "vi_VN" : "en_US")
  setMeta("name", "twitter:card", "summary_large_image")
  setMeta("name", "twitter:title", title)
  setMeta("name", "twitter:description", description)
  setMeta("name", "twitter:image", image)
  setJsonLd(options.jsonLd ?? null)
}

/** Sets this page's SEO tags. Call once near the top of a page component. */
export function useSeo(options: SeoOptions) {
  const { pathname } = useLocation()
  const { language } = useLanguage()
  const key = JSON.stringify(options)
  useEffect(() => {
    applySeo(JSON.parse(key) as SeoOptions, pathname, language)
  }, [key, pathname, language])
}

/**
 * Layout-level defaults, applied before page effects on every navigation so a page
 * without useSeo never keeps the previous page's tags. Private areas are noindex.
 */
export function useSeoDefaults({ description, noindex = false }: { description: string; noindex?: boolean }) {
  const { pathname } = useLocation()
  const { language } = useLanguage()
  useLayoutEffect(() => {
    applySeo({ description, noindex: noindex || isPrivatePath(pathname) }, pathname, language)
  }, [description, noindex, pathname, language])
}

const PRIVATE_PREFIXES = ["/admin", "/account", "/checkout", "/payment", "/login", "/register", "/forgot-password", "/pet-profile"]

export function isPrivatePath(pathname: string): boolean {
  return PRIVATE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

export function organizationJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: siteUrl(),
    logo: absoluteUrl("/senbox-app-icon.svg"),
    slogan: "Caring, delivered.",
  }
}

export function breadcrumbJsonLd(items: ReadonlyArray<{ name: string; path: string }>): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  }
}
