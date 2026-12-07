import { FigDoc, IMG } from "./fig.mjs"
import {
  BOOKING_STATUS, C, CONTENT_W, CONTENT_X, E, F, I, ORDER_STATUS, PAYMENT_STATUS, R, S, T, W,
  accountNav, badge, button, card, checkbox, customerFooterSymbol, customerHeaderSymbol, iconCircle, input, logo, productCard, sectionTitle,
} from "./kit.mjs"
import { designSystem } from "./ds.mjs"

const [template, out, assets] = process.argv.slice(2)
const doc = new FigDoc(template)

// ---------- 00 · Design system (components first so screens can instance them) ----------
const dsPage = doc.page("00 · Design System")
const headerActives = ["Trang chủ", "Hộp thú cưng", "Cửa hàng", "Chăm sóc thú cưng", "Blog", "Hỗ trợ", "—"]
designSystem(doc, dsPage, {
  title: "SenBox Customer · Design System",
  extraSymbols: [
    ...headerActives.map((a) => customerHeaderSymbol(a)),
    customerFooterSymbol(),
  ],
})

// ---------- 01 · Prototype ----------
const page = doc.page("01 · Customer Prototype")
const screens = []
let col = 0
function screen(name, h, children, opts = {}) {
  const x = (col % 6) * 1640; const y = Math.floor(col / 6) * 3400
  col++
  screens.push(F({ name, screen: true, flow: opts.flow, x, y, w: opts.w ?? W, h, fill: opts.fill ?? C.bg, clip: true }, children))
}
const header = (active) => I(`Customer / Header / ${active}`, { x: 0, y: 0 })
const footer = (y) => I("Customer / Footer", { x: 0, y })
const crumbs = (text, y = 148) => T(text, { x: CONTENT_X, y, size: 12, color: C.mutedFg })

// C01 · Home
screen("C01 · Trang chủ", 2380, [
  header("Trang chủ"),
  F({ name: "Hero", x: CONTENT_X, y: 156, w: CONTENT_W, h: 340, radius: 24, fill: C.blush, clip: true }, [
    T("HỘP CHĂM SÓC THÚ CƯNG ĐỊNH KỲ", { x: 56, y: 56, size: 12, weight: 700, color: C.primary, tracking: 6 }),
    T("Chăm sóc tận tâm,\ngiao tận tay.", { x: 56, y: 84, w: 560, size: 48, weight: 800, heading: true, lh: 58 }),
    T("Thức ăn, cát, đồ chơi chính hãng hợp với bé, giao tận nhà mỗi tháng tại TP. Hồ Chí Minh.", { x: 56, y: 212, w: 520, size: 16, color: C.mutedFg }),
    button("Tạo hộp cho bé", "primary", { x: 56, y: 268, size: "lg", link: "C05 · Hộp thú cưng" }),
    button("Mua lẻ", "outline", { x: 236, y: 268, size: "lg", link: "C02 · Cửa hàng" }),
    IMG(`${assets}/hero.png`, { name: "Hero illustration", x: 720, y: 20, w: 440, h: 300, mode: "FIT", iw: 1080, ih: 700 }),
  ]),
  sectionTitle("Mua theo nhu cầu", "Bé nhà bạn cần gì hôm nay?", { x: CONTENT_X, y: 548 }),
  ...[["🥣", "Thức ăn & đồ thưởng", C.tintSun], ["🧼", "Chăm sóc & vệ sinh", C.tintSky], ["🧸", "Đồ chơi & phụ kiện", C.tintLilac], ["✂️", "Grooming & spa", C.tintLeaf]].map(([emoji, label, tint], i) =>
    card({ name: `Need / ${label}`, x: CONTENT_X + i * 306, y: 640, w: 288, h: 148, fill: tint, stroke: tint, link: i === 3 ? "C11 · Đặt lịch grooming" : "C02 · Cửa hàng" }, [
      T(emoji, { x: 24, y: 24, size: 32 }), T(label, { x: 24, y: 84, size: 17, weight: 700, heading: true }), T("Xem ngay →", { x: 24, y: 112, size: 13, weight: 600, color: C.primary }),
    ])),
  sectionTitle("Bán chạy", "Sản phẩm được tin chọn", { x: CONTENT_X, y: 844 }),
  button("Xem tất cả", "outline", { x: 1220, y: 870, size: "sm", link: "C02 · Cửa hàng" }),
  productCard("Hạt Royal Canin Mini Adult 2kg", "Royal Canin", "385.000 ₫", { x: CONTENT_X, y: 936, tint: C.tintSun, emoji: "🥣", badge: ["Bán chạy", "brand"] }),
  productCard("Cát đậu nành Cature 6L", "Cature", "145.000 ₫", { x: CONTENT_X + 306, y: 936, tint: C.tintSky, emoji: "🧼" }),
  productCard("Pate mèo Ciao vị cá ngừ", "Ciao", "25.000 ₫", { x: CONTENT_X + 612, y: 936, tint: C.tintLilac, emoji: "🐟" }),
  productCard("Đồ chơi gặm Kong Classic", "Kong", "210.000 ₫", { x: CONTENT_X + 918, y: 936, tint: C.tintLeaf, emoji: "🧸", badge: ["Sắp hết", "sun"] }),
  F({ name: "Pet Box banner", x: CONTENT_X, y: 1372, w: CONTENT_W, h: 300, radius: 24, fill: C.ink, clip: true }, [
    T("PET BOX", { x: 56, y: 56, size: 12, weight: 700, color: C.brand, tracking: 6 }),
    T("Một hộp, đủ nhu yếu phẩm cả tháng", { x: 56, y: 84, w: 620, size: 30, weight: 800, heading: true, color: C.paper }),
    T("Chọn phong cách hộp, SenBox gợi ý sản phẩm theo loài, cân nặng và dị ứng của bé. Trả trước theo chu kỳ, gia hạn thủ công.", { x: 56, y: 140, w: 540, size: 15, color: "#C9D1D4" }),
    button("Bắt đầu tạo hộp", "brand", { x: 56, y: 216, size: "lg", link: "C05 · Hộp thú cưng" }),
    ...[["1", "Tạo hồ sơ thú cưng"], ["2", "Chọn phong cách hộp"], ["3", "Thanh toán & nhận hộp"]].map(([n, label], i) => F({ name: `Step ${n}`, x: 700, y: 64 + i * 64, w: 440, h: 48, radius: 12, fill: C.sidebarAccent }, [
      E({ name: "Num", x: 12, y: 10, w: 28, h: 28, fill: C.brand }), T(n, { x: 12, y: 15, w: 28, align: "CENTER", size: 13, weight: 700, color: C.white }), T(label, { x: 56, y: 14, size: 15, weight: 600, color: C.paper }),
    ])),
  ]),
  sectionTitle("Vì sao chọn SenBox", "Minh bạch từ giá đến giờ giao", { x: CONTENT_X, y: 1724 }),
  ...[["✓", "Hàng chính hãng", "Nguồn gốc rõ ràng, còn hạn dài.", "leaf"], ["🚚", "Miễn phí giao hàng", "Giao trong TP. Hồ Chí Minh.", "sky"], ["QR", "Chuyển khoản QR / COD", "Thanh toán linh hoạt, xác nhận tự động.", "brand"], ["♥", "Hợp với từng bé", "Lọc theo loài và dị ứng đã lưu.", "lilac"]].map(([g, title, sub, tone], i) =>
    card({ name: `Value / ${title}`, x: CONTENT_X + i * 306, y: 1816, w: 288, h: 150 }, [iconCircle(g, tone, { x: 20, y: 20 }), T(title, { x: 20, y: 76, size: 16, weight: 700 }), T(sub, { x: 20, y: 102, w: 248, size: 13, color: C.mutedFg })])),
  footer(2060),
], { flow: "Mua sắm" })

