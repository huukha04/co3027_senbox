// SenBox UI kit: builders that mirror frontend/src/components (shadcn primitives + app compositions).
import { C, E, F, I, R, S, T, measure } from "./fig.mjs"

export const W = 1440
export const CONTENT_X = 120
export const CONTENT_W = 1200

// ---------- status tones (mirror StatusBadge / tint tokens) ----------
export const TONES = {
  brand: [C.blush, C.primary], leaf: [C.tintLeaf, C.inkLeaf], sky: [C.tintSky, C.inkSky], sun: [C.tintSun, C.inkSun],
  lilac: [C.tintLilac, C.inkLilac], danger: [C.destructiveTint, C.destructive], neutral: [C.muted, C.mutedFg],
}
export const ORDER_STATUS = [
  ["PENDING_PAYMENT", "Chờ thanh toán", "sun"], ["CONFIRMED", "Đã xác nhận", "brand"], ["PACKING", "Đang đóng gói", "lilac"],
  ["SHIPPING", "Đang giao", "sky"], ["DELIVERED", "Đã giao", "leaf"], ["DELIVERY_FAILED", "Giao thất bại", "danger"],
  ["CANCELLED", "Đã hủy", "neutral"], ["PAYMENT_FAILED", "Thanh toán lỗi", "danger"],
]
export const PAYMENT_STATUS = [["PENDING", "Chờ thanh toán", "sun"], ["PAID", "Đã thanh toán", "leaf"], ["FAILED", "Thất bại", "danger"]]
export const BOOKING_STATUS = [["pending", "Chờ xác nhận", "sun"], ["accepted", "Đã tiếp nhận", "sky"], ["completed", "Hoàn thành", "leaf"], ["cancelled", "Đã hủy", "neutral"]]
export const STOCK_STATUS = [["in", "Còn hàng", "leaf"], ["low", "Sắp hết", "sun"], ["out", "Hết hàng", "danger"]]

export function badge(label, tone = "brand", p = {}) {
  const [bg, fg] = TONES[tone]; const m = measure(label, { size: 12, weight: 600 })
  const w = m.w + 20
  return F({ name: `Badge / ${label}`, w, h: 24, radius: 12, fill: bg, ...p }, [T(label, { x: 10, y: 4, size: 12, weight: 600, color: fg })])
}

export function button(label, variant = "primary", p = {}) {
  const size = p.size ?? "md"; const h = size === "sm" ? 32 : size === "lg" ? 48 : 40
  const fs = size === "sm" ? 13 : size === "lg" ? 16 : 14
  const m = measure(label, { size: fs, weight: 600 }); const w = p.w ?? m.w + (size === "sm" ? 24 : 36)
  const styles = {
    primary: { fill: C.primary, color: C.white }, outline: { fill: C.card, stroke: C.input, color: C.fg },
    secondary: { fill: C.muted, color: C.fg }, ghost: { color: C.fg }, destructive: { fill: C.destructive, color: C.white },
    brand: { fill: C.brand, color: C.white }, link: { color: C.primary }, disabled: { fill: C.primary, color: C.white, opacity: 0.5 },
  }[variant]
  return F({ name: `Button / ${variant} / ${label}`, w, h, radius: 10, fill: styles.fill, stroke: styles.stroke, opacity: styles.opacity, x: p.x, y: p.y, link: p.link, overlay: p.overlay }, [
    T(label, { x: 0, y: Math.round((h - fs * 1.45) / 2), w, align: "CENTER", size: fs, weight: 600, color: styles.color }),
  ])
}

export function input(label, value, p = {}) {
  const w = p.w ?? 360
  const kids = []
  let y = 0
  if (label) { kids.push(T(label, { x: 0, y: 0, size: 14, weight: 500 })); y = 26 }
  kids.push(F({ name: "Input", x: 0, y, w, h: 40, radius: 10, fill: C.card, stroke: p.focus ? C.brand : C.input, strokeW: p.focus ? 2 : 1 }, [
    T(value || p.placeholder || "", { x: 12, y: 10, w: w - 24 - (p.select ? 20 : 0), size: 14, color: value ? C.fg : C.mutedFg }),
    p.select ? T("⌄", { x: w - 24, y: 6, size: 16, color: C.mutedFg }) : null,
  ]))
  return F({ name: `Field / ${label || value || p.placeholder}`, x: p.x, y: p.y, w, h: y + 40 }, kids)
}

