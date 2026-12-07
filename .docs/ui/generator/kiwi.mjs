// Minimal kiwi (Evan Wallace) binary schema + message codec, plus fig-kiwi container and zip helpers.
import zlib from "node:zlib"

class Reader {
  constructor(buf) { this.b = buf; this.o = 0 }
  byte() { return this.b[this.o++] }
  bool() { return this.byte() !== 0 }
  varuint() { let r = 0, s = 0, c; do { c = this.b[this.o++]; r |= (c & 127) << s; s += 7 } while (c & 128 && s < 35); return r >>> 0 }
  varint() { const v = this.varuint(); return v & 1 ? ~(v >>> 1) : v >>> 1 }
  varuint64() { let r = 0n, s = 0n, c; do { c = this.b[this.o++]; r |= BigInt(c & 127) << s; s += 7n } while (c & 128 && s < 70n); return r }
  varint64() { const v = this.varuint64(); return v & 1n ? ~(v >> 1n) : v >> 1n }
  float() {
    const first = this.b[this.o]
    if (first === 0) { this.o++; return 0 }
    let bits = this.b.readUInt32LE(this.o); this.o += 4
    bits = ((bits << 23) | (bits >>> 9)) >>> 0
    const f = Buffer.alloc(4); f.writeUInt32LE(bits); return f.readFloatLE(0)
  }
  string() { const start = this.o; while (this.b[this.o] !== 0) this.o++; const s = this.b.toString("utf8", start, this.o); this.o++; return s }
  bytes() { const n = this.varuint(); const v = this.b.subarray(this.o, this.o + n); this.o += n; return Buffer.from(v) }
}

class Writer {
  constructor() { this.parts = []; this.cur = Buffer.alloc(1 << 16); this.n = 0 }
  ensure(k) { if (this.n + k > this.cur.length) { const nb = Buffer.alloc(Math.max(this.cur.length * 2, this.n + k)); this.cur.copy(nb, 0, 0, this.n); this.cur = nb } }
  byte(v) { this.ensure(1); this.cur[this.n++] = v & 255 }
  bool(v) { this.byte(v ? 1 : 0) }
  varuint(v) { v >>>= 0; do { let c = v & 127; v >>>= 7; if (v) c |= 128; this.byte(c) } while (v) }
  varint(v) { this.varuint(((v << 1) ^ (v >> 31)) >>> 0) }
  varuint64(v) { v = BigInt(v); do { let c = Number(v & 127n); v >>= 7n; if (v) c |= 128; this.byte(c) } while (v) }
  varint64(v) { v = BigInt(v); this.varuint64(v < 0n ? ((-v) << 1n) - 1n : v << 1n) }
  float(v) {
    const f = Buffer.alloc(4); f.writeFloatLE(v); let bits = f.readUInt32LE(0)
    bits = ((bits >>> 23) | (bits << 9)) >>> 0
    if ((bits & 255) === 0) { this.byte(0); return }
    this.ensure(4); this.cur.writeUInt32LE(bits, this.n); this.n += 4
  }
  string(s) { const b = Buffer.from(s, "utf8"); this.ensure(b.length + 1); b.copy(this.cur, this.n); this.n += b.length; this.cur[this.n++] = 0 }
  bytes(b) { this.varuint(b.length); this.ensure(b.length); Buffer.from(b).copy(this.cur, this.n); this.n += b.length }
  finish() { return Buffer.from(this.cur.subarray(0, this.n)) }
}

const BUILTIN = { "-1": "bool", "-2": "byte", "-3": "int", "-4": "uint", "-5": "float", "-6": "string", "-7": "int64", "-8": "uint64" }
const KINDS = ["ENUM", "STRUCT", "MESSAGE"]

export function decodeSchema(buf) {
  const r = new Reader(buf); const defs = []
  const count = r.varuint()
  for (let i = 0; i < count; i++) {
    const name = r.string(); const kind = KINDS[r.byte()]; const fc = r.varuint(); const fields = []
    for (let j = 0; j < fc; j++) {
      const fname = r.string(); const type = r.varint(); const isArray = r.byte() & 1; const value = r.varuint()
      fields.push({ name: fname, type, isArray: !!isArray, value })
    }
    defs.push({ name, kind, fields })
  }
  for (const d of defs) for (const f of d.fields) f.typeName = f.type < 0 ? BUILTIN[f.type] : defs[f.type].name
  const byName = Object.fromEntries(defs.map((d) => [d.name, d]))
  return { defs, byName }
}

export function encodeSchema(schema) {
  const w = new Writer(); w.varuint(schema.defs.length)
  for (const d of schema.defs) {
    w.string(d.name); w.byte(KINDS.indexOf(d.kind)); w.varuint(d.fields.length)
    for (const f of d.fields) { w.string(f.name); w.varint(f.type); w.byte(f.isArray ? 1 : 0); w.varuint(f.value) }
  }
  return w.finish()
}

