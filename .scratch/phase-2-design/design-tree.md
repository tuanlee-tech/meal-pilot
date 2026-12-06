# Cây Quyết Định Thiết Kế Phase 2 (`grill-with-docs`)

> Phiên thiết kế chạy ở chế độ `/goal` nên agent tự chốt theo khuyến nghị; user đổi quyết định nào thì sửa dòng `Trạng thái` và cập nhật spec/ticket liên quan trước khi implement.

---

### Q1 — Cơ chế tùy biến thực đơn theo Hồ sơ cơ thể

Thuật toán tất định 100% trên thiết bị (không dùng AI/LLM, chi phí `$0`) kết hợp ghép tổ hợp món thông minh và **Co giãn có chọn lọc** (chỉ tăng/giảm thịt cá, cơm/tinh bột củ sợi, trứng nguyên quả theo bước làm tròn thực tế; giữ cố định thành phần đóng gói và sốt/gia vị; cộng tổng Calo/Đạm/Tinh bột/Chất béo trực tiếp từ các **Nguyên liệu** sau điều chỉnh).

Trạng thái: đã chốt cùng user

---

### Q2 — Cấu trúc bữa ăn trong ngày

Chọn nhanh 1 trong 3 mẫu cố định dùng chung cho cả tuần ngay trên tab Thực đơn: **2 bữa** (Trưa, Tối), **3 bữa** (Sáng, Trưa, Tối), hoặc **4 bữa** (Sáng, Trưa, Xế, Tối).

Trạng thái: đã chốt cùng user

---

### Q3 — Phạm vi CRUD trong tab Thực đơn

Triển khai đầy đủ cả 2 lớp — Lớp 1 thao tác trực tiếp trên **Ngày thực đơn** (chọn đích danh món, sửa khẩu phần bữa, xóa bữa ăn ngoài) và Lớp 2 gắn nút mở quản lý **Kho món** ngay trên tab Thực đơn.

Trạng thái: đã chốt cùng user

---

### Q4 — Quy tắc CRUD Kho món (24 món mặc định & Món của tôi) và Đồng bộ ngược

Cho phép tạo mới, sửa, xóa trên cả **Món của tôi** lẫn 24 món mặc định (lưu bản ghi đè cục bộ trên thiết bị kèm nút khôi phục mặc định); mọi chỉnh sửa hoặc xóa trong **Kho món** tự động đồng bộ tức thì vào tất cả các **Bữa đã lên** chưa ăn trong 7 ngày.

Trạng thái: đã chốt cùng user

---

### Q5 — Số lượng món mỗi Bữa và biên co giãn

Mỗi **Bữa** chứa tối đa **1 Món ăn** (hoặc để trống khi ăn ngoài); áp dụng **Co giãn có chọn lọc** không giới hạn trần (mở rộng diện co giãn cho cả khoai tây, khoai lang, bánh canh, mì, bắp, chuối bên cạnh cơm, thịt cá và trứng) để tổng các bữa có món khớp 100% định mức; hỗ trợ chỉnh khẩu phần riêng cho từng bữa theo hệ số nhanh hoặc từng nguyên liệu.

Trạng thái: đã chốt cùng user

---

### Q6 — Quy tắc cân bằng Calo khi có bữa để trống hoặc bữa chỉnh tay

Bữa bị xóa (ăn ngoài) được giữ riêng phần ngân sách chừa ra, tuyệt đối không dồn calo sang bữa khác; khi đầy đủ các bữa trong ngày thì phần chênh lệch từ món cố định hoặc bữa người dùng tự chỉnh tay được san sẻ tự động sang các bữa chưa ăn còn lại để tổng ngày khớp 100% mục tiêu.

Trạng thái: đã chốt cùng user

---

### Q7 — Phạm vi và định lượng khi Đổi buổi

Cho phép **Đổi buổi** cả trong cùng ngày lẫn sang ngày khác trong **Thực đơn tuần** (kể cả hoán đổi với khung bữa đang trống), tự động co giãn lại định lượng theo ngân sách của vị trí mới và cập nhật ngay sang tab Mua sắm.

