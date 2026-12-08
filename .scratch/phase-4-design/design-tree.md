# Cây Quyết Định Thiết Kế Phase 4 (`grill-with-docs`)

> Phiên thiết kế đã chốt trực tiếp cùng user qua `/grill-with-docs` ngày 2026-12-08.

---

### Q1 — Mối quan hệ giữa Danh sách cần mua và Kho nguyên liệu ở Tab Mua sắm

Tách thành **2 chế độ** ngay trong Tab Mua sắm (*"Cần mua"* và *"Kho nguyên liệu"*): nút `+ Thêm nguyên liệu` lưu thẳng vào **Kho nguyên liệu** chung (kèm ảnh thumbnail vuông `1:1` WebP, Calo/Macro, đơn giá VNĐ) và có tùy chọn *"Cần mua ngay tuần này"* để đưa thẳng vào giỏ đi chợ.

Trạng thái: đã chốt cùng user

---

### Q2 — Chuẩn khai báo Calo & Macro và cách chỉnh định lượng trong Thực đơn

Khai báo Calo & Macro của **Nguyên liệu** theo mốc chuẩn `100g / 100ml / 1 đơn vị` (khớp nhãn bao bì); **Món ăn** bắt buộc có `>= 1` nguyên liệu và tự cộng tổng 100% từ nguyên liệu thành phần (bỏ ô tự nhập Calo/Macro cấp món). Ở màn hình Chi tiết bữa ăn: bỏ thanh hệ số `0.75x–1.5x`, cho chỉnh trực tiếp khối lượng từng nguyên liệu (`+/-` hoặc gõ số) kèm nút *"Tự động cân theo hồ sơ"*.

Trạng thái: đã chốt cùng user

---

### Q3 — Số lượng Món ăn trong mỗi Bữa trên Tab Thực đơn

Hoạt động giống MyFitnessPal: mỗi **Bữa** (Sáng, Trưa, Xế, Tối) có nút `+ Thêm món` cho phép thêm **nhiều món** (hoặc gỡ từng món) trong cùng một buổi; ngân sách calo của buổi/ngày tự động co giãn chia đều theo tỷ lệ cho các món có nguyên liệu co giãn trong buổi đó.

Trạng thái: đã chốt cùng user

---

### Q4 — Cơ chế tự động sinh thực đơn khi bỏ phân loại Kho món

Bỏ hoàn toàn phân loại Sáng/Trưa/Xế/Tối, **Phong cách nấu** (`Tất cả / Nhanh 10p / Món Việt / Siêu thị`) và công tắc *"Món khô bữa trưa"* khỏi **Kho món**, **Tab Thực đơn** và Bước 3 Onboarding. Vẫn giữ tự động sinh thực đơn (*"Đổi mới"* 7 ngày & Xúc xắc **Đổi món**): hệ thống bốc mặc định 1 món/buổi từ toàn bộ **Kho món** chung (chống trùng trong cùng ngày & 2 ngày liên tiếp, tự co giãn theo hồ sơ), sau đó user tự do `+ Thêm món` phụ vào buổi hoặc gỡ món.

Trạng thái: đã chốt cùng user

---

### Q5 — Động cơ tính TDEE & BMI trên thiết bị

Dùng Open-Source TDEE Engine chạy trực tiếp trên thiết bị (`0ms`, offline 100% đúng `ADR-0001`): dùng công thức **Ganpule et al. (2007)** khi chưa biết % mỡ (`bodyFatPct = 0`), tự chuyển sang **Katch-McArdle** khi đã có % mỡ (`bodyFatPct > 0`), kết hợp ngưỡng BMI chuẩn **WHO WPRO** (`18.5–22.9`).

Trạng thái: đã chốt cùng user

---

### Q6 — Giao diện Hồ sơ cơ thể & Ẩn nhãn vùng miền

Nâng cấp **Hồ sơ cơ thể** thành màn hình trang con toàn màn hình (`/body-profile/`, mở được từ cả Tab Hôm nay & Tab Tài khoản): có Hero Bento hiển thị Calo mục tiêu + thanh tỷ lệ Đạm/Tinh bột/Béo + BMR/TDEE/LBM/BMI, lưới nhập liệu gọn kèm chip chọn nhanh bước chân, và thẻ tiến độ **Hiệu chỉnh sinh học** trực quan (`x/7 ngày`, `y/3 lần cân`); đồng bộ giao diện này sang Bước 2 Onboarding. **Tuyệt đối không hiển thị chữ "Châu Á" trên UI** — toàn bộ là logic ngầm ở backend/core.

Trạng thái: đã chốt cùng user

---

### Q7 — Chuẩn hóa nút Primary & Sửa tràn khung thẻ Tài khoản

Gộp mọi nút Primary (thay thế hoàn toàn `<Button fill>` lệch chuẩn của Framework7 bằng `.fm-btn-primary`): dùng cùng font `Be Vietnam Pro` `600`, cỡ `14px` (cân đối với nút phụ `13.5px`, bỏ cỡ `17px` bị phình), chữ đậm `#051b0d` trên nền xanh `#22c55e` (Dark) / nền đen chữ trắng (Light) chuẩn tương phản WCAG; thẻ Tài khoản gỡ `width: 100% !important` khỏi nút hành động để email dài hiển thị ngang gọn gàng, không tràn khung hay rớt từng chữ dọc.

Trạng thái: đã chốt cùng user