function readValue(schema, r, typeName) {
  switch (typeName) {
    case "bool": return r.bool()
    case "byte": return r.byte()
    case "int": return r.varint()
    case "uint": return r.varuint()
    case "float": return r.float()
    case "string": return r.string()
    case "int64": return r.varint64()
    case "uint64": return r.varuint64()
  }
  const def = schema.byName[typeName]
  if (def.kind === "ENUM") { const v = r.varuint(); const f = def.fields.find((x) => x.value === v); return f ? f.name : v }
  const obj = {}
  if (def.kind === "STRUCT") {
    for (const f of def.fields) obj[f.name] = readField(schema, r, f)
    return obj
  }
  const byValue = new Map(def.fields.map((f) => [f.value, f]))
  for (;;) {
    const v = r.varuint(); if (v === 0) return obj
    const f = byValue.get(v); if (!f) throw new Error(`Unknown field ${v} in ${typeName} at ${r.o}`)
    obj[f.name] = readField(schema, r, f)
  }
}

function readField(schema, r, f) {
  if (f.isArray) {
    if (f.typeName === "byte") return r.bytes()
    const n = r.varuint(); const out = new Array(n)
    for (let i = 0; i < n; i++) out[i] = readValue(schema, r, f.typeName)
    return out
  }
  return readValue(schema, r, f.typeName)
}

function writeValue(schema, w, typeName, v) {
  switch (typeName) {
    case "bool": return w.bool(v)
    case "byte": return w.byte(v)
    case "int": return w.varint(v)
    case "uint": return w.varuint(v)
    case "float": return w.float(v)
    case "string": return w.string(v)
    case "int64": return w.varint64(v)
    case "uint64": return w.varuint64(v)
  }
  const def = schema.byName[typeName]
  if (def.kind === "ENUM") {
    const f = typeof v === "number" ? { value: v } : def.fields.find((x) => x.name === v)
    if (!f) throw new Error(`Bad enum ${typeName}.${v}`)
    return w.varuint(f.value)
  }
  if (def.kind === "STRUCT") { for (const f of def.fields) writeField(schema, w, f, v[f.name]); return }
  for (const f of def.fields) {
    if (v[f.name] === undefined) continue
    w.varuint(f.value); writeField(schema, w, f, v[f.name])
  }
  for (const k of Object.keys(v)) if (!def.fields.some((f) => f.name === k)) throw new Error(`Unknown key ${typeName}.${k}`)
  w.varuint(0)
}

function writeField(schema, w, f, v) {
  if (f.isArray) {
    if (f.typeName === "byte") return w.bytes(v)
    w.varuint(v.length); for (const x of v) writeValue(schema, w, f.typeName, x); return
  }
  writeValue(schema, w, f.typeName, v)
}

export function decodeMessage(schema, buf, root = "Message") { return readValue(schema, new Reader(buf), root) }
export function encodeMessage(schema, msg, root = "Message") { const w = new Writer(); writeValue(schema, w, root, msg); return w.finish() }

export function readCanvas(buf) {
  if (buf.subarray(0, 8).toString() !== "fig-kiwi") throw new Error("Not fig-kiwi")
  const version = buf.readUInt32LE(8); let o = 12; const chunks = []
  while (o < buf.length) { const n = buf.readUInt32LE(o); chunks.push(buf.subarray(o + 4, o + 4 + n)); o += 4 + n }
  const inflate = (c) => (c[0] === 0x28 && c[1] === 0xb5 && c[2] === 0x2f && c[3] === 0xfd) ? zlib.zstdDecompressSync(c) : zlib.inflateRawSync(c)
  const schema = decodeSchema(inflate(chunks[0]))
  const message = decodeMessage(schema, inflate(chunks[1]))
  return { version, schema, message, extra: chunks.slice(2) }
}

export function writeCanvas({ version, schema, message }) {
  const s = zlib.deflateRawSync(encodeSchema(schema))
  const m = zlib.deflateRawSync(encodeMessage(schema, message))
  const head = Buffer.alloc(12); head.write("fig-kiwi", 0); head.writeUInt32LE(version, 8)
  const len = (b) => { const x = Buffer.alloc(4); x.writeUInt32LE(b.length); return x }
  return Buffer.concat([head, len(s), s, len(m), m])
}

// ---- zip (store only on write) ----
export function readZip(buf) {
  let e = buf.length - 22; while (buf.readUInt32LE(e) !== 0x06054b50) e--
  const count = buf.readUInt16LE(e + 10); let cd = buf.readUInt32LE(e + 16); const files = {}
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(cd + 10), csize = buf.readUInt32LE(cd + 20)
    const nlen = buf.readUInt16LE(cd + 28), xlen = buf.readUInt16LE(cd + 30), clen = buf.readUInt16LE(cd + 32), lho = buf.readUInt32LE(cd + 42)
    const name = buf.toString("utf8", cd + 46, cd + 46 + nlen)
    const lnlen = buf.readUInt16LE(lho + 26), lxlen = buf.readUInt16LE(lho + 28)
    const data = buf.subarray(lho + 30 + lnlen + lxlen, lho + 30 + lnlen + lxlen + csize)
    files[name] = method === 8 ? zlib.inflateRawSync(data) : Buffer.from(data)
    cd += 46 + nlen + xlen + clen
  }
  return files
}

export function writeZip(files) {
  const locals = [], centrals = []; let offset = 0
  for (const [name, data] of Object.entries(files)) {
    const nameBuf = Buffer.from(name, "utf8"); const crc = zlib.crc32(data)
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(0, 8)
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nameBuf.length, 26)
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8)
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nameBuf.length, 28); ch.writeUInt32LE(offset, 42)
    locals.push(lh, nameBuf, data); centrals.push(ch, nameBuf); offset += 30 + nameBuf.length + data.length
  }
  const cdBuf = Buffer.concat(centrals); const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cdBuf, end])
}
