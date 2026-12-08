# 04: Kho món phi phân loại liên kết hai chiều với Kho nguyên liệu và tự tính 100% Macro

**Parent:** [Kho nguyên liệu hợp nhất, Thực đơn đa món kiểu MyFitnessPal, Hồ sơ cơ thể mới & Chuẩn hóa UI](../spec.md)

**What to build:** Gỡ bỏ hoàn toàn phân loại Sáng/Trưa/Xế/Tối, **Phong cách nấu** (`Tất cả / Nhanh 10p / Món Việt / Siêu thị`) và công tắc *"Món khô bữa trưa"* khỏi **Kho món**, thanh lọc trên **Tab Thực đơn**, hộp thoại chọn món và Bước 3 của **Luồng khởi tạo ban đầu**. Khi tạo hoặc sửa **Món ăn** trong **Kho món**, loại bỏ các ô tự nhập Calo/Đạm/Tinh bột/Chất béo của món; người dùng tìm kiếm & chọn **Nguyên liệu** từ **Kho nguyên liệu** (nhập định lượng dùng trong món) hoặc tạo mới **Nguyên liệu** ngay tại chỗ (đồng bộ tức thì sang **Kho nguyên liệu** ở **Tab Mua sắm**). Mỗi món bắt buộc có ít nhất 1 nguyên liệu và tự cộng tổng trực tiếp 100% Calo & Macro từ nguyên liệu thành phần; mọi chỉnh sửa dinh dưỡng, đơn giá hoặc ảnh trong **Kho nguyên liệu** tự động đồng bộ sang các món và bữa chưa ăn liên quan.

**Blocked by:** 03

**Status:** ready-for-agent

**Model tier:** Mạnh — thay đổi mô hình dữ liệu Món ăn và bộ lọc thực đơn kèm migration tương thích ngược, đồng bộ hai chiều Kho nguyên liệu ↔ Kho món ↔ Thực đơn xuyên 3 tầng.

- [ ] **Kho món**, **Tab Thực đơn**, hộp thoại chọn món và Bước 3 **Luồng khởi tạo ban đầu** không còn phân loại Sáng/Trưa/Xế/Tối, **Phong cách nấu** hay công tắc *"Món khô bữa trưa"*.
- [ ] Biểu mẫu tạo/sửa **Món ăn** tìm chọn **Nguyên liệu** từ **Kho nguyên liệu** hoặc tạo mới nguyên liệu tại chỗ (đồng bộ ngay sang **Tab Mua sắm**), bắt buộc `>= 1` nguyên liệu và tự tính 100% Calo/Macro từ nguyên liệu.
- [ ] Sửa dinh dưỡng, đơn giá hoặc ảnh của một **Nguyên liệu** trong **Kho nguyên liệu** tự động cập nhật sang mọi **Món ăn** chứa nguyên liệu đó và các **Bữa đã lên** chưa ăn trong tuần.
- [ ] Dữ liệu cũ (**Món của tôi** chưa có nguyên liệu chi tiết) được migrate tự động an toàn khi hydrate hoặc **Khôi phục** từ **Bản sao lưu** JSON.
- [ ] Viết test trước (TDD red-green), giữ lớp lõi thuần không phụ thuộc DOM/Framework7, `npm run verify` xanh 100% và kiểm tra trực quan PWA trên viewport `390px`.
