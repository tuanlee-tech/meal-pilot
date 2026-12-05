# 01: Lưu trữ bền vững trên IndexedDB qua idb-keyval

**What to build:** Chuyển tầng lưu trữ dữ liệu ứng dụng từ `localStorage` sang IndexedDB thông qua `idb-keyval` (lưu một document duy nhất), tự động chuyển dữ liệu cũ từ `localStorage` ở lần chạy đầu (giữ bản dự phòng), fallback an toàn khi IndexedDB bị chặn, và hiển thị màn chờ ngắn trong lúc ứng dụng hydrate dữ liệu.

**Blocked by:** backup-restore/issues/02-khoi-phuc-tu-ban-sao-luu.md, custom-foods/issues/01-them-mon-cua-toi.md

**Status:** ready-for-agent

**Model tier:** Mạnh — đổi lưu trữ đồng bộ sang bất đồng bộ, chạm vòng đời khởi động app và cần migration dữ liệu.

- [ ] Tầng lưu trữ cung cấp adapter bất đồng bộ dựa trên `idb-keyval`, tự fallback an toàn về `localStorage`/memory nếu IndexedDB không khả dụng (ví dụ chế độ duyệt riêng tư), và gọi an toàn `navigator.storage?.persist?.()`.
- [ ] Khi tải dữ liệu lần đầu từ IndexedDB trống, hệ thống tự động đọc dữ liệu hợp lệ từ `localStorage` (nếu có), ghi sang IndexedDB và vẫn giữ lại bản `localStorage` làm lớp dự phòng.
- [ ] Dữ liệu hỏng JSON hoặc sai schema Zod trong IndexedDB đều được bắt lỗi, ghi cảnh báo và fallback an toàn về trạng thái mặc định.
- [ ] Store ứng dụng hỗ trợ `hydrate()` bất đồng bộ và cờ trạng thái `hydrated`; giao diện chính hiển thị màn chờ ngắn gọn theo phong cách iOS cho đến khi hydrate xong mới render các tab, không gây nhấp nháy state mặc định.
- [ ] Xuất và **Khôi phục** **Bản sao lưu** cùng với các thao tác **Món của tôi** hoạt động bền vững trên kho IndexedDB mới.
- [ ] Viết test trước (red → green) cho luồng migrate, fallback, hydrate store và đảm bảo toàn bộ test cũ + mới cùng `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string — sử dụng hằng số từ module hằng số trung tâm.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