// C02 · Shop
const filters = card({ name: "Filters", x: CONTENT_X, y: 236, w: 270, h: 560 }, [
  T("Bộ lọc", { x: 20, y: 20, size: 16, weight: 700 }),
  T("Loài", { x: 20, y: 60, size: 13, weight: 600 }), checkbox("Chó", true, { x: 20, y: 86, w: 220 }), checkbox("Mèo", false, { x: 20, y: 116, w: 220 }),
  input("Danh mục", "3 danh mục", { x: 20, y: 156, w: 230, select: true }),
  input("Thương hiệu", "Tất cả", { x: 20, y: 236, w: 230, select: true }),
  T("Khoảng giá", { x: 20, y: 316, size: 13, weight: 600 }), input("", "0 ₫", { x: 20, y: 342, w: 108 }), input("", "500.000 ₫", { x: 142, y: 342, w: 108 }),
  checkbox("Chỉ hiện còn hàng", true, { x: 20, y: 400, w: 230 }),
  button("Áp dụng", "primary", { x: 20, y: 440, w: 230 }), button("Xóa bộ lọc", "ghost", { x: 20, y: 490, w: 230 }),
])
screen("C02 · Cửa hàng", 1900, [
  header("Cửa hàng"), crumbs("Trang chủ / Cửa hàng"),
  T("Cửa hàng", { x: CONTENT_X, y: 172, size: 32, weight: 800, heading: true }),
  T("128 sản phẩm", { x: CONTENT_X + 170, y: 186, size: 14, color: C.mutedFg }),
  input("", "Sắp xếp: Bán chạy", { x: 1100, y: 172, w: 220, select: true }),
  filters,
  ...Array.from({ length: 9 }, (_, i) => productCard(["Hạt Royal Canin Mini Adult 2kg", "Cát đậu nành Cature 6L", "Pate mèo Ciao vị cá ngừ", "Sữa tắm Bio-Groom", "Đồ chơi gặm Kong Classic", "Bánh thưởng Bowwow", "Bát ăn inox chống trượt", "Súp thưởng Ciao Churu", "Miếng lót vệ sinh Iris"][i], ["Royal Canin", "Cature", "Ciao", "Bio-Groom", "Kong", "Bowwow", "SenBox", "Ciao", "Iris Ohyama"][i], ["385.000 ₫", "145.000 ₫", "25.000 ₫", "199.000 ₫", "210.000 ₫", "40.000 ₫", "89.000 ₫", "65.000 ₫", "5.000 ₫"][i], { x: 420 + (i % 3) * 306, y: 236 + Math.floor(i / 3) * 396, tint: [C.tintSun, C.tintSky, C.tintLilac, C.tintLeaf][i % 4], emoji: ["🥣", "🧼", "🐟", "🫧", "🧸", "🦴", "🥣", "🍤", "🧻"][i], badge: i === 4 ? ["Sắp hết", "sun"] : i === 8 ? ["Hết hàng", "danger"] : undefined })),
  F({ name: "Pagination", x: 420, y: 1440, w: 900, h: 40 }, [T("Trang 1 / 15", { x: 0, y: 10, size: 13, color: C.mutedFg }), button("Trước", "outline", { x: 690, y: 0, size: "sm" }), button("1", "primary", { x: 770, y: 0, size: "sm", w: 32 }), button("2", "ghost", { x: 808, y: 0, size: "sm", w: 32 }), button("Sau", "outline", { x: 848, y: 0, size: "sm" })]),
  footer(1580),
])

// C03 · Product detail
screen("C03 · Chi tiết sản phẩm", 1640, [
  header("Cửa hàng"), crumbs("Trang chủ / Cửa hàng / Hạt cho chó / Hạt Royal Canin Mini Adult 2kg"),
  F({ name: "Gallery", x: CONTENT_X, y: 184, w: 560, h: 520, radius: 20, fill: C.tintSun }, [T("🥣", { x: 0, y: 200, w: 560, align: "CENTER", size: 96 })]),
  F({ name: "Info", x: 720, y: 184, w: 600, h: 620 }, [
    badge("Còn hàng · 87", "leaf", { x: 0, y: 0 }),
    T("ROYAL CANIN", { x: 0, y: 40, size: 13, weight: 600, color: C.mutedFg }),
    T("Hạt Royal Canin Mini Adult 2kg", { x: 0, y: 62, w: 600, size: 32, weight: 800, heading: true }),
    T("385.000 ₫", { x: 0, y: 160, size: 30, weight: 800, color: C.primary }),
    T("Thức ăn hạt cho chó trưởng thành giống nhỏ (1–10 kg), hỗ trợ tiêu hoá và duy trì cân nặng lý tưởng.", { x: 0, y: 214, w: 560, size: 15, color: C.mutedFg }),
    F({ name: "Meta", x: 0, y: 290, w: 600, h: 96, radius: 12, fill: C.muted }, [T("Loài: Chó", { x: 16, y: 14, size: 14 }), T("Danh mục: Hạt cho chó", { x: 16, y: 40, size: 14 }), T("Dị ứng: Gà", { x: 16, y: 66, size: 14 })]),
    T("Số lượng", { x: 0, y: 412, size: 14, weight: 500 }),
    F({ name: "Quantity", x: 0, y: 438, w: 140, h: 44, radius: 10, stroke: C.input }, [T("−", { x: 14, y: 10, size: 18 }), T("1", { x: 0, y: 12, w: 140, align: "CENTER", size: 15, weight: 600 }), T("+", { x: 112, y: 10, size: 18 })]),
    button("Thêm vào giỏ", "primary", { x: 160, y: 438, size: "lg", w: 220, link: "C07 · Giỏ hàng & thanh toán" }),
    button("Thêm vào Pet Box", "outline", { x: 392, y: 438, size: "lg", w: 208, link: "C05 · Hộp thú cưng" }),
    F({ name: "Perks", x: 0, y: 512, w: 600, h: 80, radius: 12, fill: C.tintSky }, [T("🚚  Miễn phí giao hàng trong TP. Hồ Chí Minh", { x: 16, y: 16, size: 14, color: C.inkSky }), T("↺  Đổi trả trong 7 ngày nếu lỗi sản phẩm", { x: 16, y: 44, size: 14, color: C.inkSky })]),
  ]),
  sectionTitle("", "Có thể bé cũng thích", { x: CONTENT_X, y: 860, size: 24 }),
  ...[0, 1, 2, 3].map((i) => productCard(["Pate mèo Ciao vị cá ngừ", "Bánh thưởng Bowwow", "Súp thưởng Ciao Churu", "Đồ chơi gặm Kong"][i], ["Ciao", "Bowwow", "Ciao", "Kong"][i], ["25.000 ₫", "40.000 ₫", "65.000 ₫", "210.000 ₫"][i], { x: CONTENT_X + i * 306, y: 920, tint: [C.tintLilac, C.tintSun, C.tintSky, C.tintLeaf][i], emoji: ["🐟", "🦴", "🍤", "🧸"][i] })),
  footer(1320),
])

