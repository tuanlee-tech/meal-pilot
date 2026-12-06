# 02: Chuẩn hóa Kho món 21 món (gắn 21 link gốc) và hiển thị Macro chi tiết 1 khẩu phần

**What to build:** Cập nhật **Kho món** mặc định sang đúng bộ 21 món Sáng/Trưa/Tối chuẩn hóa kèm 21 đường dẫn Facebook Reel gốc (từ `reference-21-dishes.md`) và giữ lại 3 món **Bữa** xế nhẹ; giữ cố định định lượng **1 khẩu phần chuẩn** theo ADR 0005 để màn hình chi tiết **Bữa đã lên** hiển thị chính xác `Calo / Đạm / Tinh bột / Chất béo` tới 1 chữ số thập phân kèm định lượng ước lượng, khối lượng và macro riêng của từng **Nguyên liệu**.

**Blocked by:** recipe-bookmarks-and-macros/issues/01-lien-ket-cong-thuc-bookmark.md

**Status:** ready-for-agent

**Model tier:** Mạnh — mở rộng schema nguyên liệu/bữa ăn tương thích ngược, đổi cơ chế giữ nguyên 1 khẩu phần chuẩn và thay thế toàn bộ dữ liệu Kho món mặc định xuyên 3 tầng.

- [ ] Mở rộng kiểu **Nguyên liệu** và schema lưu trữ với các trường tuỳ chọn: mô tả ước lượng khẩu phần và `Calo / Đạm / Tinh bột / Chất béo` riêng của nguyên liệu (đặt `.optional()` để tương thích ngược 100% với dữ liệu lưu cũ và **Bản sao lưu**).
- [ ] Thay thế các món Sáng/Trưa/Tối trong dữ liệu mặc định bằng đúng 21 món chuẩn hóa kèm 21 đường dẫn Facebook Reel trong `reference-21-dishes.md` và giữ 3 món **Bữa** xế nhẹ (`Khoai lang + Sữa chua`, `Chuối + Trứng luộc`, `Sữa chua + Bắp Mỹ`); 3 món ít tinh bột (`Nấm Bò Nước Tương`, `Ức Gà Đậu Hũ Sốt Cà`, `Canh TomYum Chua Cay`) dùng thông số gốc chưa gồm cơm kèm gợi ý ăn thêm cơm trong ghi chú chế biến.
- [ ] Gán **Phong cách nấu** và cờ món khô bữa trưa hợp lý để mọi bộ lọc đều sinh được **Thực đơn tuần** 7 ngày × 4 bữa (tối thiểu 3 món trưa khô mỗi bộ lọc); chuẩn hóa cùng một đơn vị đo (`g`, `ml`, `piece`) cho mỗi mã **Nguyên liệu** dùng chung giữa các món để bộ gộp **Mục đi chợ** cộng dồn chính xác.
- [ ] Tái sử dụng ảnh `.webp` sẵn có cho 10 món chính + 2 món xế khớp tên và để trống ảnh (hiển thị placeholder biểu tượng bữa ăn) cho 11 món mới; cập nhật kiểm tra số lượng ảnh mặc định cho khớp bộ mới.
- [ ] Giữ cố định định lượng và macro **1 khẩu phần chuẩn** khi sinh **Bữa đã lên** (không nhân co giãn theo TDEE), giữ độ chính xác tối đa 1 chữ số thập phân (ví dụ `39.0g`, `47.2g`, `4.9g`) và hiển thị chi tiết tổng macro + danh sách **Nguyên liệu** (ước lượng khẩu phần, khối lượng, `Kcal · P · C · F` từng dòng — nhớ bật `mediaList` trên `<List>` khi dùng `subtitle` theo quy chuẩn Framework7).
- [ ] Viết test trước (red → green) cho bộ dữ liệu 24 món mới, độ chính xác macro 1 khẩu phần thập phân, sinh thực đơn đủ mọi bộ lọc, cộng dồn **Mục đi chợ** và giao diện trang chi tiết; cập nhật các test cũ bị phụ thuộc dữ liệu món cũ, đảm bảo `npm run verify` xanh 100%.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
