# 01: Chuyển trang Chi tiết sang Liên kết công thức (Bookmark) mở trực tiếp

**What to build:** Trên trang chi tiết **Bữa đã lên**, thay thế hoàn toàn modal phát YouTube và nút tìm kiếm YouTube bằng **Liên kết công thức** kiểu bookmark đa nền tảng: nếu món có đường dẫn `http(s)://` hợp lệ (Facebook Reel, TikTok, YouTube, website...) thì hiển thị nút **"Xem video / công thức gốc"** mở thẳng link ở tab/ứng dụng ngoài; nếu món chưa có link hợp lệ thì ẩn hoàn toàn khu vực này.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Model tier:** Vừa — một vertical slice gọn qua 2 tầng (hàm kiểm tra/tra cứu liên kết trong lõi + giao diện trang chi tiết), đầu vào/đầu ra đã chốt rõ.

- [ ] Module thuần kiểm tra và chuẩn hóa **Liên kết công thức** chấp nhận mọi URL `http:` hoặc `https:` hợp lệ (Facebook Reel, TikTok, YouTube, website), từ chối chuỗi rỗng, URL sai cú pháp hoặc giao thức không an toàn (`javascript:`, `data:`).
- [ ] Hook tra cứu động **Liên kết công thức** theo mã món từ **Kho món** đã gộp (mặc định + **Món của tôi**), không import DOM hoặc Framework7 trong lớp lõi và headless hook.
- [ ] Trên trang chi tiết **Bữa đã lên**: nếu món có liên kết hợp lệ thì hiển thị nút **"Xem video / công thức gốc"** mở thẳng URL ở tab mới (`target="_blank" rel="noopener noreferrer"`); nếu không có liên kết hợp lệ thì ẩn hoàn toàn mục **Liên kết công thức**.
- [ ] Gỡ bỏ modal phát nhúng YouTube và nút *"Tìm video trên YouTube"* cùng các hằng số YouTube không còn sử dụng.
- [ ] Viết test trước (red → green) cho bộ kiểm tra liên kết đa nền tảng và hành vi hiển thị/ẩn trên trang chi tiết, đảm bảo `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string — đưa các giao thức cho phép vào module hằng số trung tâm.
