# Kho dùng chung Món cộng đồng và Nguyên liệu cộng đồng theo mô hình tham chiếu cố định phiên bản

Date: 2026-12-09

## Status

Accepted (bổ sung và làm rõ ranh giới với ADR-0003)

## Decision

1. **Kho dùng chung không có tương tác xã hội:** Mở rộng phạm vi từ **ADR-0003** để hỗ trợ chia sẻ **Món cộng đồng** và **Nguyên liệu cộng đồng** từ **Tài khoản người dùng** đã đăng nhập. Người dùng khác chỉ có thể duyệt, tìm kiếm, báo cáo vi phạm và thêm về **Kho món** hoặc **Kho nguyên liệu** của mình; tuyệt đối không có Feed, Like, Comment, Follow, bộ đếm lượt thêm hay bảng xếp hạng.
2. **Mô hình tham chiếu cố định phiên bản + lịch sử chỉ ghi thêm + lưu trữ ẩn:**
   - Trên cloud, mỗi **Món cộng đồng** hoặc **Nguyên liệu cộng đồng** chỉ có một bản gốc kèm bảng lịch sử phiên bản chỉ ghi thêm (`append-only`). Mỗi lần **Người đóng góp** lưu thay đổi, hệ thống tạo một phiên bản mới.
   - Người thêm về chỉ lưu một tham chiếu gọn nhẹ `{communityId, pinnedVersion, ảnh chụp tên/avatar tác giả lúc thêm}` trong dữ liệu đồng bộ, kèm bản đầy đủ lưu cục bộ trên thiết bị để dùng offline (bản đầy đủ này không đẩy lên cloud snapshot). Khi đăng nhập trên thiết bị mới, app tải lại đúng phiên bản đã ghim.
   - Thực đơn hiện tại không tự đổi số liệu khi tác giả sửa; người dùng chủ động kiểm tra đèn *"Có bản cập nhật"* và chọn cập nhật hoặc giữ nguyên.
   - Khi người dùng tự chỉnh sửa bản đã thêm, hệ thống tạo **Bản tách nhánh (Fork)** thành bản riêng của họ, vẫn giữ ghi nguồn **Người đóng góp** và ngừng nhận cập nhật.
   - Khi tác giả tắt chia sẻ hoặc xóa, bản gốc chuyển sang trạng thái lưu trữ ẩn (không xóa hẳn) để những người đã thêm vẫn tải được phiên bản đã ghim và thấy nhãn *"Tác giả đã gỡ"*.
3. **Bucket ảnh công khai riêng:** Tạo bucket ảnh công khai tách biệt (`community-images`) để sao chép ảnh khi chia sẻ hoặc cập nhật, giữ nguyên bucket `meal-images` ở chế độ riêng tư theo **ADR-0009**.

## Considered Options

- **Chép bản sao đầy đủ vào cloud snapshot của từng người dùng khi thêm:** Bị loại bỏ vì gây phình dung lượng tuyến tính theo số người dùng × số món (ước tính ~100 KB/người cho 50 món, vượt ngưỡng 500 MB Supabase Free Tier ở quy mô ~10.000 người dùng) và nhân bản ảnh.
- **Liên kết sống (live link) luôn hiển thị bản mới nhất của tác giả:** Bị loại bỏ vì làm sai lệch đột ngột lượng calo/macro trong **Thực đơn tuần** của người dùng khác mà không có sự đồng ý của họ.
- **Tự động trộn món cộng đồng vào Kho món mặc định của mọi người:** Bị loại bỏ vì dễ đưa dữ liệu dinh dưỡng sai hoặc nội dung rác vào bộ sinh thực đơn tự động.
- **Mở công khai bucket `meal-images` hiện tại:** Bị loại bỏ vì làm lộ ảnh riêng tư của người dùng không chia sẻ.

## Consequences

- **Tích cực:** Dung lượng database tăng theo số lần tác giả chỉnh sửa thay vì theo số lượng người dùng thêm; bảo toàn hoàn toàn trải nghiệm offline-first; kiểm soát được chất lượng thực đơn cá nhân và hỗ trợ đèn báo cập nhật tự nhiên.
- **Đánh đổi:** Cần duy trì bảng lịch sử phiên bản và cơ chế lưu trữ ẩn (soft-archive) trên Supabase, cùng logic tách nhánh khi người dùng chỉnh sửa bản tham chiếu.