export function checkbox(label, checked = true, p = {}) {
  return F({ name: `Checkbox / ${label.slice(0, 30)}`, x: p.x, y: p.y, w: p.w ?? 420, h: 22 }, [
    R({ name: "Box", x: 0, y: 2, w: 18, h: 18, radius: 5, fill: checked ? C.primary : C.card, stroke: checked ? C.primary : C.input }),
    checked ? T("✓", { x: 4, y: 1, size: 12, weight: 700, color: C.white }) : null,
    T(label, { x: 28, y: 1, w: (p.w ?? 420) - 28, size: 14 }),
  ])
}

export function card(p, children = []) {
  return F({ name: p.name ?? "Card", x: p.x, y: p.y, w: p.w, h: p.h, radius: 14, fill: p.fill ?? C.card, stroke: p.stroke ?? C.border, shadow: p.shadow, clip: true, link: p.link }, children)
}

export function logo(p = {}, tone = "auto") {
  const scale = p.scale ?? 1
  const box = tone === "light" ? C.paper : C.ink
  return F({ name: "SenBoxLogo", x: p.x, y: p.y, w: 150 * scale, h: 36 * scale, link: p.link }, [
    E({ name: "Petal", x: 10 * scale, y: 2 * scale, w: 12 * scale, h: 16 * scale, fill: C.brand }),
    E({ name: "Petal L", x: 2 * scale, y: 8 * scale, w: 12 * scale, h: 10 * scale, fill: C.brand }),
    E({ name: "Petal R", x: 18 * scale, y: 8 * scale, w: 12 * scale, h: 10 * scale, fill: C.brand }),
    R({ name: "Box", x: 2 * scale, y: 18 * scale, w: 28 * scale, h: 14 * scale, radius: 3 * scale, fill: box }),
    T("Sen", { x: 38 * scale, y: 4 * scale, size: 24 * scale, weight: 800, heading: true, color: C.brand }),
    T("Box", { x: 83 * scale, y: 4 * scale, size: 24 * scale, weight: 800, heading: true, color: tone === "light" ? C.paper : C.ink }),
  ])
}

export function sectionTitle(eyebrow, title, p = {}) {
  return F({ name: `Heading / ${title}`, x: p.x, y: p.y, w: p.w ?? 800, h: eyebrow ? 72 : 44 }, [
    eyebrow ? T(eyebrow, { x: 0, y: 0, size: 12, weight: 600, color: C.primary, upper: true, tracking: 6 }) : null,
    T(title, { x: 0, y: eyebrow ? 24 : 0, size: p.size ?? 30, weight: 800, heading: true }),
  ])
}

export function iconCircle(glyph, tone = "brand", p = {}) {
  const [bg, fg] = TONES[tone]; const s = p.s ?? 40
  return F({ name: `Icon / ${glyph}`, x: p.x, y: p.y, w: s, h: s, radius: s / 2, fill: bg }, [
    T(glyph, { x: 0, y: Math.round(s / 2 - 10), w: s, align: "CENTER", size: 15, weight: 700, color: fg }),
  ])
}

// ---------- customer chrome ----------
const NAV = [["Trang chủ", "C01 · Trang chủ"], ["Hộp thú cưng", "C05 · Hộp thú cưng"], ["Cửa hàng", "C02 · Cửa hàng"], ["Chăm sóc thú cưng", "C11 · Đặt lịch grooming"], ["Blog", "C12 · Blog"], ["Hỗ trợ", "C14 · Hỗ trợ"]]

