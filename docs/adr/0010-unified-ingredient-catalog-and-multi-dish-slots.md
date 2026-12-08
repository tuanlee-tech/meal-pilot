# Kho nguyên liệu hợp nhất làm một nguồn sự thật, Kho món phi phân loại và Bữa ăn đa món kiểu MyFitnessPal

Date: 2026-12-08

## Status

Accepted (thay thế ADR-0006)

## Decision

1. **Kho nguyên liệu làm một nguồn sự thật duy nhất:** Tách toàn bộ **Nguyên liệu** ra thành **Kho nguyên liệu** dùng chung toàn ứng dụng, chuẩn hóa dinh dưỡng (Calo, Đạm, Tinh bột, Chất béo) trên mốc `100g`, `100ml` hoặc `1 đơn vị`, kèm đơn giá VNĐ, nhóm đi chợ và ảnh thu nhỏ vuông `1:1` WebP (lưu Hybrid IndexedDB + Supabase Storage theo cơ chế `ADR-0009`). **Tab Mua sắm** tách 2 chế độ *"Cần mua"* và *"Kho nguyên liệu"* với nút `+ Thêm nguyên liệu` (hỗ trợ tùy chọn *"Cần mua ngay tuần này"*), đồng bộ hai chiều với **Kho món**.
2. **Món ăn cộng tổng 100% từ Nguyên liệu và chỉnh trực tiếp khối lượng:** Mỗi **Món ăn** bắt buộc cấu thành từ ít nhất một **Nguyên liệu** và tự cộng tổng 100% Calo/Macro trực tiếp từ nguyên liệu thành phần; loại bỏ hoàn toàn ô tự nhập Calo/Macro cấp món và thanh nhân hệ số khẩu phần `0.75x–1.5x`, thay bằng chỉnh trực tiếp khối lượng từng nguyên liệu kèm thao tác *"Tự động cân theo hồ sơ"*.
3. **Kho món phi phân loại & Bữa ăn đa món kiểu MyFitnessPal:** Gỡ bỏ hoàn toàn nhãn buổi ăn (Sáng/Trưa/Xế/Tối), bộ lọc **Phong cách nấu** (`Tất cả / Nhanh 10p / Món Việt / Siêu thị`) và công tắc *"Món khô bữa trưa"* khỏi **Kho món**, **Tab Thực đơn** và Bước 3 **Luồng khởi tạo ban đầu**. Mỗi **Bữa** trong **Cấu trúc bữa ăn** (2/3/4 bữa) cho phép chứa 0, 1 hoặc nhiều **Món ăn**: bộ sinh tự động (*"Đổi mới"* 7 ngày và Xúc xắc **Đổi món**) bốc mặc định 1 món/bữa từ **Kho món** chung chống trùng, vẫn bảo toàn **Co giãn có chọn lọc** không giới hạn trần, chừa riêng ngân sách bữa trống (ăn ngoài), và mở trực tiếp **Liên kết công thức** ra trình duyệt/ứng dụng ngoài.

## Considered Options

- **Mô hình cũ của ADR-0006 (khóa 1 món/bữa, gắn nhãn Sáng/Trưa/Phong cách nấu/Món khô bữa trưa, nhúng nguyên liệu rời rạc trong từng món, thanh hệ số `0.75x–1.5x`):** Bị loại bỏ vì gây trùng lặp dữ liệu nguyên liệu giữa Tab Mua sắm và Kho món, ép người dùng phải ước lượng macro món ăn thủ công, và không cho phép ghép nhiều món trong cùng một buổi ăn như MyFitnessPal.
- **Khóa cứng 1 khẩu phần chuẩn cố định hoặc co giãn tuyến tính đồng loạt mọi nguyên liệu:** Tiếp tục bị bác bỏ vì làm sai lệch định mức `targetCalories` giữa các hồ sơ hoặc làm lẻ đơn vị đóng gói/đếm chiếc.
- **Dùng AI/LLM sinh và cân chỉnh thực đơn động:** Tiếp tục bị bác bỏ vì tốn chi phí hạ tầng, cần kết nối mạng, vi phạm kiến trúc local-first `$0/tháng` (`ADR-0001`, `ADR-0003`).
