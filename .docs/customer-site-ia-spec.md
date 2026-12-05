# SenBox Customer Site — Information Architecture, Screen Specifications & User Flows (`customer-site-ia-spec.md`)

> **Tài liệu lõi thống nhất (Single Source of Truth)** cho phân hệ **Customer Site** của nền tảng thương mại điện tử **SenBox** (B2C E-Commerce + Subscription Box định kỳ + Dịch vụ Grooming/Spa thú cưng tại Việt Nam).
>
> **Đối tượng sử dụng:** Frontend Dev, Backend Dev, UI/UX Designer (Figma), QA Engineer thuộc **3 nhóm phát triển (C1, C2, C3)**.

> **Quy tắc checkout hiện hành (ưu tiên hơn các luồng cũ bên dưới):** Sản phẩm lẻ đi theo giỏ hàng → checkout → hoàn tất; chỉ đơn lẻ hỗ trợ COD. Pet Box không vào giỏ hàng: khách chọn tần suất và số chu kỳ, thanh toán toàn bộ trực tiếp bằng PayOS; sau thanh toán, hệ thống lưu gói và các kỳ giao để khách theo dõi, admin xử lý tại trang giao hàng. Grooming chọn lịch → thanh toán trực tiếp bằng PayOS → hoàn tất; booking được tạo cùng giao dịch checkout. Cả ba loại sử dụng chung nền tảng `Order` / `OrderDetail` và bảng `Payment` riêng; một payment có thể liên kết nhiều order. Box không tự động trừ tiền và khách chủ động gia hạn khi hết chu kỳ. Admin có trang giao hàng riêng để cập nhật tiến độ và thông tin vận đơn.

---

## Mục lục

