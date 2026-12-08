# 05: Thực đơn đa món mỗi Bữa kiểu MyFitnessPal và chỉnh trực tiếp khối lượng Nguyên liệu

**Parent:** [Kho nguyên liệu hợp nhất, Thực đơn đa món kiểu MyFitnessPal, Hồ sơ cơ thể mới & Chuẩn hóa UI](../spec.md)

**What to build:** Nâng cấp mỗi **Bữa** (Sáng, Trưa, Xế, Tối theo **Cấu trúc bữa ăn** 2/3/4 bữa) trên **Tab Thực đơn** để hoạt động giống MyFitnessPal: hiển thị danh sách 0, 1 hoặc nhiều **Món ăn** trong cùng một buổi kèm nút `+ Thêm món` từ **Kho món** chung, gỡ từng món, tích đã ăn, hoặc để trống buổi (ăn ngoài, vẫn chừa riêng ngân sách buổi trống). Giữ tính năng *"Đổi mới"* 7 ngày và Xúc xắc **Đổi món** bằng cách bốc mặc định 1 món/bữa từ toàn bộ **Kho món** chung (trừ món bị ẩn, chống trùng trong cùng ngày và 2 ngày liên tiếp). Mở rộng **Co giãn có chọn lọc** để tự động phân bổ ngân sách calo cho nhiều món trong cùng buổi/ngày. Trên màn hình Chi tiết món ăn, gỡ bỏ hoàn toàn thanh hệ số khẩu phần `0.75x–1.5x`, cho phép chỉnh trực tiếp khối lượng từng **Nguyên liệu** (`+/-` hoặc nhập số trực tiếp) kèm nút *"Tự động cân theo hồ sơ"*.

**Blocked by:** 04

**Status:** ready-for-agent

**Model tier:** Mạnh — nâng cấp cấu trúc Ngày thực đơn sang đa món mỗi Bữa kèm migration lưu trữ/đồng bộ và thuật toán Co giãn có chọn lọc đa món xuyên 3 tầng.

- [ ] Mỗi **Bữa** trên **Tab Thực đơn** hỗ trợ thêm nhiều **Món ăn** qua nút `+ Thêm món` từ **Kho món** chung, gỡ từng món, **Đổi buổi** và tích đã ăn; giữ nguyên *"Đổi mới"* 7 ngày và Xúc xắc **Đổi món** chống trùng.
- [ ] Thuật toán **Co giãn có chọn lọc** phân bổ calo hợp lệ cho nhiều món có nguyên liệu co giãn trong cùng buổi/ngày, bảo toàn bữa đã ăn và bữa chỉnh tay.
- [ ] Màn hình Chi tiết món ăn bỏ hoàn toàn thanh hệ số `0.75x–1.5x`, cho phép chỉnh trực tiếp khối lượng từng **Nguyên liệu** (`+/-` hoặc nhập số) kèm nút *"Tự động cân theo hồ sơ"*.
- [ ] Truy vết ngược từ **Mục đi chợ** ở **Tab Mua sắm**, **Bản sao lưu** JSON và Cloud Sync hoạt động chính xác với **Thực đơn tuần** đa món và dữ liệu cũ được migrate an toàn.
- [ ] Viết test trước (TDD red-green), giữ lớp lõi thuần không phụ thuộc DOM/Framework7, `npm run verify` xanh 100% và kiểm tra trực quan PWA trên viewport `390px`.
