**Status:** ready-for-agent

# Video hướng dẫn nấu ăn (Cooking Video)

## Problem Statement

Khi xem chi tiết một **Bữa đã lên**, người dùng mới chỉ thấy văn bản ghi chú cách chế biến ngắn gọn. Nếu muốn xem thao tác nấu trực quan, người dùng phải tự thoát ra ngoài, mở ứng dụng YouTube và gõ tìm kiếm thủ công, làm gián đoạn trải nghiệm theo dõi thực đơn.

## Solution

Bổ sung khả năng gắn đường dẫn YouTube cho **Món ăn** (và **Món của tôi**), đồng thời thêm phần **Video hướng dẫn** trên trang chi tiết **Bữa đã lên**: nếu món có đường dẫn YouTube hợp lệ thì mở modal phát video nhúng mượt mà không gây giật lag; nếu chưa có thì cung cấp nút tìm kiếm nhanh trên YouTube với tên món; và xử lý an toàn khi thiết bị mất mạng.

## User Stories

1. Là người dùng, khi mở trang chi tiết một **Bữa đã lên** có đường dẫn **Video hướng dẫn** hợp lệ, tôi muốn thấy nút **"Xem video hướng dẫn"**, để xem cách nấu ngay trong ứng dụng.
2. Là người dùng, khi bấm **"Xem video hướng dẫn"**, tôi muốn một modal mở ra phát video nhúng từ `youtube-nocookie.com` theo tỉ lệ 16:9 và hỗ trợ phát nội tuyến (`playsinline`) trên iOS.
3. Là người dùng, khi tôi đóng modal video, tôi muốn trình phát dừng hẳn ngay lập tức (unmount iframe) để không còn tiếng phát ngầm và không làm nặng bộ nhớ ứng dụng.
4. Là người dùng, khi mở trang chi tiết một món chưa có **Video hướng dẫn**, tôi muốn thấy nút **"Tìm video trên YouTube"** mở trang kết quả tìm kiếm YouTube cho `<tên món> cách làm` ở tab mới.
5. Là người dùng, khi thiết bị đang offline và tôi bấm mở **Video hướng dẫn**, tôi muốn thấy thông báo cần kết nối mạng thay vì một khung trắng bị lỗi.
6. Là người dùng tạo **Món của tôi**, tôi muốn có ô nhập tuỳ chọn **"Link video YouTube"** trong biểu mẫu tạo/sửa món, để gắn video yêu thích cho món mình tự nấu.
7. Là người dùng, tôi muốn dán được các dạng đường dẫn YouTube phổ biến như `youtube.com/watch?v=...`, `youtu.be/...`, `youtube.com/shorts/...`, hoặc `youtube.com/embed/...` mà hệ thống vẫn nhận diện đúng.
8. Là người dùng, nếu tôi nhập một đường dẫn không phải YouTube hoặc sai định dạng vào ô video của **Món của tôi**, tôi muốn biểu mẫu báo lỗi rõ ràng và không lưu đường dẫn hỏng.
9. Là người dùng, nếu tôi để trống ô link video khi tạo **Món của tôi**, tôi muốn vẫn lưu món bình thường và trang chi tiết sẽ hiện nút tìm kiếm trên YouTube.
10. Là người dùng, khi tôi cập nhật link video của một **Món của tôi**, tôi muốn trang chi tiết của **Bữa đã lên** dùng món đó hiển thị ngay nút xem video mới nhất.
11. Là người dùng, đối với 24 **Món ăn** mặc định chưa có video được kiểm chứng, tôi không muốn ứng dụng hiển thị các đường dẫn video sai hoặc không liên quan.
12. Là người dùng, tôi muốn việc phát video không ảnh hưởng đến tốc độ cuộn trang danh sách thực đơn hằng ngày khi tôi chưa bấm vào xem chi tiết.

## Implementation Decisions

- **Mô hình dữ liệu**:
  - Bổ sung trường tuỳ chọn `videoUrl?: string` vào kiểu **Món ăn** (`FoodItem`) và schema kiểm tra **Món của tôi** trong tầng lưu trữ. Không sửa file dữ liệu 24 món mặc định để gán video ID tự bịa.
- **Module thuần xử lý YouTube URL**:
  - Viết hàm thuần trích xuất YouTube Video ID hỗ trợ 4 định dạng: `youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/`, `youtube.com/embed/`. Từ chối các URL không thuộc YouTube hoặc ID không hợp lệ.
  - Viết hàm thuần dựng URL nhúng (`https://www.youtube-nocookie.com/embed/<id>`) và URL tìm kiếm YouTube (`https://www.youtube.com/results?search_query=...`). Các domain/cấu hình URL đưa vào module hằng số trung tâm.
- **Tra cứu động ở trang chi tiết**:
  - Trang chi tiết **Bữa đã lên** tra cứu `videoUrl` theo `foodId` từ **Kho món** đã gộp (mặc định + `customFoods`), thay vì chụp cứng `videoUrl` vào `PlannedMeal`, giúp khi người dùng sửa link video của **Món của tôi** thì bữa đang lên lịch cũng nhận ngay link mới.
- **Modal phát video Framework7**:
  - Dùng Framework7 Popup hoặc Sheet có nút đóng rõ ràng; chỉ mount `<iframe>` (tỉ lệ 16:9, `playsinline=1`) khi modal mở và unmount hoàn toàn khi modal đóng.
  - Kiểm tra trạng thái mạng (`navigator.onLine`) khi mở modal để hiển thị thông báo thân thiện nếu đang offline.

## Testing Decisions

- **Nguyên tắc kiểm thử**: Kiểm thử parser URL thuần, cơ chế tra cứu từ **Kho món**, và hành vi mount/unmount modal trên giao diện.
- **Các seam kiểm thử**:
  1. Hàm thuần tách YouTube ID và dựng URL nhúng / tìm kiếm: kiểm đủ 4 dạng link hợp lệ, link có thêm tham số query, link không phải YouTube, chuỗi rỗng và ký tự không hợp lệ.
  2. Validation form **Món của tôi** khi có/không có `videoUrl`.
  3. Test UI trang chi tiết **Bữa đã lên** (truyền dữ liệu test có `videoUrl` qua store, không sửa kho mặc định): kiểm tra hiện nút xem video → mở modal có iframe `youtube-nocookie.com` → đóng modal thì iframe biến mất; kiểm tra món không có link hiện nút tìm YouTube; kiểm tra trạng thái offline hiện thông báo thay vì iframe.
  4. Kiểm chứng bộ nhớ có điều kiện (`memory-leak-debugging`): nếu kiểm tra thực tế thấy mở/đóng modal phát video lặp lại nhiều lần làm tăng RAM không giải phóng, chạy quy trình so sánh heap snapshot để kiểm tra detached DOM / iframe retainers.

## Out of Scope

- Tự điền video ID cho 24 **Món ăn** mặc định khi chưa có nguồn xác thực.
- Hỗ trợ nền tảng video khác ngoài YouTube (TikTok, Vimeo, Facebook Watch).
- Tải video về máy để xem offline.

## Further Notes

- Thứ tự triển khai Phase 1: **A (Sao lưu & Khôi phục) → B (Món của tôi) → C (Video hướng dẫn) → D (IndexedDB)**. Ticket đầu tiên của mảng này (xem video trên trang chi tiết) độc lập và có thể làm song song với A.
- Các quyết định thiết kế chi tiết được ghi tại `.scratch/phase-1-design/design-tree.md`.