// C05 · Pet Box builder
const slot = (x, y, title, product, price, required) => card({ name: `Slot / ${title}`, x, y, w: 380, h: 200 }, [
  T(title, { x: 16, y: 16, size: 15, weight: 700 }),
  required ? badge("Thiết yếu", "brand", { x: 284, y: 14 }) : checkbox("Thêm vào hộp", true, { x: 232, y: 16, w: 140 }),
  input("", product, { x: 16, y: 52, w: 348, select: true }),
  R({ name: "Thumb", x: 16, y: 108, w: 64, h: 64, radius: 10, fill: C.muted }),
  T(product, { x: 92, y: 108, w: 270, size: 14, weight: 600, lh: 20 }),
  T(price, { x: 92, y: 152, size: 14, weight: 700, color: C.primary }), T("Còn hàng: 87", { x: 200, y: 154, size: 12, color: C.inkLeaf }),
])
screen("C05 · Hộp thú cưng", 1900, [
  header("Hộp thú cưng"), crumbs("Trang chủ / Hộp thú cưng / Tạo hộp"),
  T("Tạo hộp cho Mochi", { x: CONTENT_X, y: 172, size: 32, weight: 800, heading: true }),
  T("Chó · Poodle · 5 kg · Sản phẩm được lọc theo loài và thông tin dị ứng đã lưu.", { x: CONTENT_X, y: 218, size: 14, color: C.mutedFg }),
  card({ name: "Pet profile", x: CONTENT_X, y: 256, w: CONTENT_W, h: 80 }, [iconCircle("🐾", "brand", { x: 20, y: 20 }), T("HỒ SƠ THÚ CƯNG", { x: 76, y: 18, size: 11, weight: 600, color: C.mutedFg }), T("Mochi", { x: 76, y: 36, size: 15, weight: 700 }), badge("Chó", "brand", { x: 136, y: 34 }), input("", "Mochi", { x: 1000, y: 20, w: 180, select: true })]),
  T("Chọn phong cách hộp", { x: CONTENT_X, y: 368, size: 18, weight: 700, heading: true }),
  ...[["Ăn sung mặc sướng", "Hộp cân bằng các nhu yếu phẩm hằng tháng."], ["Thắt lưng buộc bụng", "Hộp đồ chơi và bánh thưởng cho bé."], ["Lá ngọc cành vàng", "Thức ăn và cát vệ sinh cao cấp."], ["Tùy chỉnh theo sở thích", "Tự chọn danh mục và sản phẩm."]].map(([title, sub], i) =>
    F({ name: `Style / ${title}`, x: CONTENT_X + i * 199, y: 404, w: 187, h: 150, radius: 14, fill: C.card, stroke: i === 0 ? C.brand : C.border, strokeW: i === 0 ? 2 : 1 }, [
      iconCircle(["🍖", "🦴", "👑", "✨"][i], ["brand", "sun", "lilac", "sky"][i], { x: 74, y: 16 }), T(title, { x: 10, y: 66, w: 167, align: "CENTER", size: 14, weight: 700, color: i === 0 ? C.primary : C.fg }), T(sub, { x: 10, y: 92, w: 167, align: "CENTER", size: 12, color: C.mutedFg }),
      i === 0 ? F({ name: "Check", x: 160, y: 8, w: 20, h: 20, radius: 10, fill: C.brand }, [T("✓", { x: 5, y: 2, size: 11, weight: 700, color: C.white })]) : null,
    ])),
  slot(CONTENT_X, 580, "Hạt khô", "Hạt Royal Canin Mini Adult 2kg", "385.000 ₫", true),
  slot(CONTENT_X + 396, 580, "Pate / thức ăn ướt", "Pate Ciao vị cá ngừ", "25.000 ₫", true),
  slot(CONTENT_X, 796, "Tã lót & vệ sinh", "Miếng lót Iris Ohyama", "5.000 ₫", false),
  slot(CONTENT_X + 396, 796, "Đồ chơi & bánh thưởng", "Que thưởng Bowwow", "40.000 ₫", false),
  card({ name: "Other products", x: CONTENT_X, y: 1016, w: 776, h: 220 }, [T("Thêm sản phẩm khác", { x: 20, y: 18, size: 16, weight: 700 }), input("", "", { x: 20, y: 52, w: 736, placeholder: "Tìm sản phẩm để thêm…" }),
    ...[0, 1].map((i) => F({ name: "Item", x: 20, y: 108 + i * 52, w: 736, h: 44, radius: 10, stroke: C.border }, [T(["Sữa tắm Bio-Groom", "Bát ăn inox"][i], { x: 12, y: 12, size: 14 }), T(["199.000 ₫", "89.000 ₫"][i], { x: 520, y: 12, size: 14, weight: 600 }), button("Thêm", "outline", { x: 660, y: 6, size: "sm" })]))]),
  card({ name: "Box summary", x: 920, y: 404, w: 400, h: 760, shadow: "sm" }, [
    T("Tóm tắt hộp", { x: 20, y: 20, size: 18, weight: 700, heading: true }),
    input("Số chu kỳ trả trước", "1 chu kỳ", { x: 20, y: 60, w: 360, select: true }), T("1 chu kỳ = 30 ngày.", { x: 20, y: 132, size: 12, color: C.mutedFg }),
    T("Sản phẩm đã chọn", { x: 20, y: 166, size: 14 }), T("4", { x: 360, y: 166, size: 14, weight: 600 }),
    R({ name: "Divider", x: 20, y: 198, w: 360, h: 1, fill: C.border }),
    T("Giá mỗi hộp", { x: 20, y: 214, size: 14 }), T("455.000 ₫", { x: 290, y: 214, size: 14 }),
    T("Tổng gói (trả trước)", { x: 20, y: 244, size: 15, weight: 700 }), T("455.000 ₫", { x: 282, y: 244, size: 15, weight: 800, color: C.primary }),
    R({ name: "Divider", x: 20, y: 284, w: 360, h: 1, fill: C.border }),
    input("Địa chỉ giao hàng đã lưu", "Huỳnh Kha · 12 Tạ Quang Bửu…", { x: 20, y: 300, w: 360, select: true }),
    input("Tên người nhận", "Huỳnh Kha", { x: 20, y: 372, w: 360 }),
    input("Số điện thoại", "+84 362 483 541", { x: 20, y: 444, w: 360 }),
    input("Tỉnh / thành phố", "Thành phố Hồ Chí Minh", { x: 20, y: 516, w: 360, select: true }),
    input("Phường / xã", "Phường Chánh Hưng", { x: 20, y: 588, w: 360, select: true }),
    button("Thanh toán gói", "primary", { x: 20, y: 680, w: 360, size: "lg", link: "C07 · Giỏ hàng & thanh toán" }),
  ]),
  footer(1580),
], { flow: "Tạo Pet Box" })

