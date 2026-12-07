import { cn } from "@/lib/utils"

/**
 * SenBox brand mark and logo. Geometry and color rules follow
 * .docs/brand_identity (lotus petals opening from a smiling box).
 *
 * tone:
 * - "auto": charcoal box on light surfaces, cream box in dark mode.
 * - "light": for always-dark surfaces (footer, admin sidebar).
 * - "mono": single color using the current text color.
 */
export type SenBoxLogoTone = "auto" | "light" | "mono"

const boxTone: Record<SenBoxLogoTone, string> = {
  auto: "fill-brand-ink dark:fill-brand-paper",
  light: "fill-brand-paper",
  mono: "fill-current",
}
const smileTone: Record<SenBoxLogoTone, string> = {
  auto: "stroke-white dark:stroke-brand-ink",
  light: "stroke-brand-ink",
  mono: "stroke-background",
}
const boxWordTone: Record<SenBoxLogoTone, string> = {
  auto: "text-brand-ink dark:text-brand-paper",
  light: "text-brand-paper",
  mono: "",
}

export function SenBoxMark({ tone = "auto", className }: { tone?: SenBoxLogoTone; className?: string }) {
  const petal = tone === "mono" ? "fill-current" : "fill-brand"
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("size-[1.35em] shrink-0", className)}>
      <path className={petal} d="M32 4C38.8 11.5 40.4 21 32 32 23.6 21 25.2 11.5 32 4Z" />
      <path className={petal} d="M12 15C23 16 30.5 23 31 32 20.5 32.5 12.5 27 12 15Z" />
      <path className={petal} d="M52 15C41 16 33.5 23 33 32 43.5 32.5 51.5 27 52 15Z" />
      <rect className={boxTone[tone]} x="7" y="32" width="50" height="8" rx="4" />
      <path className={boxTone[tone]} d="M11 41H53L50.4 55.6Q49.9 59 46.4 59H17.6Q14.1 59 13.6 55.6Z" />
      <path className={smileTone[tone]} d="M26 47.5Q32 53 38 47.5" fill="none" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

export function SenBoxLogo({ tone = "auto", className }: { tone?: SenBoxLogoTone; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-[0.28em] font-heading font-extrabold leading-none tracking-[-0.035em]", className)}>
      <SenBoxMark tone={tone} />
      <span>
        <span className={tone === "mono" ? undefined : "text-brand"}>Sen</span>
        <span className={boxWordTone[tone]}>Box</span>
      </span>
    </span>
  )
}
