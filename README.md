# Quỹ Nhóm · Backend NestJS

API quản lý khoản chi bằng VND cho một nhóm. Đã thử trên Windows với Node.js 26.13.0 và npm 11.20.0. Không cần database, file .env hoặc Nest CLI toàn máy để chạy sau khi clone.

## Khởi động

```powershell
git clone https://github.com/dinhhoangv12112007-lang/BE_HKT_DAM.git
Set-Location BE_HKT_DAM
npm ci
npm run build
npm run start:prod
```

Mở http://localhost:3000/expenses để xem danh sách. Có thể dùng `npm run start:dev` khi phát triển. Chỉ chạy một server tại một thời điểm. Ctrl+C để dừng. Tải lại trình duyệt giữ dữ liệu, khởi động lại server xoá mảng và đặt ID tiếp theo về 1.

## Kết nối

API gốc là http://localhost:3000. Trang gọi API ở http://localhost:5173 trên cùng máy. CORS cho phép Content-Type và các phương thức GET, POST, PATCH, DELETE, OPTIONS. Nếu cấu hình VITE_API_URL ở ứng dụng gọi, dùng địa chỉ gốc, không nối sẵn /expenses.

| Phương thức | Đường dẫn | Thành công |
|---|---|---|
| GET | /expenses | 200, mảng khoản chi |
| GET | /expenses?category=food | 200, mảng đã lọc |
| GET | /expenses/summary | 200, count, total, unsettled và byCategory đủ bốn nhóm |
| GET | /expenses/:id | 200, một khoản chi |
| POST | /expenses | 201, object mới với id tự tăng và settled=false |
| PATCH | /expenses/:id | 200, object đầy đủ sau khi sửa |
| DELETE | /expenses/:id | 204, body rỗng, bỏ qua bước đọc JSON |

Ví dụ POST với Content-Type application/json

```json
{"title":"Ăn trưa","amount":45000,"category":"food"}
```

Tên dài 1–100 ký tự sau khi trim. Số tiền là số nguyên dương. Danh mục gồm food, transport, study, other. PATCH nhận từng trường trên và settled kiểu boolean, ví dụ `{"settled":true}`. Bỏ qua trường ngoài danh sách. Lỗi JSON có statusCode, message và error. Dữ liệu hoặc định dạng ID sai trả 400, khoản chi không tồn tại trả 404, trùng tên không phân biệt hoa thường trả 409.

## Kiểm tra

```powershell
npm test
npm run test:e2e
npm run lint
```

Các bài kiểm tra HTTP tự tạo ứng dụng NestJS riêng và không thay đổi dữ liệu của server đang chạy. Xem src/configure.ts cho CORS và validation, src/expenses cho DTO, controller và service.

## Người ứng tiền

POST và PATCH nhận thêm paidBy và note. Khi tạo, thiếu paidBy sẽ lưu "Quỹ", thiếu note lưu "". Tên sau khi bỏ khoảng trắng hai đầu phải có 1–50 ký tự, nếu sai trả 400. Ghi chú là chuỗi, có thể xoá bằng cách gửi "". PATCH giữ nguyên trường bỏ qua.

```json
{"title":"Ăn sáng","amount":65000,"category":"food","paidBy":"An","note":"Ứng tiền mặt"}
```

GET /expenses?paidBy=an lọc đúng tên, không phân biệt hoa thường. Có thể thêm &category=food. GET /expenses/summary bổ sung byPerson, ví dụ {"An":65000}. Tính cả khoản đã thanh toán, gộp tên khác hoa thường theo cách viết đầu tiên còn trong danh sách. Khi rỗng trả {}.