// C07 · Cart & checkout
screen("C07 · Giỏ hàng & thanh toán", 1500, [
  header("—"), crumbs("Trang chủ / Giỏ hàng"),
  T("Giỏ hàng & thanh toán", { x: CONTENT_X, y: 172, size: 32, weight: 800, heading: true }),
  card({ name: "Cart items", x: CONTENT_X, y: 236, w: 760, h: 300 }, [
    T("Sản phẩm (3)", { x: 20, y: 18, size: 16, weight: 700 }),
    ...[["Hạt Royal Canin Mini Adult 2kg", "385.000 ₫", "🥣"], ["Cát đậu nành Cature 6L", "145.000 ₫", "🧼"], ["Tắm và sấy chó · Thứ 3, 09/12 · 10:00", "150.000 ₫", "✂️"]].map(([n, p, e], i) => F({ name: `Line / ${n}`, x: 20, y: 56 + i * 76, w: 720, h: 64 }, [
      R({ name: "Thumb", x: 0, y: 0, w: 64, h: 64, radius: 10, fill: C.muted }), T(e, { x: 0, y: 18, w: 64, align: "CENTER", size: 22 }),
      T(n, { x: 80, y: 8, w: 380, size: 14, weight: 600 }), T(i === 2 ? "Lịch grooming (giữ chỗ khi thanh toán)" : "Số lượng: 1", { x: 80, y: 34, size: 12, color: C.mutedFg }),
      T(p, { x: 560, y: 20, size: 15, weight: 700 }), T("Xóa", { x: 680, y: 20, size: 13, color: C.destructive }),
    ])),
  ]),
  card({ name: "Delivery", x: CONTENT_X, y: 560, w: 760, h: 400 }, [
    T("Thông tin giao hàng", { x: 20, y: 18, size: 16, weight: 700 }),
    input("Tên người nhận", "Huỳnh Kha", { x: 20, y: 56, w: 350 }), input("Số điện thoại", "+84 362 483 541", { x: 390, y: 56, w: 350 }),
    input("Tỉnh / thành phố", "Thành phố Hồ Chí Minh", { x: 20, y: 132, w: 350, select: true }), input("Phường / xã", "Phường Chánh Hưng", { x: 390, y: 132, w: 350, select: true }),
    input("Số nhà, tên đường", "12 Tạ Quang Bửu", { x: 20, y: 208, w: 720 }),
    F({ name: "Notice", x: 20, y: 290, w: 720, h: 36, radius: 10, fill: C.tintSky }, [T("SenBox hiện chỉ giao hàng trong TP. Hồ Chí Minh.", { x: 12, y: 9, size: 13, color: C.inkSky })]),
  ]),
  card({ name: "Payment method", x: CONTENT_X, y: 984, w: 760, h: 190 }, [
    T("Phương thức thanh toán", { x: 20, y: 18, size: 16, weight: 700 }),
    F({ name: "Option / QR", x: 20, y: 56, w: 352, h: 110, radius: 12, fill: C.blush, stroke: C.brand, strokeW: 2 }, [iconCircle("QR", "brand", { x: 16, y: 16 }), T("Chuyển khoản QR", { x: 68, y: 18, size: 15, weight: 700 }), T("Quét mã bằng app ngân hàng, xác nhận tự động.", { x: 68, y: 44, w: 270, size: 12, color: C.mutedFg })]),
    F({ name: "Option / COD", x: 388, y: 56, w: 352, h: 110, radius: 12, fill: C.card, stroke: C.border }, [iconCircle("₫", "leaf", { x: 16, y: 16 }), T("Thanh toán khi nhận hàng", { x: 68, y: 18, size: 15, weight: 700 }), T("Trả tiền mặt cho nhân viên giao hàng.", { x: 68, y: 44, w: 270, size: 12, color: C.mutedFg })]),
  ]),
  card({ name: "Order summary", x: 920, y: 236, w: 400, h: 420, shadow: "sm" }, [
    T("Tóm tắt đơn hàng", { x: 20, y: 20, size: 18, weight: 700, heading: true }),
    ...[["Tạm tính", "680.000 ₫"], ["Phí vận chuyển", "Miễn phí"], ["Giảm giá", "0 ₫"]].map(([l, v], i) => F({ name: l, x: 20, y: 64 + i * 32, w: 360, h: 24 }, [T(l, { x: 0, y: 2, size: 14, color: C.mutedFg }), T(v, { x: 0, y: 2, w: 360, align: "RIGHT", size: 14, weight: 600, color: v === "Miễn phí" ? C.inkLeaf : C.fg })])),
    T("Hiện SenBox miễn phí giao hàng trong TP. Hồ Chí Minh.", { x: 20, y: 162, w: 360, size: 12, color: C.mutedFg }),
    R({ name: "Divider", x: 20, y: 196, w: 360, h: 1, fill: C.border }),
    T("Tổng cộng", { x: 20, y: 212, size: 16, weight: 700 }), T("680.000 ₫", { x: 20, y: 210, w: 360, align: "RIGHT", size: 22, weight: 800, color: C.primary }),
    checkbox("Tôi đồng ý với Điều khoản và Chính sách đổi trả", true, { x: 20, y: 262, w: 360 }),
    button("Đặt hàng", "primary", { x: 20, y: 306, w: 360, size: "lg", link: "C08 · Thanh toán QR" }),
    T("Thanh toán an toàn · Hóa đơn gửi qua email", { x: 20, y: 370, w: 360, align: "CENTER", size: 12, color: C.mutedFg }),
  ]),
  footer(1180),
])

// C08 · Payment QR
screen("C08 · Thanh toán QR", 1220, [
  header("—"), crumbs("Thanh toán"),
  card({ name: "Payment", x: 360, y: 180, w: 720, h: 640 }, [
    F({ name: "Head", x: 0, y: 0, w: 720, h: 92, fill: C.blush }, [
      E({ name: "Icon bg", x: 32, y: 24, w: 44, h: 44, fill: C.card }), T("QR", { x: 32, y: 36, w: 44, align: "CENTER", size: 13, weight: 800, color: C.primary }),
      T("Chuyển khoản QR", { x: 92, y: 22, size: 22, weight: 700, heading: true }), T("Đang chờ xác nhận thanh toán", { x: 92, y: 56, size: 14, color: C.mutedFg }),
      badge("Chờ thanh toán", "sun", { x: 576, y: 34 }),
    ]),
    T("Mã thanh toán", { x: 32, y: 112, size: 12, color: C.mutedFg }), T("TX-386245467", { x: 32, y: 130, size: 15, weight: 600 }),
    T("Số tiền thanh toán", { x: 520, y: 112, w: 168, align: "RIGHT", size: 12, color: C.mutedFg }), T("680.000 ₫", { x: 488, y: 128, w: 200, align: "RIGHT", size: 22, weight: 800, color: C.primary }),
    R({ name: "Divider", x: 0, y: 172, w: 720, h: 1, fill: C.border }),
    F({ name: "QR", x: 32, y: 200, w: 240, h: 240, radius: 16, fill: C.white, stroke: C.border, shadow: "sm" }, Array.from({ length: 64 }, (_, i) => ((i * 37) % 7 < 4 ? R({ name: "m", x: 24 + (i % 8) * 24, y: 24 + Math.floor(i / 8) * 24, w: 20, h: 20, fill: C.ink }) : null))),
    T("Cách thanh toán", { x: 304, y: 204, size: 15, weight: 700 }),
    ...["Mở ứng dụng ngân hàng", "Quét mã QR này", "Giữ nguyên số tiền và nội dung chuyển khoản"].map((s, i) => F({ name: `Step ${i + 1}`, x: 304, y: 240 + i * 40, w: 380, h: 30 }, [E({ name: "n", x: 0, y: 0, w: 28, h: 28, fill: C.blush }), T(String(i + 1), { x: 0, y: 6, w: 28, align: "CENTER", size: 12, weight: 700, color: C.primary }), T(s, { x: 40, y: 5, size: 14 })])),
    R({ name: "Divider", x: 304, y: 372, w: 384, h: 1, fill: C.border }),
    button("Kiểm tra giao dịch (42s)", "outline", { x: 304, y: 388, w: 384, link: "C09 · Thanh toán thành công" }),
    T("SenBox tự kiểm tra trong 1 phút đầu, sau đó bạn có thể bấm kiểm tra.", { x: 304, y: 438, w: 384, size: 12, color: C.mutedFg }),
  ]),
  footer(900),
])

// C09 · Payment success
screen("C09 · Thanh toán thành công", 1100, [
  header("—"), crumbs("Thanh toán"),
  card({ name: "Success", x: 360, y: 180, w: 720, h: 460 }, [
    F({ name: "Head", x: 0, y: 0, w: 720, h: 92, fill: C.tintLeaf }, [
      E({ name: "Icon bg", x: 32, y: 24, w: 44, h: 44, fill: C.card }), T("✓", { x: 32, y: 34, w: 44, align: "CENTER", size: 18, weight: 800, color: C.inkLeaf }),
      T("Thanh toán thành công.", { x: 92, y: 22, size: 22, weight: 700, heading: true }), T("Cảm ơn bạn! Đơn hàng đã được xác nhận.", { x: 92, y: 56, size: 14, color: C.mutedFg }),
      badge("Đã thanh toán", "leaf", { x: 580, y: 34 }),
    ]),
    T("Mã thanh toán", { x: 32, y: 112, size: 12, color: C.mutedFg }), T("TX-386245467", { x: 32, y: 130, size: 15, weight: 600 }),
    T("680.000 ₫", { x: 488, y: 128, w: 200, align: "RIGHT", size: 22, weight: 800, color: C.primary }),
    R({ name: "Divider", x: 0, y: 172, w: 720, h: 1, fill: C.border }),
    T("Các đơn hàng trong thanh toán này", { x: 32, y: 196, size: 14, weight: 600 }),
    button("Xem đơn hàng · SB-1204", "primary", { x: 32, y: 228, w: 656, link: "C10 · Tra cứu đơn hàng" }),
    button("Xem lịch chăm sóc", "primary", { x: 32, y: 280, w: 656, link: "C16 · Tài khoản / Tổng quan" }),
    T("Email xác nhận kèm link tra cứu đơn đã được gửi tới kha@example.com.", { x: 32, y: 340, w: 656, size: 13, color: C.mutedFg }),
  ]),
  footer(780),
])

