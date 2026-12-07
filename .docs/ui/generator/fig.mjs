// Tiny scene-graph → Figma .fig (fig-kiwi) writer, using an existing .fig as the schema template.
import fs from "node:fs"
import crypto from "node:crypto"
import { readCanvas, readZip, writeCanvas, writeZip } from "./kiwi.mjs"

export const C = {
  brand: "#FB4B1F", primary: "#C8451A", ink: "#263238", paper: "#FFF4EE", blush: "#FFECE4", leaf: "#2E8B6E",
  bg: "#FFFAF7", card: "#FFFFFF", fg: "#263238", muted: "#F6EFEA", mutedFg: "#5D6B72", border: "#EADFD8", input: "#E0D4CC",
  destructive: "#C9361A", destructiveTint: "#FBE5E0",
  tintSky: "#E5F1FB", inkSky: "#1D5F99", tintLeaf: "#E2F4EC", inkLeaf: "#23775C", tintSun: "#FFF2D3", inkSun: "#8A5A00",
  tintLilac: "#EEE8FB", inkLilac: "#5B3FA0", sidebarAccent: "#33434A", white: "#FFFFFF", canvas: "#E9E4E0",
}

function rgb(hex, a = 1) {
  const h = hex.replace("#", "")
  return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255, a }
}
const solid = (hex, opacity = 1) => ({ type: "SOLID", color: rgb(hex), opacity, visible: true, blendMode: "NORMAL" })
const ident = (x = 0, y = 0) => ({ m00: 1, m01: 0, m02: x, m10: 0, m11: 1, m12: y })
const pos = (i) => String.fromCharCode(33 + Math.floor(i / 90)) + String.fromCharCode(33 + (i % 90))

