import fs from "node:fs"
import { readZip, readCanvas } from "./kiwi.mjs"
const zip = readZip(fs.readFileSync(process.argv[2]))
console.log("zip entries", Object.keys(zip))
const { message } = readCanvas(zip["canvas.fig"])
const nodes = message.nodeChanges; const key = (g) => `${g.sessionID}:${g.localID}`
const ids = new Map(nodes.map((n) => [key(n.guid), n])); let bad = 0
if (ids.size !== nodes.length) console.log("DUPLICATE GUIDS")
const sibs = new Map()
for (const n of nodes) {
  if (!n.parentIndex) continue
  const p = ids.get(key(n.parentIndex.guid)); if (!p) { bad++; console.log("orphan", n.name); continue }
  const k = key(n.parentIndex.guid) + "|" + n.parentIndex.position; if (sibs.has(k)) { bad++; console.log("dup position", n.name) } sibs.set(k, 1)
  if (["TEXT", "ROUNDED_RECTANGLE", "ELLIPSE", "INSTANCE"].includes(p.type)) { bad++; console.log("child of leaf", n.name, "in", p.type, p.name) }
  if (n.size && (!(n.size.x > 0) || !(n.size.y > 0))) { bad++; console.log("bad size", n.type, n.name, n.size) }
  if (n.type === "INSTANCE" && !ids.has(key(n.symbolData.symbolID))) { bad++; console.log("bad symbol") }
  for (const it of n.prototypeInteractions ?? []) for (const a of it.actions) if (!ids.has(key(a.transitionNodeID))) { bad++; console.log("bad link") }
}
const counts = {}; for (const n of nodes) counts[n.type] = (counts[n.type] || 0) + 1
console.log(counts, "problems:", bad, "links:", nodes.filter((n) => n.prototypeInteractions).length)