// C10 · Track order
screen("C10 · Tra cứu đơn hàng", 1400, [
  header("—"),
  F({ name: "Hero", x: 240, y: 156, w: 960, h: 150, radius: 20, fill: C.blush }, [T("HỖ TRỢ", { x: 40, y: 32, size: 12, weight: 700, color: C.primary }), T("Tra cứu đơn hàng", { x: 40, y: 54, size: 34, weight: 800, heading: true }), T("Nhập mã đơn và email đã dùng khi đặt hàng.", { x: 40, y: 104, size: 15, color: C.mutedFg })]),
  card({ name: "Lookup", x: 240, y: 330, w: 960, h: 660 }, [
    input("Mã đơn hàng", "SB-1204", { x: 32, y: 32, w: 436 }), input("Email", "kha@example.com", { x: 492, y: 32, w: 436 }),
    button("Kiểm tra trạng thái", "primary", { x: 32, y: 112, w: 896 }),
    card({ name: "Result", x: 32, y: 176, w: 896, h: 440 }, [
      F({ name: "Result head", x: 0, y: 0, w: 896, h: 76, fill: C.muted }, [iconCircle("📦", "brand", { x: 20, y: 18 }), T("Mã đơn hàng", { x: 72, y: 16, size: 12, color: C.mutedFg }), T("SB-1204", { x: 72, y: 34, size: 18, weight: 700, family: "JetBrains Mono" }), badge("Đang giao", "sky", { x: 660, y: 26 }), badge("Đã thanh toán", "leaf", { x: 760, y: 26 })]),
      ...["Đã xác nhận", "Đã đóng gói", "Đã giao cho vận chuyển", "Đã giao"].map((s, i) => F({ name: `Progress / ${s}`, x: 20 + i * 214, y: 100, w: 214, h: 70 }, [
        i > 0 ? R({ name: "Line", x: -107, y: 15, w: 214, h: 2, fill: i <= 2 ? C.primary : C.border }) : null,
        E({ name: "Dot", x: 91, y: 0, w: 32, h: 32, fill: i <= 2 ? C.primary : C.card, stroke: i <= 2 ? undefined : C.border }),
        T(["✓", "📦", "🚚", "🏠"][i], { x: 91, y: 7, w: 32, align: "CENTER", size: 13, color: i <= 2 ? C.white : C.mutedFg }),
        T(s, { x: 0, y: 44, w: 214, align: "CENTER", size: 12, weight: i <= 2 ? 600 : 400, color: i <= 2 ? C.fg : C.mutedFg }),
      ])),
      R({ name: "Divider", x: 0, y: 190, w: 896, h: 1, fill: C.border }),
      ...[["Tổng đơn", "530.000 ₫"], ["Phương thức thanh toán", "Chuyển khoản QR"], ["Hạn giao dự kiến", "10/12/2026"], ["Đơn vị vận chuyển", "GHN"], ["Mã vận đơn", "GHN8823451VN"]].map(([l, v], i) => F({ name: l, x: 20 + (i % 2) * 440, y: 210 + Math.floor(i / 2) * 64, w: 420, h: 52 }, [T(l, { x: 0, y: 0, size: 12, color: C.mutedFg }), T(v, { x: 0, y: 20, size: i === 0 ? 18 : 15, weight: i === 0 ? 800 : 500, color: i === 0 ? C.primary : C.fg })])),
    ]),
  ]),
  footer(1080),
])

// C11 · Grooming
screen("C11 · Đặt lịch grooming", 2000, [
  header("Chăm sóc thú cưng"),
  F({ name: "Hero", x: CONTENT_X, y: 156, w: CONTENT_W, h: 260, radius: 24, fill: C.tintSky, clip: true }, [
    T("GROOMING & SPA", { x: 48, y: 48, size: 12, weight: 700, color: C.inkSky }), T("Đặt lịch chăm sóc cho bé", { x: 48, y: 74, w: 600, size: 38, weight: 800, heading: true }),
    T("Tắm, cắt tỉa lông, cắt móng tại chi nhánh SenBox. Giá rõ ràng, chọn khung giờ còn trống.", { x: 48, y: 136, w: 540, size: 15, color: C.mutedFg }),
    IMG(`${assets}/grooming.png`, { name: "Grooming illustration", x: 760, y: 20, w: 360, h: 230, mode: "FIT", iw: 800, ih: 520 }),
  ]),
  card({ name: "Step 1", x: CONTENT_X, y: 448, w: 776, h: 520 }, [
    E({ name: "n", x: 20, y: 20, w: 28, h: 28, fill: C.primary }), T("1", { x: 20, y: 25, w: 28, align: "CENTER", size: 13, weight: 700, color: C.white }), T("Chọn dịch vụ", { x: 60, y: 22, size: 17, weight: 700, heading: true }),
    ...[["Tắm và sấy chó", "150.000 ₫"], ["Tắm và sấy mèo", "180.000 ₫"], ["Cắt tỉa lông chó", "350.000 ₫"], ["Cắt móng thú cưng", "60.000 ₫"], ["Vệ sinh tai và mắt", "70.000 ₫"]].map(([n, p], i) => F({ name: `Service / ${n}`, x: 20 + (i % 2) * 376, y: 64 + Math.floor(i / 2) * 148, w: 360, h: 136, radius: 14, fill: C.card, stroke: i === 0 ? C.brand : C.border, strokeW: i === 0 ? 2 : 1 }, [
      R({ name: "Image", x: 12, y: 12, w: 112, h: 112, radius: 10, fill: [C.tintSky, C.tintLilac, C.tintSun, C.tintLeaf, C.blush][i] }), T(["🛁", "🐱", "✂️", "💅", "👂"][i], { x: 12, y: 50, w: 112, align: "CENTER", size: 28 }),
      T(n, { x: 140, y: 18, w: 200, size: 15, weight: 700 }), T("Ảnh: Unsplash", { x: 140, y: 44, size: 11, color: C.mutedFg }), badge(p, "brand", { x: 140, y: 92 }),
    ])),
  ]),
  card({ name: "Step 2", x: CONTENT_X, y: 992, w: 776, h: 300 }, [
    E({ name: "n", x: 20, y: 20, w: 28, h: 28, fill: C.primary }), T("2", { x: 20, y: 25, w: 28, align: "CENTER", size: 13, weight: 700, color: C.white }), T("Chọn chi nhánh, ngày và giờ", { x: 60, y: 22, size: 17, weight: 700, heading: true }),
    input("Chi nhánh", "SenBox Quận 8", { x: 20, y: 64, w: 360, select: true }), input("Ngày", "Thứ 3, 09/12/2026", { x: 396, y: 64, w: 360, select: true }),
    T("Khung giờ", { x: 20, y: 146, size: 14, weight: 500 }),
    ...["08:00", "10:00", "12:00", "14:00", "16:00"].map((t, i) => F({ name: `Slot ${t}`, x: 20 + i * 148, y: 174, w: 136, h: 56, radius: 12, fill: i === 1 ? C.primary : i === 3 ? C.muted : C.card, stroke: i === 1 ? undefined : C.border }, [
      T(t, { x: 0, y: 8, w: 136, align: "CENTER", size: 15, weight: 700, color: i === 1 ? C.white : i === 3 ? C.mutedFg : C.fg }), T(i === 3 ? "Đã đầy" : "Còn 1 chỗ", { x: 0, y: 30, w: 136, align: "CENTER", size: 11, color: i === 1 ? C.paper : C.mutedFg }),
    ])),
  ]),
  card({ name: "Step 3", x: CONTENT_X, y: 1316, w: 776, h: 260 }, [
    E({ name: "n", x: 20, y: 20, w: 28, h: 28, fill: C.primary }), T("3", { x: 20, y: 25, w: 28, align: "CENTER", size: 13, weight: 700, color: C.white }), T("Thông tin thú cưng", { x: 60, y: 22, size: 17, weight: 700, heading: true }),
    input("Thú cưng", "Mochi · Chó", { x: 20, y: 64, w: 360, select: true }), input("Ghi chú", "", { x: 396, y: 64, w: 360, placeholder: "Bé hơi nhát người lạ…" }),
    F({ name: "Notice", x: 20, y: 150, w: 736, h: 40, radius: 10, fill: C.tintLeaf }, [T("Lịch hẹn được giữ chỗ khi bạn thanh toán trong giỏ hàng.", { x: 12, y: 11, size: 13, color: C.inkLeaf })]),
  ]),
  card({ name: "Summary", x: 920, y: 448, w: 400, h: 400, shadow: "sm" }, [
    F({ name: "Head", x: 0, y: 0, w: 400, h: 72, fill: C.blush }, [T("Tóm tắt lịch hẹn", { x: 20, y: 24, size: 18, weight: 700, heading: true })]),
    ...[["Dịch vụ", "Tắm và sấy chó"], ["Chi nhánh", "SenBox Quận 8"], ["Thời gian", "09/12 · 10:00"], ["Thú cưng", "Mochi"]].map(([l, v], i) => F({ name: l, x: 20, y: 92 + i * 36, w: 360, h: 24 }, [T(l, { x: 0, y: 2, size: 14, color: C.mutedFg }), T(v, { x: 0, y: 2, w: 360, align: "RIGHT", size: 14, weight: 600 })])),
    R({ name: "Divider", x: 20, y: 246, w: 360, h: 1, fill: C.border }),
    T("Tổng", { x: 20, y: 262, size: 16, weight: 700 }), T("150.000 ₫", { x: 20, y: 258, w: 360, align: "RIGHT", size: 22, weight: 800, color: C.primary }),
    button("Thêm vào giỏ hàng", "primary", { x: 20, y: 318, w: 360, size: "lg", link: "C07 · Giỏ hàng & thanh toán" }),
  ]),
  footer(1680),
], { flow: "Đặt lịch grooming" })

