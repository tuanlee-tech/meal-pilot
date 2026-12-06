# Kế Hoạch Triển Khai MealPilot (Cloudflare Free Tier Architecture)

> **Mục tiêu**: Xây dựng ứng dụng MealPilot chuẩn Local-First, tận dụng 100% tài nguyên miễn phí của Cloudflare (Pages, Workers, D1) và browser storage (IndexedDB), đảm bảo hệ thống phục vụ 5.000+ DAU mà không phát sinh bất kỳ chi phí hàng tháng nào.

---

## 1. Kiến Trúc Hạ Tầng $0/Tháng

| Thành Phần | Công Nghệ | Lý Do Chọn & Quản Lý Định Mức Free |
| :--- | :--- | :--- |
| **Frontend Web/PWA** | Cloudflare Pages | Unlimited bandwidth, 20,000 deploys/tháng. Static assets cache edge siêu tốc. |
| **API Backend** | Cloudflare Workers | 100,000 requests/ngày. Dùng làm API Gateway, JWT Auth, Sync Orchestrator. |
| **Database** | Cloudflare D1 (SQLite) | 5M read units/ngày, 100k write units/ngày, 5 GB storage. Lưu User, Sync Delta, Metadata. |
| **Client Storage** | IndexedDB / LocalStorage | Lưu 100% dữ liệu bữa ăn, nhật ký, món ăn custom trên thiết bị người dùng. |
| **Backup Storage** | R2 (Free Tier) | 10 GB storage, 1M Class A operations/tháng. Lưu bản nén JSON backup của user. |

---

## 2. Hiện Trạng Hệ Thống (v0.1.0 Completed)

- **Pure TypeScript Core (`src/core/`)**: 100% độc lập DOM và UI framework.
  - `calculator.ts`: Tính TDEE, BMR, Macro split.
  - `unit-converter.ts`: Chuyển đổi đơn vị năng lượng/khối lượng.
  - `meal-matcher.ts`: Thuật toán gợi ý món ăn theo Calo/Macro mục tiêu.
  - `quota-engine.ts`: Quản lý quota tìm kiếm/AI offline trên client.
- **TDD Test Suite**: 52/52 test cases (19 test files) đã pass (`vitest`).
- **UI Framework**: Framework7 v9 React (`framework7/lite` + 9 thành phần thực dùng, `theme="ios"`) + Motion.

---

## 3. Danh Sách Anti-Goals (Tính Năng Bị Loại Bỏ & Lý Do Thực Tế)

Dựa trên phân tích kỹ thuật và hạn chế của Cloudflare Free Tier, các tính năng sau **không được triển khai**:

| Tính Năng Loại Bỏ | Lý Do Kỹ Thuật / Quota Cloudflare Free Tier | Giải Pháp Thay Thế |
| :--- | :--- | :--- |
| **Chống Spam bằng KV (Rate Limit)** | KV Free giới hạn 1,000 writes/ngày. Nếu dùng KV đếm request IP sẽ hết quota chỉ trong vài phút. | Dùng Cloudflare Rate Limiting Rules ở tầng CDN/WAF hoặc dùng D1 đếm cửa sổ thời gian. |
| **Lưu Ảnh Món Ăn Base64 vào KV (TTL 90 ngày)** | Kích thước Base64 làm phình KV, ghi 1 ảnh tốn 1 write operation, chạm mốc 1,000 writes cực nhanh. | Dùng R2 Free Tier (10GB) hoặc client lưu URI ảnh local / chọn ảnh từ thư viện sẵn có. |
| **Mạng Xã Hội Internal (Feed, Comment, Like)** | Tốn hàng triệu D1 Write Units/ngày. Phá vỡ định hướng ứng dụng cá nhân hóa. | Tích hợp tính năng Web Share API để user tự chia sẻ thực đơn ra Zalo/Messenger/Facebook. |
| **Workers AI Nhận Diện Món Ăn Bằng Camera** | Workers AI Free bị nén Rate Limit (50 requests/phút), độ chính xác món ăn Việt Nam kém. | Dùng OCR Local trên client (Tesseract.js) hoặc tìm kiếm theo từ khóa/danh mục thông minh. |
| **Service Worker Background Sync Nặng** | Gây hao pin thiết bị, trình duyệt iOS WebKit thường xuyên ngắt SW chạy ngầm. | Tối ưu hóa Sync chủ động (Explicit Sync / Pull-to-refresh) khi người dùng mở app. |
| **QuaggaJS Quét Mã Vạch Hộp Thức Ăn** | Thư viện QuaggaJS quá nặng (~300KB), quét mã vạch sản phẩm thô Việt Nam ít data. | Dùng BarcodeDetector API native trình duyệt nếu có, hoặc nhập mã/tên thủ công. |
| **Cron Triggers Gửi Reminders Cho Nhóm Cá Nhân** | Worker Cron Free giới hạn số lượt kích hoạt, không scale được cho hàng ngàn giờ nhắc khác nhau. | Dùng Web Notification API + Local Alarm Scheduler trên trình duyệt/PWA. |