export function customerHeaderSymbol(active) {
  let x = CONTENT_X
  const navItems = NAV.map(([label, target]) => {
    const m = measure(label, { size: 12, weight: 700 }); const w = m.w + 36
    const item = F({ name: `Nav / ${label}`, x, y: 0, w, h: 44, fill: label === active ? C.ink : undefined, link: target }, [
      T(label, { x: 0, y: 14, w, align: "CENTER", size: 12, weight: 700, color: C.white, upper: true }),
    ])
    x += w
    return item
  })
  return S({ name: `Customer / Header / ${active}`, w: W, h: 124, fill: C.card }, [
    F({ name: "Top bar", x: 0, y: 0, w: W, h: 80, fill: C.card }, [
      logo({ x: CONTENT_X, y: 22, link: "C01 · Trang chủ" }),
      T("Chăm sóc tận tâm, giao tận tay.", { x: CONTENT_X + 164, y: 31, size: 13, color: C.mutedFg }),
      F({ name: "Search", x: 520, y: 20, w: 460, h: 40, radius: 10, fill: C.card, stroke: C.input, link: "C02 · Cửa hàng" }, [
        T("Tìm sản phẩm, thương hiệu…", { x: 14, y: 10, size: 14, color: C.mutedFg }),
      ]),
      F({ name: "Notifications", x: 1080, y: 22, w: 36, h: 36, radius: 18, link: "C20 · Thông báo", overlay: false }, [T("🔔", { x: 9, y: 7, size: 16 })]),
      F({ name: "Cart", x: 1124, y: 22, w: 36, h: 36, radius: 18, link: "C07 · Giỏ hàng & thanh toán" }, [T("🛒", { x: 8, y: 7, size: 16 }), badge("2", "brand", { x: 22, y: -4 })]),
      F({ name: "Account", x: 1172, y: 20, w: 148, h: 40, radius: 10, stroke: C.input, link: "C16 · Tài khoản / Tổng quan" }, [
        E({ name: "Avatar", x: 8, y: 8, w: 24, h: 24, fill: C.blush }), T("K", { x: 15, y: 11, size: 12, weight: 700, color: C.primary }),
        T("Huỳnh Kha", { x: 40, y: 11, size: 13, weight: 600 }),
      ]),
    ]),
    F({ name: "Nav", x: 0, y: 80, w: W, h: 44, fill: C.primary }, navItems),
  ])
}

export function customerFooterSymbol() {
  const col = (x, title, items) => F({ name: `Footer / ${title}`, x, y: 48, w: 240, h: 200 }, [
    T(title, { x: 0, y: 0, size: 13, weight: 700, color: C.white, upper: true }),
    ...items.map(([label, link], i) => T(label, { x: 0, y: 34 + i * 26, size: 13, color: "#C9D1D4", link })),
  ])
  return S({ name: "Customer / Footer", w: W, h: 320, fill: C.ink }, [
    F({ name: "Brand", x: CONTENT_X, y: 48, w: 300, h: 160 }, [
      logo({ x: 0, y: 0 }, "light"),
      T("Hộp chăm sóc thú cưng định kỳ, sản phẩm chính hãng và đặt lịch grooming tại TP. Hồ Chí Minh.", { x: 0, y: 52, w: 280, size: 13, color: "#C9D1D4" }),
    ]),
    col(520, "Mua sắm", [["Pet Box", "C05 · Hộp thú cưng"], ["Thức ăn & đồ thưởng", "C02 · Cửa hàng"], ["Đồ chơi & phụ kiện", "C02 · Cửa hàng"]]),
    col(800, "Hỗ trợ", [["Thanh toán & giao hàng", "C15 · Chính sách"], ["Đổi trả & hoàn tiền", "C15 · Chính sách"], ["Tra cứu đơn hàng", "C10 · Tra cứu đơn hàng"], ["Liên hệ", "C14 · Hỗ trợ"]]),
    col(1080, "Bảo mật & thanh toán", [["Điều khoản sử dụng", "C15 · Chính sách"], ["Chính sách bảo mật", "C15 · Chính sách"], ["Chuyển khoản QR · COD", null]]),
    R({ name: "Divider", x: CONTENT_X, y: 264, w: CONTENT_W, h: 1, fill: "#3A4A52" }),
    T("© 2026 SenBox · Caring, delivered.", { x: CONTENT_X, y: 280, size: 12, color: "#8A9BA3" }),
  ])
}

export function productCard(name, brand, price, p = {}) {
  const w = p.w ?? 282
  return card({ name: `ProductCard / ${name}`, x: p.x, y: p.y, w, h: 372, link: p.link ?? "C03 · Chi tiết sản phẩm" }, [
    R({ name: "Image", x: 0, y: 0, w, h: 210, fill: p.tint ?? C.muted }),
    T(p.emoji ?? "🐾", { x: 0, y: 80, w, align: "CENTER", size: 40 }),
    p.badge ? badge(p.badge[0], p.badge[1], { x: 12, y: 12 }) : null,
    T(brand, { x: 16, y: 224, size: 12, color: C.mutedFg, upper: true }),
    T(name, { x: 16, y: 244, w: w - 32, size: 15, weight: 600, lh: 21 }),
    T(price, { x: 16, y: 292, size: 17, weight: 800, color: C.primary }),
    button("Thêm vào giỏ", "outline", { x: 16, y: 320, w: w - 32, size: "sm" }),
  ])
}

