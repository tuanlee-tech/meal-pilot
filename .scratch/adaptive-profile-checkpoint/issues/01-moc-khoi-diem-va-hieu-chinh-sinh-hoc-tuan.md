# 01: Mốc khởi điểm bất biến, Ghi cân độc lập và Hiệu chỉnh sinh học chu kỳ 7 ngày

**What to build:** Từ màn hình **Hồ sơ cơ thể** và trang Hôm nay, người dùng chốt cứng **Mốc khởi điểm** ngay lần đầu lưu hồ sơ thực (cân nặng gốc, % mỡ gốc, ngày bắt đầu) không bị ghi đè khi thêm/xóa lịch sử cân; ghi cân buổi sáng chỉ cập nhật biểu đồ xu hướng và 3 **Cột mốc cân nặng**, không chạm calo/macro thực đơn. Nút **Hiệu chỉnh sinh học** chỉ mở khi đã qua `>= 7` ngày kể từ **Mốc khởi điểm**/lần hiệu chỉnh trước và có `>= 3` lần cân trong 7 ngày gần nhất, sau đó cộng bù hoặc giảm trừ 100-300 kcal theo tốc độ trung bình trượt cho cả Giảm mỡ / Giữ cân / Tăng cơ, giữ khóa sàn `1200 kcal`, cập nhật LBM/Đạm và khóa lại chờ chu kỳ 7 ngày kế tiếp. Có nút phụ **Đặt lại Checkpoint mới** có xác nhận. Tương thích ngược dữ liệu cũ & **Bản sao lưu** (`.optional().default(...)` trước `.transform(...)`, không tăng `SCHEMA_VERSION`).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Model tier:** Mạnh — mở rộng schema lưu trữ và xuyên 3 tầng từ bộ tính toán lõi qua store tới giao diện Hồ sơ và Hôm nay.

- [ ] Chốt cứng **Mốc khởi điểm** ngay lần đầu lưu **Hồ sơ cơ thể** thực (khóa chỉ đọc cân nặng/% mỡ gốc, vẫn cho sửa vận động/chiến lược).
- [ ] Tách rời hoàn toàn ghi/xóa **Chỉ số cơ thể** khỏi **Kế hoạch dinh dưỡng** và thực đơn.
- [ ] Thẻ cân nặng và 3 **Cột mốc cân nặng** phản ánh cân mới nhất so với **Mốc khởi điểm** mà không tự ý đổi khẩu phần.
- [ ] Nút **Hiệu chỉnh sinh học** chỉ mở khi qua `>= 7` ngày và có `>= 3` lần cân trong 7 ngày gần nhất (hiện rõ đếm ngược số ngày/lần còn thiếu khi khóa).
- [ ] Thuật toán bù/trừ 100-300 kcal theo tốc độ trung bình trượt cho cả Giảm mỡ / Giữ cân / Tăng cơ, khóa sàn `1200 kcal`, cập nhật LBM/Đạm.
- [ ] Giữ nguyên các món đã xếp và khóa chờ 7 ngày kế tiếp sau khi chạy hiệu chỉnh.
- [ ] Nút phụ **Đặt lại Checkpoint mới** có hộp thoại xác nhận để mở chu kỳ mới.
- [ ] Tương thích ngược dữ liệu cũ & **Bản sao lưu** (schema không tăng phiên bản).
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%, giữ lớp lõi thuần không phụ thuộc DOM/Framework7.
