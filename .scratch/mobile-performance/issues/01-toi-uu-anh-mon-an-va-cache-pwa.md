# 01: Tối ưu ảnh món ăn WebP đa kích thước và bộ nhớ đệm PWA

**What to build:** Chuyển toàn bộ bộ ảnh món ăn tĩnh đang quá khổ (PNG 1024x1024 nặng ~45.7 MB) sang định dạng WebP hai độ phân giải (`160x160` cho thumbnail và `640x640` cho xem phóng to), hiển thị đúng thuộc tính ảnh responsive theo chuẩn hiệu năng web hiện đại và bổ sung runtime cache có giới hạn trong PWA Service Worker.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Toàn bộ ảnh món ăn tĩnh được chuyển sang WebP gồm hai kích thước (`160x160` và `640x640`), dọn bỏ file PNG gốc quá khổ và cập nhật tham chiếu ảnh trong dữ liệu món ăn mặc định, giúp tổng dung lượng thư mục ảnh giảm tối thiểu 90%.
- [ ] Thành phần hiển thị ảnh món ăn xuất đầy đủ `srcset`, `sizes`, `width`, `height` và `decoding="async"` để tránh giật bố cục (CLS) và giảm tải giải mã trên CPU điện thoại.
- [ ] Ảnh "Bữa tiếp theo" nằm trên màn hình đầu tiên ở trang Hôm nay dùng `loading="eager"`, trong khi các ảnh thumbnail danh sách bên dưới màn hình đầu dùng `loading="lazy"` (không gắn `fetchpriority="low"` thừa lên ảnh lazy-loaded).
- [ ] Hộp thoại phóng to ảnh món ăn sử dụng phiên bản `640x640` sắc nét kèm `decoding="async"`.
- [ ] Cấu hình PWA Service Worker bổ sung `runtimeCaching` chiến lược `CacheFirst` cho đường dẫn ảnh món ăn với giới hạn số lượng mục (`maxEntries`) và thời gian hết hạn (`maxAgeSeconds`).
- [ ] Viết test trước (red → green) cho logic dựng `srcset`/kích thước ảnh và thuộc tính `loading` của thẻ ảnh, đảm bảo `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string — đưa các hằng số kích thước ảnh và cấu hình liên quan vào nơi quy định tập trung.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
