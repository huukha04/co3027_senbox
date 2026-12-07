// Render top-level frames of a generated .fig to HTML (approximate) for visual QA.
import fs from "node:fs"
import { readZip, readCanvas } from "./kiwi.mjs"
const [file, pageName, outDir, ...only] = process.argv.slice(2)
const zip = readZip(fs.readFileSync(file)); const { message } = readCanvas(zip["canvas.fig"])
const nodes = message.nodeChanges; const key = (g) => `${g.sessionID}:${g.localID}`
const kids = new Map(); for (const n of nodes) if (n.parentIndex) { const k = key(n.parentIndex.guid); if (!kids.has(k)) kids.set(k, []); kids.get(k).push(n) }
for (const l of kids.values()) l.sort((a, b) => (a.parentIndex.position < b.parentIndex.position ? -1 : 1))
const byId = new Map(nodes.map((n) => [key(n.guid), n]))
const col = (p) => p ? `rgba(${Math.round(p.color.r * 255)},${Math.round(p.color.g * 255)},${Math.round(p.color.b * 255)},${p.opacity ?? 1})` : "transparent"
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
function html(n) {
  const fill = n.fillPaints?.find((p) => p.type === "SOLID"); const stroke = n.strokePaints?.[0]
  const st = [`position:absolute`, `left:${n.transform.m02}px`, `top:${n.transform.m12}px`, `width:${n.size.x}px`, n.type === "TEXT" ? "" : `height:${n.size.y}px`, `opacity:${n.opacity}`]
  if (n.type === "TEXT") {
    st.push(`color:${col(fill)}`, `font:${n.fontName.style === "Regular" ? 400 : { Medium: 500, SemiBold: 600, Bold: 700, ExtraBold: 800 }[n.fontName.style]} ${n.fontSize}px/${n.lineHeight.value}px '${n.fontName.family}',Inter,sans-serif`, `text-align:${(n.textAlignHorizontal || "LEFT").toLowerCase()}`, n.textAutoResize === "WIDTH_AND_HEIGHT" ? "white-space:pre;width:auto" : "white-space:pre-wrap", n.textCase === "UPPER" ? "text-transform:uppercase" : "")
    return `<div style="${st.join(";")}">${esc(n.textData.characters)}</div>`
  }
  if (fill) st.push(`background:${col(fill)}`)
  if (n.fillPaints?.some((p) => p.type === "IMAGE")) st.push("background:repeating-linear-gradient(45deg,#ddd 0 8px,#eee 8px 16px)")
  if (stroke) st.push(`box-shadow:inset 0 0 0 ${n.strokeWeight}px ${col(stroke)}`)
  if (n.cornerRadius) st.push(`border-radius:${n.cornerRadius}px`)
  if (n.type === "ELLIPSE") st.push("border-radius:50%")
  if (n.effects?.length) st.push("filter:drop-shadow(0 4px 10px rgba(0,0,0,.1))")
  if (n.frameMaskDisabled === false) st.push("overflow:hidden")
  let children = kids.get(key(n.guid)) ?? []
  if (n.type === "INSTANCE") { const sym = byId.get(key(n.symbolData.symbolID)); children = kids.get(key(sym.guid)) ?? []; const f = sym.fillPaints?.find((p) => p.type === "SOLID"); if (f) st.push(`background:${col(f)}`) }
  return `<div style="${st.join(";")}">${children.map(html).join("")}</div>`
}
const page = nodes.find((n) => n.type === "CANVAS" && n.name === pageName)
for (const f of kids.get(key(page.guid))) {
  if (only.length && !only.some((o) => f.name.startsWith(o))) continue
  const body = { ...f, transform: { ...f.transform, m02: 0, m12: 0 } }
  fs.writeFileSync(`${outDir}/${f.name.split(" ")[0].replace(/[^\w]/g, "_")}.html`, `<html><head><link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"></head><body style="margin:0">${html(body)}</body></html>`)
  console.log(f.name, f.size.x, f.size.y)
}