const WEIGHTS = { 400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold", 800: "ExtraBold" }

/** Rough text measurement so frames get sensible heights; Figma re-lays text out on open. */
export function measure(text, { size = 14, w = 0, lh, weight = 400 } = {}) {
  const lineHeight = lh ?? Math.round(size * 1.45)
  const charW = size * (weight >= 600 ? 0.57 : 0.53)
  const lines = String(text).split("\n").reduce((n, line) => n + Math.max(1, w ? Math.ceil((line.length * charW) / w) : 1), 0)
  const width = w || Math.ceil(Math.max(...String(text).split("\n").map((l) => l.length)) * charW) + 2
  return { w: width, h: lines * lineHeight, lineHeight }
}

// ---------- descriptors ----------
export const F = (p, children = []) => ({ kind: "FRAME", ...p, children: children.flat(Infinity).filter(Boolean) })
export const T = (text, p = {}) => ({ kind: "TEXT", text: String(text), ...p })
export const R = (p) => ({ kind: "RECT", ...p })
export const E = (p) => ({ kind: "ELLIPSE", ...p })
export const I = (symbol, p = {}) => ({ kind: "INSTANCE", symbol, ...p })
export const S = (p, children = []) => ({ kind: "SYMBOL", ...p, children: children.flat(Infinity).filter(Boolean) })
export const IMG = (file, p) => ({ kind: "IMAGE", file, ...p })

export class FigDoc {
  constructor(templatePath) {
    const zip = readZip(fs.readFileSync(templatePath))
    const { version, schema, message } = readCanvas(zip["canvas.fig"])
    this.version = version; this.schema = schema
    this.header = { type: message.type, sessionID: message.sessionID, ackID: message.ackID, nodeChangeOrder: message.nodeChangeOrder }
    const keep = message.nodeChanges.filter((n) => n.type === "DOCUMENT" || (n.type === "CANVAS" && n.internalOnly))
    this.doc = keep.find((n) => n.type === "DOCUMENT")
    this.nodes = keep.map((n) => { const c = { ...n }; delete c.editInfo; return c })
    this.session = 7; this.next = 1; this.pages = 0
    this.symbols = new Map(); this.frames = new Map(); this.links = []; this.images = {}; this.flows = 0
    this.childCount = new Map()
  }
  gid() { return { sessionID: this.session, localID: this.next++ } }
  parentIndex(parent) {
    const key = `${parent.sessionID}:${parent.localID}`; const i = this.childCount.get(key) ?? 0
    this.childCount.set(key, i + 1); return { guid: parent, position: pos(i) }
  }
  page(name, bg = C.canvas) {
    const guid = this.gid()
    this.nodes.push({
      guid, phase: "CREATED", parentIndex: this.parentIndex(this.doc.guid), type: "CANVAS", name, visible: true, opacity: 1,
      transform: ident(), backgroundOpacity: 1, backgroundColor: rgb(bg), isPageDivider: false, backgroundEnabled: true,
    })
    return guid
  }
  base(type, d, parent, extra = {}) {
    const guid = this.gid()
    const node = {
      guid, phase: "CREATED", parentIndex: this.parentIndex(parent), type, name: d.name ?? type.toLowerCase(),
      visible: d.hidden ? false : true, opacity: d.opacity ?? 1, size: { x: d.w, y: d.h }, transform: ident(d.x ?? 0, d.y ?? 0),
      strokeWeight: d.strokeW ?? 1, strokeAlign: "INSIDE", strokeJoin: "MITER", ...extra,
    }
    if (d.fill) node.fillPaints = [solid(d.fill, d.fillOpacity ?? 1)]
    else node.fillPaints = []
    if (d.stroke) node.strokePaints = [solid(d.stroke)]
    if (d.radius) { node.cornerRadius = d.radius; node.rectangleTopLeftCornerRadius = d.radius; node.rectangleTopRightCornerRadius = d.radius; node.rectangleBottomLeftCornerRadius = d.radius; node.rectangleBottomRightCornerRadius = d.radius; node.rectangleCornerRadiiIndependent = false }
    if (d.shadow) node.effects = [{ type: "DROP_SHADOW", offset: { x: 0, y: d.shadow === "lg" ? 12 : 2 }, radius: d.shadow === "lg" ? 32 : 6, visible: true, blendMode: "NORMAL", spread: 0, showShadowBehindNode: false, color: { r: 0.15, g: 0.2, b: 0.22, a: d.shadow === "lg" ? 0.16 : 0.08 } }]
    if (d.link) this.links.push({ guid, target: d.link, overlay: d.overlay })
    this.nodes.push(node)
    return node
  }
  add(parent, d) {
    switch (d.kind) {
      case "FRAME": case "SYMBOL": {
        const node = this.base(d.kind === "SYMBOL" ? "SYMBOL" : "FRAME", d, parent, { frameMaskDisabled: !d.clip })
        if (d.kind === "SYMBOL") { node.isSymbolPublishable = true; node.componentPropDefs = []; this.symbols.set(d.name, node.guid) }
        if (d.screen) {
          this.frames.set(d.name, node.guid)
          if (d.flow) node.prototypeStartingPoint = { name: d.flow, description: "", position: pos(this.flows++) }
        }
        for (const c of d.children) this.add(node.guid, c)
        return node
      }
      case "RECT": return this.base("ROUNDED_RECTANGLE", d, parent)
      case "ELLIPSE": return this.base("ELLIPSE", d, parent, { arcData: { startingAngle: 0, endingAngle: 6.2831854820251465, innerRadius: 0 } })
      case "IMAGE": {
        const bytes = fs.readFileSync(d.file); const hash = crypto.createHash("sha1").update(bytes).digest()
        this.images[`images/${hash.toString("hex")}`] = bytes
        const node = this.base("ROUNDED_RECTANGLE", d, parent)
        node.fillPaints = [{ type: "IMAGE", opacity: 1, visible: true, blendMode: "NORMAL", transform: ident(), image: { hash, name: d.name ?? "" }, animationFrame: 0, imageScaleMode: d.mode ?? "FILL", imageShouldColorManage: false, rotation: 0, scale: 1, originalImageWidth: d.iw ?? d.w, originalImageHeight: d.ih ?? d.h, thumbHash: Buffer.alloc(0), altText: d.alt ?? "" }]
        return node
      }
      case "INSTANCE": {
        const symbolID = this.symbols.get(d.symbol)
        if (!symbolID) throw new Error(`Unknown symbol ${d.symbol}`)
        const sym = this.nodes.find((n) => n.guid === symbolID)
        return this.base("INSTANCE", { name: d.name ?? d.symbol, w: d.w ?? sym.size.x, h: d.h ?? sym.size.y, x: d.x, y: d.y, link: d.link, overlay: d.overlay }, parent, {
          symbolData: { symbolID, symbolOverrides: [], uniformScaleFactor: 1 },
          frameMaskDisabled: true,
        })
      }
      case "TEXT": {
        const size = d.size ?? 14; const weight = d.weight ?? 400
        const m = measure(d.text, { size, w: d.w, lh: d.lh, weight })
        const family = d.family ?? (d.heading ? "Be Vietnam Pro" : "Inter")
        const node = this.base("TEXT", { ...d, w: d.w ?? m.w, h: d.h ?? m.h, fill: undefined }, parent, {
          fontSize: size, textAlignVertical: "TOP", textAlignHorizontal: d.align ?? "LEFT",
          lineHeight: { value: m.lineHeight, units: "PIXELS" },
          fontName: { family, style: WEIGHTS[weight] ?? "Regular", postscript: "" },
          textData: { characters: d.text, lines: d.text.split("\n").map(() => ({ lineType: "PLAIN", styleId: 0, indentationLevel: 0, sourceDirectionality: "AUTO", listStartOffset: 0, isFirstLineOfList: false })) },
          fontVariantCommonLigatures: true, fontVariantContextualLigatures: true,
          letterSpacing: { value: d.tracking ?? 0, units: "PERCENT" }, textUserLayoutVersion: 5, textExplicitLayoutVersion: 1,
          fontVariations: [], textBidiVersion: 1, textDecorationSkipInk: true, autoRename: false, textTracking: 0,
          textAutoResize: d.w ? "HEIGHT" : "WIDTH_AND_HEIGHT",
          ...(d.upper ? { textCase: "UPPER" } : {}),
        })
        node.strokeAlign = "OUTSIDE"
        node.fillPaints = [solid(d.color ?? C.fg)]
        return node
      }
    }
    throw new Error(`Unknown kind ${d.kind}`)
  }
  finish(outPath, fileName) {
    for (const { guid, target, overlay } of this.links) {
      const to = this.frames.get(target)
      if (!to) { this.missing = (this.missing ?? 0) + 1; continue }
      const node = this.nodes.find((n) => n.guid === guid)
      node.prototypeInteractions = [{
        id: this.gid(), event: { interactionType: "ON_CLICK" },
        actions: [{ transitionNodeID: to, transitionType: "DISSOLVE", transitionDuration: 0.2, easingType: "OUT_CUBIC", connectionType: "INTERNAL_NODE", navigationType: overlay ? "OVERLAY" : "NAVIGATE", transitionResetScrollPosition: true }],
        isDeleted: false, stateManagementVersion: 1,
      }]
    }
    const message = { ...this.header, nodeChanges: this.nodes, blobs: [] }
    const canvas = writeCanvas({ version: this.version, schema: this.schema, message })
    const meta = { client_meta: { background_color: rgb(C.canvas), thumbnail_size: { width: 400, height: 260 }, render_coordinates: { x: 0, y: 0, width: 8000, height: 6000 } }, file_name: fileName, developer_related_links: [], exported_at: new Date().toISOString() }
    const files = { "canvas.fig": canvas, "meta.json": Buffer.from(JSON.stringify(meta)), ...(this.thumbnail ? { "thumbnail.png": this.thumbnail } : {}), ...this.images }
    fs.writeFileSync(outPath, writeZip(files))
    return { nodes: this.nodes.length, bytes: fs.statSync(outPath).size }
  }
}
