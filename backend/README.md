# SenBox Backend

Backend API của SenBox, xây dựng bằng FastAPI, SQLAlchemy và PostgreSQL. Backend
cung cấp xác thực email/mật khẩu, quản lý địa chỉ giao hàng và các endpoint
kiểm tra tình trạng ứng dụng/database.

## Công nghệ

- Python 3.12
- FastAPI và Uvicorn
- SQLAlchemy 2
- PostgreSQL với Psycopg 3
- Pydantic Settings
- JWT access token (HS256)
- Argon2 password hashing

## Cấu trúc chính

```text
backend/
├── app/
│   ├── core/
│   │   ├── config/       # Cấu hình ứng dụng và database
│   │   └── database/     # SQLAlchemy engine, Base, session và mixins
│   ├── features/
│   │   ├── auth/         # Model, schema, repository, use case, router
│   │   ├── admins/       # Tài khoản admin và xác thực riêng
│   │   ├── addresses/    # Địa chỉ giao hàng của user
│   ├── shared/
│   │   └── services/     # Password và token services
│   ├── main.py           # Khởi tạo FastAPI và database
│   └── router.py         # Ghép các feature router
├── tests/                # Unit tests
├── .env.example
├── requirements.txt
└── Dockerfile
```

## Cấu hình môi trường

Từ thư mục gốc repository, tạo `backend/.env` từ file mẫu (chỉ làm lần đầu):

```powershell
Copy-Item backend\.env.example backend\.env
```

Thiết lập các giá trị phù hợp với môi trường của bạn:

| Biến | Mô tả |
|---|---|
| `APP_NAME` | Tên ứng dụng trong OpenAPI |
| `APP_ENV` | Môi trường, ví dụ `development` hoặc `production` |
| `APP_PORT` | Port ứng dụng |
| `APP_DEBUG` | Bật/tắt debug |
| `APP_SECRET_KEY` | Secret dùng ký JWT; đặt giá trị ngẫu nhiên, tối thiểu 32 ký tự |
| `APP_ROOT_ADMIN_PASSWORD` | Mật khẩu bootstrap cho username `root`; bắt buộc cấu hình riêng để tạo root |
| `APP_CORS_ORIGINS` | Danh sách origin, phân cách bằng dấu phẩy |
| `APP_ACCESS_TOKEN_EXPIRE_MINUTES` | Thời hạn access token, mặc định 30 phút |
| `DB_TYPE` | SQLAlchemy URL scheme, ví dụ `postgresql+psycopg` |
| `DB_USER` | PostgreSQL username |
| `DB_PASSWORD` | PostgreSQL password |
| `DB_HOST` | PostgreSQL host |
| `DB_PORT` | PostgreSQL port |
| `DB_NAME` | Tên database |

Không commit file `.env` hoặc chia sẻ thông tin kết nối database.

## Chạy local

Đảm bảo PostgreSQL đang chạy, database đã được tạo và `backend/.env` trỏ đến
đúng database. Tạo virtual environment tại thư mục gốc repository:

```powershell
cd A:\Users\Workspace\co3027_senbox
python -m venv .venv
.\.venv\Scripts\Activate.ps1
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Ứng dụng đọc `.env` tương đối theo thư mục chạy, vì vậy hãy chạy Uvicorn trong
thư mục `backend`.

Khi khởi động, SQLAlchemy gọi `Base.metadata.create_all()` để tạo các bảng đã
được đăng ký với `Base` nếu chúng chưa tồn tại. PostgreSQL user cần quyền tạo
bảng trong schema `public` (thường là quyền `CREATE` trên schema). Để thêm bảng,
định nghĩa model kế thừa `Base` và đảm bảo model được import trước khi
`create_all()` chạy.

`create_all()` không cập nhật cấu trúc bảng đã tồn tại. Khi thay đổi cột hoặc
constraint của bảng hiện có, cần cập nhật schema database tương ứng.
Khi khởi động, `create_all()` tạo bảng `admins` nếu bảng chưa tồn tại.

Để khởi tạo root admin, tự thêm `APP_ROOT_ADMIN_PASSWORD` vào `backend/.env`
trước lần chạy đầu tiên. Tài khoản được tạo là username `root`; mật khẩu không
được lưu trong source code hoặc commit. Nếu biến môi trường chưa được đặt, ứng
dụng chạy nhưng sẽ ghi cảnh báo và chưa tạo root admin.

## Soft delete và khóa ngoại

Model có thể dùng `SoftDeleteMixin` để đánh dấu bản ghi đã xóa bằng cách đặt
`deleted_at`, thay vì xóa vật lý khỏi database. Các truy vấn thông thường cần
lọc `deleted_at IS NULL`; nếu không, dữ liệu đã xóa mềm vẫn xuất hiện.

Hạn chế dùng `ON DELETE CASCADE` cho quan hệ cần giữ lịch sử:

- Soft delete là thao tác `UPDATE`, nên không kích hoạt `ON DELETE CASCADE`.
- Xóa vật lý bản ghi cha có thể xóa vĩnh viễn các bản ghi con.
- Nếu cần xóa mềm cả dữ liệu liên quan, hãy cập nhật `deleted_at` rõ ràng trong
  use case/repository; không dựa vào cascade của database.

Chỉ dùng `ON DELETE CASCADE` khi chủ ý xóa vật lý dữ liệu con cùng bản ghi cha.
Với unique constraint trên dữ liệu xóa mềm, cân nhắc partial unique index chỉ
áp dụng cho bản ghi còn hoạt động, như index email trong model `User`.

## API

Swagger UI: `http://127.0.0.1:8000/docs`