// C12 · Blog, C13 · Article
const articles = [["Câu chuyện đằng sau tên và logo SenBox", "Một bông sen nở ra từ chiếc hộp đang cười.", C.blush], ["Vì sao SenBox chọn màu cam", "Cam Sen, than chì và một quy tắc cho chữ nhỏ.", C.tintSun], ["SenBox nói chuyện thế nào", "Ấm áp, rõ ràng, minh bạch về giá và giờ.", C.tintSky], ["Từ màn hình tới cửa nhà: thiết kế Pet Box", "Thương hiệu đi cùng bao bì, nhãn và thiệp cảm ơn.", C.tintLilac]]
screen("C12 · Blog", 1500, [
  header("Blog"),
  T("SENBOX BLOG", { x: CONTENT_X, y: 164, size: 12, weight: 700, color: C.primary }), T("Bên trong thương hiệu SenBox", { x: CONTENT_X, y: 186, size: 38, weight: 800, heading: true }),
  T("Vì sao logo là bông sen trong hộp, vì sao chọn màu cam, và cách SenBox trò chuyện với bạn.", { x: CONTENT_X, y: 244, w: 700, size: 15, color: C.mutedFg }),
  ...articles.map(([title, ex, tint], i) => {
    const featured = i === 0; const x = featured ? CONTENT_X : CONTENT_X + ((i - 1) % 3) * 408; const y = featured ? 300 : 700
    const w = featured ? 792 : 384
    return card({ name: `Article / ${title}`, x, y, w, h: featured ? 372 : 380, link: "C13 · Bài viết" }, [
      R({ name: "Cover", x: 0, y: 0, w: featured ? 396 : w, h: featured ? 372 : 170, fill: tint }), T(["🪷", "🟧", "💬", "📦"][i], { x: 0, y: featured ? 150 : 60, w: featured ? 396 : w, align: "CENTER", size: 44 }),
      T("NHẬN DIỆN THƯƠNG HIỆU · 4 phút đọc", { x: featured ? 420 : 20, y: featured ? 32 : 190, size: 11, weight: 600, color: C.primary }),
      T(title, { x: featured ? 420 : 20, y: featured ? 56 : 214, w: featured ? 350 : w - 40, size: featured ? 26 : 18, weight: 700, heading: true }),
      T(ex, { x: featured ? 420 : 20, y: featured ? 160 : 290, w: featured ? 350 : w - 40, size: 14, color: C.mutedFg }),
      T("Đọc bài →", { x: featured ? 420 : 20, y: featured ? 220 : 340, size: 14, weight: 600, color: C.primary }),
    ])
  }),
  footer(1180),
])
screen("C13 · Bài viết", 1700, [
  header("Blog"),
  T("← Quay lại blog", { x: 360, y: 164, size: 14, weight: 500, color: C.primary, link: "C12 · Blog" }),
  T("NHẬN DIỆN THƯƠNG HIỆU · 01/12/2026 · 4 phút đọc", { x: 360, y: 204, size: 12, weight: 600, color: C.primary }),
  T("Câu chuyện đằng sau tên và logo SenBox", { x: 360, y: 228, w: 720, size: 38, weight: 800, heading: true }),
  T("Một bông sen nở ra từ chiếc hộp đang cười: ý nghĩa của từng phần trong biểu tượng.", { x: 360, y: 330, w: 720, size: 17, color: C.mutedFg }),
  R({ name: "Cover", x: 360, y: 390, w: 720, h: 260, radius: 20, fill: C.blush }), T("🪷", { x: 360, y: 480, w: 720, align: "CENTER", size: 64 }),
  ...[0, 1, 2, 3].map((i) => T("“Sen” là bông sen, biểu tượng của sự tận tâm và thuần khiết; “Box” là chiếc hộp mang nhu yếu phẩm tới tận nhà. Ba cánh sen màu cam nở ra từ chiếc hộp than chì có nụ cười, nhắc rằng mỗi lần mở hộp là một lần bé được chăm sóc.", { x: 360, y: 690 + i * 130, w: 720, size: 16, lh: 29, color: C.fg })),
  footer(1380),
])

// C14 · Support
screen("C14 · Hỗ trợ", 1700, [
  header("Hỗ trợ"),
  F({ name: "Hero", x: CONTENT_X, y: 156, w: CONTENT_W, h: 170, radius: 24, fill: C.blush }, [T("TRUNG TÂM HỖ TRỢ", { x: 48, y: 40, size: 12, weight: 700, color: C.primary }), T("SenBox có thể giúp gì cho bạn?", { x: 48, y: 64, size: 34, weight: 800, heading: true }), input("", "", { x: 48, y: 116, w: 520, placeholder: "Tìm câu hỏi…" })]),
  ...[["📦", "Tra cứu đơn hàng", "sky", "C10 · Tra cứu đơn hàng"], ["🚚", "Giao hàng", "leaf", "C15 · Chính sách"], ["↺", "Đổi trả", "sun", "C15 · Chính sách"], ["✉", "Liên hệ", "lilac", "C14 · Hỗ trợ"]].map(([g, l, tone, link], i) => card({ name: `Quick / ${l}`, x: CONTENT_X + i * 306, y: 356, w: 288, h: 96, link }, [iconCircle(g, tone, { x: 20, y: 28 }), T(l, { x: 76, y: 38, size: 16, weight: 700 })])),
  T("Câu hỏi thường gặp", { x: CONTENT_X, y: 492, size: 24, weight: 800, heading: true }),
  ...[["Đơn hàng & giao hàng", ["SenBox giao hàng ở đâu?", "Phí vận chuyển là bao nhiêu?", "Bao lâu tôi nhận được hàng?"]], ["Pet Box định kỳ", ["Pet Box hoạt động thế nào?", "Gia hạn gói ra sao?"]], ["Thanh toán", ["SenBox nhận những hình thức thanh toán nào?", "Chuyển khoản QR chưa được xác nhận?"]]].map(([group, qs], gi) => card({ name: `FAQ / ${group}`, x: CONTENT_X, y: 540 + gi * 230, w: 780, h: 210 }, [
    T(group, { x: 20, y: 18, size: 16, weight: 700 }),
    ...qs.map((q, i) => F({ name: q, x: 20, y: 54 + i * 50, w: 740, h: 44 }, [R({ name: "Line", x: 0, y: 0, w: 740, h: 1, fill: C.border }), T(q, { x: 0, y: 13, size: 15 }), T(i === 0 && gi === 0 ? "⌃" : "⌄", { x: 716, y: 10, size: 16, color: C.mutedFg })])),
  ])),
  card({ name: "Contact", x: 940, y: 540, w: 380, h: 340, fill: C.ink, stroke: C.ink }, [
    T("Liên hệ SenBox", { x: 24, y: 24, size: 20, weight: 700, heading: true, color: C.paper }), T("Nhắn tin kèm mã đơn hàng để được hỗ trợ nhanh nhất.", { x: 24, y: 60, w: 330, size: 14, color: "#C9D1D4" }),
    button("Nhắn Facebook", "brand", { x: 24, y: 130, w: 332 }), button("Gửi email", "outline", { x: 24, y: 182, w: 332 }),
    T("Hotline: 1900 0000", { x: 24, y: 246, size: 15, weight: 700, color: C.paper }), T("8:00 – 21:00 mỗi ngày", { x: 24, y: 272, size: 13, color: "#C9D1D4" }),
  ]),
  footer(1380),
])

