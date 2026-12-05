# 01: Xem Video hướng dẫn trên trang chi tiết Bữa đã lên

**What to build:** Trên trang chi tiết **Bữa đã lên**, nếu món có đường dẫn YouTube hợp lệ, người dùng có thể bấm **"Xem video hướng dẫn"** để mở modal phát video nhúng (`youtube-nocookie.com`); nếu món chưa có đường dẫn, người dùng thấy nút **"Tìm video trên YouTube"**; nếu đang mất mạng thì thấy thông báo cần kết nối Internet thay vì khung trắng.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Mở rộng kiểu **Món ăn** (`FoodItem`) với trường tuỳ chọn `videoUrl?: string` (không tự điền video ID giả vào dữ liệu 24 món mặc định).
- [ ] Module thuần tách YouTube Video ID chấp nhận 4 dạng URL (`youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/`, `youtube.com/embed/`), từ chối link ngoài YouTube hoặc ID không hợp lệ, đồng thời dựng đúng URL nhúng `youtube-nocookie.com/embed/<id>` và URL tìm kiếm YouTube.
- [ ] Trang chi tiết **Bữa đã lên** tra cứu `videoUrl` động theo `foodId` từ **Kho món**; nếu hợp lệ thì hiển thị nút **"Xem video hướng dẫn"** mở modal tỷ lệ 16:9 phát nội tuyến (`playsinline`), chỉ mount `<iframe>` khi mở và unmount hoàn toàn khi đóng.
- [ ] Nếu món chưa có `videoUrl` hợp lệ thì hiển thị nút **"Tìm video trên YouTube"** mở trang kết quả tìm kiếm `<tên món> cách làm` ở tab mới; nếu thiết bị đang offline (`!navigator.onLine`) khi bấm xem video thì hiển thị thông báo cần mạng thay vì iframe trắng.
- [ ] Viết test trước (red → green) cho parser YouTube URL và test UI trang chi tiết (dùng dữ liệu test có `videoUrl` trong store, không sửa kho mặc định), đảm bảo `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string — các domain YouTube đưa vào module hằng số trung tâm.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
