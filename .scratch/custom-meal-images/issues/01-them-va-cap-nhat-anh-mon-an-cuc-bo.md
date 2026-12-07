# 01: Thêm và Cập nhật ảnh món ăn cục bộ từ Kho món & Hộp thoại ảnh

**What to build:** Người dùng có thể chọn hoặc chụp ảnh khi tạo mới/sửa bất kỳ món nào trong **Kho món** (cả **Món của tôi** lẫn 24 món mặc định qua lớp ghi đè cục bộ), đồng thời bấm nút **Cập nhật ảnh** (đã mở khóa) ngay trong hộp thoại phóng to ảnh món ăn. Ảnh được cắt vuông `1:1` và nén sang WebP (`<= 640px`, `< 80KB`) ngay trên thiết bị, lưu tách trong IndexedDB (`media:<foodId>`) và tự động cập nhật tức thì vào mọi **Bữa đã lên** trong **Thực đơn tuần**, kèm nút *Khôi phục ảnh mặc định* cho món gốc.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Model tier:** Mạnh — xuyên 3 tầng (xử lý/lưu trữ media IndexedDB → store đồng bộ Kho món/Thực đơn → UI Kho món & Hộp thoại ảnh).

- [ ] Bộ xử lý ảnh phía client cắt vuông `1:1` tại tâm, thu nhỏ tối đa `640×640px` và nén WebP (`< 80KB`).
- [ ] Kho lưu trữ media cục bộ tách riêng khỏi state JSON chính trong IndexedDB, tự dọn bản ghi cũ khi xóa **Món của tôi** hoặc khôi phục ảnh gốc.
- [ ] Biểu mẫu **Kho món** (tạo mới & sửa) hỗ trợ chọn/chụp ảnh, xem trước, đổi ảnh và xóa/khôi phục ảnh mặc định.
- [ ] Mở khóa nút **Cập nhật ảnh** trong hộp thoại phóng to ảnh món ăn, gọi bộ chọn ảnh và ghi thẳng về **Kho món**.
- [ ] Đổi ảnh ở đâu cũng đồng bộ tức thì sang mọi **Bữa đã lên** đang dùng món đó trong **Thực đơn tuần**.
- [ ] Viết test trước (TDD red-green), giữ lớp lõi thuần không phụ thuộc DOM/Framework7, `npm run verify` xanh 100% và kiểm tra mobile `390px`.
