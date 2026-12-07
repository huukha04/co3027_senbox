import fs from "node:fs"
import { FigDoc } from "./fig.mjs"
import {
  BOOKING_STATUS, C, E, F, I, ORDER_STATUS, PAYMENT_STATUS, R, S, STOCK_STATUS, T, TONES, W,
  adminHeader, adminSidebar, badge, bold, button, card, checkbox, iconCircle, input, logo, mono, pageHeading, pagination, statCard, table, toolbar,
} from "./kit.mjs"
import { designSystem } from "./ds.mjs"

const [template, out] = process.argv.slice(2)
const doc = new FigDoc(template)

const st = (list, code) => { const s = list.find((x) => x[0] === code); return badge(s[1], s[2]) }
const sortLegend = T("Bấm tiêu đề cột có ↕ để sắp xếp tăng/giảm. Cột đang sắp xếp tô màu cam.", { size: 12, color: C.mutedFg })

// ---------- 00 · Design system ----------
const dsPage = doc.page("00 · Design System")
const sidebarSym = (active) => ({ ...adminSidebar(active, 1000), kind: "SYMBOL", name: `Admin / Sidebar / ${active}` })
designSystem(doc, dsPage, {
  title: "SenBox Admin · Design System",
  extraSymbols: [
    { ...adminHeader("", ""), kind: "SYMBOL", name: "Admin / Header", x: 0, y: 0 },
    F({ name: "Sidebars", w: 6 * 260, h: 1000 }, ["Dashboard", "Đơn hàng", "Giao dịch", "Vận đơn", "Sản phẩm", "Tồn kho"].map((a, i) => ({ ...sidebarSym(a), x: i * 260, y: 0 }))),
    F({ name: "Sidebars 2", w: 8 * 260, h: 1000 }, ["Quản lý Box", "Danh mục", "Lịch hẹn", "Dịch vụ", "Chi nhánh", "Mở lịch", "Nhân sự"].map((a, i) => ({ ...sidebarSym(a), x: i * 260, y: 0 }))),
  ],
})

// ---------- 01 · Admin prototype ----------
const page = doc.page("01 · Admin Prototype")
const screens = []; let n = 0
function screen(name, active, crumb, h, children, opts = {}) {
  const x = (n % 5) * 1640; const y = Math.floor(n / 5) * 2000; n++
  screens.push(F({ name, screen: true, flow: opts.flow, x, y, w: W, h, fill: "#FBF7F4", clip: true }, [
    I(`Admin / Sidebar / ${active}`, { x: 0, y: 0, h }),
    I("Admin / Header", { x: 240, y: 0 }),
    T(crumb, { x: 272, y: 22, size: 13, color: C.mutedFg }),
    ...children,
  ]))
}

// A00 · Login
screens.push(F({ name: "A00 · Đăng nhập quản trị", screen: true, flow: "Quản trị", x: 0, y: -1100, w: W, h: 900, fill: C.ink, clip: true }, [
  card({ name: "Login", x: 520, y: 180, w: 400, h: 460, shadow: "lg" }, [
    logo({ x: 32, y: 32 }), T("Đăng nhập quản trị", { x: 32, y: 92, size: 24, weight: 800, heading: true }), T("Dành cho nhân sự SenBox.", { x: 32, y: 128, size: 14, color: C.mutedFg }),
    input("Tên đăng nhập", "root", { x: 32, y: 170, w: 336 }), input("Mật khẩu", "••••••••", { x: 32, y: 246, w: 336 }),
    button("Đăng nhập", "primary", { x: 32, y: 340, w: 336, size: "lg", link: "A01 · Dashboard" }),
  ]),
]))