export function accountNav(active, p = {}) {
  const items = [["Tổng quan", "C16 · Tài khoản / Tổng quan"], ["Gói định kỳ", "C19 · Tài khoản / Gói định kỳ"], ["Hồ sơ thú cưng", "C18 · Tài khoản / Hồ sơ thú cưng"], ["Địa chỉ", "C17 · Tài khoản / Địa chỉ"], ["Phương thức thanh toán", "C17 · Tài khoản / Địa chỉ"]]
  return card({ name: "AccountNav", x: p.x, y: p.y, w: 260, h: 84 + items.length * 44 + 8 }, [
    E({ name: "Avatar", x: 16, y: 20, w: 40, h: 40, fill: C.blush }), T("K", { x: 30, y: 30, size: 16, weight: 700, color: C.primary }),
    T("TÀI KHOẢN CỦA TÔI", { x: 68, y: 18, size: 11, weight: 600, color: C.mutedFg }), T("Huỳnh Kha", { x: 68, y: 34, size: 14, weight: 700 }),
    T("kha@example.com", { x: 68, y: 54, size: 12, color: C.mutedFg }),
    R({ name: "Divider", x: 0, y: 80, w: 260, h: 1, fill: C.border }),
    ...items.map(([label, link], i) => F({ name: `Nav / ${label}`, x: 8, y: 88 + i * 44, w: 244, h: 40, radius: 8, fill: label === active ? C.blush : undefined, link }, [
      T(label, { x: 14, y: 10, size: 14, weight: label === active ? 600 : 400, color: label === active ? C.primary : C.fg }),
    ])),
  ])
}

// ---------- admin chrome ----------
export const ADMIN_NAV = [
  ["Tổng quan", [["Dashboard", "A01 · Dashboard"]]],
  ["Sản phẩm & Box", [["Sản phẩm", "A06 · Sản phẩm"], ["Tồn kho", "A07 · Tồn kho"], ["Quản lý Box", "A08 · Quản lý Box"], ["Danh mục", "A09 · Danh mục"]]],
  ["Giao dịch", [["Đơn hàng", "A02 · Đơn hàng"], ["Giao dịch", "A04 · Giao dịch"]]],
  ["Giao hàng", [["Vận đơn", "A05 · Vận đơn"]]],
  ["Grooming", [["Lịch hẹn", "A10 · Lịch hẹn grooming"], ["Dịch vụ", "A11 · Dịch vụ grooming"], ["Chi nhánh", "A12 · Chi nhánh"], ["Mở lịch", "A13 · Mở lịch"]]],
  ["Quản lý", [["Nhân sự", "A14 · Nhân sự"]]],
]

export function adminSidebar(active, h = 1000) {
  const kids = [logo({ x: 24, y: 24 }, "light")]
  let y = 92
  for (const [group, items] of ADMIN_NAV) {
    kids.push(T(group, { x: 24, y, size: 11, weight: 600, color: "#8A9BA3", upper: true })); y += 24
    for (const [label, link] of items) {
      const on = label === active
      kids.push(F({ name: `Nav / ${label}`, x: 12, y, w: 216, h: 36, radius: 8, fill: on ? C.primary : undefined, link }, [
        T(label, { x: 14, y: 9, size: 14, weight: on ? 600 : 400, color: on ? C.white : C.paper }),
      ]))
      y += 40
    }
    y += 10
  }
  return F({ name: "Admin / Sidebar", x: 0, y: 0, w: 240, h, fill: C.ink }, kids)
}

export function adminHeader(title, crumb) {
  return F({ name: "Admin / Header", x: 240, y: 0, w: W - 240, h: 64, fill: C.card }, [
    R({ name: "Border", x: 0, y: 63, w: W - 240, h: 1, fill: C.border }),
    crumb ? T(crumb, { x: 32, y: 22, size: 13, color: C.mutedFg }) : null,
    F({ name: "Search", x: 640, y: 12, w: 320, h: 40, radius: 10, stroke: C.input }, [T("Tìm kiếm…", { x: 14, y: 10, size: 14, color: C.mutedFg })]),
    F({ name: "Admin", x: 1000, y: 12, w: 168, h: 40, radius: 10, stroke: C.input }, [
      E({ name: "Avatar", x: 8, y: 8, w: 24, h: 24, fill: C.blush }), T("A", { x: 15, y: 11, size: 12, weight: 700, color: C.primary }),
      T("root · Quản trị", { x: 40, y: 11, size: 13, weight: 600 }),
    ]),
  ])
}

