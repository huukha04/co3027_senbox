// "00 · Design System" page: foundations + every reusable component as a Figma component (SYMBOL).
import {
  BOOKING_STATUS, C, F, ORDER_STATUS, PAYMENT_STATUS, R, STOCK_STATUS, T, TONES,
  badge, button, card, checkbox, iconCircle, input, logo, productCard, statCard, table,
} from "./kit.mjs"

const asSymbol = (d, name, x, y) => ({ ...d, kind: "SYMBOL", name, x, y })

export function designSystem(doc, page, { title, extraSymbols = [], extraSections = [] }) {
  const sections = []
  let y = 0
  const section = (name, h, children) => { sections.push(F({ name, x: 0, y, w: 1600, h, fill: C.card, radius: 24, clip: false }, [T(name, { x: 48, y: 40, size: 28, weight: 800, heading: true }), ...children])); y += h + 80 }

  // Cover
  section(title, 360, [
    logo({ x: 48, y: 110, scale: 2 }),
    T("Chăm sóc tận tâm, giao tận tay. · Caring, delivered.", { x: 48, y: 210, size: 18, color: C.mutedFg }),
    T("Nguồn: frontend/src/index.css (token), components/ui (shadcn), components/common (SenBox). Font: Be Vietnam Pro (tiêu đề) · Inter (nội dung).", { x: 48, y: 250, w: 1100, size: 14, color: C.mutedFg }),
    R({ name: "Brand bar", x: 0, y: 340, w: 1600, h: 20, fill: C.brand }),
  ])

  // Colors
  const swatches = [
    ["brand", C.brand, "Cam Sen · logo, viền nhấn"], ["primary", C.primary, "Nút, chữ cam nhỏ"], ["brand-ink", C.ink, "Than chì · nền tối"], ["brand-paper", C.paper, "Kem giấy"],
    ["brand-blush", C.blush, "Hồng sen · nền nhấn"], ["brand-leaf", C.leaf, "Lá sen · thành công"], ["background", C.bg, "Nền trang"], ["card", C.card, "Thẻ"],
    ["muted", C.muted, "Nền phụ"], ["muted-foreground", C.mutedFg, "Chữ phụ"], ["border", C.border, "Viền"], ["destructive", C.destructive, "Lỗi, hủy"],
    ["tint-sky / ink-sky", C.tintSky, C.inkSky], ["tint-leaf / ink-leaf", C.tintLeaf, C.inkLeaf], ["tint-sun / ink-sun", C.tintSun, C.inkSun], ["tint-lilac / ink-lilac", C.tintLilac, C.inkLilac],
  ]
  section("Màu sắc", 600, swatches.map(([name, hex, note], i) => F({ name: `Color / ${name}`, x: 48 + (i % 8) * 190, y: 110 + Math.floor(i / 8) * 230, w: 170, h: 210, radius: 14, stroke: C.border, clip: true }, [
    R({ name: "Swatch", x: 0, y: 0, w: 170, h: 120, fill: hex }),
    note.startsWith("#") ? T("Aa", { x: 16, y: 40, size: 28, weight: 800, color: note }) : null,
    T(name, { x: 12, y: 132, w: 150, size: 13, weight: 700 }), T(hex.toUpperCase(), { x: 12, y: 154, size: 12, color: C.mutedFg, family: "JetBrains Mono" }),
    T(note.startsWith("#") ? `ink ${note}` : note, { x: 12, y: 176, w: 150, size: 11, color: C.mutedFg }),
  ])))

  // Typography
  const types = [["H1 · Be Vietnam Pro ExtraBold 38/46", 38, 800, true], ["H2 · Be Vietnam Pro ExtraBold 30/38", 30, 800, true], ["H3 · Be Vietnam Pro Bold 20/28", 20, 700, true], ["Body · Inter Regular 15/22", 15, 400, false], ["Small · Inter Regular 13/19", 13, 400, false], ["Label · Inter SemiBold 12 UPPER", 12, 600, false]]
  section("Chữ", 560, types.map(([label, size, weight, heading], i) => T(i === 5 ? "Nhãn nhỏ · " + label : label, { x: 48, y: 110 + i * 70, size, weight, heading, upper: i === 5, color: i === 5 ? C.primary : C.fg })))

  // Buttons
  const variants = ["primary", "outline", "secondary", "ghost", "destructive", "brand", "link", "disabled"]
  const btnSymbols = []
  variants.forEach((v, i) => ["sm", "md", "lg"].forEach((size, j) => {
    const b = button(v === "link" ? "Liên kết" : "Nút bấm", v, { size })
    btnSymbols.push(asSymbol(b, `Button/${v}/${size}`, 48 + j * 200, 110 + i * 64))
  }))
  section("Nút (Button)", 660, [...btnSymbols, T("Bo góc 10px (radius-lg) · cao 32 / 40 / 48 · chữ SemiBold.", { x: 700, y: 120, w: 700, size: 14, color: C.mutedFg })])

  // Badges
  const badgeRow = (title, list, row) => [
    T(title, { x: 48, y: 110 + row * 70, size: 14, weight: 600 }),
    ...list.map(([code, label, tone], i) => asSymbol(badge(label, tone), `StatusBadge/${title}/${code}`, 260 + i * 160, 108 + row * 70)),
  ]
  section("Trạng thái (StatusBadge)", 470, [
    ...badgeRow("Đơn hàng", ORDER_STATUS, 0), ...badgeRow("Thanh toán", PAYMENT_STATUS, 1), ...badgeRow("Lịch grooming", BOOKING_STATUS, 2), ...badgeRow("Tồn kho", STOCK_STATUS, 3),
    ...Object.keys(TONES).map((tone, i) => asSymbol(badge(tone, tone), `Badge/tone/${tone}`, 260 + i * 130, 108 + 4 * 70)),
    T("Tông", { x: 48, y: 110 + 4 * 70, size: 14, weight: 600 }),
  ])

  // Forms
  section("Biểu mẫu", 420, [
    asSymbol(input("Nhãn", "Giá trị đã nhập"), "Input/filled", 48, 110),
    asSymbol(input("Nhãn", "", { placeholder: "Gợi ý nhập…" }), "Input/placeholder", 440, 110),
    asSymbol(input("Nhãn", "Đang nhập", { focus: true }), "Input/focus", 832, 110),
    asSymbol(input("Chọn", "Thành phố Hồ Chí Minh", { select: true }), "Select/default", 1224, 110),
    asSymbol(checkbox("Đã chọn", true, { w: 200 }), "Checkbox/on", 48, 220),
    asSymbol(checkbox("Chưa chọn", false, { w: 200 }), "Checkbox/off", 300, 220),
    asSymbol(F({ name: "Tabs", w: 300, h: 36, radius: 8, fill: C.muted }, [F({ name: "Tab on", x: 4, y: 4, w: 146, h: 28, radius: 6, fill: C.card, shadow: "sm" }, [T("Đang chọn", { x: 0, y: 5, w: 146, align: "CENTER", size: 13, weight: 600 })]), T("Tab khác", { x: 150, y: 9, w: 146, align: "CENTER", size: 13, color: C.mutedFg })]), "Tabs/segmented", 560, 216),
    ...[["sky", "Thông tin: SenBox hiện chỉ giao trong TP. Hồ Chí Minh."], ["leaf", "Thành công: đã lưu thay đổi."], ["sun", "Lưu ý: chưa nhận được xác nhận chuyển khoản."], ["danger", "Lỗi: không tải được dữ liệu."]].map(([tone, text], i) => {
      const [bg, fg] = TONES[tone]
      return asSymbol(F({ name: "Notice", w: 360, h: 40, radius: 10, fill: bg }, [T(text, { x: 12, y: 11, w: 340, size: 13, color: fg })]), `Notice/${tone}`, 48 + i * 380, 300)
    }),
  ])

  // Cards & data
  section("Thẻ & dữ liệu", 640, [
    asSymbol(productCard("Hạt Royal Canin Mini Adult 2kg", "Royal Canin", "385.000 ₫", { tint: C.tintSun, emoji: "🥣" }), "Card/Product", 48, 110),
    asSymbol(statCard("Doanh thu hôm nay", "4.250.000 ₫", "12 thanh toán thành công", "brand", { icon: "₫" }), "Card/Stat", 380, 110),
    asSymbol(card({ name: "Card", w: 320, h: 160 }, [T("Tiêu đề thẻ", { x: 20, y: 20, size: 16, weight: 700 }), T("Nội dung mô tả ngắn trong thẻ, bo góc 14px, viền border.", { x: 20, y: 52, w: 280, size: 14, color: C.mutedFg })]), "Card/Basic", 380, 260),
    ...["brand", "leaf", "sky", "sun", "lilac", "danger"].map((tone, i) => asSymbol(iconCircle("★", tone), `IconCircle/${tone}`, 740 + i * 56, 110)),
    asSymbol(logo({}), "Logo/SenBox", 740, 180), asSymbol(F({ name: "Logo dark", w: 170, h: 56, radius: 10, fill: C.ink }, [logo({ x: 10, y: 10 }, "light")]), "Logo/SenBox on dark", 920, 172),
    asSymbol(table([["Mã đơn ↕", 140, false], ["Khách hàng", 180, false], ["Trạng thái", 160, false], ["Tổng", 120, false, "RIGHT"]], [["SB-1204", "Huỳnh Kha", badge("Đang giao", "sky"), "530.000 ₫"], ["SB-1188", "Ngọc Anh", badge("Đã giao", "leaf"), "385.000 ₫"]]), "Table/Sortable", 740, 280),
  ])

  // App-specific (headers, footers, sidebars…)
  let ey = 110
  const extras = extraSymbols.map((s) => { const n = { ...s, x: 48, y: ey }; ey += s.h + 40; return n })
  section("Thành phần ứng dụng", ey + 40, extras)
  for (const s of extraSections) section(s.name, s.h, s.children)

  for (const s of sections) doc.add(page, s)
}
