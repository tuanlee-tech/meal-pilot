# 03: Kho nguyên liệu hợp nhất kèm ảnh thumbnail và Tab Mua sắm hai chế độ

**Parent:** [Kho nguyên liệu hợp nhất, Thực đơn đa món kiểu MyFitnessPal, Hồ sơ cơ thể mới & Chuẩn hóa UI](../spec.md)

**What to build:** Xây dựng **Kho nguyên liệu** dùng chung toàn ứng dụng làm nguồn sự thật duy nhất về dinh dưỡng (chuẩn hóa Calo, Đạm, Tinh bột, Chất béo trên mốc `100g / 100ml / 1 đơn vị`), đơn giá VNĐ, nhóm đi chợ, nhóm đơn vị thân thuộc, cờ co giãn và ảnh thumbnail vuông `1:1` nén WebP (`<= 640px`, `< 80KB`, lưu tách khóa `media:ing:<id>` trong IndexedDB và đồng bộ lên Cloud Storage theo tài khoản). Nâng cấp **Tab Mua sắm** thành 2 chế độ chuyển đổi mượt mà (*"Cần mua"* và *"Kho nguyên liệu"*), đổi nút đầu trang từ `+ Thêm món` sang `+ Thêm nguyên liệu` (lưu vào **Kho nguyên liệu** kèm tùy chọn *"Cần mua ngay tuần này"* để đưa vào danh sách đi chợ với khối lượng cần mua), hiển thị ảnh thumbnail nguyên liệu trên cả danh sách đi chợ lẫn kho nguyên liệu, và tự động migrate nguyên liệu từ dữ liệu hiện có.

**Blocked by:** 01

**Status:** resolved

**Model tier:** Mạnh — mở rộng schema lưu trữ kèm migration sang Kho nguyên liệu, tích hợp lưu trữ ảnh Hybrid IndexedDB/Cloud Storage và xuyên 3 tầng.

- [x] **Kho nguyên liệu** khởi tạo đầy đủ từ bộ nguyên liệu chuẩn và migrate an toàn dữ liệu người dùng hiện có, lưu Calo/Macro theo mốc `100g / 100ml / 1 đơn vị`.
- [x] **Tab Mua sắm** có 2 chế độ (*"Cần mua"* và *"Kho nguyên liệu"*); nút `+ Thêm nguyên liệu` cho phép chọn/chụp ảnh thumbnail, nhập dinh dưỡng chuẩn, đơn giá và tùy chọn *"Cần mua ngay tuần này"*.
- [x] Ảnh thumbnail nguyên liệu được cắt vuông `1:1`, nén WebP trên thiết bị, lưu tách khỏi state JSON chính trong IndexedDB (`media:ing:<id>`), đồng bộ Cloud Storage khi đăng nhập và dọn rác khi xóa nguyên liệu.
- [x] **Bản sao lưu** JSON và Cloud Sync bao gồm đầy đủ **Kho nguyên liệu** và các mục mua thêm ngoài thực đơn.
- [x] Viết test trước (TDD red-green), giữ lớp lõi thuần không phụ thuộc DOM/Framework7, `npm run verify` xanh 100% và kiểm tra trực quan PWA trên viewport `390px`.