export function pageHeading(title, sub, actions = [], p = {}) {
  let ax = 1136
  const placed = actions.slice().reverse().map((a) => { ax -= a.w; const n = { ...a, x: ax, y: 12 }; ax -= 12; return n })
  return F({ name: `Heading / ${title}`, x: 272, y: p.y ?? 96, w: 1136, h: 64 }, [
    T(title, { x: 0, y: 0, size: 26, weight: 800, heading: true }),
    T(sub, { x: 0, y: 40, size: 14, color: C.mutedFg }),
    ...placed,
  ])
}

/** Data table with sortable headers; cols: [label, width, sortable?, align?]; rows: arrays of cell descriptors or strings. */
export function table(cols, rows, p = {}) {
  const w = cols.reduce((s, c) => s + c[1], 0); const rowH = p.rowH ?? 56
  const kids = [R({ name: "Header bg", x: 0, y: 0, w, h: 44, fill: C.muted })]
  let x = 0
  cols.forEach(([label, cw, sortable, align], i) => {
    const sorted = p.sortedCol === i
    kids.push(T(label + (sortable ? (sorted ? (p.sortDir === "asc" ? "  ↑" : "  ↓") : "  ↕") : ""), {
      x: x + 16, y: 14, w: cw - 32, align: align ?? "LEFT", size: 12, weight: 600, color: sorted ? C.primary : C.mutedFg, upper: true,
    }))
    x += cw
  })
  rows.forEach((row, r) => {
    const y = 44 + r * rowH
    kids.push(R({ name: "Row line", x: 0, y, w, h: 1, fill: C.border }))
    let cx = 0
    row.forEach((cell, i) => {
      const [, cw, , align] = cols[i]
      if (typeof cell === "string") kids.push(T(cell, { x: cx + 16, y: y + 18, w: cw - 32, align: align ?? "LEFT", size: 14, color: C.fg }))
      else if (cell) kids.push({ ...cell, x: cx + 16 + (cell.dx ?? 0), y: y + Math.round((rowH - (cell.h ?? 24)) / 2) })
      cx += cw
    })
  })
  return card({ name: p.name ?? "Table", x: p.x, y: p.y, w, h: 44 + rows.length * rowH }, kids)
}

export function bold(text, color = C.fg) { return T(text, { size: 14, weight: 600, color }) }
export function mono(text) { return T(text, { size: 13, family: "JetBrains Mono", weight: 500 }) }
export function toolbar(items, p = {}) {
  let x = 0
  return F({ name: "Toolbar", x: p.x ?? 272, y: p.y, w: 1136, h: 66 }, items.map((it) => { const n = { ...it, x }; x += (it.w ?? 200) + 12; return n }))
}
export function pagination(p = {}) {
  return F({ name: "Pagination", x: p.x ?? 272, y: p.y, w: 1136, h: 40 }, [
    T(p.label ?? "Hiển thị 1–10 trong 48", { x: 0, y: 10, size: 13, color: C.mutedFg }),
    button("Trước", "outline", { x: 1136 - 200, y: 0, size: "sm", w: 64 }),
    button("1", "primary", { x: 1136 - 128, y: 0, size: "sm", w: 32 }), button("2", "ghost", { x: 1136 - 92, y: 0, size: "sm", w: 32 }),
    button("Sau", "outline", { x: 1136 - 56, y: 0, size: "sm", w: 56 }),
  ])
}
export function statCard(label, value, sub, tone, p) {
  const [bg, fg] = TONES[tone]
  return card({ name: `Stat / ${label}`, x: p.x, y: p.y, w: p.w ?? 272, h: 120 }, [
    T(label, { x: 20, y: 18, size: 13, color: C.mutedFg }),
    R({ name: "Icon bg", x: (p.w ?? 272) - 56, y: 16, w: 36, h: 36, radius: 10, fill: bg }), T(p.icon ?? "●", { x: (p.w ?? 272) - 56, y: 24, w: 36, align: "CENTER", size: 14, color: fg }),
    T(value, { x: 20, y: 46, size: 26, weight: 800, heading: true }),
    T(sub, { x: 20, y: 86, size: 12, color: C.mutedFg }),
  ])
}
export { C, E, F, I, R, S, T }
