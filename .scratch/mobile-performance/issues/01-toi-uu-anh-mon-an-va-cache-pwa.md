# 01: Tối ưu ảnh món ăn WebP đa kích thước và bộ nhớ đệm PWA

**What to build:** Chuyển toàn bộ bộ ảnh món ăn tĩnh đang quá khổ (PNG 1024x1024 nặng ~45.7 MB) sang định dạng WebP hai độ phân giải (`160x160` cho thumbnail và `640x640` cho xem phóng to), hiển thị đúng thuộc tính ảnh responsive theo chuẩn hiệu năng web hiện đại và bổ sung runtime cache có giới hạn trong PWA Service Worker.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Toàn bộ ảnh món ăn tĩnh được chuyển sang WebP gồm hai kích thước (`160x160` và `640x640`), dọn bỏ file PNG gốc quá khổ và cập nhật tham chiếu ảnh trong dữ liệu món ăn mặc định, giúp tổng dung lượng thư mục ảnh giảm tối thiểu 90%.
- [x] Thành phần hiển thị ảnh món ăn xuất đầy đủ `srcset`, `sizes`, `width`, `height` và `decoding="async"` để tránh giật bố cục (CLS) và giảm tải giải mã trên CPU điện thoại.
- [x] Ảnh "Bữa tiếp theo" nằm trên màn hình đầu tiên ở trang Hôm nay dùng `loading="eager"`, trong khi các ảnh thumbnail danh sách bên dưới màn hình đầu dùng `loading="lazy"` (không gắn `fetchpriority="low"` thừa lên ảnh lazy-loaded).
- [x] Hộp thoại phóng to ảnh món ăn sử dụng phiên bản `640x640` sắc nét kèm `decoding="async"`.
- [x] Cấu hình PWA Service Worker bổ sung `runtimeCaching` chiến lược `CacheFirst` cho đường dẫn ảnh món ăn với giới hạn số lượng mục (`maxEntries`) và thời gian hết hạn (`maxAgeSeconds`).
- [x] Viết test trước (red → green) cho logic dựng `srcset`/kích thước ảnh và thuộc tính `loading` của thẻ ảnh, đảm bảo `npm run verify` xanh 100%.
- [x] Không dùng magic number hoặc magic string — đưa các hằng số kích thước ảnh và cấu hình liên quan vào nơi quy định tập trung.
- [x] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.

## Comments

- Đã chuyển đổi 22 ảnh PNG gốc (`45,669,257` bytes) sang 44 ảnh WebP (`160x160` và `640x640`, tổng `1,313,840` bytes — giảm `97.12%`), cập nhật `src/data/food-database.json` và tự động nâng cấp đường dẫn `.png` cũ trong `localStorage` qua `resolvePersistedMealImageUrl`.
- Đã tách logic dựng thuộc tính ảnh và mẫu URL Workbox vào `src/core/meal-image.ts` + hằng số tập trung `MEAL_IMAGE_CONSTANTS` & `PWA_CACHE_CONSTANTS` trong `src/config/constants.ts`, bảo vệ bằng unit test và integration test jsdom.
