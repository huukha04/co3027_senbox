# SenBox – SEO cho trang public

Tài liệu này mô tả cách SEO được triển khai trong frontend (Vite + React SPA) và quy tắc khi thêm trang mới.

## Tổng quan

| Thành phần | Vị trí | Vai trò |
| --- | --- | --- |
| Thẻ mặc định | `frontend/index.html` | Title, description, Open Graph, Twitter card cho lần tải đầu và cho crawler không chạy JavaScript |
| Hook SEO | `frontend/src/components/common/seo.tsx` | `useSeo()` cho từng trang, `useSeoDefaults()` cho layout |
| Ảnh chia sẻ | `frontend/public/og-image.png` (1200×630), nguồn `og-image.svg` | Ảnh mặc định khi chia sẻ link lên Facebook, Zalo, X |
| Sitemap + robots | `frontend/seo/sitemap-plugin.ts` | Sinh `sitemap.xml` và `robots.txt` vào `dist/` khi `vite build` |
| Biến môi trường | `VITE_SITE_URL` | Origin public (ví dụ `https://senbox.vn`), dùng cho canonical, `og:url` và sitemap |

## Mỗi trang đặt những thẻ gì

`useSeo()` ghi vào `<head>`:

- `<title>`: `{Tiêu đề trang} | SenBox`. Trang chủ dùng `SenBox – Caring, delivered.`
- `meta description`: tối đa 300 ký tự, nên viết 120–160 ký tự.
- `link rel="canonical"`: origin + path, bỏ query và hash.
- `meta robots`: `index, follow` hoặc `noindex, nofollow`.
- Open Graph: `og:title`, `og:description`, `og:url`, `og:image`, `og:type`, `og:locale` (`vi_VN`/`en_US`), `og:site_name`.
- Twitter: `summary_large_image`.
- JSON-LD (`<script id="seo-json-ld">`) khi trang có dữ liệu có cấu trúc.

Tiêu đề và mô tả được dịch theo ngôn ngữ đang chọn, nằm trong map `translations` của chính trang đó (quy tắc localization trong `AGENTS.md`).

## Danh sách trang

| Trang | Path canonical | Index | JSON-LD |
| --- | --- | --- | --- |
| Trang chủ | `/` | ✓ | `Organization`, `WebSite` + `SearchAction` |
| Cửa hàng | `/products` | ✓ | `BreadcrumbList` |
| Danh mục | `/category/:slug` | ✓ | `BreadcrumbList` |
| Tìm kiếm / lọc (`?q=`, `?brand=`, giá, nhiều danh mục…) | `/products` | ✗ (noindex, vẫn follow link) | `BreadcrumbList` |
| Chi tiết sản phẩm | `/products/:slug` | ✓ | `Product` + `Offer` (giá VND, còn hàng), `BreadcrumbList` |
| Hộp thú cưng | `/pet-box` (cả `/pet-profile/build-box`) | ✓ | – |
| Đặt lịch grooming | `/grooming/book` | ✓ | – |
| Blog | `/blog` | ✓ | – |
| Bài blog | `/blog/:slug` | ✓ | `BlogPosting` |
| Hỗ trợ | `/support` | ✓ | `FAQPage` (sinh từ FAQ trên trang) |
| Chính sách (`/terms`, `/privacy`, `/delivery-policy`, `/returns`) | chính path | ✓ | – |
| Tra cứu đơn | `/track-order` | ✓ | – |
| Admin, tài khoản, checkout, thanh toán, đăng nhập/đăng ký, tạo hồ sơ thú cưng | – | ✗ | – |

Sản phẩm không tìm thấy và bài blog không tồn tại được đặt `noindex`.

## Cơ chế mặc định theo layout

- `CustomerLayout`, `AuthLayout` và `AdminLayout` gọi `useSeoDefaults()` trong `useLayoutEffect`. Hook này chạy trước effect của trang mỗi lần đổi route, nên trang không gọi `useSeo()` sẽ không giữ lại thẻ của trang trước.
- Các path private (`/admin`, `/account`, `/checkout`, `/payment`, `/login`, `/register`, `/pet-profile`) luôn bị đặt `noindex`. Danh sách nằm trong `isPrivatePath()` (`seo.tsx`) và phải khớp với `DISALLOWED` trong `sitemap-plugin.ts`.

## Sitemap và robots.txt

- Chỉ sinh khi `vite build`. Thiếu `VITE_SITE_URL` thì chỉ có `robots.txt`, không có sitemap.
- Route tĩnh và slug blog khai báo trong `STATIC_ROUTES`. **Khi thêm bài blog hoặc trang public mới, cập nhật danh sách này.**
- URL sản phẩm lấy từ `GET {VITE_SEO_API_URL || VITE_API_URL}/products` lúc build. Nếu API không truy cập được, build vẫn chạy và chỉ in cảnh báo. Build lại để cập nhật sản phẩm mới, hoặc chạy build định kỳ.
- `robots.txt` chặn các path private và trỏ tới sitemap.

## Thêm trang public mới

1. Trong component trang, ngay sau `const t = useTranslations(translations)`:
   ```tsx
   useSeo({
     title: t("Tên trang"),
     description: t("Mô tả 120–160 ký tự, có từ khóa chính và khu vực TP. Hồ Chí Minh."),
     path: "/duong-dan",
   })
   ```
2. Thêm key `en`/`vi` cho tiêu đề và mô tả vào map `translations` của trang.
3. Gọi `useSeo()` **trước** mọi `return` sớm (quy tắc hooks). Khi dữ liệu chưa tải xong, truyền giá trị tạm và đặt `noindex` nếu không tìm thấy.
4. Thêm path vào `STATIC_ROUTES` trong `frontend/seo/sitemap-plugin.ts`.
5. Trang private: thêm prefix vào `isPrivatePath()` và `DISALLOWED`.

## Hướng dẫn viết nội dung

- Tiêu đề: tối đa khoảng 60 ký tự, từ khóa chính đứng trước, không lặp "SenBox" vì hậu tố đã có.
- Mô tả: nêu lợi ích, loài (chó/mèo) và khu vực giao hàng TP. Hồ Chí Minh. Không nhồi từ khóa.
- Mỗi trang có một `h1` duy nhất, khớp ý với `<title>`.
- Ảnh sản phẩm luôn có `alt` là tên sản phẩm.
- Giọng văn theo `.docs/brand_identity/README.md`: ấm áp, rõ ràng, minh bạch về giá.

## Giới hạn và bước tiếp theo

- Đây là SPA: thẻ theo từng trang được đặt bằng JavaScript. Google render được JavaScript, nhưng crawler của Facebook/Zalo chỉ đọc `index.html`, nên link chia sẻ luôn hiện thẻ mặc định. Muốn mỗi sản phẩm có preview riêng khi chia sẻ, cần prerender (ví dụ `vite-plugin-prerender`) hoặc SSR, hoặc một edge function chèn thẻ OG theo URL.
- `hreflang` chưa dùng vì hai ngôn ngữ chung một URL (ngôn ngữ lưu ở client).
- Sau khi deploy: khai báo sitemap trong Google Search Console, kiểm tra bằng Rich Results Test (Product, FAQPage, BlogPosting) và Facebook Sharing Debugger.
