# Sổ Thu Chi (expense-manager)

Ứng dụng quản lý thu chi cá nhân dạng **PWA** cho iPhone: không cần đăng nhập, dữ liệu lưu trên máy, sao lưu/khôi phục bằng file.

**Link cài đặt:** https://dunglv2-it.github.io/expense-manager/

## Cài lên iPhone
1. Mở link trên bằng **Safari**.
2. Bấm nút **Chia sẻ** (ô vuông có mũi tên) → **Thêm vào MH chính** → **Thêm**.
3. Mở app từ icon **Thu Chi** trên màn hình chính (luôn mở từ icon, không mở từ Safari, để dữ liệu không bị iOS xoá).

## Tính năng (v1)
- Thu / chi / chuyển giữa các ví (tiền mặt, ngân hàng, ví điện tử).
- Nhập nhanh: nút **+**, bàn phím số có `000` và phép `+ −`, gợi ý danh mục theo ghi chú đã nhập trước đó.
- **Quét ảnh chuyển khoản** (Techcombank, VPBank, BIDV và các ngân hàng khác): OCR tiếng Việt chạy **ngay trên máy**, ảnh không gửi đi đâu.
- Báo cáo theo **ngày / tuần / tháng / năm**, so sánh với kỳ trước và cùng kỳ năm trước, tỷ trọng từng danh mục, biểu đồ diễn biến.
- Tìm kiếm và lọc theo thời gian, loại, danh mục, ví, khoảng số tiền, từ khoá.
- Khoá app bằng mã PIN, nút ẩn số dư.
- Sao lưu (JSON), khôi phục khi đổi máy, xuất CSV mở bằng Excel. Nhắc sao lưu sau 7 ngày.

## Bảo mật & dữ liệu
- Toàn bộ dữ liệu nằm trong IndexedDB của trình duyệt trên máy. Không có server, không có tài khoản.
- Mã PIN chỉ là khoá giao diện (lưu dạng hash có salt); dữ liệu trên máy **không được mã hoá**. File backup là JSON thường — hãy lưu ở nơi an toàn (iCloud Drive cá nhân).
- Nếu xoá app khỏi màn hình chính hoặc xoá dữ liệu Safari, dữ liệu sẽ mất → luôn giữ bản sao lưu mới nhất.

## Phát triển
```bash
npm install
npm run dev      # http://localhost:5173/expense-manager/
npm run build    # output: dist/
```
Mỗi lần push lên nhánh `main`, GitHub Actions tự build và đưa lên nhánh `gh-pages`.

Công nghệ: React + TypeScript + Vite, Dexie (IndexedDB), Recharts, Tesseract.js (tự host, không dùng CDN), vite-plugin-pwa.

## Lộ trình
- v2: nhắn tin / gửi ảnh vào **Zalo Bot** → app tự cập nhật (cần một server nhỏ trung chuyển).
