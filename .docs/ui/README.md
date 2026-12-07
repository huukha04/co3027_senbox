# SenBox UI – file Figma

| File | Nội dung |
| --- | --- |
| `new_customer.fig` | Trang `00 · Design System` (màu, chữ, nút, badge trạng thái, biểu mẫu, thẻ, header/footer) và `01 · Customer Prototype` gồm 22 màn hình, có liên kết prototype |
| `new_admin.fig` | Trang `00 · Design System` (thêm header và sidebar admin) và `01 · Admin Prototype` gồm 15 màn hình, có liên kết prototype |
| `customer.fig`, `admin.fig` | Bản thiết kế cũ, giữ lại để tham khảo |

## Mở file

Vào Figma → **Import** (hoặc kéo file `.fig` vào trang Drafts). Font cần có: **Be Vietnam Pro** và **Inter** (Google Fonts, Figma có sẵn), **JetBrains Mono** cho mã đơn.

Chạy prototype: chọn trang `01 · …` rồi bấm **Present**. Các luồng bắt đầu:

- Khách hàng: *Mua sắm* (Trang chủ), *Tạo Pet Box*, *Đặt lịch grooming*, *Tài khoản*.
- Admin: *Quản trị* (Đăng nhập), *Dashboard*, *Đơn hàng*.

## Màn hình

**Khách hàng:**
- C01 Trang chủ, C02 Cửa hàng, C03 Chi tiết sản phẩm
- C05 Hộp thú cưng, C07 Giỏ hàng & thanh toán, C08 Thanh toán QR (nút kiểm tra bị khóa và đếm ngược 1 phút), C09 Thanh toán thành công
- C10 Tra cứu đơn hàng, C11 Đặt lịch grooming
- C12 Blog, C13 Bài viết, C14 Hỗ trợ, C15 Chính sách
- C16–C19 Tài khoản (tổng quan, địa chỉ, hồ sơ thú cưng, gói định kỳ)
- C20 Thông báo, C21 Đăng nhập, C22 Đăng ký

**Admin:**
- A00 Đăng nhập
- A01 Dashboard: cảnh báo, nút mở nhanh lịch hẹn, biểu đồ 3 cột doanh thu theo loại
- A02 Đơn hàng, A03 Chi tiết đơn, A04 Giao dịch, A05 Vận đơn
- A06 Sản phẩm, A07 Tồn kho, A08 Quản lý Box, A09 Danh mục
- A10 Lịch hẹn grooming, A11 Dịch vụ, A12 Chi nhánh, A13 Mở lịch (cửa sổ 5 ngày)
- A14 Nhân sự

Bảng admin dùng tiêu đề có thể sắp xếp (↕, cột đang sắp xếp tô màu cam). Trạng thái dùng component `StatusBadge/…`: mỗi trạng thái một tông màu, khớp code.

## Dựng lại file

Các file `.fig` được sinh bằng script trong `generator/`. Script đọc và ghi trực tiếp định dạng `fig-kiwi` và dùng schema của `customer.fig` làm mẫu.

```bash
cd .docs/ui/generator
node customer.mjs ../customer.fig ../new_customer.fig ./assets
node admin.mjs ../customer.fig ../new_admin.fig
node validate.mjs ../new_customer.fig   # kiểm tra cấu trúc node
```

- Sửa token màu trong `kit.mjs` (`C`, khớp `frontend/src/index.css`).
- Sửa component trong `kit.mjs` / `ds.mjs`, màn hình trong `customer.mjs` / `admin.mjs`.
- `preview.mjs` xuất HTML xem nhanh từng màn hình để soát bố cục mà không cần mở Figma.
- Cần Node ≥ 23 (có sẵn zstd).

Giới hạn: Figma tự tính lại bố cục chữ và hình học khi mở file. Instance trên màn hình là các component dùng chung không đổi nội dung (header, footer, sidebar). Nút và thẻ có nội dung khác nhau được vẽ dạng frame cùng tên component.