- [Phần 1: Tổng quan Kiến trúc Thông tin (Information Architecture Overview)](#phần-1-tổng-quan-kiến-trúc-thông-tin-information-architecture-overview)
  - [1.1 Bảng danh mục 13 Screens chuẩn hóa](#11-bảng-danh-muc-13-screens-chuẩn-hóa)
  - [1.2 Sơ đồ cây phân cấp điều hướng (Navigation Hierarchy & Sitemap Tree)](#12-sơ-đồ-cây-phân-cấp-điều-hướng-navigation-hierarchy--sitemap-tree)
  - [1.3 Quy tắc chung về Layout & Responsive System](#13-quy-tắc-chung-về-layout--responsive-system)
  - [1.4 Ma trận phân quyền truy cập (Guest vs. Authenticated Customer)](#14-ma-trận-phân-quyền-truy-cập-guest-vs-authenticated-customer)
- [Phần 2: Luồng nghiệp vụ tổng thể (End-to-End User Flows)](#phần-2-luồng-nghiệp-vụ-tổng-thể-end-to-end-user-flows)
  - [2.1 Flow 1 — Core Box Subscription (Cá nhân hóa & Đăng ký định kỳ)](#21-flow-1--core-box-subscription-cá-nhân-hóa--đăng-ký-định-kỳ)
  - [2.2 Flow 2 — One-time Retail Purchase (Mua sắm sản phẩm lẻ chính hãng)](#22-flow-2--one-time-retail-purchase-mua-sắm-sản-phẩm-lẻ-chính-hãng)
  - [2.3 Flow 3 — Grooming / Spa Service Booking (Đặt lịch chăm sóc thú cưng)](#23-flow-3--grooming--spa-service-booking-đặt-lịch-chăm-sóc-thú-cưng)
  - [2.4 Flow 4 — Subscription Lifecycle & Post-Purchase (Chu kỳ, nhắc trước 3 ngày & xử lý sau mua)](#24-flow-4--subscription-lifecycle--post-purchase-chu-kỳ-nhắc-trước-3-ngày--xử-lý-sau-mua)
- [Phần 3: Đặc tả chi tiết 13 Screens (Detailed Screen Specifications)](#phần-3-đặc-tả-chi-tiết-13-screens-detailed-screen-specifications)
  - [Screen 01 — Home Page](#screen-01--home-page)
  - [Screen 02 — Search & Category Listing](#screen-02--search--category-listing)
  - [Screen 03 — Product Detail Page](#screen-03--product-detail-page)
  - [Screen 04 — Pet Profile / Onboarding](#screen-04--pet-profile--onboarding)
  - [Screen 05 — Recommendation Result / Build Your Box](#screen-05--recommendation-result--build-your-box)
  - [Screen 06 — Cart + Checkout](#screen-06--cart--checkout)
  - [Screen 07 — My Subscription / Management](#screen-07--my-subscription--management)
  - [Screen 08 — Order Tracking / Delivery Status](#screen-08--order-tracking--delivery-status)
  - [Screen 09 — Grooming / Service Booking](#screen-09--grooming--service-booking)
  - [Screen 10 — My Account / Overview, Notifications & Preferences](#screen-10--my-account--overview-notifications--preferences)
  - [Screen 11 — Customer Login](#screen-11--customer-login)
  - [Screen 12 — Customer Register](#screen-12--customer-register)
  - [Screen 13 — Payment Gateway / Checkout Processing](#screen-13--payment-gateway--checkout-processing)
- [Phần 4: Quy ước dữ liệu dùng chung (Shared Data Dictionary & Enums)](#phần-4-quy-ước-dữ-liệu-dùng-chung-shared-data-dictionary--enums)

---

## Phần 1: Tổng quan Kiến trúc Thông tin (Information Architecture Overview)

### 1.1 Bảng danh mục 13 Screens chuẩn hóa

Toàn bộ route, breadcrumb và phân công phát triển giữa 3 nhóm **C1**, **C2**, **C3** phải tuân thủ tuyệt đối bảng chuẩn dưới đây:

| ID | Tên Screen | Route chuẩn | Breadcrumb chuẩn | Nhóm Dev | File Frontend (`frontend/src/pages/customer/`) |
|---|---|---|---|---|---|
| **01** | **Home Page** | `/` | `Home` | C2 (Sản phẩm lẻ) | `home.tsx` |
| **02** | **Search & Category Listing** | `/products` hoặc `/category/:slug` | `Home / Food & Treats` *(động theo category hoặc từ khóa)* | C2 (Sản phẩm lẻ) | `search-category-listing.tsx` |
| **03** | **Product Detail Page** | `/products/:slug` | `Home / Food & Treats / Dog Food / [Tên SP]` | C2 (Sản phẩm lẻ) | `product-detail.tsx` |
| **04** | **Pet Profile / Onboarding** | `/pet-profile/create` | `Home / Pet profile / Create profile` | C2 (Nhóm BOX) | `pet-profile.tsx` |
| **05** | **Recommendation Result / Build Your Box** | `/pet-profile/build-box` | `Home / Pet profile / Build your box` | C2 (Nhóm BOX) | `recommendation-result.tsx` |
| **06** | **Cart + Checkout** | `/checkout` | `Home / Cart / Checkout` | C1 (Thanh toán) | `cart-checkout.tsx` |
| **07** | **My Subscription / Management** | `/account/subscriptions` | `Home / My account / Subscriptions` | C1 / C2 | `subscription-management.tsx` |
| **08** | **Order Tracking / Delivery Status** | `/account/orders/:orderCode` | `Home / My account / Orders / SB-10281` | C1 / C2 | `order-tracking.tsx` |
| **09** | **Grooming / Service Booking** | `/grooming/book` | `Home / Grooming / Book a service` | C3 (Dịch vụ) | `grooming-booking.tsx` |
| **10** | **My Account / Overview, Notifications & Preferences** | `/account/overview` | `Home / My account / Overview` | C1 & C3 | `account-overview.tsx` |
| **11** | **Customer Login** | `/login` | `Home / Login` | C1 (Xác thực) | `auth/login.tsx` |
| **12** | **Customer Register** | `/register` | `Home / Register` | C1 (Xác thực) | `auth/register.tsx` |
| **13** | **Payment Gateway / Checkout Processing** | `/payment/:transactionId` | `Home / Payment` | C1 (Thanh toán) | `payment-processing.tsx` *(tạo mới bổ sung vào `routes/index.tsx`)* |

> **Lưu ý đồng bộ kỹ thuật với codebase hiện tại (`frontend/src/routes/index.tsx`):**
> Codebase khung ban đầu đang dùng một số path tạm (`/shop`, `/pet-profile`, `/cart`, `/grooming`, `/account`). Nhóm C1 chịu trách nhiệm cập nhật `frontend/src/routes/index.tsx` về đúng **Route chuẩn** ở bảng trên và cấu hình redirect alias (301/client-side `<Navigate replace />`) từ các path cũ sang path chuẩn để tránh gãy link nội bộ trong `CustomerHeader` và `CustomerFooter`.

---

### 1.2 Sơ đồ cây phân cấp điều hướng (Navigation Hierarchy & Sitemap Tree)

```text
SenBox Customer Site
├── [PUBLIC ROUTES — Không yêu cầu đăng nhập]
│   ├── 01 · Home Page (/)
│   ├── 02 · Search & Category Listing (/products, /category/:slug)
│   │   └── 03 · Product Detail Page (/products/:slug)
│   ├── 04 · Pet Profile / Onboarding (/pet-profile/create)          [Guest Draft supported]
│   │   └── 05 · Recommendation Result / Build Your Box (/pet-profile/build-box)
│   ├── 09 · Grooming / Service Booking (/grooming/book)               [Chọn pet sẵn có nếu đã Login; yêu cầu Login tại bước xác nhận thanh toán]
│   ├── 11 · Customer Login (/login)
│   └── 12 · Customer Register (/register)
│
├── [PROTECTED / AUTHENTICATED ROUTES — Bắt buộc JWT Customer]
│   ├── 06 · Cart + Checkout (/checkout)                               [Guest vào xem giỏ ở Mini-cart Drawer; nhấn "Checkout" -> Auth Gate -> 11/12 -> 06]
│   ├── 13 · Payment Gateway / Checkout Processing (/payment/:transactionId)
│   └── 10 · My Account / Overview, Notifications & Preferences (/account/overview)
│       ├── 07 · My Subscription / Management (/account/subscriptions)
│       └── 08 · Order Tracking / Delivery Status (/account/orders/:orderCode)
│
└── [GLOBAL OVERLAY STATES — Modal / Drawer / Popover không đổi Route]
    ├── Drawer: Mini-cart Drawer (mở từ Header Cart icon hoặc sau khi bấm "Add to Cart" ở 02/03)
    ├── Drawer: Pet Quick-Switcher Drawer (chuyển nhanh hồ sơ thú cưng trên 05, 07, 09)
    ├── Popover: Notification Center (cập nhật chu kỳ Box, đơn hàng và lịch Grooming -> link tới 07/10)
    ├── Modal: Auth Gate Modal ("Đăng nhập để lưu Box & Thanh toán" khi Guest bấm Checkout ở Drawer/05/09)
    ├── Modal: Authenticity Certificate / Batch Lookup Modal (mở từ Screen 03)
    ├── Modal: Swap Box Item Modal (mở từ Screen 05 và Screen 07)
    └── Modal: Subscription Action Confirm (Skip / Pause / Cancel reason trên Screen 07)
```

---

### 1.3 Quy tắc chung về Layout & Responsive System

1. **Tech Stack & Design System:**
   - **Frontend:** React + TypeScript + Vite + Tailwind CSS + `shadcn/ui` (`@/components/ui/*`).
   - **Màu thương hiệu (Brand Tokens):** Primary Brand `#fb4b1f` (hover `#e64018`), Dark Charcoal `#263238` (Footer, Nav active, Dark Header), Neutral Surface theo CSS variables của `src/index.css`.
   - **Container:** `max-w-7xl` (`1280px`), horizontal padding `px-4 sm:px-6`.

2. **Ba mẫu Layout chính (`frontend/src/components/layout/`):**
   - **Standard Customer Layout (`CustomerLayout` — áp dụng cho Screen 01–10):**
     - **Global Header (Sticky Top `z-40`):**
       - *Tầng 1 (Top Utility & Search Bar):* Logo `SENBOX` + tagline `"Caring, delivered."` -> Global Search Bar (`GET /products?q=...` hỗ trợ auto-suggest sản phẩm & danh mục) -> Auth/Account Cluster (Guest: nút `Login` / `Register`; Authenticated: nút `Account` popover chứa link nhanh tới `Overview`, `My Subscriptions`, `Orders`, `Notifications` với badge chưa đọc, `Logout`) -> Theme/Settings (`SettingsMenu`) -> **Cart Trigger** (hiển thị tổng số lượng item; click mở **Mini-cart Drawer**).
       - *Tầng 2 (Primary Navigation Bar `#fb4b1f` + Mega Menu):* Các mục cấp 1: `Home` (`/`), `Pet Box` (`/pet-profile/create`), `Shop` (`/products` — hover/click mở **Mega Menu** gồm các nhóm: *Food & Treats*, *Pate & Wet Food*, *Litter & Hygiene*, *Toys & Accessories*, *Health & Supplements* theo Species *Dog / Cat*), `Grooming` (`/grooming/book`), `Subscription` (`/account/subscriptions`).
     - **Breadcrumb Bar:** Hiển thị ngay dưới Header trên **Screen 02–10** (ẩn trên Screen 01 Home Page). Định dạng: `Home / Segment 1 / Segment 2` với link clickable ở các cấp cha, cấp cuối là text `aria-current="page"` (truncate trên mobile nếu dài).
     - **Main Content Area:** Flex-1, spacing `py-5 sm:py-6`.
     - **Global Footer (`CustomerFooter`):** 4 cột trên desktop (`lg:grid-cols-4`): Thương hiệu + Hotline `1900 8868`, `Shop` links, `Support` links (Track Order, Shipping & Returns), `Trust & Payment` (Chính hãng 100%, PayOS / COD).
   - **Auth Minimal Layout (`AuthLayout` — áp dụng cho Screen 11, 12):**
     - Header tối giản chỉ có Logo `SENBOX` (click quay về `/`) và link chuyển đổi `Login <-> Register`. Không hiển thị Mega Menu hay Search Bar để giảm nhiễu, tăng tỉ lệ chuyển đổi.
   - **Focus Checkout & Payment Layout (Biến thể của `CustomerLayout` — áp dụng cho Screen 06, 13):**
     - Ẩn Primary Navigation Bar (tầng 2) và Mega Menu, chỉ giữ Logo, Hotline hỗ trợ `1900 8868`, Breadcrumb / Progress Stepper (`1. Giỏ hàng & Giao nhận -> 2. Thanh toán -> 3. Hoàn tất`) nhằm tránh thoát luồng thanh toán.

3. **Responsive Breakpoints (Tailwind CSS):**

| Breakpoint | Kích thước | Quy tắc hiển thị chính |
|---|---|---|
| **Mobile** (`base` / `< 640px`) | `360px – 639px` | Grid 1–2 cột (Product card 2 cột), Filter Sidebar chuyển thành **Bottom/Left Filter Drawer**, Sticky Summary Box neo cố định ở đáy màn hình (`fixed bottom-0`), Navigation cuộn ngang hoặc Hamburger Menu. |
| **Tablet** (`sm` / `md`) | `640px – 1023px` | Grid 2–3 cột; Checkout 1 cột với Summary thu gọn (collapsible) ở trên hoặc dưới form; Grooming Calendar hiển thị dạng cuộn ngang 5 ngày. |
| **Desktop** (`lg` / `xl`) | `≥ 1024px` (`max-w-7xl`) | Grid 3–4 cột; Layout 2 cột bất đối xứng (`8/4` hoặc `7/5` cho Screen 05, 06, 09) với **Sticky Summary Sidebar** (`sticky top-24`); Mega Menu hover đầy đủ. |

---

### 1.4 Ma trận phân quyền truy cập (Guest vs. Authenticated Customer)

| Screen ID & Tên | Guest (Chưa đăng nhập) | Authenticated Customer | Chính sách Draft / Chuyển tiếp (Redirect & Merge) |
|---|---|---|---|
| **01 · Home Page** | Full Access | Full Access (hiển thị thêm widget cá nhân hóa theo Pet đầu tiên nếu có) | Không cần login. |
| **02 · Search & Category Listing** | Full Access | Full Access (có thêm badge *"An toàn cho [Tên Pet]"* nếu bật filter theo hồ sơ thú cưng) | Không cần login. |
| **03 · Product Detail Page** | Full Access (xem, truy xuất nguồn gốc, thêm giỏ hàng vào `localStorage`) | Full Access | Guest bấm "Mua ngay" -> mở Mini-cart hoặc chuyển `06` (kích hoạt Auth Gate). |
| **04 · Pet Profile / Onboarding** | **Full Access (Guest Draft)** | Full Access (Lưu thẳng vào DB gắn `userId`) | Dữ liệu form Guest lưu vào `localStorage` (`senbox_guest_pet_draft`) + `guestDraftId` UUID. |
| **05 · Build Your Box** | **Full Access (Guest Draft)** | Full Access | Guest tinh chỉnh Box trên `guestDraftId`. Khi bấm **"Đăng ký gói & Thanh toán"** -> bật Auth Gate -> `11`/`12` (`?redirect=/checkout`) -> tự động merge `guest_pet_draft` + `guest_cart` vào tài khoản ngay sau login. |
| **06 · Cart + Checkout** | **Auth Gate (Soft Guard)** | Full Access | Guest có thể mở **Mini-cart Drawer** để xem/sửa giỏ hàng. Khi truy cập `/checkout`, nếu chưa có JWT hợp lệ: hiển thị banner/chuyển hướng `/login?redirect=/checkout` (giữ nguyên toàn bộ giỏ hàng & Box draft trong `localStorage` để sync lên `POST /cart/merge` ngay sau khi xác thực). |
| **07 · My Subscription** | Chặn -> Redirect `11` (`/login?redirect=/account/subscriptions`) | Full Access | Yêu cầu JWT hợp lệ; chỉ xem được subscription thuộc `userId` hiện tại. |
| **08 · Order Tracking** | Chặn -> Redirect `11` (`/login?redirect=/account/orders/:orderCode`) | Full Access | Yêu cầu JWT hợp lệ; trả `403/404` nếu `orderCode` không thuộc customer. |
| **09 · Grooming Booking** | Xem dịch vụ, chi nhánh, khung giờ & điền form nháp | Full Access (Pre-fill danh sách Pet từ DB) | Guest được phép chọn dịch vụ/slot/nhập thông tin Pet tạm; khi bấm **"Xác nhận & Thanh toán"** -> chuyển `/login?redirect=/grooming/book` và giữ state booking tạm trong `sessionStorage` để nối thẳng tới `13 Payment`. |
| **10 · My Account Overview** | Chặn -> Redirect `11` (`/login?redirect=/account/overview`) | Full Access | Yêu cầu JWT hợp lệ. |
| **11 · Customer Login** | Full Access | Redirect về `/` (hoặc `redirect` query param nếu hợp lệ) | Hỗ trợ `?redirect=` an toàn (chỉ internal path bắt đầu bằng `/`). |
| **12 · Customer Register** | Full Access | Redirect về `/` | Sau khi đăng ký thành công (`POST /auth/register`), tự động login hoặc giữ session token và chạy `mergeGuestDraft()` trước khi redirect. |
| **13 · Payment Processing** | Chặn -> Redirect `11` | Full Access | Chỉ cho phép truy cập với `transactionId` thuộc `userId` đang đăng nhập. |

---

## Phần 2: Luồng nghiệp vụ tổng thể (End-to-End User Flows)

### 2.1 Flow 1 — Core Box Subscription (Cá nhân hóa & Đăng ký định kỳ)

**Mục tiêu:** Khách chọn gói Pet Box trả trước 1, 3, 6 hoặc 12 chu kỳ theo hồ sơ thú cưng, thanh toán toàn bộ qua PayOS và nhận một hộp theo từng chu kỳ đã chọn.

```mermaid
flowchart TD
    S01["01 Home Page<br/>CTA: Tạo Box cho Bé"] --> S04["04 Pet Profile / Onboarding<br/>Nhập loài, giống, tuổi, cân nặng, lông, dị ứng"]
    S04 -->|Submit hồ sơ| API_REC["Algorithm: Lọc dị ứng + Phân loại và gợi ý sản phẩm"]
    API_REC --> S05["05 Build Your Box<br/>Xem gợi ý theo danh mục, Swap SP, chọn chu kỳ 30/45/60 ngày"]
    S05 -->|Bấm Đăng ký Box & Thanh toán| AUTH_CHECK{"Đã đăng nhập<br/>(Valid JWT)?"}
    AUTH_CHECK -->|Chưa - Guest| GATE["Auth Gate: Lưu Guest Draft ID"]
    GATE --> S11["11 Login / 12 Register<br/>(?redirect=/checkout)"]
    S11 -->|Login OK| S13["13 Payment Gateway<br/>Thanh toán toàn bộ gói trả trước"]
    AUTH_CHECK -->|Rồi| S13
    S13 -->|Webhook SUCCESS| S07["07 My Subscription<br/>Theo dõi số chu kỳ còn lại"]
    S13 -->|Callback FAILED / TIMEOUT| RETRY["Screen 13 Error State<br/>Nút Thử lại / Đổi ví"]
    RETRY --> S13
```

**Mô tả chuyển trang từng bước:**
1. **`01 -> 04`:** Từ Hero Banner hoặc mục `Pet Box` trên Header, người dùng vào `/pet-profile/create`.
2. **`04 -> 05`:** Hoàn tất 3 bước (hoặc 1 form stepper) hồ sơ thú cưng; hệ thống lưu `petId` (nếu đã login) hoặc `draftPetProfileId` (nếu là Guest), chạy engine gợi ý và chuyển hướng tới `/pet-profile/build-box`.
3. **`05 -> (11/12) -> 13`:** Người dùng chọn `frequencyDays` (`30`, `45`, `60`) và số chu kỳ trả trước (`1`, `3`, `6`, `12`), sau đó đăng nhập nếu cần và đi thẳng tới thanh toán. Box không được thêm vào giỏ hàng.
4. **`05 -> 13`:** Tạo checkout riêng cho Box bằng PayOS; tổng tiền là giá mỗi hộp nhân số chu kỳ. COD không áp dụng.
5. **`13 -> 07`:** Sau webhook thanh toán thành công, hệ thống tạo gói với số chu kỳ đã mua và xếp lịch giao từng hộp. Không lưu token, không tự động trừ tiền; khách chủ động gia hạn sau khi dùng hết gói.

---

### 2.2 Flow 2 — One-time Retail Purchase (Mua sắm sản phẩm lẻ chính hãng)

**Mục tiêu:** Khách hàng tìm kiếm, kiểm tra thông tin sản phẩm, thêm sản phẩm lẻ vào giỏ và thanh toán theo checkout bán lẻ: PayOS hoặc COD.

```mermaid
flowchart TD
    S01["01 Home Page<br/>Search Bar / Category Card"] --> S02["02 Search & Category Listing<br/>Lọc loài, danh mục, thương hiệu, giá, dị ứng"]
    S02 -->|Click Product Card| S03["03 Product Detail Page<br/>Xem biến thể, chứng nhận Chính hãng 100% / Batch"]
    S03 -->|Add to Cart| DRAWER["Mini-cart Drawer<br/>Xem/sửa số lượng"]
    S03 -->|Buy Now| AUTH2{"Đã đăng nhập?"}
    DRAWER -->|Proceed to Checkout| AUTH2
    AUTH2 -->|Chưa| S11B["11 Login / 12 Register<br/>(?redirect=/checkout)"]
    S11B -->|Merge Cart| S06B["06 Cart + Checkout<br/>PayOS / COD chỉ cho retail"]
    AUTH2 -->|Rồi| S06B
    S06B -->|COD, chỉ retail| S08_COD["08 Order Tracking<br/>Order: CONFIRMED / Payment: UNPAID"]
    S06B -->|PayOS| S13B["13 Payment Gateway<br/>PayOS checkout"]
    S13B -->|SUCCESS| S08_PAID["08 Order Tracking<br/>Status: CONFIRMED, Timeline vận chuyển"]
    S13B -->|FAILED| S13B_ERR["Screen 13 Retry hoặc Chuyển sang COD"]
    S13B_ERR --> S13B
    S13B_ERR -->|Đổi COD| S06B
```

**Mô tả chuyển trang từng bước:**
1. **`01 -> 02`:** Người dùng nhập từ khóa ở Global Search hoặc chọn danh mục từ Mega Menu / Category Pills để vào `/products` hoặc `/category/:slug`.
2. **`02 -> 03`:** Bấm vào sản phẩm để mở `/products/:slug`. Tại đây người dùng chọn biến thể (trọng lượng/hương vị), xem khối **Cam kết Chính hãng 100%** (xuất xứ, nhà nhập khẩu, số lô/hạn sử dụng).
3. **`03 -> Mini-cart Drawer -> 06`:** Chọn `Add to Cart` mở Mini-cart Drawer (hoặc `Buy Now` đi thẳng tới Checkout). Nếu chưa đăng nhập, điều hướng qua `11`/`12` và quay lại `06`.
4. **`06 -> 13 -> 08` (PayOS) hoặc `06 -> 08` (COD):** Checkout online chuyển tới PayOS rồi về `08`; COD chỉ áp dụng cho giỏ chỉ có sản phẩm lẻ.

---

### 2.3 Flow 3 — Grooming / Spa Service Booking (Đặt lịch chăm sóc thú cưng)

**Mục tiêu:** Đặt lịch dịch vụ Grooming/Spa theo chi nhánh, gói dịch vụ, groomer và khung giờ thực tế, đồng bộ trạng thái về tài khoản cá nhân.

```mermaid
flowchart TD
    S01["01 Home Page<br/>Banner / Nav: Grooming"] --> S09["09 Grooming / Service Booking<br/>Chọn Pet có sẵn hoặc Nhập mới"]
    S09 -->|Chọn Chi nhánh + Dịch vụ + Groomer + Slot| VALID_SLOT{"Kiểm tra Slot<br/>còn trống?"}
    VALID_SLOT -->|Hết chỗ| S09_ERR["Báo slot vừa có người đặt,<br/>gợi ý slot kế cận"]
    S09_ERR --> S09
    VALID_SLOT -->|Còn chỗ| AUTH3{"Đã đăng nhập?"}
    AUTH3 -->|Chưa| S11C["11 Login / 12 Register<br/>(resume Grooming draft)"]
    S11C -->|Login OK| S13C["13 Payment Gateway<br/>(/payment/:paymentId)"]
    AUTH3 -->|Rồi| S13C
    S13C -->|Webhook SUCCESS, xác nhận booking| S10C["10 My Account Overview<br/>Tab Lịch hẹn Grooming"]
    S13C -->|FAILED| S13C_RETRY["Thử thanh toán lại trên 13"]
```

**Mô tả chuyển trang từng bước:**
1. **`01 -> 09`:** Người dùng bấm `Grooming` trên Header/Homepage để vào `/grooming/book`.
2. **Tại `09`:** Chọn Pet từ danh sách hồ sơ có sẵn (`10`/`04`) hoặc điền nhanh thông tin Pet mới (cũng lưu vào hồ sơ Pet khi hoàn tất). Chọn chi nhánh, gói dịch vụ chính (Tắm vệ sinh, Cắt tỉa tạo kiểu, Spa thư giãn), dịch vụ cộng thêm (Cắt móng, Vệ sinh tai), Groomer (hoặc "Bất kỳ Groomer trống"), ngày và khung giờ (30 phút/slot).
3. **`09 -> (11/12) -> 13`:** Chọn slot còn trống rồi mở popup xác nhận. Khách đã đăng nhập kiểm tra thông tin từ hồ sơ tài khoản; khách chưa đăng nhập nhập họ tên, số điện thoại và email tùy chọn trong popup, sau đó đăng nhập/đăng ký để tiếp tục checkout PayOS. Grooming không vào giỏ hàng.
4. **`09 -> 13 -> 10`:** Checkout tạo Grooming Order, Payment và booking giữ slot trong cùng transaction. Booking ở trạng thái chờ thanh toán/xác nhận; sau thanh toán, khách xem lịch tại `/account/overview?tab=bookings`.

---

### 2.4 Flow 4 — Subscription Lifecycle & Post-Purchase (Chu kỳ trả trước & xử lý sau mua)

**Mục tiêu:** Theo dõi các chu kỳ Pet Box đã thanh toán trước, giao lần lượt theo tần suất đã chọn, cho phép pause/skip và yêu cầu khách chủ động thanh toán gói mới khi đến kỳ gia hạn.

```mermaid
flowchart TD
    CRON["Bộ xử lý chu kỳ đến hạn"] -->|Tạo order giao hàng từ gói trả trước| S08["08 Order Tracking"]
    S07["07 My Subscription / Management"] --> ACTIONS{"Hành động của khách hàng"}
    ACTIONS -->|Giữ nguyên| AUTO_CHARGE["Giao hộp đã thanh toán<br/>theo chu kỳ"]
    ACTIONS -->|Skip chu kỳ này| SKIP["Dời nextBillingDate +1 chu kỳ<br/>Ghi log lịch sử"]
    ACTIONS -->|Edit Box Items / Đổi chu kỳ| SWAP["Mở Swap Item Modal<br/>Cập nhật SKU & giá kỳ tới"]
    ACTIONS -->|Pause / Cancel| PAUSE_CANCEL["Chọn lý do -> Status: PAUSED / CANCELLED"]
    AUTO_CHARGE -->|Chu kỳ giao thành công| NEW_ORD["Tạo Order giao hàng SB-xxxxx<br/>Payment đã thuộc gói trả trước"]
    NEW_ORD -->|Click 'Theo dõi đơn hàng'| S08["08 Order Tracking<br/>(/account/orders/:orderCode)"]
```

**Mô tả chuyển trang từng bước:**
1. **Chu kỳ đến hạn:** Bộ xử lý tạo order giao hàng từ chu kỳ đã thanh toán; không phát sinh thanh toán mới.
2. **Tại `07`:** Khách hàng có thể:
   - **Edit Box Items:** Đổi vị hạt/pate hoặc thêm sản phẩm addon trước hạn chốt đơn (`cutoffDate`).
   - **Skip Cycle:** Bỏ qua 1 kỳ giao sắp tới mà không hủy gói.
   - **Pause / Resume:** Tạm dừng vô thời hạn hoặc chọn ngày mở lại.
   - **Cancel:** Chỉ cho hủy khi không còn chu kỳ đã thanh toán; khi còn chu kỳ, vẫn có thể pause/skip.
3. **Khi đến chu kỳ giao:** Tạo một order giao hàng với tổng tiền 0; payment của gói ban đầu vẫn lưu riêng và liên kết các order trong checkout.
4. **Khi hết gói:** Subscription chuyển sang `RENEWAL_DUE`; khách chọn gói mới 1/3/6/12 chu kỳ và thanh toán thủ công qua PayOS.

---

## Phần 3: Đặc tả chi tiết 13 Screens (Detailed Screen Specifications)

---

### Screen 01 — Home Page

1. **Metadata:**
   - **Screen ID:** `01`
   - **Tên màn hình:** Home Page
   - **Route:** `/`
   - **Breadcrumb:** `Home` *(Hiển thị trên metadata/SEO; không render thanh breadcrumb bar trên Home Page)*
   - **Access Level:** Public (Guest & Authenticated Customer)
   - **Nhóm Dev phụ trách:** **C2 (Sản phẩm lẻ)** — File: `frontend/src/pages/customer/home.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Là cửa ngõ chính tiếp đón khách hàng, truyền tải rõ 3 giá trị cốt lõi của SenBox: **Box cá nhân hóa theo hồ sơ thú cưng**, **100% hàng chính hãng có truy xuất nguồn gốc**, và **Dịch vụ Grooming/Spa đặt lịch trực tuyến**.
   - Điều hướng nhanh người dùng vào 3 phễu chính: Tạo Pet Box (`04`), Mua sắm sản phẩm lẻ (`02`/`03`), hoặc Đặt lịch Grooming (`09`).

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Hero Banner Section:**
      - Banner 2 cột (Desktop) / Stack (Mobile): Headline giá trị cốt lõi, hình ảnh thú cưng & hộp SenBox (`hero.png`), **Primary CTA** `"Tạo Box riêng cho bé"` (`-> 04`), **Secondary CTA** `"Khám phá cửa hàng"` (`-> 02`).
      - Nếu User đã đăng nhập và có Pet Profile: hiển thị **Personalized Quick Card** (`"Hộp gợi ý cho [Tên Pet]" -> 05` hoặc `"Kỳ giao tiếp theo"` `-> 07`).
   2. **Quick Category & Species Strip:**
      - Hàng icon cards cho phép lọc nhanh theo loài & nhu cầu: *Chó (Dog)*, *Mèo (Cat)*, *Thức ăn hạt*, *Pate & Súp thưởng*, *Cát & Vệ sinh*, *Đồ chơi*, *Grooming Spa*.
   3. **How SenBox Box Works (3-Step Value Strip):**
      - 3 bước trực quan: *(1) Tạo hồ sơ sức khỏe & dị ứng (`04`)* -> *(2) AI/Chuyên gia gợi ý sản phẩm theo danh mục (`05`)* -> *(3) Tự động nhắc trước 3 ngày & giao định kỳ (`07`)*.
   4. **Featured / Best-selling Products Carousel & Grid:**
      - Tab chuyển đổi: *Bán chạy nhất*, *Dành cho Chó*, *Dành cho Mèo*, *Hàng mới về*.
      - Mỗi `ProductCard` gồm: Ảnh, Badge `Chính hãng 100%`, Tên SP, Thương hiệu, Giá bán (`₫`), Đánh giá sao, Nút `Thêm vào giỏ` (mở Mini-cart Drawer) hoặc click vào card (`-> 03`).
   5. **Grooming & Spa Highlight Banner:**
      - Giới thiệu các gói Grooming, danh sách chi nhánh tiêu biểu, giá từ `199.000₫` + CTA `"Đặt lịch Grooming ngay"` (`-> 09`).
   6. **Trust & Authenticity Assurance Bar:**
      - 4 cột cam kết: *100% Chính hãng & Minh bạch lô hàng*, *Đề xuất chuẩn dinh dưỡng & Tránh dị ứng*, *Gói Box trả trước, giao theo chu kỳ đã mua*, *Thanh toán an toàn qua PayOS / COD cho sản phẩm lẻ*.

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Thanh tìm kiếm toàn cục | `searchQuery` | `String` | Text Input (`type="search"`) | No | Trim whitespace; tối đa `100` ký tự; submit điều hướng `/products?q={encodeURIComponent(searchQuery)}`. |
| Bộ lọc nhanh loài trên tab | `activeSpeciesTab` | `Enum (PetSpecies \| 'ALL')` | Tab Pill Button | No | Mặc định `'ALL'`; nhận giá trị `ALL`, `DOG`, `CAT`; đổi tab gọi API hoặc lọc danh sách sản phẩm nổi bật. |
| Mã hồ sơ thú cưng ưu tiên | `featuredPetId` | `String (UUID)` | Display Card (Auth only) | No | Chỉ xuất hiện khi đã đăng nhập và `pets.length > 0`; lấy Pet mặc định đầu tiên từ Account Overview (`10`). |
| Sản phẩm thêm nhanh vào giỏ | `quickAddSkuId` | `String` | Action Button (`Add to Cart`) | Yes (khi click) | Kiểm tra `stockAvailable > 0`; nếu sản phẩm có nhiều biến thể bắt buộc chọn, click nút mở nhanh Quick Variant hoặc điều hướng `03`. |
| Email đăng ký nhận bản tin | `newsletterEmail` | `String` | Text Input (Optional Footer/Section) | No | Nếu nhập: regex email chuẩn RFC 5322, tối đa `255` ký tự; hiển thị inline error nếu sai định dạng. |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **Primary CTAs:**
     - `"Tạo Box riêng cho bé"` -> `/pet-profile/create` (`04`).
     - `"Mua ngay / Xem tất cả sản phẩm"` -> `/products` (`02`).
     - `"Đặt lịch Grooming"` -> `/grooming/book` (`09`).
     - Click `ProductCard` -> `/products/:slug` (`03`).
     - Click `"Thêm vào giỏ"` trên `ProductCard` -> gọi API/localStorage cart và mở **Mini-cart Drawer**.
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Skeleton cho Hero Card, 8 Category Pills và 4–8 `ProductCard` placeholders khi fetch `GET /home`.
     - `Empty State`: Nếu một tab danh mục nổi bật chưa có sản phẩm active, hiển thị thông báo `"Chưa có sản phẩm nổi bật trong mục này"` kèm nút `"Xem toàn bộ cửa hàng"` (`-> 02`).
     - `Error State`: Nếu API trang chủ lỗi (`500`/network), vẫn giữ Hero tĩnh & CTA điều hướng (`04`, `09`), đồng thời hiển thị banner lỗi cục bộ tại khu vực danh sách sản phẩm kèm nút `"Thử lại"`.
     - `Out of Stock`: Sản phẩm hết hàng hiển thị badge `"Hết hàng"` mờ, nút `"Thêm vào giỏ"` bị disable và đổi nhãn `"Tạm hết hàng"`.
     - `Renewal Due`: Nếu gói đã hết chu kỳ trả trước, hiển thị CTA tới `07` để khách chủ động chọn và thanh toán gói mới.

---

### Screen 02 — Search & Category Listing

1. **Metadata:**
   - **Screen ID:** `02`
   - **Tên màn hình:** Search & Category Listing
   - **Route:** `/products` hoặc `/category/:slug` (hỗ trợ query params `?q=&species=&brands=&minPrice=&maxPrice=&excludeAllergens=&sort=&page=`)
   - **Breadcrumb:** `Home / Food & Treats` *(Hiển thị động theo `:slug`, ví dụ `Home / All Products` hoặc `Home / Kết quả tìm kiếm: "[q]"`)*
   - **Access Level:** Public (Guest & Authenticated Customer)
   - **Nhóm Dev phụ trách:** **C2 (Sản phẩm lẻ)** — File: `frontend/src/pages/customer/search-category-listing.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Giúp khách hàng tìm kiếm, lọc đa chiều và so sánh các sản phẩm bán lẻ chính hãng (hạt, pate, cát vệ sinh, phụ kiện, tã lót).
   - Cho phép khách hàng đã có hồ sơ thú cưng bật bộ lọc **Loại trừ thành phần gây dị ứng** tự động theo Pet Profile.

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Breadcrumb & Category Header Banner:**
      - Breadcrumb chuẩn + Tiêu đề danh mục / Từ khóa tìm kiếm + Tổng số kết quả tìm thấy (`"Hiển thị 1–24 trên 128 sản phẩm"`).
   2. **Active Filter Chips & Pet Allergy Toggle Bar:**
      - Hiển thị các filter đang chọn dưới dạng chip có nút `×` xóa nhanh + nút `"Xóa tất cả"`.
      - Nếu User đã login và có Pet với `allergyTags`: hiển thị Switch `"Lọc an toàn cho [Tên Pet] (loại trừ: Gà, Ngũ cốc)"`.
   3. **2-Column Catalog Layout (Desktop `lg`):**
      - **Left Filter Sidebar (`w-64`, chuyển thành Slide-over Drawer trên Mobile):**
        - Loài (`Dog`, `Cat`)
        - Danh mục sản phẩm lấy từ các danh mục đang kinh doanh trong database.
        - Thương hiệu lấy từ các sản phẩm đang kinh doanh trong database.
        - Khoảng giá (`Min` / `Max`, đơn vị VNĐ)
        - Loại trừ chất gây dị ứng (`AllergyTags` Multi-select)
        - Chỉ hiện hàng còn trong kho (`inStockOnly` Toggle)
      - **Right Product Area:**
        - Sort Toolbar (`Nổi bật`, `Bán chạy`, `Giá tăng dần`, `Giá giảm dần`, `Mới nhất`) + Nút mở Filter Drawer trên Mobile.
        - Product Grid (`grid-cols-2 md:grid-cols-3 xl:grid-cols-4`): Mỗi card gồm Ảnh, Badge `Chính hãng`, Badge `Phù hợp [Tên Pet]` (nếu khớp profile & không dính dị ứng), Tên SP, Thương hiệu, Giá gốc/Giá KM, Rating, Nút `Thêm vào giỏ`.
   4. **Infinite Scroll:**
      - Tải 20 sản phẩm đầu tiên; tự tải thêm từng lô 20 sản phẩm khi cuộn tới cuối danh sách.

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Từ khóa tìm kiếm | `q` | `String` | Search Input (URL query) | No | Trim whitespace; `0–100` ký tự; tìm kiếm fuzzy trên tên SP, thương hiệu, SKU, mô tả thành phần. |
| Slug danh mục | `categorySlug` | `String` | Route Param / Radio List | No | Khớp danh sách category hợp lệ; nếu slug không tồn tại trả về Empty/404 category fallback. |
| Loài thú cưng | `species` | `Array<Enum(PetSpecies)>` | Checkbox Group | No | Giá trị thuộc `PetSpecies` (`DOG`, `CAT`); truyền dạng comma-separated trên URL (`?species=DOG,CAT`). |
| Thương hiệu | `brands` | `Array<String>` | Checkbox Multi-select | No | Danh sách `brandId` / `brandSlug`; tối đa 20 lựa chọn cùng lúc. |
| Giá tối thiểu | `minPrice` | `Number` | Number Input / Dual Slider | No | Số nguyên `>= 0` (VNĐ); nếu `maxPrice` có giá trị thì bắt buộc `minPrice <= maxPrice`. |
| Giá tối đa | `maxPrice` | `Number` | Number Input / Dual Slider | No | Số nguyên `>= 0` (VNĐ), tối đa `50000000`; tự swap hoặc báo lỗi inline nếu `maxPrice < minPrice`. |
| Loại trừ thành phần dị ứng | `excludeAllergens` | `Array<Enum(AllergyTags)>` | Multi-select Checkbox | No | Loại bỏ toàn bộ sản phẩm có `allergenTags` giao với tập `excludeAllergens`. |
| Lọc nhanh theo hồ sơ Pet | `petProfileId` | `String (UUID)` | Select / Toggle Switch | No | Khi bật, tự động populate `species` và `excludeAllergens` từ hồ sơ Pet được chọn. |
| Chỉ hiển thị còn hàng | `inStockOnly` | `Boolean` | Toggle Switch | No | Mặc định `false`; khi `true` chỉ trả sản phẩm có ít nhất 1 biến thể `stockAvailable > 0`. |
| Kiểu sắp xếp | `sort` | `Enum` | Select Dropdown | No | Mặc định `name`; nhận `name`, `price_asc`, `price_desc`, `newest`; sắp xếp/lọc phía server. |
| Vị trí bắt đầu | `offset` | `Number` | Infinite Scroll | No | Số nguyên `>= 0`; mỗi request tải tối đa 20 sản phẩm và tăng offset theo số sản phẩm đã tải. |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng:**
     - Click `ProductCard` -> `/products/:slug` (`03`).
     - Click `"Thêm vào giỏ"` -> nếu SP có 1 biến thể, thêm thẳng và mở **Mini-cart Drawer**; nếu SP có nhiều biến thể (ví dụ 500g / 2kg / 10kg), mở Quick Variant Popover hoặc đi tới `03`.
     - Click `"Tạo Box từ danh mục này"` (Banner phụ) -> `/pet-profile/create` (`04`).
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Grid card skeleton khi đổi query/sort/filter; spinner cuối danh sách khi tải thêm từng lô 20 sản phẩm.
     - `Empty State`: Khi không có sản phẩm khớp bộ lọc, hiển thị icon minh họa, dòng `"Không tìm thấy sản phẩm phù hợp với tiêu chí lọc"` và nút `"Xóa bộ lọc"` (reset query params) + gợi ý `"Tạo Box cá nhân hóa"` (`-> 04`).
     - `Error State`: Lỗi tải API danh mục/tìm kiếm -> hiển thị thẻ thông báo lỗi kèm nút `"Tải lại danh sách"`.
     - `Out of Stock`: Sản phẩm hết hàng hiển thị badge `"Hết hàng"`, disable nút thêm giỏ hàng (hoặc cho phép bật `inStockOnly`).
     - `Payment Failed / Retry`: Không phát sinh trực tiếp trên Screen 02 (xử lý tại 07/13); nếu Add-to-Cart gặp lỗi tồn kho thay đổi ở server (`409 Conflict`), hiện toast cảnh báo số lượng thực tế còn lại.

---

### Screen 03 — Product Detail Page

1. **Metadata:**
   - **Screen ID:** `03`
   - **Tên màn hình:** Product Detail Page
   - **Route:** `/products/:slug`
   - **Breadcrumb:** `Home / Food & Treats / Dog Food / [Tên SP]`
   - **Access Level:** Public (Guest & Authenticated Customer)
   - **Nhóm Dev phụ trách:** **C2 (Sản phẩm lẻ)** — File: `frontend/src/pages/customer/product-detail.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Cung cấp thông tin đầy đủ về biến thể, dinh dưỡng, thành phần dị ứng và **truy xuất nguồn gốc chính hãng 100%** để xây dựng niềm tin tuyệt đối trước khi thêm vào giỏ hoặc mua ngay.
   - Hỗ trợ upsell chuyển đổi từ mua lẻ sang đăng ký định kỳ nếu sản phẩm thuộc nhóm thiết yếu dùng hàng tháng.

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Breadcrumb Bar:** `Home / [Category] / [Sub-category] / [Product Name]`.
   2. **Main Product Top Split (2 Columns on Desktop `lg:grid-cols-12`):**
      - **Left Column (`lg:col-span-6` — Media Gallery):** Ảnh chính độ phân giải cao, danh sách thumbnail, badge nổi `100% Chính hãng`, `Chính ngạch / Tem phụ tiếng Việt`.
      - **Right Column (`lg:col-span-6` — Purchase & Trust Box):**
        - Thương hiệu (link lọc theo brand `-> 02`), Tên sản phẩm, SKU code, Rating & số lượt đánh giá.
        - **Allergy & Pet Fit Alert Banner:** Nếu user đã đăng nhập và có Pet Profile: hiển thị xanh `"An toàn cho [Tên Pet]"` hoặc cảnh báo đỏ `"Cảnh báo: Chứa thành phần [Gà] nằm trong danh sách dị ứng của [Tên Pet]!"`.
        - Giá bán hiện tại, Giá niêm yết, % tiết kiệm.
        - **Variant Selector** (trọng lượng/hương vị/kích cỡ), **Quantity Stepper**, trạng thái tồn kho (`Còn 42 sản phẩm` / `Sắp hết hàng` / `Hết hàng`).
        - **Purchase Mode Switch (Tùy chọn):** `Mua lẻ 1 lần` vs. `Đưa vào Box định kỳ (-10%)` (`-> 05` hoặc thêm dạng one-time vào giỏ).
        - **Action Buttons:** `"Thêm vào giỏ hàng"` (Secondary Solid) + `"Mua ngay"` (Primary `#fb4b1f`).
   3. **Authenticity & Traceability Card (Khối Truy xuất nguồn gốc Chính hãng — Điểm nhấn đặc thù SenBox):**
      - Hiển thị: Xuất xứ (`originCountry`), Nhà sản xuất (`manufacturerName`), Đơn vị nhập khẩu/phân phối ủy quyền (`importerDistributor`), Mã lô kiểm định mẫu (`batchTraceCode`), Hạn sử dụng cam kết tối thiểu (`minShelfLifeMonths`), Nút `"Xem giấy chứng nhận đại lý ủy quyền"` (mở **Authenticity Certificate Modal**).
   4. **Tabbed Information Section:**
      - Tab 1: *Mô tả & Công dụng*
      - Tab 2: *Bảng thành phần & Cảnh báo dị ứng (`allergenTags`)*
      - Tab 3: *Hướng dẫn sử dụng & Định lượng theo cân nặng*
      - Tab 4: *Đánh giá từ khách hàng đã mua*
   5. **Related & Safe-for-Pet Products Carousel:**
      - Gợi ý 4–6 sản phẩm tương tự hoặc cùng bộ.

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Định danh sản phẩm | `productSlug` | `String` | Route Param | Yes | Slug hợp lệ; không tồn tại trả về trang Not Found (`404`) kèm gợi ý quay về `02`. |
| Biến thể đã chọn | `selectedVariantId` | `String (UUID)` | Radio Pill / Variant Card | Yes | Phải chọn đúng 1 biến thể còn kinh doanh; mặc định chọn biến thể đầu tiên còn hàng (`stockAvailable > 0`). |
| Số lượng mua | `quantity` | `Number` | Numeric Stepper (`-` / `+`) | Yes | Số nguyên `>= 1` và `<= min(stockAvailable, 99)`; tự động chặn tăng vượt `stockAvailable`. |
| Hình thức mua | `purchaseOption` | `Enum ('ONE_TIME' \| 'ADD_TO_BOX')` | Radio Card | No | Mặc định `'ONE_TIME'`; nếu chọn `'ADD_TO_BOX'` cho phép chuyển sang `05` (Build Your Box) mang theo `selectedVariantId`. |
| Mã lô truy xuất nguồn gốc | `batchTraceCode` | `String` | Display Field + Copy/Modal | No | Dữ liệu read-only từ backend inventory/product metadata; cho phép mở modal xem ảnh chứng nhận CO/CQ. |
| Thẻ dị ứng của sản phẩm | `allergenTags` | `Array<Enum(AllergyTags)>` | Display Warning Chips | No | Tự động đối chiếu với `activePet.allergyTags`; nếu có giao nhau bật cảnh báo màu đỏ trước khi user bấm thêm giỏ. |
| Bộ lọc đánh giá | `reviewRatingFilter` | `Number (1–5 \| 0)` | Filter Pills | No | `0` = tất cả đánh giá; `1–5` lọc theo số sao tương ứng. |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng:**
     - `"Thêm vào giỏ hàng"` -> cập nhật giỏ hàng (API nếu đã login, `localStorage` nếu Guest), hiển thị **Mini-cart Drawer** với nút `"Thanh toán ngay"` (`-> 06`).
     - `"Mua ngay"` -> thêm item vào giỏ và chuyển thẳng `/checkout` (`06`; nếu Guest -> Auth Gate `11`).
     - `"Đưa vào Box định kỳ"` -> chuyển `/pet-profile/build-box?preselectSku={selectedVariantId}` (`05`, hoặc `/pet-profile/create` nếu chưa có Pet Profile).
     - `"Xem giấy chứng nhận"` -> mở **Authenticity Certificate Modal**.
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Gallery skeleton, title/price/variant skeleton, tabs skeleton khi fetch `GET /products/:slug`.
     - `Empty State`: Nếu sản phẩm chưa có đánh giá nào, hiển thị `"Chưa có đánh giá cho sản phẩm này"` (không ẩn tab). Nếu slug không tồn tại (`404`), hiển thị trạng thái không tìm thấy sản phẩm + nút `"Quay lại cửa hàng"` (`-> 02`).
     - `Error State`: Lỗi mạng khi tải chi tiết SP -> thông báo lỗi + nút `"Thử lại"`. Khi bấm `"Thêm vào giỏ"` gặp lỗi server -> hiện toast lỗi, không tăng badge Cart.
     - `Out of Stock`: Nếu biến thể đang chọn có `stockAvailable === 0`, disable nút `"Thêm vào giỏ hàng"` & `"Mua ngay"`, hiển thị thông báo `"Biến thể này tạm hết hàng — vui lòng chọn kích thước khác hoặc bật thông báo khi có hàng"`. Nếu toàn bộ biến thể đều hết hàng, ẩn/disable nút mua toàn cục.
     - `Payment Failed / Retry`: Nếu checkout thất bại, giữ giỏ để khách có thể kiểm tra và thử thanh toán lại.

---

### Screen 04 — Pet Profile / Onboarding

1. **Metadata:**
   - **Screen ID:** `04`
   - **Tên màn hình:** Pet Profile / Onboarding
   - **Route:** `/pet-profile/create` *(hỗ trợ `?editPetId=` nếu chỉnh sửa từ `10`)*
   - **Breadcrumb:** `Home / Pet profile / Create profile`
   - **Access Level:** Public (Guest được phép tạo **Draft Profile** lưu tại `localStorage` + `guestDraftId`; Authenticated Customer lưu thẳng vào DB và gắn với `userId`)
   - **Nhóm Dev phụ trách:** **C2 (Nhóm BOX)** — File: `frontend/src/pages/customer/pet-profile.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Thu thập chính xác dữ liệu sinh trắc học và sức khỏe thú cưng (loài, giống, độ tuổi, cân nặng, loại lông, tiền sử dị ứng) làm đầu vào cho thuật toán đề xuất hộp sản phẩm cá nhân hóa tại Screen 05 và đặt lịch Grooming chính xác tại Screen 09.
   - Thiết kế mượt mà dạng Stepper giúp Guest hoàn thành hồ sơ trong dưới 60 giây mà không bị ép đăng nhập sớm.

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Breadcrumb & Progress Stepper Header:**
      - Thanh tiến trình 3 bước rõ ràng: `Bước 1: Thông tin cơ bản` -> `Bước 2: Thể trạng & Bộ lông` -> `Bước 3: Dị ứng & Mục tiêu chăm sóc`.
   2. **Left/Main Interactive Onboarding Card (`lg:col-span-8`):**
      - *Step 1:* Tên thú cưng, Chọn Loài (`Radio Card` hình Chó/Mèo), Giống loài (Searchable Combobox theo loài), Giới tính & Tình trạng triệt sản.
      - *Step 2:* Độ tuổi (Nhóm tuổi + Số tháng tuổi ước lượng), Cân nặng (`kg` — Slider + Numeric input), Mức độ vận động, Loại lông (`CoatType` visual cards).
      - *Step 3:* Tiền sử dị ứng thực phẩm/môi trường (`AllergyTags` Multi-select chips + `"Không có dị ứng"`), Ghi chú bệnh lý đặc biệt, Mục tiêu ưu tiên (Dưỡng lông, Tiêu hóa khỏe, Kiểm soát cân nặng, Vệ sinh sạch sẽ).
   3. **Right Live Preview Summary Card (`lg:col-span-4`, Sticky Desktop):**
      - Thẻ **"Hồ sơ của [Tên Pet]"** cập nhật thời gian thực khi người dùng điền form, hiển thị badge tóm tắt (`Dog · 14 tháng · 8.5 kg · Lông kép · Tránh: Gà`) và ước lượng nhu cầu dinh dưỡng/ngày.
   4. **Sticky Bottom Navigation Bar:**
      - Nút `"Quay lại"` (Step 2, 3), `"Tiếp tục"` (Step 1, 2), và Primary CTA ở Step 3: `"Nhận đề xuất Box cho [Tên Pet]"` (`-> 05`).

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Tên thú cưng | `petName` | `String` | Text Input | Yes | `1–50` ký tự; trim khoảng trắng; không chỉ gồm ký tự đặc biệt. |
| Loài thú cưng | `species` | `Enum (PetSpecies)` | Visual Radio Card | Yes | Bắt buộc chọn `DOG` hoặc `CAT`; khi đổi loài phải reset `breed` và cập nhật danh sách giống tương ứng. |
| Giống thú cưng | `breed` | `String` | Searchable Select (Combobox) | Yes | Chọn từ master list theo `species` (VD: *Poodle*, *Corgi*, *Golden Retriever*, *Mèo Anh lông ngắn*, *Ta / Lai*); cho phép chọn `"Giống lai / Khác"`. |
| Nhóm độ tuổi | `ageGroup` | `Enum (PetAgeGroup)` | Radio Card | Yes | Giá trị `PUPPY_KITTEN`, `ADULT`, `SENIOR`; có thể tự gợi ý từ `ageMonths`. |
| Tuổi (tháng) | `ageMonths` | `Number` | Number Input / Stepper | Yes | Số nguyên `1–300` (tối đa 25 năm); `<= 12` gợi ý `PUPPY_KITTEN`, `13–84` gợi ý `ADULT`, `> 84` gợi ý `SENIOR`. |
| Cân nặng (kg) | `weightKg` | `Number` | Slider + Number Input (`step=0.5`) | Yes | Bắt buộc `weightKg > 0` và `<= 90.0` (Mèo cảnh báo mềm nếu `> 15 kg`); dùng tính định mức khẩu phần (gram/ngày) ở Screen 05. |
| Loại lông | `coatType` | `Enum (CoatType)` | Visual Radio Card | Yes | Bắt buộc chọn 1 trong `SHORT`, `MEDIUM`, `LONG`, `DOUBLE_COAT`, `CURLY`, `HAIRLESS`; ảnh hưởng gợi ý lược/sữa tắm & thời lượng Grooming (`09`). |
| Tiền sử dị ứng | `allergyTags` | `Array<Enum(AllergyTags)>` | Multi-select Chip Group | Yes (ít nhất 1 lựa chọn hoặc `NONE`) | Nếu chọn `NONE` thì tự động bỏ chọn các tag dị ứng khác và ngược lại. Mọi SKU chứa bất kỳ tag nào trong `allergyTags` sẽ bị **loại trừ cứng** ở Screen 05. |
| Mức độ vận động | `activityLevel` | `Enum ('LOW' \| 'MODERATE' \| 'HIGH')` | Radio Segment | No | Mặc định `'MODERATE'`; hệ số nhân tính tổng lượng hạt/calo đề xuất. |
| Đã triệt sản | `isNeutered` | `Boolean` | Switch / Checkbox | No | Mặc định `false`; dùng tinh chỉnh khuyến nghị calo và loại hạt phù hợp. |
| Ghi chú sức khỏe thêm | `healthNotes` | `String` | Textarea | No | Tối đa `300` ký tự (VD: *dễ đau bụng khi đổi hạt đột ngột, sợ máy sấy*). |
| Mã bản nháp Guest | `draftPetProfileId` | `String (UUID)` | Hidden / System State | Conditional | Bắt buộc sinh ở client (`localStorage`) nếu user là Guest để truyền sang Screen 05 và merge khi Login (`11`). |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng:**
     - `"Tiếp tục"` -> validate toàn bộ field của Step hiện tại trước khi qua Step kế.
     - `"Nhận đề xuất Box cho [Tên Pet]"` -> validate đầy đủ 3 bước, gọi `POST /pets` (nếu đã login) hoặc lưu `localStorage` (nếu Guest), gọi engine recommendation và điều hướng `/pet-profile/build-box?petId={id}` (hoặc `?draftId={draftPetProfileId}`).
     - Link phụ (khi đã login và có sẵn Pet): `"Chọn lại thú cưng đã lưu"` -> chuyển `/pet-profile/build-box` kèm **Pet Quick-Switcher Drawer**.
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Khi tải danh sách giống loài (`GET /pets/breeds`) hoặc load dữ liệu cũ ở chế độ chỉnh sửa (`?editPetId=`), hiển thị form skeleton; khi submit tạo Box hiển thị loading state *"Đang phân tích hồ sơ dinh dưỡng cho [Tên Pet]..."*.
     - `Empty State`: Nếu người dùng gõ tìm giống loài không có trong danh sách master, hiển thị lựa chọn fallback `"Không tìm thấy? Chọn 'Giống lai / Khác'"`.
     - `Error State`: Lỗi validation hiển thị inline đỏ dưới từng input và tự scroll tới trường lỗi đầu tiên. Lỗi lưu API (`500`/timeout) giữ nguyên toàn bộ dữ liệu đã nhập trong state + hiển thị banner `"Không thể lưu hồ sơ lúc này. Vui lòng thử lại"` (không làm mất công điền của user).
     - `Out of Stock`: Không áp dụng trực tiếp tại bước nhập hồ sơ (sẽ xử lý ở Screen 05 khi map sang SKU thực tế).
     - `Payment Failed / Retry`: Không phát sinh thanh toán tại bước này.

---

### Screen 05 — Recommendation Result / Build Your Box

1. **Metadata:**
   - **Screen ID:** `05`
   - **Tên màn hình:** Recommendation Result / Build Your Box
   - **Route:** `/pet-profile/build-box` *(nhận `?petId=` hoặc `?draftId=`)*
   - **Breadcrumb:** `Home / Pet profile / Build your box`
   - **Access Level:** Public (Guest được phép tinh chỉnh Box trên Draft; bắt buộc Login/Register khi nhấn sang Checkout)
   - **Nhóm Dev phụ trách:** **C2 (Nhóm BOX)** — File: `frontend/src/pages/customer/recommendation-result.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Trình bày kết quả đề xuất Box cá nhân hóa từ thuật toán SenBox: hiển thị sản phẩm phù hợp theo từng danh mục, hồ sơ thú cưng và cam kết **0% thành phần dị ứng**.
   - Cho phép khách chọn một nhóm Box qua các thẻ lựa chọn có tên và mô tả ngắn; chỉ tải các nhóm dành cho loài của hồ sơ đang chọn từ `GET /box-groups?species=DOG|CAT`, không hardcode trên trang.
   - Cho phép khách hàng tùy biến (Swap sản phẩm cùng nhóm, tăng/giảm số lượng, chọn chu kỳ giao `30 / 45 / 60 ngày` và gói trả trước `1 / 3 / 6 / 12 chu kỳ`) trước khi thanh toán trực tiếp.

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Pet Context & Allergy Shield Banner:**
      - Hiển thị tóm tắt Pet đang xây Box (`[Tên Pet] · [Giống] · [Cân nặng] kg · Đã loại trừ: [AllergyTags]`), nút `"Sửa hồ sơ"` (`-> 04`) hoặc `"Đổi bé khác"` (mở **Pet Quick-Switcher Drawer**).
   2. **Box Group Selector:**
      - Hiển thị ba nhóm đang hoạt động của đúng loài thú cưng thành các thẻ có thể chọn, gồm tên, icon và mô tả ngắn theo ngôn ngữ hiện tại; nhóm đang chọn có trạng thái viền/nền nổi bật.
      - Chọn nhóm khác cập nhật ngay các danh mục và sản phẩm gợi ý tương ứng; nội dung quản trị tại `/admin/boxes`.
   3. **Box Category Recommendations (Danh mục & sản phẩm gợi ý):**
      - Hiển thị các danh mục được cấu hình cho nhóm Box; mỗi danh mục có một sản phẩm đề xuất và các lựa chọn thay thế phù hợp.
      - Đánh dấu danh mục thiết yếu hoặc tùy chọn. Không phân bổ hay hiển thị tỉ lệ phần trăm.
   4. **2-Column Builder Workspace:**
      - **Left Column (`lg:col-span-8` — Box Slots List):**
        - Phân chia theo từng nhóm Slot (`DRY_FOOD`, `WET_FOOD_PATE`, `LITTER_HYGIENE`, `TOY_TREAT`).
        - Mỗi Slot Item Card hiển thị: Ảnh, Tên SP, Thương hiệu, Badge `"Không chứa [AllergyTags]"`, Số lượng đề xuất, Giá trong gói (đã giảm subscription), nút `"Đổi sản phẩm khác"` (mở **Swap Box Item Modal** chỉ chứa các SKU an toàn cùng slot), nút `"Xóa khỏi hộp"` (trừ slot bắt buộc tối thiểu nếu có quy định hoặc cảnh báo Box trống).
        - Khu vực thêm sản phẩm ngoài cấu hình Box có ô tìm kiếm; khi chưa nhập từ khóa chỉ hiện tối đa 6 gợi ý, khi tìm kiếm sẽ lọc toàn bộ sản phẩm còn hàng phù hợp với loài và tag dị ứng của Pet. Sản phẩm được giao trong mỗi chu kỳ và cộng vào giá hộp.
      - **Right Column (`lg:col-span-4` — Sticky Box Summary & Cycle Selector):**
        - Chọn tần suất giao hàng (`30`, `45`, `60 ngày`) và số chu kỳ trả trước (`1`, `3`, `6`, `12`).
        - Khách đã đăng nhập chọn địa chỉ giao hàng đã lưu (mặc định chọn địa chỉ mặc định); có thể chuyển sang địa chỉ khác hoặc nhập thông tin riêng cho đơn này.
        - Chọn ngày giao kỳ đầu tiên dự kiến (`firstDeliveryDate`).
        - Tổng hợp giá mỗi hộp và **tổng gói phải thanh toán trước** (`giá mỗi hộp × số chu kỳ`).
        - Ghi chú quy tắc: *"Một hộp mỗi chu kỳ · Thanh toán toàn bộ trước · Hết gói cần chủ động gia hạn · Không hỗ trợ COD"*.
        - **Primary CTA:** `"Đăng ký Box & Thanh toán"` (`-> 13`, hoặc đăng nhập trước nếu Guest). Box không vào giỏ.
        - **Secondary CTA:** `"Lưu Box để xem sau"` (yêu cầu đăng nhập nếu là Guest).

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Mã hồ sơ Pet đang build | `petId` *(hoặc `draftPetProfileId`)* | `String (UUID)` | Context / Query Param | Yes | Phải tồn tại Pet Profile hợp lệ; nếu thiếu cả `petId` và `draftPetProfileId`, tự động redirect về `04`. |
| Chu kỳ giao hàng (ngày) | `frequencyDays` | `Enum (30 \| 45 \| 60)` | Radio Card | Yes | Chỉ nhận 3 giá trị chuẩn `30`, `45`, `60`; mặc định `30`. Thay đổi chu kỳ cập nhật lịch giao các sản phẩm đã chọn. |
| Số chu kỳ trả trước | `cyclesCount` | `Enum (1 \| 3 \| 6 \| 12)` | Select | Yes | Thanh toán toàn bộ ngay; tạo một lượt giao cho mỗi chu kỳ; không tự động trừ tiền sau khi hết gói. |
| Danh sách sản phẩm trong Box | `boxItems` | `Array<Object>` | Slot List + Stepper + Swap Modal | Yes | Tối thiểu `2` sản phẩm hoặc tổng giá trị Box `>= 300.000₫`; mỗi phần tử gồm `{ variantId, slotCategory, quantity, unitPrice, subscriptionPrice }`. |
| Số lượng từng item trong Box | `boxItems[].quantity` | `Number` | Stepper (`-` / `+`) | Yes | Số nguyên `1–10`; không vượt quá `stockAvailable` hiện tại. |
| Sản phẩm thay thế (Swap) | `swapVariantId` | `String (UUID)` | Modal Selection Card | No | Backend chỉ trả về các SKU cùng `slotCategory`, cùng `species`, `stockAvailable > 0`, và **không chứa** bất kỳ tag nào thuộc `pet.allergyTags`. |
| Ngày giao dự kiến kỳ đầu | `firstDeliveryDate` | `Date` | Datepicker | No | Tối thiểu `T + 2` ngày và tối đa `T + 14` ngày từ hiện tại; mặc định sớm nhất có thể. |
| Mã bản nháp Box | `boxDraftId` | `String (UUID)` | Hidden / System State | Conditional | Lưu vào `localStorage` (`senbox_guest_box_draft`) nếu Guest để đồng bộ qua Auth Gate -> `06`. |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng:**
     - `"Đăng ký Box & Thanh toán"` -> gửi trực tiếp gói `SUBSCRIPTION` tới checkout PayOS (`13`), gồm `frequencyDays` và `cyclesCount`; không ghi Box vào Cart. Sau chu kỳ cuối khách chủ động gia hạn.
     - `"Đổi sản phẩm"` -> mở **Swap Box Item Modal** gọi `GET /recommendations/alternatives?slotCategory=...&petId=...`.
     - `"Chỉnh sửa hồ sơ thú cưng"` -> `/pet-profile/create?editPetId=...` (`04`).
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Skeleton cho danh mục sản phẩm gợi ý và Sticky Box Summary trong lúc engine tính đề xuất (`POST /recommendations/box`).
     - `Empty State`: Nếu lọc dị ứng quá gắt khiến một nhóm slot (ví dụ Pate) không còn SKU nào phù hợp tồn kho, hiển thị cảnh báo trong slot đó: `"Chưa có sản phẩm phù hợp với bộ lọc dị ứng tại kho — Bạn có thể thêm nhóm sản phẩm khác hoặc điều chỉnh hồ sơ"` kèm nút mở Swap Modal mở rộng.
     - `Error State`: Lỗi tính đề xuất -> thông báo thân thiện kèm nút `"Tạo lại đề xuất"` hoặc quay về `04`.
     - `Out of Stock`: Nếu một SKU vừa hết hàng giữa lúc user đang build box, card item hiện badge `"Vừa hết hàng — Cần đổi sản phẩm thay thế"`, khóa nút thanh toán cho tới khi user bấm Swap sang sản phẩm còn hàng.
     - `Payment Failed / Retry`: Nếu thanh toán thất bại, draft Box vẫn được giữ nguyên trạng thái để sửa đổi hoặc thử thanh toán lại mà không phải build lại từ đầu.

---

### Screen 06 — Cart + Checkout

1. **Metadata:**
   - **Screen ID:** `06`
   - **Tên màn hình:** Cart + Checkout
   - **Route:** `/checkout`
   - **Breadcrumb:** `Home / Cart / Checkout`
   - **Access Level:** Authenticated Customer *(Guest mở được Mini-cart Drawer; khi vào `/checkout` bắt buộc qua Auth Gate -> `11`/`12`)*
   - **Nhóm Dev phụ trách:** **C1 (Thanh toán)** — File: `frontend/src/pages/customer/cart-checkout.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Xem lại giỏ **chỉ gồm sản phẩm lẻ**, xác nhận địa chỉ nhận hàng và thanh toán tập trung.
   - Pet Box và Grooming không đi qua màn hình này: mỗi luồng tạo checkout riêng và chuyển thẳng tới Payment. Các checkout vẫn dùng chung mô hình `Order` / `OrderDetail` và bảng `Payment` riêng.

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Checkout Progress Stepper & Breadcrumb:**
      - `1. Kiểm tra giỏ & Địa chỉ` -> `2. Thanh toán (Screen 13)` -> `3. Hoàn tất`.
   2. **Left Column (`lg:col-span-7` — Cart Items, Shipping & Payment Selection):**
      - **Section A — Giỏ sản phẩm lẻ:** Các mặt hàng mua một lần, số lượng và giá.
      - **Section B — Địa chỉ giao hàng (`Shipping Address`):**
        - Chọn địa chỉ đã lưu từ sổ địa chỉ (`10`) (mặc định chọn địa chỉ mặc định) hoặc nhập mới; khi có nhiều địa chỉ, khách có thể đổi lựa chọn trước khi đặt hàng. Cho phép chỉnh tên người nhận, số điện thoại và địa chỉ cho đơn hiện tại.
      - **Section C — Phương thức vận chuyển:**
        - Tiêu chuẩn (2–3 ngày) hoặc Hỏa tốc nội thành (nếu hỗ trợ), miễn phí ship cho Subscription Box hoặc đơn đạt ngưỡng.
      - **Section D — Phương thức thanh toán (`PaymentMethod`):**
        - Chọn `PAYOS` hoặc `COD` cho sản phẩm lẻ.
   3. **Right Column (`lg:col-span-5` — Sticky Order Summary Box):**
      - Ô nhập Mã giảm giá (`promoCode` + nút Áp dụng).
      - Chi tiết tiền: tạm tính sản phẩm lẻ, phí vận chuyển và **tổng thanh toán hôm nay**.
      - **Primary CTA:** `"Tiến hành thanh toán"` (nếu Online -> tạo `transactionId` và chuyển `13`) hoặc `"Đặt hàng ngay (COD)"` (nếu COD hợp lệ -> tạo đơn và chuyển `08`).

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Danh sách item giỏ hàng | `cartItems` | `Array<Object>` | Cart List + Stepper | Yes | Tổng số item/box `>= 1`; tự động re-validate giá và tồn kho real-time trước khi submit checkout. |
| Họ tên người nhận | `recipientName` | `String` | Text Input | Yes | `2–100` ký tự; pre-fill từ hồ sơ khách hàng (`10`). |
| Số điện thoại nhận hàng | `recipientPhone` | `String` | Tel Input | Yes | Định dạng SĐT Việt Nam (`10` chữ số, bắt đầu bằng `03`, `05`, `07`, `08`, `09`). |
| Tỉnh / Thành phố | `provinceCode` | `String` | Select Dropdown | Yes | Mã tỉnh/thành hợp lệ theo danh mục địa chính. |
| Quận / Huyện | `districtCode` | `String` | Select Dropdown | Yes | Phụ thuộc `provinceCode`; reset khi đổi tỉnh. |
| Phường / Xã | `wardCode` | `String` | Select Dropdown | Yes | Phụ thuộc `districtCode`; reset khi đổi quận/huyện. |
| Địa chỉ chi tiết | `streetAddress` | `String` | Text Input | Yes | `5–200` ký tự (số nhà, tên đường, tòa nhà). |
| Ghi chú giao hàng | `deliveryNote` | `String` | Textarea | No | Tối đa `250` ký tự (VD: *gọi trước khi giao, gửi bảo vệ*). |
| Mã khuyến mãi / Voucher | `promoCode` | `String` | Text Input + Apply Button | No | Uppercase alphanumeric `4–20` ký tự; validate hạn dùng, điều kiện đơn tối thiểu, và giới hạn áp dụng (lẻ/box). |
| Phương thức thanh toán | `paymentMethod` | `Enum ('PAYOS' \| 'COD')` | Radio Card | Yes | Chỉ áp dụng cho đơn sản phẩm lẻ. |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng:**
     - `"Tiến hành thanh toán"` (PayOS) -> gọi `POST /checkout/orders` -> nhận payment ID -> điều hướng `/payment/:transactionId` (`13`).
     - `"Đặt hàng ngay"` (COD — chỉ cho đơn lẻ) -> gọi `POST /checkout/orders` -> nhận `orderCode` -> điều hướng `/account/orders/:orderCode` (`08`).
     - `"Chỉnh sửa Box"` -> `/pet-profile/build-box` (`05`).
     - `"Tiếp tục mua sắm"` -> `/products` (`02`).
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Skeleton cho danh sách giỏ, form địa chỉ và Order Summary khi đồng bộ `POST /cart/merge` hoặc tính phí ship; khi bấm nút thanh toán, disable button kèm spinner `"Đang khởi tạo giao dịch..."` chống double-submit (kèm `idempotencyKey`).
     - `Empty State`: Nếu giỏ hàng trống (`cartItems.length === 0`), ẩn form địa chỉ/thanh toán, hiển thị Empty Cart state với CTA `"Khám phá sản phẩm"` (`-> 02`).
     - `Error State`: Lỗi nhập mã giảm giá (hết hạn/không đủ điều kiện) hiển thị inline ngay dưới ô `promoCode`. Lỗi tạo đơn (`422`/`500`) hiển thị Alert Banner đầu trang không xóa dữ liệu form.
     - `Out of Stock`: Nếu tồn kho thay đổi lúc chuẩn bị checkout (`409 INSUFFICIENT_STOCK`), highlight đúng item hết/thiếu hàng màu đỏ kèm nút `"Cập nhật về số lượng tối đa"` hoặc `"Xóa khỏi giỏ"`, khóa nút `"Tiến hành thanh toán"` cho đến khi xử lý xong.
     - `Payment Failed / Retry`: Giữ giỏ hàng và địa chỉ; cho phép thử lại PayOS hoặc quay về giỏ để chỉnh sửa.

---

### Screen 07 — My Subscription / Management

1. **Metadata:**
   - **Screen ID:** `07`
   - **Tên màn hình:** My Subscription / Management
   - **Route:** `/account/subscriptions`
   - **Breadcrumb:** `Home / My account / Subscriptions`
   - **Access Level:** Authenticated Customer (Guest -> Redirect `/login?redirect=/account/subscriptions`)
   - **Nhóm Dev phụ trách:** **C1 / C2** — File: `frontend/src/pages/customer/subscription-management.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Cho phép khách hàng quản lý gói Box trả trước: theo dõi số chu kỳ đã mua/còn lại, điều chỉnh thành phần trong hộp, dời/bỏ qua chu kỳ (**Skip**), tạm dừng (**Pause**), khôi phục (**Resume**), hủy khi không còn chu kỳ chưa dùng (**Cancel**), và chủ động mua gói mới khi hết hạn.

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Account Sub-navigation & Breadcrumb:**
      - Tab/Sidebar điều hướng nhanh giữa `Overview (10)` và `Subscriptions (07)`.
   2. **Renewal Due / Urgent Action Banner (Conditional Top Banner):**
      - *Trạng thái `RENEWAL_DUE`:* Banner nhắc gói đã hết chu kỳ và cung cấp CTA chọn gói trả trước mới, thanh toán thủ công qua PayOS.
      - *Trạng thái `PAYMENT_FAILED`:* Payment của gói gia hạn thủ công trước đó thất bại; cho phép khách thử lại PayOS hoặc tạo lần gia hạn mới.
   3. **Subscription Selector Cards (Nếu khách hàng có nhiều Pet / nhiều gói):**
      - Danh sách các gói đăng ký kèm Badge trạng thái (`ACTIVE`, `PAUSED`, `CANCELLED`, `RENEWAL_DUE`, `PAYMENT_FAILED`).
   4. **Selected Subscription Detail Panel (2 Columns):**
      - **Left Column (`lg:col-span-8`):**
        - *Cycle Timeline Header:* Chu kỳ hiện tại (`30/45/60 ngày`), số chu kỳ đã mua/còn lại, `nextDeliveryDate` và lịch sử giao.
        - *Box Items List (Next Cycle Preview):* Danh sách sản phẩm sẽ giao ở kỳ kế tiếp; cho phép bấm `"Sửa / Đổi sản phẩm cho kỳ tới"` (mở **Swap Box Item Modal** giống Screen 05 — vẫn tuân thủ lọc dị ứng `allergyTags`) hoặc `"Đổi chu kỳ (30/45/60 ngày)"`.
        - *Billing & Delivery History Table:* Lịch sử các kỳ trước gồm Ngày, Mã đơn hàng (`SB-10281` -> link thẳng tới `08`), Tổng tiền, Trạng thái thanh toán.
      - **Right Column (`lg:col-span-4` — Controls):**
        - *Lifecycle Actions Stack:*
          - `"Bỏ qua kỳ giao tới (Skip cycle)"` (chỉ hiện khi `ACTIVE`)
          - `"Tạm dừng gói (Pause)"` / `"Tiếp tục gói (Resume)"`
          - `"Hủy gói"` chỉ khi không còn chu kỳ trả trước; khi chu kỳ chưa dùng hết, hủy bị từ chối.

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Mã gói đăng ký | `subscriptionId` | `String (UUID)` | Card / Tab Selection | Yes | Thuộc quyền sở hữu `userId` hiện tại. |
| Trạng thái gói | `status` | `Enum (SubscriptionStatus)` | Status Badge | Yes | Nhận `ACTIVE`, `PAUSED`, `CANCELLED`, `RENEWAL_DUE`, `PAYMENT_FAILED`; `PAYMENT_FAILED` chỉ áp dụng cho giao dịch gia hạn thủ công thất bại. |
| Chu kỳ giao hàng | `frequencyDays` | `Enum (30 \| 45 \| 60)` | Display / Select | Yes | Tần suất giao theo gói; các chu kỳ đã mua được giao lần lượt. |
| Số chu kỳ đã mua | `cyclesPurchased` | `Integer` | Display | Yes | Số chu kỳ khách đã thanh toán trong gói. |
| Số chu kỳ còn lại | `cyclesRemaining` | `Integer` | Display | Yes | Giảm sau mỗi order giao hàng; hết gói thì trạng thái `RENEWAL_DUE`. |
| Ngày giao dự kiến kỳ tới | `nextDeliveryDate` | `Date` | Display Date | No | Ngày giao tiếp theo theo tần suất của gói và trạng thái pause/skip. |
| Thời gian tạm dừng đến | `resumeDate` | `Date` | Datepicker (trong Pause Modal) | No | Nếu chọn Pause có thời hạn: phải lớn hơn `today + 7 ngày` và nhỏ hơn `today + 180 ngày`; bỏ trống nếu tạm dừng không thời hạn. |
| Lý do tạm dừng / hủy | `actionReason` | `Enum ('TOO_MUCH_FOOD' \| 'PRICE' \| 'PET_CHANGE' \| 'SWITCH_PRODUCT' \| 'OTHER')` | Radio List (Modal) | Yes (khi Pause/Cancel) | Bắt buộc chọn 1 lý do để phục vụ phân tích retention; nếu chọn `'OTHER'` cho phép nhập `actionNote` tối đa 300 ký tự. |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng:**
     - `"Mua gói mới"` (khi `RENEWAL_DUE`) -> chọn 1/3/6/12 chu kỳ và thanh toán toàn bộ qua PayOS.
     - Click mã đơn hàng (VD: `SB-10281`) trong Billing History -> `/account/orders/:orderCode` (`08`).
     - `"Tạo thêm gói Box cho bé khác"` -> `/pet-profile/create` (`04`).
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Skeleton cho danh sách gói bên trái, timeline và bảng lịch sử đơn khi load `GET /subscriptions`.
     - `Empty State`: Nếu tài khoản chưa từng đăng ký Box nào, hiển thị minh họa chiếc hộp SenBox + `"Bạn chưa có gói giao định kỳ nào"` + Primary CTA `"Tạo Box cho thú cưng ngay"` (`-> 04`).
     - `Error State`: Nếu thao tác Skip/Pause/Edit Box gặp lỗi (VD: đã qua `cutoffDate` nên kỳ hiện tại đã khóa để đóng gói), hiển thị Alert giải thích rõ *"Kỳ giao này đã bước vào quy trình đóng gói, thay đổi của bạn sẽ áp dụng cho kỳ tiếp theo"* hoặc nút `"Thử lại"`.
     - `Out of Stock`: Nếu một SKU trong `upcomingBoxItems` không còn đủ tồn kho cho chu kỳ đã mua, hiển thị cảnh báo và nút `"Chọn sản phẩm thay thế"` (mở Swap Modal).
     - `Renewal Due`: Khi `status === 'RENEWAL_DUE'`, dừng tạo chu kỳ giao mới cho tới khi khách chủ động mua và thanh toán gói tiếp theo.

---

### Screen 08 — Order Tracking / Delivery Status

1. **Metadata:**
   - **Screen ID:** `08`
   - **Tên màn hình:** Order Tracking / Delivery Status
   - **Route:** `/account/orders/:orderCode`
   - **Breadcrumb:** `Home / My account / Orders / SB-10281`
   - **Access Level:** Authenticated Customer (Guest -> Redirect `/login?redirect=/account/orders/:orderCode`)
   - **Nhóm Dev phụ trách:** **C1 / C2** — File: `frontend/src/pages/customer/order-tracking.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Minh bạch trạng thái xử lý, giao dịch thanh toán và hành trình vận chuyển theo thời gian thực cho cả đơn mua lẻ (`ONE_TIME`), đơn kỳ của gói định kỳ (`SUBSCRIPTION_CYCLE`), hoặc biên nhận dịch vụ đi kèm (`GROOMING_ORDER`).
   - Cung cấp nút xử lý nhanh khi đơn đang chờ thanh toán (`PENDING_PAYMENT`) hoặc cần hủy đơn trước khi đóng gói.

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Order Header Bar:**
      - Mã đơn hàng (`SB-10281`), Loại đơn Badge (`Đơn mua lẻ` / `Box định kỳ Kỳ #3` / `Dịch vụ & Sản phẩm`), Ngày đặt, Status Pill (`OrderStatus`), Nút `"Quay lại tài khoản"` (`-> 10`).
   2. **Visual Status Stepper (5 Mốc Tiến trình):**
      - `Chờ thanh toán (PENDING_PAYMENT)` -> `Đã xác nhận (CONFIRMED)` -> `Đang đóng gói (PACKING)` -> `Đang giao hàng (SHIPPING)` -> `Giao thành công (DELIVERED)` (hoặc nhánh `Đã hủy - CANCELLED`).
   3. **2-Column Detail Layout:**
      - **Left Column (`lg:col-span-8`):**
        - *Shipment Tracking Timeline:* Tên đơn vị vận chuyển (`carrierName`), Mã vận đơn (`trackingNumber` + nút copy), Lịch sử log mốc thời gian mới nhất ở trên cùng.
        - *Ordered Items Card:* Danh sách sản phẩm/Box items kèm ảnh, biến thể, số lượng, đơn giá, thành tiền, link quay lại xem sản phẩm (`-> 03`).
      - **Right Column (`lg:col-span-4`):**
        - *Delivery Address Card:* Tên người nhận, SĐT (che một phần hoặc đầy đủ), Địa chỉ giao.
        - *Payment Summary Card:* Phương thức (`PAYOS` / `COD`), Trạng thái Payment (`PAID` / `PENDING` / `FAILED` / `UNPAID`), mã Payment (`TX-...`), tổng tiền chi tiết.
        - *Action Box:*
          - Nếu `PENDING_PAYMENT`: CTA `"Thanh toán ngay"` (`-> 13`).
          - Nếu `CONFIRMED` (chưa `PACKING`): Nút `"Hủy đơn hàng"` (mở Confirm Modal chọn lý do).
          - Nếu `DELIVERED`: Nút `"Mua lại đơn này"` (`-> 06` hoặc `03`).
          - Nút phụ `"Liên hệ hỗ trợ"` (Hotline `1900 8868` / link CSKH).

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Mã đơn hàng | `orderCode` | `String` | Route Param | Yes | Định dạng chuẩn `SB-\d{5,8}` (VD: `SB-10281`); kiểm tra quyền sở hữu theo `userId`. |
| Trạng thái đơn hàng | `orderStatus` | `Enum (OrderStatus)` | Stepper & Status Badge | Yes | Thuộc `OrderStatus`: `PENDING_PAYMENT`, `CONFIRMED`, `PACKING`, `SHIPPING`, `DELIVERED`, `CANCELLED`. |
| Loại nguồn đơn hàng | `orderSourceType` | `Enum ('RETAIL' \| 'SUBSCRIPTION' \| 'GROOMING')` | Display Badge | Yes | Nếu `'SUBSCRIPTION'`, hiển thị link `"Xem gói định kỳ"` (`-> 07`). |
| Mã vận đơn đối tác | `trackingNumber` | `String \| null` | Display + Copy Button | No | Chỉ có giá trị từ trạng thái `PACKING` / `SHIPPING` trở đi. |
| Nhật ký hành trình đơn | `trackingEvents` | `Array<Object>` | Vertical Timeline | No | Mỗi phần tử gồm `{ timestamp, status, title, description, location }`, sắp xếp giảm dần theo `timestamp`. |
| Lý do hủy đơn | `cancelReason` | `Enum \| String` | Select + Textarea (Modal) | Conditional | Bắt buộc khi user bấm `"Hủy đơn hàng"`; chỉ cho phép hủy khi `orderStatus` là `PENDING_PAYMENT` hoặc `CONFIRMED`. |
| Mã giao dịch thanh toán | `latestTransactionId` | `String \| null` | System Reference | No | Dùng điều hướng sang `/payment/:transactionId` (`13`) khi cần thanh toán lại. |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng:**
     - `"Thanh toán ngay"` (khi `PENDING_PAYMENT`) -> `/payment/:latestTransactionId` (`13`).
     - `"Xem gói định kỳ"` (nếu là đơn Subscription) -> `/account/subscriptions` (`07`).
     - Click tên sản phẩm -> `/products/:slug` (`03`).
     - `"Quay lại danh sách đơn hàng"` -> `/account/overview?tab=orders` (`10`).
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Stepper skeleton, timeline skeleton và summary skeleton khi fetch `GET /orders/:orderCode`.
     - `Empty State`: Nếu `orderCode` không tồn tại hoặc không thuộc người dùng (`404`), hiển thị màn hình `"Không tìm thấy đơn hàng [orderCode]"` + CTA `"Xem tất cả đơn hàng"` (`-> 10`). Nếu chưa có log vận chuyển (mới `CONFIRMED`), hiển thị `"Đơn hàng đang được chuẩn bị tại kho SenBox"`.
     - `Error State`: Lỗi tải API hoặc lỗi khi bấm Hủy đơn -> hiện Alert lỗi + nút `"Thử lại"`.
     - `Out of Stock`: Trường hợp hiếm gặp khi kho phát hiện hết hàng sau bước `CONFIRMED`, hiển thị thông báo xử lý hoàn tiền/đổi hàng từ bộ phận CSKH kèm trạng thái đơn tương ứng.
     - `Payment Failed / Retry`: Nếu đơn liên kết Payment `FAILED`, hiển thị nút `"Thanh toán lại ngay"` để tạo checkout PayOS mới cho các Order liên quan.

---

### Screen 09 — Grooming / Service Booking

1. **Metadata:**
   - **Screen ID:** `09`
   - **Tên màn hình:** Grooming / Service Booking
   - **Route:** `/grooming/book`
   - **Breadcrumb:** `Home / Grooming / Book a service`
   - **Access Level:** Public xem & điền form *(Yêu cầu Authenticated Customer trước khi tạo Booking & chuyển sang thanh toán `13`)*
   - **Nhóm Dev phụ trách:** **C3 (Dịch vụ)** — File: `frontend/src/pages/customer/grooming-booking.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Cho phép khách hàng đặt lịch Grooming/Spa cho thú cưng nhanh chóng theo **hồ sơ thú cưng có sẵn** (hoặc nhập nhanh thông tin mới), chọn chi nhánh, gói dịch vụ, groomer và khung giờ trống thực tế.
   - Chọn slot còn trống, xác nhận thông tin và đi thẳng tới PayOS; không đưa lịch hẹn vào giỏ.

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Page Header & Trust Strip:**
      - Tiêu đề `"Đặt lịch Grooming & Spa chuẩn 5 bước"` + cam kết an toàn, khử khuẩn dụng cụ sau mỗi bé.
   2. **2-Column Booking Flow (`lg:grid-cols-12`):**
      - **Left Column (`lg:col-span-8` — 4-Step Interactive Form):**
        - *Bước 1 — Chọn thú cưng:* Danh sách Pet Cards đã lưu (nếu đã login) hoặc Radio `"Nhập thông tin thú cưng mới"` (Tên, Loài, Cân nặng, Loại lông — giúp tự động tính đúng giá dịch vụ theo bậc cân nặng).
        - *Bước 2 — Chọn chi nhánh & Dịch vụ:* Chọn Chi nhánh SenBox Spa (`branchId`), Chọn Gói dịch vụ chính (`serviceId` — hiển thị thời lượng phút & bảng giá theo cân nặng bé), Chọn Dịch vụ cộng thêm (`addonIds` — cắt móng, cạo bàn chân, gỡ rối lông).
        - *Bước 3 — Chọn Groomer & Thời gian:* Chọn Groomer (hoặc `"Bất kỳ Groomer phù hợp"`), Datepicker 14 ngày tới, Grid khung giờ trống (hiển thị slot `Còn chỗ` / `Đã đầy`).
        - *Bước 4 — Ghi chú sức khỏe:* Lưu ý tính cách/dị ứng của bé (pre-fill từ `healthNotes`/`allergyTags` nếu chọn Pet sẵn có).
      - **Right Column (`lg:col-span-4` — Sticky Booking Summary):**
        - Tóm tắt Bé thú cưng, Chi nhánh + Địa chỉ, Gói dịch vụ + Add-ons, Tổng thời lượng dự kiến (`90 phút`), Ngày & Giờ hẹn, Groomer, Bảng giá chi tiết (phụ phí theo cân nặng nếu có), Tổng tiền.
        - **Primary CTA:** `"Đặt lịch và thanh toán"` mở popup xác nhận, không thêm lịch vào giỏ hàng.
        - **Popup xác nhận:** Khách đã đăng nhập dùng họ tên/số điện thoại trong hồ sơ và email tài khoản; khách chưa đăng nhập nhập họ tên, số điện thoại bắt buộc và email tùy chọn trong popup. Popup tóm tắt lịch, hiển thị phương thức PayOS và nút `"Xác nhận thanh toán"`. Khách chưa đăng nhập được lưu bản nháp trước khi chuyển tới đăng nhập/đăng ký.

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Chế độ chọn thú cưng | `petSelectionMode` | `Enum ('EXISTING' \| 'NEW')` | Radio Tab | Yes | Guest mặc định `'NEW'`; Authenticated có pet mặc định `'EXISTING'`. |
| Mã thú cưng có sẵn | `petId` | `String (UUID)` | Pet Selector Card | Conditional | Bắt buộc nếu `petSelectionMode === 'EXISTING'`; tự điền `species`, `weightKg`, `coatType`, `allergyTags` để tính giá. |
| Thông tin thú cưng mới | `newPetInfo` | `Object` | Inline Mini-Form | Conditional | Bắt buộc nếu `petSelectionMode === 'NEW'`: gồm `{ petName, species, weightKg > 0, coatType }`; tự tạo hồ sơ Pet khi booking hoàn tất. |
| Chi nhánh thực hiện | `branchId` | `String (UUID)` | Branch Card / Select | Yes | Chỉ hiển thị các chi nhánh `ACTIVE`; đổi chi nhánh sẽ reset danh sách `groomerId` và `timeSlot`. |
| Gói dịch vụ chính | `serviceId` | `String (UUID)` | Service Radio Card | Yes | Phải khớp `species`; đơn giá và thời lượng tự động tính dựa trên `weightKg` và `coatType`. |
| Dịch vụ cộng thêm | `addonIds` | `Array<String>` | Checkbox Cards | No | Tối đa `5` add-ons; mỗi add-on cộng thêm tiền và thời lượng (`durationMinutes`) vào tổng lịch hẹn. |
| Nhân viên Groomer | `groomerId` | `String \| 'ANY'` | Avatar Card Select | Yes | Mặc định `'ANY'` (hệ thống tự gán groomer rảnh); nếu chọn đích danh, lọc slot theo lịch làm việc của groomer đó. |
| Ngày đặt lịch | `bookingDate` | `Date` | Calendar Datepicker | Yes | Trong khoảng `[today, today + 30 ngày]`; nếu chọn hôm nay, chỉ cho chọn slot cách hiện tại tối thiểu `2 giờ`. |
| Khung giờ hẹn | `timeSlot` | `String (HH:mm)` | Time Slot Grid | Yes | Chỉ cho click slot có `availableCapacity > 0`; khi bấm Xác nhận hệ thống kiểm tra lock slot atomically tránh double-booking. |
| Ghi chú cho Groomer | `specialNotes` | `String` | Textarea | No | Tối đa `300` ký tự (VD: *bé nhát nước, không dùng dầu xả hương bạc hà*). |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng:**
     - `"Đặt lịch và thanh toán"` -> mở popup rà soát lịch và phương thức PayOS. Tài khoản đăng nhập dùng thông tin liên hệ từ hồ sơ; khách chưa đăng nhập nhập họ tên/số điện thoại và có thể nhập email trong popup. Khi xác nhận, yêu cầu đăng nhập nếu cần, khôi phục bản nháp rồi gửi thông tin vào checkout PayOS. Backend tạo Grooming Order và booking giữ slot trong transaction checkout.
     - `"Xem tất cả lịch hẹn của tôi"` -> `/account/overview?tab=bookings` (`10`).
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Skeleton cho danh sách dịch vụ khi đổi Pet/Chi nhánh và skeleton cho Time Slot Grid khi đổi ngày (`GET /grooming/slots`).
     - `Empty State`: Nếu ngày đã chọn không còn bất kỳ slot trống nào, hiển thị `"Ngày [DD/MM] đã kín lịch tại chi nhánh này"` kèm gợi ý các ngày kế tiếp còn trống gần nhất (`"Xem ngày trống tiếp theo"`).
     - `Error State`: Nếu slot vừa bị người khác đặt ngay trước lúc bấm xác nhận (`409 SLOT_CONFLICT`), hiển thị Alert rõ ràng và tự động refresh Time Slot Grid để user chọn lại giờ khác mà không mất dữ liệu form.
     - `Out of Stock`: Tương đương trạng thái **Slot Hết chỗ / Groomer bận** — các nút giờ đã hết hiển thị xám, gạch ngang hoặc badge `"Kín lịch"` và bị disable.
     - `Payment Failed / Retry`: Nếu PayOS thất bại, không giữ booking/slot đã tạo; khách có thể kiểm tra slot còn trống rồi thử checkout lại.

---

### Screen 10 — My Account / Overview, Notifications & Preferences

1. **Metadata:**
   - **Screen ID:** `10`
   - **Tên màn hình:** My Account / Overview, Notifications & Preferences
   - **Route:** `/account/overview` *(hỗ trợ `?tab=overview|pets|orders|bookings|notifications|preferences`)*
   - **Breadcrumb:** `Home / My account / Overview`
   - **Access Level:** Authenticated Customer (Guest -> Redirect `/login?redirect=/account/overview`)
   - **Nhóm Dev phụ trách:** **C1 & C3** — File: `frontend/src/pages/customer/account-overview.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Là trung tâm điều khiển cá nhân của khách hàng: xem thông tin tài khoản, quản lý **hồ sơ các thú cưng**, xem nhanh **thông báo nhắc trước 3 ngày / biến động đơn & lịch hẹn Grooming**, thiết lập tùy chỉnh nhận thông báo và truy cập nhanh tới `07 My Subscription`, `08 Order Tracking`, `09 Grooming`.

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Account Header & Sidebar / Tabs Navigation:**
      - Avatar/Initials, Tên khách hàng, Email, Số điện thoại, Badge thành viên.
      - Điều hướng tab/menu: `Tổng quan (Overview)`, `Hồ sơ thú cưng (My Pets)`, `Đơn hàng (Orders)`, `Lịch hẹn Grooming (Bookings)`, `Thông báo (Notifications — có badge đếm chưa đọc)`, `Tùy chỉnh & Địa chỉ (Preferences)`.
   2. **KPI & Quick Alerts Row (Trên tab Overview):**
      - 3–4 Quick Cards: `Gói Box đang chạy` (link `-> 07`), `Đơn hàng gần nhất` (link `-> 08`), `Lịch Grooming sắp tới` (link `-> 09` hoặc tab Bookings), `Thông báo chưa đọc`.
      - **Important Notification Highlight:** Nếu có thông báo `RENEWAL_DUE`, hiển thị card nổi bật dẫn tới `07` để mua gói mới.
   3. **My Pets Grid Section:**
      - Hiển thị danh sách thẻ thú cưng đã lưu (Tên, Loài, Giống, Tuổi, Cân nặng, Tag dị ứng), nút `"Tạo Box cho bé"` (`-> 05`), `"Đặt Grooming"` (`-> 09`), `"Chỉnh sửa"` (`-> 04?editPetId=...`), và nút `"+ Thêm thú cưng mới"` (`-> 04`).
   4. **Recent Orders & Grooming Bookings Summary:**
      - *Danh sách đơn hàng gần đây:* Mã đơn (`SB-10281`), Ngày, Loại đơn, Tổng tiền, Status Pill (`OrderStatus`), nút `"Theo dõi"` (`-> 08`).
      - *Danh sách lịch hẹn Grooming:* Mã lịch (`GR-...`), Tên Pet, Chi nhánh, Dịch vụ, Thời gian hẹn, Status Pill (`ServiceBookingStatus`), nút `"Hủy lịch"` (nếu `PENDING`/`CONFIRMED` trước giờ quy định) hoặc `"Đặt lại"` (`-> 09`), và nút xem biên lai (`-> 08` nếu có `orderCode`).
   5. **Notifications & Preferences Section:**
      - *Notifications Feed:* Lọc Tất cả / Chưa đọc, nút `"Đánh dấu tất cả đã đọc"`. Các loại thông báo: `SUBSCRIPTION_CYCLE_DELIVERY`, `RENEWAL_DUE`, `PAYMENT_ALERT`, `ORDER_UPDATE`, `GROOMING_REMINDER`.
      - *Preferences & Saved Addresses:* Cập nhật thông tin cá nhân (`fullName`, `phoneNumber`), tùy chỉnh thông báo đơn hàng/lịch hẹn, quản lý sổ địa chỉ giao hàng.

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Họ và tên khách hàng | `fullName` | `String` | Text Input | Yes | `2–100` ký tự; không chứa ký tự điều khiển. |
| Email tài khoản | `email` | `String` | Read-only Text Input | Yes | Định danh đăng nhập chính (`EmailStr`); không cho đổi trực tiếp ở tab cơ bản để đảm bảo bảo mật. |
| Số điện thoại | `phoneNumber` | `String` | Tel Input | Yes | Định dạng SĐT Việt Nam `10` chữ số (`03/05/07/08/09xxxxxxxx`). |
| Nhận email nhắc trước 3 ngày | `notifyEmailBeforeBilling` | `Boolean` | Toggle Switch | Yes | Mặc định `true`; hiển thị cảnh báo khuyến nghị giữ bật nếu user có gói Subscription `ACTIVE`. |
| Nhận thông báo cập nhật đơn & lịch | `notifyOrderAndGrooming` | `Boolean` | Toggle Switch | No | Mặc định `true`. |
| Nhận tin khuyến mãi cá nhân hóa | `notifyMarketing` | `Boolean` | Toggle Switch | No | Mặc định `false` (Opt-in). |
| Danh sách thông báo | `notifications` | `Array<Object>` | Interactive Feed List | No | Mỗi item gồm `{ id, type, title, message, isRead, actionUrl, createdAt }`; click item gọi `PATCH /notifications/:id/read` và điều hướng `actionUrl`. |
| Địa chỉ giao hàng mặc định | `defaultAddressId` | `String (UUID)` | Radio Card in Address Book | No | Chỉ định 1 địa chỉ mặc định để pre-fill nhanh trên Screen 06. |
| Bộ lọc trạng thái lịch hẹn | `bookingStatusFilter` | `Enum (ServiceBookingStatus \| 'ALL')` | Filter Pills | No | Mặc định `'ALL'`; lọc trên tab Bookings. |
| Lý do hủy lịch Grooming | `cancelBookingReason` | `String` | Textarea (Modal) | Conditional | Bắt buộc nhập `5–200` ký tự khi hủy lịch hẹn; chỉ cho hủy trước giờ hẹn tối thiểu `4 giờ` (nếu trễ hơn hướng dẫn gọi hotline `1900 8868`). |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng:**
     - Click `"Quản lý gói định kỳ"` -> `/account/subscriptions` (`07`).
     - Click `"Theo dõi đơn hàng"` -> `/account/orders/:orderCode` (`08`).
     - Click `"+ Thêm thú cưng"` -> `/pet-profile/create` (`04`).
     - Click `"Tạo Box cho bé"` trên thẻ Pet -> `/pet-profile/build-box?petId=...` (`05`).
     - Click `"Đặt Grooming cho bé"` -> `/grooming/book?petId=...` (`09`).
     - Click thông báo `RENEWAL_DUE` -> `/account/subscriptions` (`07`).
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Skeleton riêng cho từng tab (`Overview`, `My Pets`, `Orders`, `Bookings`, `Notifications`) khi chuyển tab.
     - `Empty State`:
       - Chưa có Pet: `"Chưa có hồ sơ thú cưng"` + CTA `"Tạo hồ sơ đầu tiên"` (`-> 04`).
       - Chưa có Đơn hàng: `"Bạn chưa có đơn hàng nào"` + CTA `"Khám phá cửa hàng"` (`-> 02`).
       - Chưa có Lịch Grooming: `"Chưa có lịch hẹn Spa"` + CTA `"Đặt lịch ngay"` (`-> 09`).
       - Không có thông báo: `"Bạn đã xem hết tất cả thông báo"`.
     - `Error State`: Lỗi lưu Preferences hoặc lỗi tải tab -> thông báo inline kèm nút `"Thử lại"`, giữ nguyên thay đổi form chưa lưu.
     - `Out of Stock`: Không phát sinh trực tiếp (nếu bấm `"Mua lại"` từ lịch sử đơn tới `06`, Screen 06 sẽ kiểm tra tồn kho).
     - `Payment Failed / Retry`: Hiển thị trạng thái thất bại của Payment/Order và CTA thử lại PayOS nếu giao dịch còn có thể khôi phục.

---

### Screen 11 — Customer Login

1. **Metadata:**
   - **Screen ID:** `11`
   - **Tên màn hình:** Customer Login
   - **Route:** `/login` *(hỗ trợ `?redirect=/...`)*
   - **Breadcrumb:** `Home / Login`
   - **Access Level:** Public (Unauthenticated; nếu đã login tự động redirect về `/` hoặc `redirect`)
   - **Nhóm Dev phụ trách:** **C1 (Xác thực)** — File: `frontend/src/pages/customer/auth/login.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Xác thực tài khoản khách hàng bằng Email & Mật khẩu (khớp endpoint `POST /auth/login` của FastAPI backend trả về JWT `access_token`), bảo toàn ngữ cảnh đang dở dang (Guest Pet Profile Draft, Guest Cart, hoặc Grooming Draft) và điều hướng chính xác về trang đích (`?redirect=`).

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Auth Minimal Header (`AuthLayout`):**
      - Logo `SENBOX` (`-> /`) và thông điệp ngắn gọn về giá trị thành viên.
   2. **Centered Auth Card (hoặc 2-Column Split Card trên Desktop với ảnh minh họa thú cưng):**
      - Tiêu đề `"Đăng nhập SenBox"`, mô tả ngữ cảnh nếu đi từ Auth Gate (VD: `"Đăng nhập để lưu Box của bé và hoàn tất thanh toán"`).
      - Form inputs: Email, Mật khẩu (có nút Show/Hide password), Checkbox `"Ghi nhớ đăng nhập"`, Link `"Quên mật khẩu?"`.
      - **Primary CTA:** `"Đăng nhập"`.
      - Divider `"Hoặc"` + Link chuyển sang đăng ký: `"Chưa có tài khoản? Đăng ký ngay"` (`-> 12`, giữ nguyên `?redirect=` query param).

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Email đăng nhập | `email` | `String` | Email Input | Yes | Chuẩn `EmailStr`, trim khoảng trắng, lowercase trước khi gửi `POST /auth/login`. |
| Mật khẩu | `password` | `String` | Password Input (Toggle visibility) | Yes | Độ dài tối thiểu `1` ký tự khi login (khớp `LoginRequest` backend: `min_length=1, max_length=128`); không trim khoảng trắng trong password. |
| Ghi nhớ phiên | `rememberMe` | `Boolean` | Checkbox | No | Mặc định `false`; quyết định lưu token ở `localStorage` hay `sessionStorage` theo chính sách bảo mật phiên. |
| Đường dẫn quay lại | `redirectUrl` | `String` | Query Param (`?redirect=`) | No | Phải validate là internal relative path (bắt đầu bằng `/`, không bắt đầu bằng `//`) để chống Open Redirect; mặc định `/`. |
| Dữ liệu nháp Guest | `guestDraftPayload` | `Object \| null` | System Background Sync | No | Đọc `senbox_guest_pet_draft`, `senbox_guest_box_draft`, `senbox_guest_cart` từ `localStorage` để gọi API merge ngay khi nhận `access_token`. |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng:**
     - Submit `"Đăng nhập"` -> `POST /auth/login` -> lưu `access_token` -> chạy `syncGuestDrafts()` nếu có dữ liệu Guest -> redirect về `redirectUrl` (VD: `/checkout`, `/grooming/book`, `/account/overview`).
     - Click `"Đăng ký ngay"` -> `/register` (kèm `?redirect=...` nếu có) (`12`).
     - Click `"Quên mật khẩu?"` -> mở modal/flow khôi phục mật khẩu qua email.
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Disable toàn bộ input và nút `"Đăng nhập"`, hiển thị loading spinner `"Đang xác thực..."` khi gọi `POST /auth/login` và đồng bộ draft.
     - `Empty State`: Không áp dụng (form luôn sẵn sàng nhập); nếu field bắt buộc để trống khi blur/submit, hiện lỗi inline `"Vui lòng nhập email/mật khẩu"`.
     - `Error State`:
       - `401 Unauthorized`: Hiển thị Alert lỗi chung `"Email hoặc mật khẩu không chính xác"` (không tiết lộ email có tồn tại hay không).
       - `422 Unprocessable Entity`: Highlight field sai định dạng email.
       - `500 / Network Error`: `"Hệ thống đang bận, vui lòng thử lại sau"`.
     - `Out of Stock` / `Payment Failed / Retry`: Nếu sau khi login và merge giỏ hàng phát hiện item hết hàng, vẫn điều hướng về `/checkout` (`06`) để Screen 06 xử lý thông báo hết hàng cụ thể.

---

### Screen 12 — Customer Register

1. **Metadata:**
   - **Screen ID:** `12`
   - **Tên màn hình:** Customer Register
   - **Route:** `/register` *(hỗ trợ `?redirect=/...`)*
   - **Breadcrumb:** `Home / Register`
   - **Access Level:** Public (Unauthenticated; nếu đã login tự động redirect về `/` hoặc `redirect`)
   - **Nhóm Dev phụ trách:** **C1 (Xác thực)** — File: `frontend/src/pages/customer/auth/register.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Cho phép khách hàng mới tạo tài khoản nhanh chóng để lưu hồ sơ thú cưng, đăng ký Box định kỳ, tích hợp thanh toán và theo dõi đơn hàng/lịch hẹn.
   - Khớp validation của backend `POST /auth/register` (`email`, `password` 8–128 ký tự) đồng thời hỗ trợ thu thập thông tin liên hệ cơ bản và đồng bộ Guest Draft ngay sau khi đăng ký.

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Auth Minimal Header (`AuthLayout`):**
      - Logo `SENBOX` (`-> /`).
   2. **Centered Registration Card:**
      - Tiêu đề `"Tạo tài khoản SenBox"`, banner nhỏ nếu đang giữ Guest Draft (`"Hoàn tất đăng ký để lưu hồ sơ thú cưng & giỏ hàng của bạn"`).
      - Form inputs:
        - Họ và tên (`fullName`)
        - Email (`email`)
        - Số điện thoại (`phoneNumber`)
        - Mật khẩu (`password` — kèm thanh đo độ mạnh mật khẩu & checklist `8–128 ký tự`)
        - Xác nhận mật khẩu (`confirmPassword`)
        - Checkbox đồng ý Điều khoản sử dụng & Chính sách bảo mật (`agreeTerms`)
      - **Primary CTA:** `"Tạo tài khoản"`.
      - Link chuyển đổi: `"Đã có tài khoản? Đăng nhập"` (`-> 11`, giữ nguyên `?redirect=`).

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Họ và tên | `fullName` | `String` | Text Input | No *(hoặc Yes ở UI mở rộng)* | `2–100` ký tự; gửi cập nhật profile sau bước `POST /auth/register` (hiện tại `RegisterRequest` backend nhận `email`, `password` nên frontend/backend cần đồng bộ mở rộng schema hoặc gọi update profile kế tiếp). |
| Email | `email` | `String` | Email Input | Yes | Chuẩn `EmailStr`; kiểm tra trùng lặp ở backend trả về `409 Conflict`. |
| Số điện thoại | `phoneNumber` | `String` | Tel Input | No *(khuyến nghị điền)* | Nếu nhập: `10` chữ số chuẩn VN (`03/05/07/08/09`). |
| Mật khẩu | `password` | `String` | Password Input | Yes | Độ dài **bắt buộc từ `8` đến `128` ký tự** (khớp `RegisterRequest` của FastAPI backend); khuyến nghị có chữ hoa, chữ thường và số. |
| Xác nhận mật khẩu | `confirmPassword` | `String` | Password Input | Yes | Phải khớp chính xác 100% với `password`; validate real-time khi rời ô nhập. |
| Đồng ý điều khoản | `agreeTerms` | `Boolean` | Checkbox | Yes | Bắt buộc `true` mới kích hoạt submit. |
| Đường dẫn quay lại | `redirectUrl` | `String` | Query Param (`?redirect=`) | No | Validate internal path an toàn; mặc định `/` (hoặc `/checkout` nếu đến từ Auth Gate). |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng:**
     - Submit `"Tạo tài khoản"` -> `POST /auth/register` (`201 Created`) -> tự động gọi `POST /auth/login` lấy `access_token` -> chạy `syncGuestDrafts()` -> chuyển hướng về `redirectUrl` (hoặc `/pet-profile/create` nếu người dùng mới chưa có draft nào và chọn nút gợi ý).
     - Click `"Đăng nhập"` -> `/login` (kèm `?redirect=...`) (`11`).
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Disable form và hiển thị `"Đang tạo tài khoản..."` trong lúc gọi `register -> auto-login -> merge draft`.
     - `Empty State`: Hiển thị hướng dẫn rule mật khẩu (`8–128 ký tự`) ngay dưới ô nhập trước khi user gõ.
     - `Error State`:
       - `409 Conflict`: Hiển thị inline error dưới ô Email: `"Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác"` kèm link nhanh sang `11`.
       - `422 Unprocessable Entity`: Hiển thị chi tiết lỗi từng trường.
       - Nếu đăng ký thành công nhưng bước `auto-login` hoặc `merge draft` lỗi mạng, hiển thị thông báo rõ ràng và điều hướng sang `11` để không mất tài khoản vừa tạo.
     - `Out of Stock` / `Payment Failed / Retry`: Không phát sinh trực tiếp tại trang đăng ký.

---

### Screen 13 — Payment Gateway / Checkout Processing

1. **Metadata:**
   - **Screen ID:** `13`
   - **Tên màn hình:** Payment Gateway / Checkout Processing
   - **Route:** `/payment/:transactionId`
   - **Breadcrumb:** `Home / Payment`
   - **Access Level:** Authenticated Customer (chỉ chủ sở hữu của `transactionId`)
   - **Nhóm Dev phụ trách:** **C1 (Thanh toán)** — File: `frontend/src/pages/customer/payment-processing.tsx`

2. **Mục tiêu nghiệp vụ (Screen Purpose):**
   - Xử lý Payment PayOS cho checkout bán lẻ, Box hoặc Grooming; mỗi payment liên kết Order tương ứng, trạng thái cập nhật qua webhook và kết quả điều hướng theo loại đơn (đơn hàng, gói đăng ký hoặc lịch hẹn).

3. **Cấu trúc bố cục & Thành phần UI (Layout Sections & UI Components):**
   1. **Minimal Focus Payment Header:**
      - Logo `SENBOX`, Badge `"Kết nối bảo mật SSL / PCI-DSS Partner"`, Đồng hồ đếm ngược phiên thanh toán (`15:00`), Hotline hỗ trợ `1900 8868`.
   2. **Payment Processing Center Card (`max-w-2xl mx-auto`):**
      - *Payment Summary:* Mã Payment, danh sách Order được thanh toán, số tiền cần thanh toán (`amountVnd`) và PayOS.
      - *Active Gateway Area (theo phương thức):*
        - Hiển thị hướng dẫn/QR hoặc trang checkout từ PayOS và liên kết mở `gatewayCheckoutUrl`.
        - Thanh trạng thái real-time: `"Đang chờ xác nhận từ cổng thanh toán..."` (tự động polling trạng thái mỗi `3 giây`).
   3. **Result Overlay / State View (Ngay trên Screen 13 khi có kết quả cuối):**
      - **Success View:** Icon thành công, mã Payment và các Order liên kết, đếm ngược `3 giây` tự chuyển tới đơn hàng hoặc lịch Grooming kèm nút điều hướng ngay.
      - **Failed / Expired View:** Mã lỗi từ PayOS (`failureReason`), nút thử lại nếu Payment còn hiệu lực hoặc quay về giỏ hàng.

4. **Bảng đặc tả trường dữ liệu (Data Fields & Validation Specification):**

| Field Name (UI Label) | Key / Field ID | Data Type | Input Control | Required | Validation Rules & Business Logic |
|---|---|---|---|---|---|
| Mã Payment | `paymentId` | `String (UUID)` | Route Param | Yes | Kiểm tra tồn tại và thuộc `userId` hiện tại; nếu không khớp trả `404/403`. |
| Mã Payment | `paymentId` | `String (UUID)` | Route Param | Yes | Chỉ chủ sở hữu Payment được xem/truy cập payment. |
| Các Order liên kết | `orders` | `Array<Order>` | Order Summary | Yes | Một Payment có thể liên kết nhiều Order qua `payment_orders`. |
| Số tiền thanh toán (VNĐ) | `amountVnd` | `Number` | Display Currency | Yes | Số nguyên do backend tính từ các Order; không cho client chỉnh sửa. |
| Phương thức thanh toán | `paymentMethod` | `Enum ('PAYOS')` | Display Badge | Yes | Giao dịch online được xử lý qua PayOS. |
| Trạng thái thanh toán | `paymentStatus` | `Enum ('PENDING' \| 'PAID' \| 'FAILED' \| 'CANCELLED')` | Display State | Yes | Webhook PayOS là nguồn xác nhận kết quả thanh toán. |
| Thời điểm hết hạn thanh toán | `expiresAt` | `Datetime` | Countdown Timer | Yes | Theo hạn checkout được backend/PayOS cấp. |
| Đường dẫn cổng thanh toán ngoài | `gatewayCheckoutUrl` | `String (URL)` | External Redirect Button | Conditional | URL checkout PayOS do backend tạo; return về trang Payment. |
| Lý do thất bại | `failureReason` | `String \| null` | Error Banner | No | Hiển thị thông điệp thân thiện từ gateway (VD: *Số dư ví không đủ*, *Giao dịch bị hủy bởi người dùng*, *Hết thời gian chờ*). |

5. **Tương tác & Trạng thái màn hình (User Actions, States & Edge Cases):**
   - **CTAs & Điều hướng theo kết quả `SUCCESS`:**
    - Đơn Retail mở `/account/orders/:orderCode` (`08`), Box mở `/account/subscriptions` (`07`), Grooming mở `/account/overview?tab=bookings` (`10`).
   - **UI States bắt buộc:**
     - `Loading (Skeleton)`: Hiển thị Payment Card skeleton trong khi tải Payment hoặc khi quay về từ PayOS và chờ webhook xác nhận.
     - `Empty State`: Nếu `paymentId` không tồn tại hoặc không thuộc tài khoản hiện tại -> hiển thị `"Không tìm thấy giao dịch"` + nút `"Về trang chủ"` (`-> 01`) và `"Kiểm tra đơn hàng"` (`-> 10`).
     - `Error State`: Nếu không tải được trạng thái Payment, hiển thị `"Đang đồng bộ lại kết quả thanh toán..."` để tránh báo lỗi giả; nếu webhook đã thanh toán nhưng cập nhật Order chưa hoàn tất, không yêu cầu khách thanh toán lại.
     - `Out of Stock`: Kiểm tra tồn kho và slot trong quá trình tạo checkout; không khẳng định hoàn tiền tự động nếu chưa có chính sách hoàn tiền/API tương ứng.
     - `Payment Failed / Retry`: Khi Payment chưa thành công, hiển thị `failureReason` và cho phép thử lại PayOS theo trạng thái checkout hoặc quay về giỏ để chỉnh sửa.

---

## Phần 4: Quy ước dữ liệu dùng chung (Shared Data Dictionary & Enums)

Để tránh sai lệch dữ liệu giữa 3 nhóm **C1**, **C2**, **C3** (Frontend TypeScript types, Backend Pydantic schemas, SQLAlchemy models, và Database migrations), tất cả các module **bắt buộc dùng chung** tập hằng số và kiểu dữ liệu chuẩn hóa dưới đây.

### 4.1 Hồ sơ thú cưng & Cá nhân hóa (Pet Profile & Box Enums)

| Enum Name | Giá trị chuẩn (Backend / Frontend) | Nhãn hiển thị (UI Label) | Ghi chú nghiệp vụ |
|---|---|---|---|
| **`PetSpecies`** | `DOG` | Chó | Dùng lọc sản phẩm, giống loài, thuật toán gợi ý Box & gói Grooming. |
| | `CAT` | Mèo | Dùng lọc sản phẩm, giống loài, thuật toán gợi ý Box & gói Grooming. |
| **`PetAgeGroup`** | `PUPPY_KITTEN` | Chó con / Mèo con (≤ 12 tháng) | Áp dụng công thức dinh dưỡng tăng trưởng. |
| | `ADULT` | Trưởng thành (1 – 7 tuổi) | Công thức duy trì cân nặng & sức khỏe. |
| | `SENIOR` | Lớn tuổi (> 7 tuổi) | Công thức hỗ trợ khớp, thận & tiêu hóa nhẹ. |
| **`CoatType`** | `SHORT` | Lông ngắn | Thời gian Grooming tiêu chuẩn. |
| | `MEDIUM` | Lông trung bình | |
| | `LONG` | Lông dài | Gợi ý thêm lược/dưỡng lông và thời lượng Grooming dài hơn. |
| | `DOUBLE_COAT` | Lông kép / Dày (Corgi, Husky...) | Phụ phí/thời lượng Grooming riêng khi chải rụng lông. |
| | `CURLY` | Lông xoăn (Poodle, Bichon...) | Gợi ý dịch vụ cắt tỉa tạo kiểu. |
| | `HAIRLESS` | Không lông / Lông sát | Gợi ý sữa tắm dưỡng ẩm da nhạy cảm. |
| **`AllergyTags`** | `CHICKEN` | Thịt gà / Gia cầm | **Hard Exclusion Filter** trên Screen 02, 03, 05, 07. |
| | `BEEF` | Thịt bò | |
| | `FISH_SEAFOOD` | Cá & Hải sản | |
| | `GRAIN_GLUTEN` | Ngũ cốc / Gluten | |
| | `DAIRY` | Sữa & Chế phẩm sữa | |
| | `SOY` | Đậu nành | |
| | `CORN` | Ngô (Bắp) | |
| | `EGG` | Trứng | |
| | `ARTIFICIAL_COLOR` | Hương liệu / Phẩm màu nhân tạo | |
| | `NONE` | Không có tiền sử dị ứng | Độc lập với các tag trên; chọn `NONE` thì bỏ các tag khác. |
| **`BoxSlotCategory`** | `DRY_FOOD` | Thức ăn hạt khô | Nhóm bắt buộc trong thuật toán Box. |
| | `WET_FOOD_PATE` | Pate & Thức ăn ướt | Danh mục sản phẩm gợi ý cho Box. |
| | `LITTER_HYGIENE` | Cát vệ sinh / Tã lót | Tự động map Cát (Mèo) hoặc Tã/Khử mùi (Chó). |
| | `TOY_TREAT` | Đồ chơi & Snack thưởng | Nhóm làm giàu trải nghiệm hàng tháng. |

---

### 4.2 Chu kỳ, Trạng thái Gói định kỳ & Đơn hàng (Subscription & Order Enums)

| Enum Name | Giá trị chuẩn (Backend / Frontend) | Nhãn hiển thị (UI Label) | Quy tắc chuyển trạng thái & Hiển thị |
|---|---|---|---|
| **`SubscriptionFrequencyDays`** | `30` | Mỗi 30 ngày (Hàng tháng) | Chu kỳ giao mặc định; sản phẩm Box được giảm 10% so với giá bán lẻ. |
| | `45` | Mỗi 45 ngày | Tự động scale lượng hạt/pate/cát tương ứng 1.5 tháng. |
| | `60` | Mỗi 60 ngày | Tự động scale lượng hạt/pate/cát tương ứng 2 tháng. |
| **`SubscriptionStatus`** | `ACTIVE` | Đang hoạt động | Giao các chu kỳ đã thanh toán theo lịch. |
| | `PAUSED` | Tạm dừng | Tạm dừng chu kỳ giao; cho phép **Resume**. |
| | `CANCELLED` | Đã hủy | Không còn chu kỳ chưa dùng; các order giao đã tạo vẫn theo dõi bình thường. |
| | `RENEWAL_DUE` | Chờ mua gói mới | Đã dùng hết chu kỳ trả trước; khách cần chủ động thanh toán gói tiếp theo. |
| | `PAYMENT_FAILED` | Gia hạn thủ công lỗi | Payment PayOS của gói mới thất bại; khách có thể thử lại thủ công. |
| **`OrderStatus`** | `PENDING_PAYMENT` | Chờ thanh toán | Đơn online chưa hoàn tất thanh toán tại `13`; có thể bấm Thanh toán lại hoặc Hủy. |
| | `CONFIRMED` | Đã xác nhận | Đã thanh toán thành công (hoặc đã xác nhận đơn `COD`); còn cho phép hủy trước khi đóng gói. |
| | `PACKING` | Đang đóng gói | Kho đã giữ hàng và đang đóng gói; không cho phép khách tự hủy online. |
| | `SHIPPING` | Đang giao hàng | Đã bàn giao đơn vị vận chuyển, có `trackingNumber`. |
| | `DELIVERED` | Giao thành công | Hoàn tất đơn hàng; kích hoạt đánh giá sản phẩm (`03`) và nút Mua lại. |
| | `CANCELLED` | Đã hủy | Đơn bị hủy bởi khách hàng hoặc hệ thống (hết hạn thanh toán / hoàn tiền). |

---

### 4.3 Dịch vụ Grooming & Thanh toán (Grooming & Payment Enums)

| Enum Name | Giá trị chuẩn (Backend / Frontend) | Nhãn hiển thị (UI Label) | Ghi chú nghiệp vụ |
|---|---|---|---|
| **`ServiceBookingStatus`** | `PENDING` | Chờ xác nhận | Lịch mới tạo (đang chờ thanh toán giữ chỗ hoặc chờ nhân viên Admin `A6` xác nhận). |
| | `CONFIRMED` | Đã xác nhận | Lịch đã được giữ chỗ chắc chắn và gán Groomer. |
| | `IN_PROGRESS` | Đang thực hiện | Bé đang được tắm/cắt tỉa tại Spa (cập nhật từ Admin `A6`). |
| | `COMPLETED` | Hoàn thành | Dịch vụ đã kết thúc thành công. |
| | `NO_SHOW` | Khách không đến | Quá giờ hẹn khách không tới (Admin `A6` đánh dấu). |
| | `CANCELLED` | Đã hủy | Khách hàng hủy trước giờ quy định hoặc hệ thống hủy do hết thời gian giữ slot. |
| **`PaymentMethod`** | `PAYOS` | Thanh toán trực tuyến PayOS | Dùng cho checkout online gồm một hoặc nhiều loại Order. |
| | `COD` | Thanh toán khi nhận hàng | Chỉ áp dụng nếu checkout chỉ chứa Order sản phẩm lẻ. |
| **`PaymentStatus`** | `PENDING` | Đang chờ thanh toán | PayOS checkout đã được tạo, đang chờ webhook. |
| | `PAID` | Đã thanh toán | Payment thành công; các Order liên kết được xử lý tương ứng. |
| | `FAILED` | Thất bại | Payment không hoàn tất; cho phép thử thanh toán lại theo trạng thái đơn. |
| | `UNPAID` | Chưa thanh toán | Trạng thái Payment của đơn COD. |

---

### 4.4 Quy ước đặt tên Key & Format chuẩn Cross-Team (API & Frontend Contract)

1. **Naming Convention:**
   - JSON payload dùng các tên trường **`snake_case`** theo Pydantic schemas và API hiện tại; UI có thể ánh xạ sang camelCase trong state nội bộ.
2. **Định dạng dữ liệu chuẩn:**
   - **Tiền tệ (`amountVnd`, `unitPrice`):** Số nguyên (`integer`), đơn vị `VNĐ` (VD: `450000`, hiển thị `450.000₫`), không dùng số thực để tránh sai số làm tròn.
   - **Thời gian (`nextBillingDate`, `createdAt`, `bookingDate`):** Chuẩn ISO-8601 UTC từ API (`2026-12-05T09:00:00Z`), hiển thị trên UI theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`, `UTC+7`).
   - **Mã định danh hiển thị (Human-readable Codes):**
     - Đơn hàng: `SB-XXXXX` (VD: `SB-10281`)
     - Giao dịch thanh toán: `TX-XXXXX` (VD: `TX-20840`)
     - Lịch hẹn Grooming: `GR-XXXXX` (VD: `GR-30142`)
     - Gói Subscription: `SUB-XXXXX` (VD: `SUB-50012`)
3. **Quy tắc phân chia trách nhiệm tích hợp giữa 3 nhóm (C1, C2, C3):**
   - **C2** phát hành sản phẩm bán lẻ từ `01, 02, 03` vào giỏ cho `06 Cart + Checkout`; `04, 05` gửi Box trực tiếp tới `13 Payment`, không dùng giỏ.
   - **C3** gửi thông tin booking Grooming từ `09` trực tiếp tới `13 Payment`; checkout tạo Grooming Order/booking và liên kết Payment.
   - **C1** chịu trách nhiệm bảo vệ Authenticated Routes, Auth Gate (`11`, `12`), merge Guest Cart sau khi đăng nhập, xử lý `06` & `13`, và cung cấp Notification Center / prepaid cycle delivery cho `07`, `08`, `10`.