// C15 · Policy
screen("C15 · Chính sách", 1500, [
  header("—"),
  F({ name: "Hero", x: CONTENT_X, y: 156, w: CONTENT_W, h: 160, radius: 20, fill: C.blush }, [T("CHÍNH SÁCH", { x: 48, y: 36, size: 12, weight: 700, color: C.primary }), T("Thanh toán và giao hàng", { x: 48, y: 58, size: 34, weight: 800, heading: true }), T("SenBox giao hàng trong TP. Hồ Chí Minh, miễn phí vận chuyển.", { x: 48, y: 110, size: 15, color: C.mutedFg })]),
  ...["Thanh toán và giao hàng", "Đổi trả và hoàn tiền", "Điều khoản sử dụng", "Chính sách bảo mật", "Tra cứu đơn hàng"].map((l, i) => F({ name: `PolicyNav / ${l}`, x: CONTENT_X, y: 348 + i * 44, w: 240, h: 38, radius: 8, fill: i === 0 ? C.card : undefined, stroke: i === 0 ? C.brand : undefined, link: i === 4 ? "C10 · Tra cứu đơn hàng" : undefined }, [T(l, { x: 12, y: 9, size: 14, weight: i === 0 ? 600 : 400, color: i === 0 ? C.primary : C.mutedFg })])),
  card({ name: "Sections", x: 400, y: 348, w: 920, h: 520 }, ["Khu vực giao hàng", "Thời gian giao", "Phí vận chuyển", "Phương thức thanh toán"].map((h, i) => F({ name: h, x: 0, y: i * 130, w: 920, h: 130 }, [
    i > 0 ? R({ name: "Line", x: 0, y: 0, w: 920, h: 1, fill: C.border }) : null,
    E({ name: "n", x: 24, y: 24, w: 32, h: 32, fill: C.blush }), T(String(i + 1), { x: 24, y: 31, w: 32, align: "CENTER", size: 13, weight: 700, color: C.primary }),
    T(h, { x: 72, y: 24, size: 18, weight: 700 }), T("SenBox hiện chỉ giao hàng trong TP. Hồ Chí Minh. Đơn được xác nhận trước 15:00 sẽ giao trong 1–2 ngày làm việc.", { x: 72, y: 56, w: 820, size: 14, color: C.mutedFg, lh: 24 }),
  ]))),
  F({ name: "Help CTA", x: 400, y: 892, w: 920, h: 100, radius: 14, fill: C.ink }, [T("Cần thêm trợ giúp?", { x: 24, y: 24, size: 18, weight: 700, heading: true, color: C.paper }), T("Nhắn SenBox qua Facebook hoặc email kèm mã đơn hàng.", { x: 24, y: 56, size: 14, color: "#C9D1D4" }), button("Liên hệ", "brand", { x: 790, y: 30, link: "C14 · Hỗ trợ" })]),
  footer(1180),
])

// C16–C19 · Account
const accountShell = (name, active, body, h = 1300, flow) => screen(name, h, [header("—"), crumbs(`Trang chủ / Tài khoản / ${active}`), accountNav(active, { x: CONTENT_X, y: 184 }), ...body, footer(h - 320)], { flow })
accountShell("C16 · Tài khoản / Tổng quan", "Tổng quan", [
  T("Xin chào, Kha", { x: 412, y: 184, size: 30, weight: 800, heading: true }),
  ...[["Gói đang hoạt động", "1", "lilac"], ["Đơn đang giao", "2", "sky"], ["Lịch grooming sắp tới", "1", "leaf"]].map(([l, v, tone], i) => card({ name: `Stat / ${l}`, x: 412 + i * 308, y: 244, w: 292, h: 104 }, [iconCircle(v, tone, { x: 20, y: 20, s: 44 }), T(l, { x: 80, y: 26, w: 190, size: 14, color: C.mutedFg }), T(v, { x: 80, y: 50, size: 22, weight: 800 })])),
  card({ name: "Contact details", x: 412, y: 372, w: 908, h: 190 }, [T("Thông tin liên hệ", { x: 20, y: 18, size: 16, weight: 700 }), input("Họ tên", "Huỳnh Kha", { x: 20, y: 54, w: 420 }), input("Số điện thoại", "+84 362 483 541", { x: 468, y: 54, w: 420 }), button("Lưu", "primary", { x: 808, y: 132, size: "sm" })]),
  card({ name: "Orders", x: 412, y: 586, w: 908, h: 300 }, [
    T("Đơn hàng & lịch hẹn", { x: 20, y: 18, size: 16, weight: 700 }),
    F({ name: "Tabs", x: 20, y: 52, w: 300, h: 36, radius: 8, fill: C.muted }, [F({ name: "Tab on", x: 4, y: 4, w: 146, h: 28, radius: 6, fill: C.card }, [T("Đơn hàng", { x: 0, y: 5, w: 146, align: "CENTER", size: 13, weight: 600 })]), T("Lịch grooming", { x: 150, y: 9, w: 146, align: "CENTER", size: 13, color: C.mutedFg })]),
    ...[["SB-1204", "06/12/2026", "530.000 ₫", "SHIPPING"], ["SB-1188", "28/11/2026", "385.000 ₫", "DELIVERED"], ["SB-1150", "15/11/2026", "145.000 ₫", "CANCELLED"]].map(([code, d, amt, st], i) => {
      const s = ORDER_STATUS.find((x) => x[0] === st)
      return F({ name: `Order ${code}`, x: 20, y: 104 + i * 60, w: 868, h: 52, radius: 10, stroke: C.border, link: "C10 · Tra cứu đơn hàng" }, [T(code, { x: 16, y: 16, size: 14, weight: 700, family: "JetBrains Mono" }), T(d, { x: 160, y: 16, size: 14, color: C.mutedFg }), T(amt, { x: 340, y: 16, size: 14, weight: 600 }), badge(s[1], s[2], { x: 700, y: 14 })])
    }),
  ]),
], 1300, "Tài khoản")
accountShell("C17 · Tài khoản / Địa chỉ", "Địa chỉ", [
  T("Địa chỉ giao hàng", { x: 412, y: 184, size: 30, weight: 800, heading: true }), button("+ Thêm địa chỉ", "primary", { x: 1180, y: 188 }),
  ...[["Nhà", "Huỳnh Kha · +84 362 483 541", "12 Tạ Quang Bửu, Phường Chánh Hưng, Thành phố Hồ Chí Minh", true], ["Công ty", "Huỳnh Kha · +84 362 483 541", "268 Lý Thường Kiệt, Phường Diên Hồng, Thành phố Hồ Chí Minh", false]].map(([l, who, addr, def], i) => card({ name: `Address / ${l}`, x: 412, y: 244 + i * 150, w: 908, h: 132 }, [T(l, { x: 20, y: 20, size: 16, weight: 700 }), def ? badge("Mặc định", "leaf", { x: 80, y: 18 }) : null, T(who, { x: 20, y: 52, size: 14 }), T(addr, { x: 20, y: 78, size: 14, color: C.mutedFg }), button("Sửa", "outline", { x: 760, y: 20, size: "sm" }), button("Xóa", "ghost", { x: 830, y: 20, size: "sm" })])),
  card({ name: "Address form", x: 412, y: 560, w: 908, h: 300 }, [T("Thêm địa chỉ", { x: 20, y: 18, size: 16, weight: 700 }), input("Tỉnh / thành phố", "Thành phố Hồ Chí Minh", { x: 20, y: 54, w: 420, select: true }), input("Phường / xã", "Chọn phường / xã", { x: 468, y: 54, w: 420, select: true }), input("Số nhà, tên đường", "", { x: 20, y: 130, w: 868, placeholder: "Ví dụ: 12 Lê Lợi" }), F({ name: "Notice", x: 20, y: 206, w: 868, h: 36, radius: 10, fill: C.tintSky }, [T("SenBox hiện chỉ giao hàng trong TP. Hồ Chí Minh.", { x: 12, y: 9, size: 13, color: C.inkSky })]), button("Lưu địa chỉ", "primary", { x: 776, y: 250, size: "sm" })]),
])
accountShell("C18 · Tài khoản / Hồ sơ thú cưng", "Hồ sơ thú cưng", [
  T("Hồ sơ thú cưng", { x: 412, y: 184, size: 30, weight: 800, heading: true }), button("+ Thêm thú cưng", "primary", { x: 1172, y: 188 }),
  ...[["Mochi", "Chó · Poodle · 5 kg", "Dị ứng: Gà", "brand"], ["Bơ", "Mèo · Anh lông ngắn · 4 kg", "Không dị ứng", "lilac"]].map(([n, meta, al, tone], i) => card({ name: `Pet / ${n}`, x: 412 + i * 462, y: 244, w: 446, h: 200 }, [iconCircle("🐾", tone, { x: 20, y: 20, s: 56 }), T(n, { x: 92, y: 24, size: 20, weight: 700, heading: true }), T(meta, { x: 92, y: 56, size: 14, color: C.mutedFg }), badge(al, al.startsWith("Dị") ? "sun" : "leaf", { x: 20, y: 100 }), button("Tạo hộp", "primary", { x: 20, y: 144, size: "sm", link: "C05 · Hộp thú cưng" }), button("Sửa hồ sơ", "outline", { x: 110, y: 144, size: "sm" })])),
])
accountShell("C19 · Tài khoản / Gói định kỳ", "Gói định kỳ", [
  T("Gói định kỳ", { x: 412, y: 184, size: 30, weight: 800, heading: true }),
  card({ name: "Subscription", x: 412, y: 244, w: 908, h: 260 }, [
    T("Ăn sung mặc sướng · Mochi", { x: 20, y: 20, size: 18, weight: 700, heading: true }), badge("Đang hoạt động", "leaf", { x: 760, y: 20 }),
    ...[["Chu kỳ", "2 / 3"], ["Giao tiếp theo", "15/12/2026"], ["Giá mỗi hộp", "455.000 ₫"], ["Thanh toán", "Chuyển khoản QR"]].map(([l, v], i) => F({ name: l, x: 20 + i * 220, y: 72, w: 200, h: 52 }, [T(l, { x: 0, y: 0, size: 12, color: C.mutedFg }), T(v, { x: 0, y: 20, size: 16, weight: 700 })])),
    R({ name: "Progress bg", x: 20, y: 150, w: 868, h: 8, radius: 4, fill: C.muted }), R({ name: "Progress", x: 20, y: 150, w: 578, h: 8, radius: 4, fill: C.primary }),
    T("Hết gói trả trước, bạn chủ động gia hạn thủ công.", { x: 20, y: 174, size: 13, color: C.mutedFg }),
    button("Gia hạn gói", "primary", { x: 20, y: 204, size: "sm" }), button("Xem sản phẩm trong hộp", "outline", { x: 128, y: 204, size: "sm" }),
  ]),
])