---

## 4. Lộ Trình Triển Khai Chi Tiết (Phased Roadmap)

### Phase 1: Local-First & Tối Ưu Trải Nghiệm Client (Hiện Tại)
- [x] Đã hoàn thành core logic (TDEE, Meal Matcher, Quota Engine, Unit Converter).
- [x] Tối ưu hiệu năng PWA trên điện thoại (Đợt 0a): nén ảnh món ăn WebP đa kích thước (`160x160` và `640x640`) + cache PWA, thu gọn bundle Framework7 (`lite`) + gỡ font thừa + tách chunk tải lười trang con.
- [x] Tối ưu hiệu năng PWA trên điện thoại (Đợt 0b): cô lập render tab ẩn, chuyển hiệu ứng lên GPU compositor và tối ưu INP/cuộn 60fps.
- [x] Hoàn thiện UI Framework7 v9 iOS theme cho các màn hình cơ bản (Hôm nay, Thực đơn, Mua sắm, Tài khoản, Lịch sử chỉ số, Chi tiết món ăn, Đồng bộ Google Sheet).
- [x] Liên kết công thức (Bookmark) mở trực tiếp, chuẩn hóa Kho món 21 món kèm macro chi tiết 1 khẩu phần & gắn bookmark/macro thập phân cho Món của tôi (`recipe-bookmarks-and-macros/01, 02, 03`; xem `docs/adr/0005-fixed-single-portion-macros.md`).
- [ ] Quản lý món ăn custom và lưu trữ bền vững trên IndexedDB (idb-keyval, xem docs/adr/0004).
- [x] Xuất/Nhập dữ liệu thủ công định dạng JSON (Local Backup/Restore) — đã hoàn thành Xuất & Khôi phục Bản sao lưu JSON (`backup-restore/01, 02`).

### Phase 2: Cloudflare Workers + D1 Backend Foundation
- [ ] Khởi tạo Workers API & D1 Database Schema (`users`, `sync_tokens`, `public_recipes`).
- [ ] Tích hợp Passwordless Auth (Magic Link via Resend Free Tier hoặc Anonymous Device ID).
- [ ] API Sync Delta 2 chiều (Chỉ gửi dữ liệu thay đổi từ `last_synced_at`).
- [ ] Cloudflare Rate Limiting Rules cấu hình trên Dashboard chống DDOS.

### Phase 3: Synchronized Offline-First Experience
- [ ] Xử lý xung đột dữ liệu Sync (Client Wins dựa trên `updated_at` timestamp).
- [ ] Tự động nén dữ liệu backup đưa lên Cloudflare R2 (Storage Free 10GB).
- [ ] PWA Offline Mode hỗ trợ đầy đủ các tính năng không cần Internet.

---

## 5. Bảng Tính Ngân Sách Cloudflare Free Tier (Cho ~5,000 DAU)

| Tài Nguyên | Hạn Mức Free Tier / Ngày | Ước Tính Dùng Thực Tế | Trạng Thái Quota |
| :--- | :--- | :--- | :--- |
| **Worker Requests** | 100,000 requests | ~25,000 requests (5k user x 5 sync/ngày) | **An Toàn (25%)** |
| **D1 Read Units** | 5,000,000 reads | ~500,000 reads | **An Toàn (10%)** |
| **D1 Write Units** | 100,000 writes | ~15,000 writes (Chỉ ghi delta) | **An Toàn (15%)** |
| **KV Writes** | 1,000 writes | 0 writes (Đã loại bỏ hẳn KV) | **Tuyệt Đối An Toàn** |
| **R2 Storage** | 10 GB | ~2.5 GB (Nén JSON user backup) | **An Toàn (25%)** |