### Đăng ký

`POST /auth/register`

```json
{
  "email": "user@example.com",
  "password": "strong-password"
}
```

- Thành công: `201 Created`, trả về `id`, `email` và `active_at`.
- Email đã đăng ký: `409 Conflict`.
- Email hoặc password không hợp lệ: `422 Unprocessable Entity`.
- Password dài từ 8 đến 128 ký tự.

### Đăng nhập

`POST /auth/login`

```json
{
  "email": "user@example.com",
  "password": "strong-password"
}
```

Thành công trả về `access_token`, `token_type`, `expires_in` (giây) và thông
tin user. Sai email hoặc password trả về `401 Unauthorized`.

### Đăng nhập bằng OTP và đặt lại mật khẩu

Khi `APP_EMAIL_OTP_ENABLED=true` và SMTP đã cấu hình:

- `POST /auth/otp/login/request` nhận `{"email":"user@example.com"}` và gửi
  mã OTP cho tài khoản đang hoạt động. Mã được xác minh qua
  `POST /auth/otp/verify`; endpoint chỉ cấp JWT sau khi mã hợp lệ. Phản hồi
  yêu cầu mã có cùng cấu trúc dù email chưa đăng ký để hạn chế dò tài khoản.
- `POST /auth/password-reset/request` nhận email và gửi mã nếu có tài khoản
  đang hoạt động.
- `POST /auth/password-reset/verify` nhận
  `{"challenge_id":"...","code":"123456","new_password":"new-password"}`.
  Mã hết hạn sau 5 phút, tối đa 5 lần nhập; đặt lại mật khẩu không tự đăng
  nhập. Đăng nhập lại bằng mật khẩu mới và hoàn tất OTP nếu được bật.

Các luồng yêu cầu email OTP và Redis rate limit hiện có. Đặt lại mật khẩu
không thu hồi các JWT đã phát hành; chúng còn hiệu lực đến khi hết hạn.

### Kiểm tra phiên đăng nhập

`GET /auth/session` kiểm tra access token customer trong header
`Authorization: Bearer <access_token>`. Token còn hiệu lực và user còn hoạt
động trả về `authenticated: true` cùng thông tin user. Không gửi token trả về
`authenticated: false`; token hết hạn hoặc không hợp lệ trả về
`401 Unauthorized`.

### Đăng nhập quản trị

`POST /auth/admin/login` nhận `username` và `password`, xác thực từ bảng
`admins`, rồi trả access token riêng cho admin.

### Cấp tài khoản admin

Admin đã đăng nhập có thể xem danh sách tại `GET /admin/admins`. Chỉ tài khoản
`root` được tạo nhân sự bằng `POST /admin/admins` với email. Hệ thống sinh
username và mật khẩu tạm thời, gửi thông tin qua SMTP, rồi mới lưu tài khoản;
nếu gửi email thất bại, tài khoản không được tạo. Cấu hình SMTP qua
`SMTP_HOST`, `SMTP_PORT`, `SMTP_EMAIL` và `SMTP_PASSWORD`.

### Quản lý giao hàng

Các endpoint `/admin/deliveries` yêu cầu access token admin. Trang quản trị có
hai menu con: **Vận đơn** để tìm kiếm, lọc trạng thái và cập nhật từng đơn lẻ
hoặc kỳ Box trả trước; **Đơn vị vận chuyển** để thêm và bật/tắt hãng giao hàng.
Các hãng mặc định Be, Grab, Viettel Post, GHN, GHTK, VNPost, J&T Express,
Ninja Van và Shopee Express được tạo idempotent khi khởi động.
`PATCH /admin/deliveries/{order_id}` cập nhật tuần tự trạng thái
`CONFIRMED → PACKING → SHIPPING → DELIVERED`; khi chuyển sang `SHIPPING` hoặc
`DELIVERED`, bắt buộc cung cấp đơn vị vận chuyển và mã vận đơn. Mỗi chu kỳ Box
được tạo vận đơn sau khi thanh toán thành công: kỳ đầu có hạn giao trong 7 ngày,
các kỳ tiếp theo theo tần suất Box. Đơn bán lẻ có hạn giao trong 7 ngày từ lúc
đặt. Worker chỉ tiêu thụ tồn kho khi kỳ đến hạn và cập nhật vận đơn đã tạo sẵn.
`GET /admin/deliveries/summary` trả số đơn đang xử lý, đến hạn hôm nay và quá
hạn; đơn đã giao không được tính là đến hạn hoặc quá hạn.

### Địa chỉ giao hàng

