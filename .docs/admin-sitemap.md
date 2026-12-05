# SenBox Admin – Sitemap

```
A1 · Dashboard
├── A2 · Inventory Management
├── A3 · Product Management
├── A4 · Box Management
├── A5 · Transactions
│   ├── A5.1 · Payment Management
│   │   └── A6 · Transaction Detail / Change State
│   └── A5.2 · Order Management
├── A7 · Grooming / Service Booking
├── A8 · Delivery Management
└── A9 · Staff and Branch Management
    ├── A9.1 · Staff Management
    └── A9.2 · Branch Management
```

## Danh sách trang

| # | Trang | Breadcrumb | Chức năng chính |
|---|-------|-----------|-----------------|
| A1 | Dashboard | Admin / Dashboard | Chỉ số doanh thu, đơn hàng, giao dịch lỗi; biểu đồ doanh thu 7 ngày/1 tháng/3 tháng và theo Box/bán lẻ/Grooming với khoảng ngày tùy chọn; mục cần xử lý; giao dịch gần đây |
| A2 | Inventory Management | Admin / Inventory | Theo dõi tồn hiện có/đã giữ/khả dụng, tìm kiếm và lọc tồn thấp, điều chỉnh có lý do, xem lịch sử biến động |
| A3 | Product Management | Admin / Products | Thêm/sửa thông tin sản phẩm, giá, ảnh, danh mục và trạng thái hiển thị; phân trang và sắp xếp |
| A4 | Box Management | Admin / Boxes | Quản lý nhóm Box theo loài chó/mèo; thêm/xóa nhóm và danh mục, mô tả, ánh xạ loại sản phẩm và nhóm thiết yếu |
| A5 | Transactions | Admin / Transactions | Nhóm có hai menu con: Thanh toán và Quản lý đơn hàng |
| A5.1 | Payment Management | Admin / Transactions / Payments | Danh sách giao dịch, lọc theo trạng thái, nhận diện giao dịch đã trừ tiền nhưng đơn lỗi |
| A6 | Transaction Detail / Change State | Admin / Transactions / TX-20840 | Chi tiết giao dịch, dòng thời gian, đổi trạng thái (Mark as Success, Refund, Hold), lý do, ghi chú, audit log |
| A5.2 | Order Management | Admin / Orders | Danh sách mọi đơn hàng, tìm kiếm/lọc theo loại và trạng thái; thao tác trạng thái tiếp tục qua mục Thanh toán, Giao hàng hoặc Grooming tương ứng |
| A7 | Grooming / Service Booking | Admin / Grooming | Lịch hẹn phân trang server và lọc trạng thái; quản lý dịch vụ theo trang |
| A8 | Delivery Management | Admin / Deliveries | Có hai menu con: Vận đơn để quản lý từng đơn lẻ/kỳ Box trả trước và Đơn vị vận chuyển để quản lý hãng được chọn khi xử lý đơn |
| A9 | Staff and Branch Management | Admin / Management | Nhóm có hai menu con: Nhân sự và Chi nhánh |
| A9.1 | Staff Management | Admin / Management / Staff | Root nhập email để tạo tài khoản nhân viên; hệ thống sinh tên đăng nhập và gửi thông tin đăng nhập tạm thời qua email |
| A9.2 | Branch Management | Admin / Management / Branches | Quản lý các chi nhánh Grooming, giữ nguyên tuyến trang `/admin/grooming/branches` |

Trang quản lý danh mục dùng chung nằm tại `Admin / Products & Box / Manage categories`; danh mục được tham chiếu bởi cả sản phẩm và nhóm Box, đồng thời lưu ánh xạ loại sản phẩm dùng cho gợi ý Box.
