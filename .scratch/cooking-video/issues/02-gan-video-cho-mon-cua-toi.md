# 02: Gắn Video hướng dẫn cho Món của tôi

**What to build:** Trong biểu mẫu tạo/sửa **Món của tôi**, người dùng có thể nhập tuỳ chọn **"Link video YouTube"** (có kiểm tra hợp lệ khi lưu) để xem trực tiếp **Video hướng dẫn** trong modal khi mở trang chi tiết của món đó.

**Blocked by:** cooking-video/issues/01-xem-video-huong-dan.md, custom-foods/issues/01-them-mon-cua-toi.md

**Status:** wontfix

**Model tier:** Vừa — tái dùng bộ phân tích link video từ cooking-video/01, chỉ thêm một trường vào form Món của tôi.

- [ ] Biểu mẫu **Món của tôi** có ô nhập tuỳ chọn **"Link video YouTube"**; để trống vẫn lưu món bình thường.
- [ ] Nếu người dùng nhập chuỗi không phải link YouTube hợp lệ (theo parser chuẩn), biểu mẫu báo lỗi rõ ràng và không cho lưu.
- [ ] Khi tạo mới hoặc cập nhật link video của **Món của tôi**, trang chi tiết **Bữa đã lên** dùng món đó tra cứu được ngay đường dẫn mới nhất và hiển thị nút **"Xem video hướng dẫn"**.
- [ ] Viết test trước (red → green) cho validation `videoUrl` khi lưu **Món của tôi** và luồng hiển thị lại nút xem video ở trang chi tiết, đảm bảo `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string — sử dụng hằng số từ module hằng số trung tâm.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.

## Comments

- **2026-12-06:** Thay thế bởi hướng **Liên kết công thức (Bookmark)** đa nền tảng trong `.scratch/recipe-bookmarks-and-macros/issues/03-gan-bookmark-cho-mon-cua-toi.md` sau phiên `/grill-with-docs` (không giới hạn YouTube).