Các endpoint bên dưới yêu cầu header `Authorization: Bearer <access_token>`.
Frontend không gửi `user_id`; backend giải mã claim `sub` trong access token
để xác định chủ sở hữu địa chỉ.

- `GET /customer/addresses`: danh sách địa chỉ của user đang đăng nhập.
- `POST /customer/addresses`: tạo địa chỉ với `recipient_name`, `address`,
  `phone` và `is_default` tùy chọn. Địa chỉ đầu tiên tự động thành mặc định.
- `PUT /customer/addresses/{address_id}`: cập nhật tên người nhận, địa chỉ và
  số điện thoại.
- `PATCH /customer/addresses/{address_id}/default`: đặt địa chỉ làm mặc định.
- `DELETE /customer/addresses/{address_id}`: xóa mềm địa chỉ; nếu đó là địa
  chỉ mặc định, hệ thống chuyển mặc định sang địa chỉ còn lại.

Mỗi user có thể có nhiều địa chỉ nhưng chỉ một địa chỉ mặc định đang hoạt động.
Database bảo vệ quy tắc này bằng unique partial index trên `user_id`.

### Thông báo khách hàng

Các endpoint yêu cầu access token của khách hàng đang đăng nhập:

- `GET /customer/notifications`: danh sách thông báo mới nhất, mỗi mục có
  `type`, `payload`, `is_read` và `created_at`.
- `PATCH /customer/notifications/{notification_id}`: cập nhật `is_read`.
- `PATCH /customer/notifications/read-all`: đánh dấu tất cả là đã đọc.

Thông báo được lưu theo user. `type` là chuỗi mở để các tính năng có thể dùng
cùng một bảng; `payload` là object JSON chứa dữ liệu riêng của sự kiện. Khi
admin tiếp nhận booking grooming, khách hàng đăng nhập nhận được thông báo
trong ứng dụng.

### Email lịch grooming

Booking được nhận tự động khi khung giờ còn chỗ. Cấu hình `SMTP_HOST`,
`SMTP_PORT`, `SMTP_EMAIL` và `SMTP_PASSWORD` trong `backend/.env` để gửi email
xác nhận ngay sau khi tạo booking. Email gửi tới địa chỉ đã lưu trên booking;
booking không có email vẫn được nhận nhưng không gửi email. Nếu admin hủy lịch,
hệ thống gửi email thông báo hủy.

### Đơn hàng và PayOS

Mỗi checkout có thể tạo các đơn riêng theo loại `RETAIL`, `SUBSCRIPTION` và
`GROOMING`. Chi tiết từng dòng được lưu trong `order_details`; bảng `payments`
lưu số tiền, trạng thái, phương thức và thông tin PayOS. Bảng nối
`payment_orders` cho phép một payment thanh toán nhiều order. Giá và tồn kho
sản phẩm được xác thực ở backend, không lấy giá từ giỏ hàng trình duyệt.

Pet Box cho phép mua trước 1, 3, 6 hoặc 12 chu kỳ và thu toàn bộ tiền một lần.
Hệ thống giữ tồn kho cho gói đã thanh toán, tạo một order giao hàng theo từng
chu kỳ, rồi yêu cầu khách chủ động mua gói mới sau khi hết chu kỳ. Không tự động
trừ tiền; không cho hủy khi còn chu kỳ đã thanh toán. COD chỉ dùng cho checkout
chỉ có sản phẩm bán lẻ.

Cấu hình `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`,
`PAYOS_RETURN_URL` và `PAYOS_CANCEL_URL` trong `backend/.env` hoặc secret store
của môi trường triển khai. Không đưa credential thật vào `.env.example` hoặc
Git. Đăng ký webhook công khai tại `/payments/payos/webhook` trên dashboard
PayOS sau khi backend có domain HTTPS. PayOS ở cấu hình hiện tại không token hóa
phương thức thanh toán: khách hàng cần thanh toán thủ công mỗi kỳ gia hạn.

Trạng thái booking gồm `pending` (đã đặt), `accepted` (đã tiếp nhận),
`completed` (hoàn thành) và `cancelled` (hủy). Admin chỉ có thể tiếp nhận hoặc
hủy lịch đã đặt; lịch đã tiếp nhận có thể hoàn thành hoặc hủy. Admin phải nhập
lý do khi hủy; lý do được lưu trong booking và gửi cho khách qua email. Khách
đăng nhập có thể hủy booking của chính mình khi đang `pending` hoặc `accepted`
qua `PATCH /grooming/bookings/{booking_id}/cancel`. Slot mới được tạo với sức
chứa mặc định 10; slot sức chứa 1 không có booking đang giữ chỗ được nâng lên
10 khi khởi tạo cấu hình này.

### Kiểm tra hệ thống

- `GET /health`: trạng thái ứng dụng và môi trường.
- `GET /db`: kiểm tra kết nối database.

## Chạy test

Khi virtual environment đã kích hoạt, chạy từ thư mục `backend`:

```powershell
python -m pytest
```

## Tham khảo

- [FastAPI Best Practices and Conventions](https://github.com/zhanymkanov/fastapi-best-practices)