// C20 · Notifications popover
screen("C20 · Thông báo", 520, [
  card({ name: "Popover", x: 0, y: 0, w: 384, h: 520, shadow: "lg" }, [
    T("Thông báo", { x: 16, y: 18, size: 16, weight: 700, heading: true }), T("✓✓ Đánh dấu tất cả đã đọc", { x: 200, y: 21, w: 168, align: "RIGHT", size: 12, weight: 500, color: C.primary }),
    F({ name: "Tabs", x: 16, y: 56, w: 352, h: 36, radius: 8, fill: C.muted }, [F({ name: "Tab on", x: 4, y: 4, w: 172, h: 28, radius: 6, fill: C.card, shadow: "sm" }, [T("Chưa đọc", { x: 46, y: 6, size: 12, weight: 600 }), badge("1", "brand", { x: 108, y: 4 })]), T("Đã đọc  2", { x: 176, y: 10, w: 172, align: "CENTER", size: 12, color: C.mutedFg })]),
    R({ name: "Line", x: 0, y: 104, w: 384, h: 1, fill: C.border }),
    ...[["Lịch chăm sóc đã được tiếp nhận", "Tắm và sấy chó · Mochi", "T3, 09/12 · 10:00", "accepted", false], ["Đơn SB-1204 đang được giao", "GHN · GHN8823451VN", "06/12 · 14:20", null, true], ["Thanh toán thành công", "TX-386245467 · 680.000 ₫", "06/12 · 10:02", null, true]].map(([title, det, when, st, read], i) => {
      const s = st && BOOKING_STATUS.find((x) => x[0] === st)
      return F({ name: `Notification / ${title}`, x: 0, y: 105 + i * 104, w: 384, h: 104, fill: read ? undefined : C.blush }, [
        iconCircle(st ? "✂" : "🔔", st ? "lilac" : "sky", { x: 16, y: 14, s: 36 }),
        T(title, { x: 64, y: 12, w: 270, size: 14, weight: read ? 500 : 600 }), T(det, { x: 64, y: 34, w: 270, size: 12, color: C.mutedFg }),
        T(`📅 ${when}`, { x: 64, y: 58, size: 12, color: C.mutedFg }), s ? badge(s[1], s[2], { x: 190, y: 54 }) : null,
        read ? null : E({ name: "Unread dot", x: 356, y: 18, w: 8, h: 8, fill: C.primary }),
        R({ name: "Line", x: 0, y: 103, w: 384, h: 1, fill: C.border }),
      ])
    }),
  ]),
], { w: 384, fill: C.bg })

// C21–C22 · Auth
const authScreen = (name, title, fields, cta, alt) => screen(name, 900, [
  card({ name: "Auth card", x: 520, y: 120, w: 400, h: 120 + fields.length * 76 + 170 }, [
    logo({ x: 32, y: 32, link: "C01 · Trang chủ" }),
    T(title, { x: 32, y: 92, size: 24, weight: 800, heading: true }),
    ...fields.map((f, i) => input(f[0], f[1], { x: 32, y: 140 + i * 76, w: 336 })),
    checkbox("Tôi đồng ý với Điều khoản và Chính sách bảo mật", true, { x: 32, y: 150 + fields.length * 76, w: 336 }),
    button(cta, "primary", { x: 32, y: 190 + fields.length * 76, w: 336, size: "lg", link: "C16 · Tài khoản / Tổng quan" }),
    T(alt, { x: 32, y: 254 + fields.length * 76, w: 336, align: "CENTER", size: 13, color: C.primary }),
  ]),
], { fill: C.bg })
authScreen("C21 · Đăng nhập", "Đăng nhập", [["Email", "kha@example.com"], ["Mật khẩu", "••••••••"]], "Đăng nhập", "Chưa có tài khoản? Đăng ký")
authScreen("C22 · Đăng ký", "Tạo tài khoản", [["Họ tên", "Huỳnh Kha"], ["Email", "kha@example.com"], ["Mật khẩu", "••••••••"]], "Đăng ký", "Đã có tài khoản? Đăng nhập")

for (const s of screens) doc.add(page, s)
doc.thumbnail = (await import("node:fs")).readFileSync(`${assets}/thumb-customer.png`)
console.log(doc.finish(out, "SenBox · Customer"))