// A01 · Dashboard
const alertRow = (y, text, tone, cta, link) => F({ name: `Alert / ${text.slice(0, 30)}`, x: 16, y, w: 392, h: 48, radius: 10, stroke: C.border, link }, [
  T("⚠", { x: 12, y: 14, size: 14, color: TONES[tone][1] }), T(text, { x: 36, y: 14, w: 320, size: 13, weight: 500 }), T(cta, { x: 366, y: 14, size: 13, color: C.mutedFg }),
])
screen("A01 · Dashboard", "Dashboard", "Admin / Dashboard", 1700, [
  pageHeading("Dashboard", "Ảnh chụp nhanh doanh thu và vận hành hôm nay.", [button("Làm mới", "outline", { size: "sm" })]),
  statCard("Doanh thu hôm nay", "4.250.000 ₫", "Thanh toán thành công: 12", "brand", { x: 272, y: 184, icon: "₫" }),
  statCard("Đơn sản phẩm hôm nay", "18", "Đơn tạo trong ngày", "sky", { x: 560, y: 184, icon: "🛍" }),
  statCard("Thanh toán đang chờ", "3", "Cần xác nhận", "sun", { x: 848, y: 184, icon: "⏱" }),
  statCard("Gói Box đang hoạt động", "42", "Khách định kỳ", "lilac", { x: 1136, y: 184, icon: "📦" }),
  card({ name: "Revenue trend", x: 272, y: 328, w: 696, h: 340 }, [
    T("Xu hướng doanh thu", { x: 20, y: 20, size: 16, weight: 700 }),
    F({ name: "Period", x: 440, y: 16, w: 236, h: 32, radius: 8, fill: C.muted }, [F({ name: "7d", x: 3, y: 3, w: 76, h: 26, radius: 6, fill: C.card }, [T("7 ngày", { x: 0, y: 5, w: 76, align: "CENTER", size: 12, weight: 600 })]), T("1 tháng", { x: 80, y: 8, w: 76, align: "CENTER", size: 12, color: C.mutedFg }), T("3 tháng", { x: 158, y: 8, w: 76, align: "CENTER", size: 12, color: C.mutedFg })]),
    ...[0, 1, 2, 3].map((i) => R({ name: "Grid", x: 60, y: 80 + i * 56, w: 616, h: 1, fill: C.border })),
    ...[120, 180, 90, 210, 160, 240, 200].map((v, i) => R({ name: `Bar day ${i + 1}`, x: 80 + i * 86, y: 248 - v * 0.7, w: 44, h: v * 0.7, radius: 6, fill: i === 6 ? C.brand : "#FDC9B8" })),
    ...["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d, i) => T(d, { x: 80 + i * 86, y: 262, w: 44, align: "CENTER", size: 11, color: C.mutedFg })),
    T("Tổng kỳ: 21.400.000 ₫", { x: 20, y: 300, size: 13, weight: 600 }),
  ]),
  card({ name: "Attention needed", x: 984, y: 328, w: 424, h: 340 }, [
    T("Cần xử lý", { x: 16, y: 18, size: 16, weight: 700 }),
    F({ name: "Schedule gap", x: 16, y: 52, w: 392, h: 112, radius: 10, fill: C.blush, stroke: "#FDB8A0" }, [
      T("📅", { x: 12, y: 12, size: 14 }), T("Bạn chưa mở lịch hẹn cho 3 ngày ở chi nhánh SenBox Quận 8", { x: 36, y: 12, w: 360, size: 13, weight: 600 }),
      T("Mở các khung 08:00–16:00 cho mọi dịch vụ đang hoạt động.", { x: 36, y: 48, w: 360, size: 11, color: C.mutedFg }),
      button("Mở 7 thg 12", "outline", { x: 36, y: 72, size: "sm", w: 96 }), button("Mở 8 thg 12", "outline", { x: 138, y: 72, size: "sm", w: 96 }), button("Mở tất cả", "primary", { x: 240, y: 72, size: "sm", w: 86, link: "A13 · Mở lịch" }),
    ]),
    alertRow(176, "Bạn có 4 đơn cần giao trong hôm nay", "sky", "↗", "A05 · Vận đơn"),
    alertRow(230, "Đơn giao quá hạn · 1", "danger", "↗", "A05 · Vận đơn"),
    alertRow(284, "Tồn kho thấp hoặc hết · 6", "sun", "↗", "A07 · Tồn kho"),
  ]),
  card({ name: "Revenue by category", x: 272, y: 692, w: 1136, h: 400 }, [
    T("Doanh thu theo loại", { x: 20, y: 20, size: 16, weight: 700 }), T("Tổng kỳ: 1.425.400 ₫", { x: 20, y: 48, size: 14, color: C.mutedFg }),
    input("Từ ngày", "03/12/2026", { x: 744, y: 16, w: 176 }), input("Đến ngày", "07/12/2026", { x: 936, y: 16, w: 176 }),
    R({ name: "Axis", x: 60, y: 330, w: 1032, h: 1, fill: C.border }),
    ...[["Box định kỳ", 635400, C.inkLilac, "45%"], ["Sản phẩm bán lẻ", 490000, C.inkSky, "34%"], ["Dịch vụ Grooming", 300000, C.inkLeaf, "21%"]].map(([l, v, color, pct], i) => {
      const h = Math.round((v / 635400) * 180)
      return F({ name: `Bar / ${l}`, x: 120 + i * 330, y: 100, w: 260, h: 290 }, [
        T(`${v.toLocaleString("vi-VN")} ₫`, { x: 0, y: 200 - h - 44, w: 260, align: "CENTER", size: 15, weight: 700 }), T(pct, { x: 0, y: 200 - h - 22, w: 260, align: "CENTER", size: 12, color: C.mutedFg }),
        R({ name: "Bar", x: 74, y: 230 - h, w: 112, h, radius: 8, fill: color }),
        E({ name: "Dot", x: 70, y: 252, w: 10, h: 10, fill: color }), T(l, { x: 86, y: 248, size: 13, weight: 500 }),
      ])
    }),
  ]),
  card({ name: "Recent transactions", x: 272, y: 1116, w: 1136, h: 300 }, [
    T("Giao dịch gần đây", { x: 20, y: 20, size: 16, weight: 700 }), T("Xem tất cả →", { x: 1024, y: 22, size: 13, weight: 600, color: C.primary, link: "A04 · Giao dịch" }),
    ...[["TX-386245467", "Huỳnh Kha", "680.000 ₫", "PAID"], ["TX-386245310", "Ngọc Anh", "145.000 ₫", "PENDING"], ["TX-386244902", "Minh Tú", "385.000 ₫", "FAILED"]].map(([c, who, amt, s], i) => F({ name: c, x: 20, y: 60 + i * 72, w: 1096, h: 60, radius: 10, stroke: C.border }, [T(c, { x: 16, y: 20, size: 14, weight: 600, family: "JetBrains Mono" }), T(who, { x: 240, y: 20, size: 14 }), T(amt, { x: 640, y: 20, size: 14, weight: 700 }), { ...st(PAYMENT_STATUS, s), x: 960, y: 18 }])),
  ]),
], { flow: "Dashboard" })

// A02 · Orders
const orderRows = [
  ["SB-1204", "Huỳnh Kha", "Sản phẩm lẻ", "SHIPPING", "530.000 ₫", "06/12 10:02"], ["SB-1203", "Ngọc Anh", "Box trả trước", "PACKING", "455.000 ₫", "06/12 09:41"],
  ["SB-1202", "Minh Tú", "Đơn tổng hợp", "CONFIRMED", "830.000 ₫", "06/12 09:12"], ["SB-1201", "Thu Hà", "Sản phẩm lẻ", "PENDING_PAYMENT", "145.000 ₫", "05/12 21:30"],
  ["SB-1200", "Quốc Bảo", "Sản phẩm lẻ", "DELIVERED", "385.000 ₫", "05/12 18:05"], ["SB-1199", "Lan Chi", "Sản phẩm lẻ", "DELIVERY_FAILED", "210.000 ₫", "05/12 15:44"],
  ["SB-1198", "Hoàng Nam", "Box trả trước", "CANCELLED", "455.000 ₫", "05/12 11:20"], ["SB-1197", "Mai Phương", "Sản phẩm lẻ", "PAYMENT_FAILED", "65.000 ₫", "05/12 08:02"],
]
screen("A02 · Đơn hàng", "Đơn hàng", "Admin / Giao dịch / Đơn hàng", 1100, [
  pageHeading("Đơn hàng", "Theo dõi đơn sản phẩm, Box và grooming.", [button("Xuất CSV", "outline", { size: "sm" })]),
  toolbar([input("", "", { placeholder: "Tìm mã đơn, khách hàng…", w: 360 }), input("", "Loại: Tất cả", { w: 200, select: true }), input("", "Trạng thái: Tất cả", { w: 220, select: true })], { y: 180 }),
  table([["Mã đơn", 150, true], ["Khách hàng", 210, true], ["Loại", 170, true], ["Trạng thái", 200, true], ["Tổng tiền", 170, true, "RIGHT"], ["Ngày tạo", 236, true]],
    orderRows.map(([code, who, type, s, amt, d]) => [{ ...mono(code), link: "A03 · Chi tiết đơn hàng" }, who, type, st(ORDER_STATUS, s), T(amt, { size: 14, weight: 600, w: 138, align: "RIGHT" }), d]),
    { x: 272, y: 236, sortedCol: 5, sortDir: "desc" }),
  { ...sortLegend, x: 272, y: 744 },
  pagination({ y: 780 }),
], { flow: "Đơn hàng" })

// A03 · Order detail
screen("A03 · Chi tiết đơn hàng", "Đơn hàng", "Admin / Đơn hàng / SB-1204", 1100, [
  pageHeading("SB-1204", "Tạo lúc 06/12/2026 10:02 · Chuyển khoản QR", [button("← Danh sách", "outline", { size: "sm", link: "A02 · Đơn hàng" }), button("Cập nhật vận đơn", "primary", { size: "sm", link: "A05 · Vận đơn" })]),
  { ...badge("Đang giao", "sky"), x: 410, y: 100 }, { ...badge("Đã thanh toán", "leaf"), x: 500, y: 100 },
  card({ name: "Items", x: 272, y: 184, w: 740, h: 320 }, [T("Sản phẩm", { x: 20, y: 18, size: 16, weight: 700 }),
    ...[["Hạt Royal Canin Mini Adult 2kg", "1", "385.000 ₫"], ["Cát đậu nành Cature 6L", "1", "145.000 ₫"]].map(([nm, q, p], i) => F({ name: nm, x: 20, y: 56 + i * 72, w: 700, h: 60, radius: 10, stroke: C.border }, [R({ name: "Thumb", x: 8, y: 8, w: 44, h: 44, radius: 8, fill: C.muted }), T(nm, { x: 64, y: 20, size: 14, weight: 600 }), T(`× ${q}`, { x: 480, y: 20, size: 14, color: C.mutedFg }), T(p, { x: 560, y: 20, w: 120, align: "RIGHT", size: 14, weight: 700 })])),
    R({ name: "Divider", x: 20, y: 214, w: 700, h: 1, fill: C.border }), T("Phí vận chuyển", { x: 20, y: 228, size: 14, color: C.mutedFg }), T("Miễn phí", { x: 600, y: 228, w: 120, align: "RIGHT", size: 14, color: C.inkLeaf }),
    T("Tổng cộng", { x: 20, y: 262, size: 16, weight: 700 }), T("530.000 ₫", { x: 560, y: 258, w: 160, align: "RIGHT", size: 20, weight: 800, color: C.primary })]),
  card({ name: "Customer", x: 1028, y: 184, w: 380, h: 220 }, [T("Khách hàng", { x: 20, y: 18, size: 16, weight: 700 }), T("Huỳnh Kha", { x: 20, y: 54, size: 14, weight: 600 }), T("kha@example.com · +84 362 483 541", { x: 20, y: 78, w: 340, size: 13, color: C.mutedFg }), T("12 Tạ Quang Bửu, Phường Chánh Hưng, Thành phố Hồ Chí Minh", { x: 20, y: 110, w: 340, size: 13 })]),
  card({ name: "Timeline", x: 1028, y: 420, w: 380, h: 260 }, [T("Lịch sử trạng thái", { x: 20, y: 18, size: 16, weight: 700 }), ...[["Đang giao", "06/12 14:20", "sky"], ["Đang đóng gói", "06/12 11:05", "lilac"], ["Đã xác nhận", "06/12 10:02", "brand"]].map(([l, d, tone], i) => F({ name: l, x: 20, y: 56 + i * 60, w: 340, h: 48 }, [E({ name: "Dot", x: 0, y: 4, w: 12, h: 12, fill: TONES[tone][1] }), i < 2 ? R({ name: "Line", x: 5, y: 20, w: 2, h: 44, fill: C.border }) : null, T(l, { x: 24, y: 0, size: 14, weight: 600 }), T(d, { x: 24, y: 22, size: 12, color: C.mutedFg })]))]),
])

// A04 · Transactions
screen("A04 · Giao dịch", "Giao dịch", "Admin / Giao dịch", 1000, [
  pageHeading("Giao dịch", "Thanh toán PayOS và COD."),
  toolbar([input("", "", { placeholder: "Tìm mã giao dịch…", w: 360 }), input("", "Trạng thái: Tất cả", { w: 220, select: true }), input("", "Phương thức: Tất cả", { w: 220, select: true })], { y: 180 }),
  table([["Mã giao dịch", 200, true], ["Khách hàng", 220, true], ["Phương thức", 170, false], ["Trạng thái", 190, true], ["Số tiền", 160, true, "RIGHT"], ["Thời gian", 196, true]],
    [["TX-386245467", "Huỳnh Kha", "PayOS", "PAID", "680.000 ₫", "06/12 10:02"], ["TX-386245310", "Ngọc Anh", "PayOS", "PENDING", "145.000 ₫", "06/12 09:50"], ["TX-386244902", "Minh Tú", "COD", "PAID", "385.000 ₫", "05/12 18:05"], ["TX-386244711", "Thu Hà", "PayOS", "FAILED", "65.000 ₫", "05/12 08:02"], ["TX-386244530", "Quốc Bảo", "PayOS", "PAID", "455.000 ₫", "04/12 20:11"]]
      .map(([c, who, m, s, a, d]) => [{ ...mono(c), link: "A03 · Chi tiết đơn hàng" }, who, m, st(PAYMENT_STATUS, s), T(a, { size: 14, weight: 600, w: 128, align: "RIGHT" }), d]),
    { x: 272, y: 236, sortedCol: 4, sortDir: "desc" }),
  { ...sortLegend, x: 272, y: 580 }, pagination({ y: 616 }),
])

// A05 · Deliveries
screen("A05 · Vận đơn", "Vận đơn", "Admin / Giao hàng / Vận đơn", 1100, [
  pageHeading("Vận đơn", "Cập nhật đơn vị vận chuyển, mã vận đơn và trạng thái giao."),
  ...[["Đang xử lý", "12", "lilac"], ["Cần giao hôm nay", "4", "sky"], ["Quá hạn", "1", "danger"], ["Giao thất bại", "2", "sun"]].map(([l, v, tone], i) => statCard(l, v, "đơn", tone, { x: 272 + i * 288, y: 180, icon: "🚚" })),
  table([["Mã đơn", 150, true], ["Người nhận", 200, true], ["Hạn giao", 150, true], ["Vận chuyển", 220, false], ["Trạng thái", 200, true], ["", 216, false]],
    [["SB-1204", "Huỳnh Kha", "Hôm nay", "GHN · GHN8823451VN", "SHIPPING"], ["SB-1203", "Ngọc Anh", "Hôm nay", "—", "PACKING"], ["SB-1202", "Minh Tú", "08/12", "—", "CONFIRMED"], ["SB-1199", "Lan Chi", "Quá hạn", "GHTK · S2231", "DELIVERY_FAILED"], ["SB-1200", "Quốc Bảo", "05/12", "GHN · GHN8823011VN", "DELIVERED"]]
      .map(([c, who, due, carrier, s]) => [mono(c), who, T(due, { size: 14, weight: due === "Quá hạn" ? 700 : 400, color: due === "Quá hạn" ? C.destructive : due === "Hôm nay" ? C.inkSky : C.fg }), carrier, st(ORDER_STATUS, s), button("Cập nhật", "outline", { size: "sm" })]),
    { x: 272, y: 324, sortedCol: 2, sortDir: "asc" }),
  card({ name: "Update drawer", x: 1000, y: 690, w: 408, h: 340, shadow: "lg" }, [T("Cập nhật SB-1203", { x: 20, y: 18, size: 16, weight: 700 }), input("Trạng thái", "Đang giao", { x: 20, y: 54, w: 368, select: true }), input("Đơn vị vận chuyển", "GHN", { x: 20, y: 130, w: 368, select: true }), input("Mã vận đơn", "GHN88235", { x: 20, y: 206, w: 368 }), button("Lưu & gửi email khách", "primary", { x: 20, y: 284, w: 368 })]),
])

// A06 · Products
screen("A06 · Sản phẩm", "Sản phẩm", "Admin / Sản phẩm & Box / Sản phẩm", 1000, [
  pageHeading("Sản phẩm", "Danh mục sản phẩm bán lẻ và dùng trong Box.", [button("+ Thêm sản phẩm", "primary", { size: "sm" })]),
  toolbar([input("", "", { placeholder: "Tìm sản phẩm…", w: 360 }), input("", "Danh mục: Tất cả", { w: 220, select: true }), input("", "Trạng thái: Đang bán", { w: 220, select: true })], { y: 180 }),
  table([["Sản phẩm", 360, true], ["Danh mục", 190, true], ["Loài", 110, true], ["Giá", 150, true, "RIGHT"], ["Tồn", 110, true, "RIGHT"], ["Trạng thái", 216, true]],
    [["Hạt Royal Canin Mini Adult 2kg", "Hạt cho chó", "Chó", "385.000 ₫", "87", ["Đang bán", "leaf"]], ["Cát đậu nành Cature 6L", "Cát mèo", "Mèo", "145.000 ₫", "4", ["Đang bán", "leaf"]], ["Pate Ciao vị cá ngừ", "Pate / thức ăn ướt", "Mèo", "25.000 ₫", "0", ["Đang bán", "leaf"]], ["Bát ăn inox chống trượt", "Bình nước, Bát ăn", "Tất cả", "89.000 ₫", "32", ["Nháp", "neutral"]]]
      .map(([nm, cat, sp, p, stock, s]) => [F({ name: nm, w: 320, h: 40 }, [R({ name: "Thumb", x: 0, y: 0, w: 40, h: 40, radius: 8, fill: C.muted }), T(nm, { x: 52, y: 10, w: 268, size: 14, weight: 600 })]), cat, sp, T(p, { size: 14, w: 118, align: "RIGHT" }), T(stock, { size: 14, w: 78, align: "RIGHT", weight: 600, color: stock === "0" ? C.destructive : Number(stock) < 10 ? C.inkSun : C.fg }), badge(s[0], s[1])]),
    { x: 272, y: 236, sortedCol: 0, sortDir: "asc", rowH: 64 }),
  pagination({ y: 560 }),
])

// A07 · Inventory
screen("A07 · Tồn kho", "Tồn kho", "Admin / Sản phẩm & Box / Tồn kho", 1000, [
  pageHeading("Tồn kho", "Theo dõi số lượng và điều chỉnh nhập/xuất."),
  ...[["Tổng sản phẩm", "128", "sky"], ["Sắp hết", "4", "sun"], ["Hết hàng", "2", "danger"], ["Giá trị tồn", "84,2 tr ₫", "leaf"]].map(([l, v, tone], i) => statCard(l, v, "", tone, { x: 272 + i * 288, y: 180, icon: "▦" })),
  table([["Sản phẩm", 380, true], ["SKU", 170, false], ["Tồn", 130, true, "RIGHT"], ["Ngưỡng", 130, false, "RIGHT"], ["Tình trạng", 160, true], ["", 166, false]],
    [["Pate Ciao vị cá ngừ", "CIAO-TUNA", "0", "10", "out"], ["Cát đậu nành Cature 6L", "CAT-6L", "4", "10", "low"], ["Sữa tắm Bio-Groom", "BIO-355", "7", "10", "low"], ["Hạt Royal Canin Mini Adult 2kg", "RC-MINI-2", "87", "10", "in"]]
      .map(([nm, sku, q, th, s]) => [T(nm, { size: 14, weight: 600, w: 340 }), mono(sku), T(q, { size: 14, weight: 700, w: 98, align: "RIGHT" }), T(th, { size: 14, w: 98, align: "RIGHT", color: C.mutedFg }), st(STOCK_STATUS, s), button("Điều chỉnh", "outline", { size: "sm" })]),
    { x: 272, y: 324, sortedCol: 2, sortDir: "asc" }),
])

// A08 · Box management (redesigned)
screen("A08 · Quản lý Box", "Quản lý Box", "Admin / Sản phẩm & Box / Quản lý Box", 1150, [
  pageHeading("Quản lý Box", "Phong cách hộp và các nhóm sản phẩm trong từng hộp.", [button("+ Phong cách mới", "primary", { size: "sm" })]),
  card({ name: "Box styles", x: 272, y: 184, w: 340, h: 560 }, [
    T("Phong cách hộp", { x: 20, y: 18, size: 16, weight: 700 }), input("", "", { x: 20, y: 52, w: 300, placeholder: "Tìm phong cách…" }),
    ...[["Ăn sung mặc sướng", "Chó · 4 nhóm", "🍖", "brand", true, ["Đang bán", "leaf"]], ["Thắt lưng buộc bụng", "Tất cả · 2 nhóm", "🦴", "sun", false, ["Đang bán", "leaf"]], ["Lá ngọc cành vàng", "Mèo · 3 nhóm", "👑", "lilac", false, ["Đang bán", "leaf"]], ["Tùy chỉnh theo sở thích", "Tất cả · tự chọn", "✨", "sky", false, ["Nháp", "neutral"]]]
      .map(([nm, meta, g, tone, on, s], i) => F({ name: `Style / ${nm}`, x: 12, y: 108 + i * 92, w: 316, h: 82, radius: 12, fill: on ? C.blush : undefined, stroke: on ? C.brand : undefined }, [iconCircle(g, tone, { x: 12, y: 20 }), T(nm, { x: 64, y: 16, w: 240, size: 14, weight: 700, color: on ? C.primary : C.fg }), T(meta, { x: 64, y: 38, size: 12, color: C.mutedFg }), { ...badge(s[0], s[1]), x: 64, y: 54, h: 22 }])),
  ]),
  card({ name: "Style editor", x: 628, y: 184, w: 780, h: 860 }, [
    F({ name: "Head", x: 0, y: 0, w: 780, h: 88, fill: C.blush }, [iconCircle("🍖", "brand", { x: 20, y: 22, s: 44 }), T("Ăn sung mặc sướng", { x: 76, y: 20, size: 20, weight: 800, heading: true }), T("Hộp cân bằng các nhu yếu phẩm hằng tháng cho thú cưng.", { x: 76, y: 52, size: 13, color: C.mutedFg }), { ...badge("Đang bán", "leaf"), x: 680, y: 32 }]),
    input("Tên phong cách", "Ăn sung mặc sướng", { x: 20, y: 108, w: 360 }), input("Loài áp dụng", "Chó", { x: 400, y: 108, w: 360, select: true }),
    input("Mô tả", "Hộp cân bằng các nhu yếu phẩm hằng tháng.", { x: 20, y: 184, w: 740 }),
    T("Nhóm sản phẩm trong hộp", { x: 20, y: 268, size: 16, weight: 700 }), button("+ Thêm nhóm", "outline", { x: 660, y: 262, size: "sm" }),
    ...[["Hạt khô", "Hạt cho chó, Hạt cho mèo", true, "brand"], ["Pate / thức ăn ướt", "Pate / thức ăn ướt", true, "sun"], ["Tã lót & vệ sinh", "Miếng lót, Cát mèo", false, "sky"], ["Đồ chơi & bánh thưởng", "Đồ chơi, Bánh thưởng", false, "lilac"]]
      .map(([nm, cats, req, tone], i) => F({ name: `Group / ${nm}`, x: 20, y: 306 + i * 112, w: 740, h: 100, radius: 12, stroke: C.border, fill: C.card }, [
        R({ name: "Accent", x: 0, y: 0, w: 4, h: 100, fill: TONES[tone][1] }),
        T("⋮⋮", { x: 16, y: 38, size: 14, color: C.mutedFg }),
        T(nm, { x: 44, y: 16, size: 15, weight: 700 }), { ...badge(req ? "Thiết yếu" : "Tùy chọn", req ? "brand" : "neutral"), x: 44 + nm.length * 9 + 16, y: 14 },
        T("Danh mục:", { x: 44, y: 50, size: 12, color: C.mutedFg }), ...cats.split(", ").map((c, j) => ({ ...badge(c, tone), x: 112 + j * 150, y: 46 })),
        T("Số lượng: 1", { x: 560, y: 18, size: 12, color: C.mutedFg }), button("Sửa", "ghost", { x: 640, y: 10, size: "sm" }), button("Xóa", "ghost", { x: 690, y: 10, size: "sm" }),
      ])),
    button("Lưu thay đổi", "primary", { x: 620, y: 780, w: 140 }), button("Hủy", "outline", { x: 520, y: 780, w: 88 }),
  ]),
])

// A09 · Categories
screen("A09 · Danh mục", "Danh mục", "Admin / Sản phẩm & Box / Danh mục", 900, [
  pageHeading("Danh mục", "Nhóm danh mục sản phẩm theo loài.", [button("+ Thêm danh mục", "primary", { size: "sm" })]),
  table([["Tên danh mục", 360, true], ["Loài", 160, true], ["Sản phẩm", 160, true, "RIGHT"], ["Thứ tự", 160, true, "RIGHT"], ["", 296, false]],
    [["Hạt cho chó", "Chó", "18", "1"], ["Hạt cho mèo", "Mèo", "15", "2"], ["Pate / thức ăn ướt", "Mèo", "22", "3"], ["Cát mèo", "Mèo", "9", "4"], ["Đồ chơi cho chó", "Chó", "12", "5"]]
      .map(([nm, sp, c, o]) => [T(nm, { size: 14, weight: 600, w: 320 }), badge(sp, sp === "Chó" ? "brand" : "lilac"), T(c, { size: 14, w: 128, align: "RIGHT" }), T(o, { size: 14, w: 128, align: "RIGHT", color: C.mutedFg }), F({ name: "Actions", w: 200, h: 32 }, [button("Sửa", "outline", { x: 0, y: 0, size: "sm" }), button("Xóa", "ghost", { x: 64, y: 0, size: "sm" })])]),
    { x: 272, y: 184, sortedCol: 3, sortDir: "asc" }),
])

// A10 · Grooming bookings
screen("A10 · Lịch hẹn grooming", "Lịch hẹn", "Admin / Grooming / Lịch hẹn", 1000, [
  pageHeading("Lịch hẹn grooming", "Xác nhận, hoàn thành hoặc hủy lịch hẹn của khách."),
  toolbar([input("", "", { placeholder: "Tìm khách, thú cưng…", w: 320 }), input("", "Chi nhánh: Tất cả", { w: 220, select: true }), input("", "Trạng thái: Tất cả", { w: 220, select: true })], { y: 180 }),
  table([["Khách hàng", 200, true], ["Thú cưng", 140, true], ["Dịch vụ", 200, true], ["Chi nhánh", 170, true], ["Thời gian", 160, true], ["Trạng thái", 140, true], ["", 126, false]],
    [["Huỳnh Kha", "Mochi", "Tắm và sấy chó", "SenBox Quận 8", "09/12 · 10:00", "pending"], ["Ngọc Anh", "Bơ", "Tắm và sấy mèo", "SenBox Quận 3", "09/12 · 14:00", "accepted"], ["Minh Tú", "Lu", "Cắt tỉa lông chó", "SenBox Thủ Đức", "07/12 · 08:00", "completed"], ["Thu Hà", "Na", "Cắt móng", "SenBox Quận 8", "06/12 · 16:00", "cancelled"]]
      .map(([who, pet, sv, br, t, s]) => [T(who, { size: 14, weight: 600, w: 168 }), pet, sv, br, t, st(BOOKING_STATUS, s), s === "pending" ? button("Xác nhận", "primary", { size: "sm" }) : button("Chi tiết", "ghost", { size: "sm" })]),
    { x: 272, y: 236, sortedCol: 4, sortDir: "asc" }),
  { ...sortLegend, x: 272, y: 520 },
])

// A11 · Services
screen("A11 · Dịch vụ grooming", "Dịch vụ", "Admin / Grooming / Dịch vụ", 900, [
  pageHeading("Dịch vụ grooming", "Giá cố định (VND), ảnh minh họa có ghi nguồn.", [button("+ Thêm dịch vụ", "primary", { size: "sm" })]),
  ...[["Tắm và sấy chó", "150.000 ₫", true], ["Tắm và sấy mèo", "180.000 ₫", true], ["Cắt tỉa lông chó", "350.000 ₫", true], ["Cắt móng thú cưng", "60.000 ₫", true], ["Vệ sinh tai và mắt", "70.000 ₫", true], ["Spa thư giãn", "250.000 ₫", false]].map(([nm, p, on], i) => card({ name: `Service / ${nm}`, x: 272 + (i % 3) * 380, y: 184 + Math.floor(i / 3) * 260, w: 364, h: 240 }, [
    R({ name: "Image", x: 0, y: 0, w: 364, h: 120, fill: [C.tintSky, C.tintLilac, C.tintSun, C.tintLeaf, C.blush, C.muted][i] }), T(["🛁", "🐱", "✂️", "💅", "👂", "🧖"][i], { x: 0, y: 40, w: 364, align: "CENTER", size: 30 }),
    { ...badge(on ? "Đang hoạt động" : "Nháp", on ? "leaf" : "neutral"), x: 12, y: 12 },
    T(nm, { x: 16, y: 136, size: 16, weight: 700 }), T(p, { x: 16, y: 162, size: 15, weight: 800, color: C.primary }), T(`Thứ tự: ${i + 1} · Ảnh: Unsplash`, { x: 16, y: 190, size: 12, color: C.mutedFg }),
    button("Sửa", "outline", { x: 290, y: 184, size: "sm" }),
  ])),
])

// A12 · Branches
screen("A12 · Chi nhánh", "Chi nhánh", "Admin / Grooming / Chi nhánh", 900, [
  pageHeading("Chi nhánh", "Đổi tên chi nhánh sẽ cập nhật cả các lịch hẹn đã đặt.", [button("+ Thêm chi nhánh", "primary", { size: "sm" })]),
  table([["Tên chi nhánh", 300, true], ["Địa chỉ", 420, false], ["Số điện thoại", 180, false], ["Trạng thái", 236, true]],
    [["SenBox Quận 8", "12 Tạ Quang Bửu, Phường Chánh Hưng", "028 1234 5678", ["Hoạt động", "leaf"]], ["SenBox Quận 3", "88 Võ Văn Tần, Phường Xuân Hòa", "028 2345 6789", ["Hoạt động", "leaf"]], ["SenBox Thủ Đức", "1 Võ Văn Ngân, Phường Thủ Đức", "028 3456 7890", ["Tạm đóng", "neutral"]]]
      .map(([nm, a, ph, s]) => [T(nm, { size: 14, weight: 600, w: 268 }), a, ph, badge(s[0], s[1])]),
    { x: 272, y: 184, sortedCol: 0, sortDir: "asc" }),
])

// A13 · Schedule
screen("A13 · Mở lịch", "Mở lịch", "Admin / Grooming / Mở lịch", 1100, [
  pageHeading("Mở lịch", "Cửa sổ 5 ngày từ hôm nay. Mở ngày sẽ tạo khung 08:00–16:00 cho mọi dịch vụ."),
  input("Chi nhánh", "SenBox Quận 8", { x: 272, y: 176, w: 320, select: true }),
  ...[["CN", "07/12", true], ["T2", "08/12", false], ["T3", "09/12", true], ["T4", "10/12", false], ["T5", "11/12", false]].map(([d, date, open], i) => F({ name: `Day ${date}`, x: 272 + i * 228, y: 256, w: 216, h: 104, radius: 14, fill: i === 2 ? C.blush : C.card, stroke: i === 2 ? C.brand : C.border, strokeW: i === 2 ? 2 : 1 }, [
    T(d, { x: 16, y: 14, size: 13, color: C.mutedFg }), T(date, { x: 16, y: 34, size: 22, weight: 800, heading: true }), { ...badge(open ? "Đang mở" : "Đóng", open ? "leaf" : "neutral"), x: 16, y: 70 },
  ])),
  card({ name: "Slots", x: 272, y: 384, w: 1136, h: 520 }, [
    T("Thứ 3, 09/12/2026 · SenBox Quận 8", { x: 20, y: 18, size: 16, weight: 700 }), button("Đóng ngày", "outline", { x: 1000, y: 12, size: "sm" }),
    table([["Dịch vụ", 300, false], ["08:00", 160, false], ["10:00", 160, false], ["12:00", 160, false], ["14:00", 160, false], ["16:00", 156, false]],
      ["Tắm và sấy chó", "Tắm và sấy mèo", "Cắt tỉa lông chó", "Cắt móng thú cưng", "Vệ sinh tai và mắt"].map((sv, r) => [T(sv, { size: 14, weight: 600, w: 268 }), ...[0, 1, 2, 3, 4].map((c) => {
        const locked = (r + c) % 4 === 3; const booked = (r * 3 + c) % 5 === 1
        return F({ name: "Slot", w: 128, h: 36, radius: 8, fill: locked ? C.muted : booked ? C.tintSky : C.tintLeaf }, [T(locked ? "🔒 Khóa" : booked ? "1/1 đã đặt" : "Sức chứa 1", { x: 0, y: 9, w: 128, align: "CENTER", size: 12, weight: 600, color: locked ? C.mutedFg : booked ? C.inkSky : C.inkLeaf })])
      })]),
      { x: 20, y: 60, rowH: 64 }),
  ]),
])

// A14 · Staff
screen("A14 · Nhân sự", "Nhân sự", "Admin / Quản lý / Nhân sự", 900, [
  pageHeading("Nhân sự", "Tài khoản quản trị. Mật khẩu tạm được gửi qua email.", [button("+ Thêm nhân sự", "primary", { size: "sm" })]),
  table([["Tên đăng nhập", 260, true], ["Email", 360, true], ["Vai trò", 200, true], ["Ngày tạo", 160, true], ["", 156, false]],
    [["root", "root@senbox.vn", ["Quản trị gốc", "brand"], "01/10/2026"], ["kho01", "kho01@senbox.vn", ["Nhân sự", "sky"], "15/11/2026"], ["cskh01", "cskh01@senbox.vn", ["Nhân sự", "sky"], "20/11/2026"]]
      .map(([u, e, r, d]) => [mono(u), e, badge(r[0], r[1]), d, button("Xóa", "ghost", { size: "sm" })]),
    { x: 272, y: 184, sortedCol: 3, sortDir: "desc" }),
])

for (const s of screens) doc.add(page, s)
doc.thumbnail = fs.readFileSync(new URL("./assets/thumb-admin.png", import.meta.url))
console.log(doc.finish(out, "SenBox · Admin"))
