# GS25 · Kiểm date (React PWA)

Bản dựng React mobile-first cho ứng dụng theo dõi hạn sử dụng sản phẩm GS25. Frontend là website tĩnh, có thể build và host bằng GitHub Pages; dữ liệu được lưu local trước để dùng offline và đồng bộ với Google Sheets thông qua Apps Script.

## 1. Giao diện và chức năng hiện có

- Bố cục tối ưu màn hình điện thoại, chiều rộng nội dung giới hạn 560px khi xem trên desktop.
- Màu nền sáng, xanh navy làm màu hành động chính, đỏ chỉ dùng cho dấu hiệu cần chú ý.
- Không lồng card; danh sách sản phẩm dùng hàng phẳng và đường phân cách.
- Tổng quan số lượng đang theo dõi, số lượng sắp/quá hạn và tổng sản phẩm.
- Lọc theo tháng, chưa rút, đã rút và tất cả; tìm theo tên hoặc mã vạch.
- Thêm/sửa/xóa sản phẩm; quét mã bằng camera sau; quét lại mã đã có sẽ gợi ý tên sản phẩm.
- Cảnh báo số ngày còn lại, hết hạn hôm nay và quá hạn; tự sắp xếp theo hạn gần nhất.
- Lưu tự động bằng localStorage; xuất CSV; tải từ Sheet và gửi lên Sheet.
- PWA manifest + service worker để hỗ trợ cài lên màn hình chính và cache app shell.

## 2. Chạy dự án

Yêu cầu Node.js 20 trở lên được khuyến nghị.

```bash
npm install
npm run dev
```

Build website tĩnh:

```bash
npm run build
npm run preview
```

Thư mục deploy là `dist/`.

## 3. Kết nối Google Sheets

Có sẵn file `apps-script/Code.gs` tương thích với adapter tại `src/api.ts`.

1. Tạo Google Sheet, sao chép ID trong URL (phần nằm giữa `/d/` và `/edit`).
2. Mở Apps Script, dán nội dung `apps-script/Code.gs`.
3. Thay `SPREADSHEET_ID` bằng ID Google Sheet.
4. Chạy hàm `setupSheet()` một lần để cấp quyền và tạo tab `Products`.
5. Deploy thành Web app. Cấu hình quyền truy cập phù hợp với chính sách dữ liệu của bạn; nếu chọn truy cập bằng bất kỳ ai thì người có URL có thể gọi API.
6. Mở app > Cài đặt > dán URL Web app kết thúc bằng `/exec` > Lưu cài đặt.
7. Bấm **Tải từ Sheet** để lấy dữ liệu hiện có, hoặc **Gửi lên Sheet** để đẩy dữ liệu trên thiết bị lên.

### API contract

- `GET /exec` trả về `{ "success": true, "products": [...] }`.
- `POST /exec` nhận `{ "action": "replace", "products": [...] }`.
- POST hiện là thao tác thay thế toàn bộ dữ liệu. Chỉ nên có một thiết bị chính ghi dữ liệu, tránh thiết bị này ghi đè thay đổi của thiết bị kia.
- Nếu `Code.gs` hiện tại của bạn đang dùng contract khác, chỉ cần điều chỉnh `pullProducts()` và `pushProducts()` trong `src/api.ts`; không cần sửa giao diện.

## 4. Lưu ý khi deploy GitHub Pages

- Vite được cấu hình `base: './'` để có thể deploy dưới URL dạng `https://username.github.io/repository/`.
- Bật GitHub Pages từ branch hoặc dùng GitHub Actions để deploy nội dung `dist/`.
- Camera chỉ hoạt động trong secure context (HTTPS hoặc localhost) và cần người dùng cấp quyền camera.
- Nếu đổi cấu trúc/API, tăng `CACHE_NAME` trong `public/sw.js` để trình duyệt nhận cache mới.
- Google Font là tùy chọn; khi offline, app dùng font hệ thống dự phòng.

## 5. Cấu trúc thư mục

```text
src/
  components/
    ProductForm.tsx
    ScannerModal.tsx
  api.ts
  App.tsx
  lib.ts
  main.tsx
  styles.css
  types.ts
apps-script/
  Code.gs
public/
  manifest.webmanifest
  sw.js
  gs25-mark.svg
```

## 6. Những việc nên xác nhận trước khi đưa vào sử dụng thật

- Đối chiếu contract của Apps Script mới với `Code.gs` cũ để tránh đổi định dạng dữ liệu đang có.
- Test camera trên đúng iPhone/Safari và thiết bị tại cửa hàng.
- Test khôi phục dữ liệu sau khi xóa cache/Safari; luôn gửi dữ liệu lên Sheet cuối ca.
- Cân nhắc thêm mã nhân viên hoặc lớp xác thực phía server nếu cần giới hạn người có thể đọc/ghi. Không nên coi URL endpoint được giấu trong frontend là một bí mật an toàn.