Trạng thái: đã chốt cùng user

---

### Q8 — Truy vết chéo Thực đơn - Mua sắm và trạng thái Đã mua

Mỗi **Mục đi chợ** cho phép mở rộng xem chi tiết truy vết **Ngày - Bữa - Tên món - Định lượng** kèm thao tác bấm nhảy thẳng sang bữa đó ở tab Thực đơn; hệ thống ghi nhận khối lượng thực tế lúc chốt mua để tự động chuyển sang trạng thái **Mua thiếu một phần** (*Cần mua thêm ...*) khi đổi món/tăng khẩu phần vượt mức đã mua, hiển thị chưa mua cho nguyên liệu mới và tự ẩn nguyên liệu không còn bữa nào dùng.

Trạng thái: đã chốt cùng user

---

### Q9 — Bảo toàn thực đơn khi cập nhật Hồ sơ hoặc đổi Cấu trúc bữa ăn

Giữ nguyên các món đã xếp và dấu tích đã ăn; chỉ tính co giãn lại định lượng các bữa chưa ăn (và chỉ thêm/bớt đúng khung bữa thay đổi khi chuyển đổi 2/3/4 bữa); chỉ bốc ngẫu nhiên lại toàn tuần khi người dùng chủ động bấm **Đổi mới**.

Trạng thái: đã chốt cùng user

---

### Q10 — Ranh giới Miễn phí vs Quyền Pro & ADR-0006

Miễn phí 100% toàn bộ thiết lập **Cấu trúc bữa ăn**, co giãn theo **Hồ sơ cơ thể**, CRUD lịch ngày, **Đổi buổi** trong/ngoài ngày, CRUD **Kho món** và truy vết Mua sắm; chỉ giữ khóa **Quyền Pro** cho 2 thao tác máy xoay ngẫu nhiên (**Đổi mới 7 ngày** và **Xúc xắc đổi món**). Ghi nhận `ADR-0006` thay thế `ADR-0005`.

Trạng thái: đã chốt cùng user

---

### Q11 — Thuật toán Hiệu chỉnh sinh học theo tốc độ lệch mục tiêu

Tách hoàn toàn ghi cân buổi sáng khỏi **Kế hoạch dinh dưỡng**; nút **Hiệu chỉnh sinh học** tính trung bình trượt cân nặng để đối chiếu tốc độ biến thiên thực tế với **Mục tiêu** (giảm quá nhanh thì cộng bù calo hãm đà rơi cân, tăng/chững lệch hướng thì trừ/cộng calo đúng chiều trong biên an toàn 100-300 kcal/lần, giữ khóa sàn `1200 kcal`), cập nhật lại Đạm theo LBM thực tế mới.

Trạng thái: đã chốt cùng user

---

### Q12 — Điều kiện mở khóa 7 ngày và khóa chu kỳ

Chỉ mở nút **Hiệu chỉnh sinh học** khi đã qua tối thiểu **7 ngày** kể từ **Mốc khởi điểm** (hoặc lần hiệu chỉnh trước) VÀ có ít nhất **3 bản ghi cân nặng** trong cửa sổ 7 ngày gần nhất; sau khi bấm sẽ khóa lại chờ đủ chu kỳ 7 ngày kế tiếp kèm thông báo đếm ngược rõ số ngày/lần cân còn thiếu.

Trạng thái: đã chốt cùng user

---

### Q13 — Thiết lập và bảo vệ Mốc khởi điểm bất biến (`Initial Checkpoint`)

Chốt cứng **Mốc khởi điểm** ngay lần đầu người dùng lưu **Hồ sơ cơ thể** thực (khóa chỉ đọc cân nặng và % mỡ gốc, không bị ghi đè bởi ghi cân hay xóa lịch sử; vẫn cho sửa vận động/chiến lược và có nút phụ **Đặt lại Checkpoint mới** kèm hộp thoại xác nhận khi mở chu kỳ mới). Ghi nhận `ADR-0007`.

Trạng thái: đã chốt cùng user
