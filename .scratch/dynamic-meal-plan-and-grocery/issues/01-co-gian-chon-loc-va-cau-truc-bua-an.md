# 01: Co giãn nguyên liệu có chọn lọc và Thiết lập Cấu trúc 2/3/4 bữa ăn

**What to build:** Thêm cơ chế **Co giãn có chọn lọc** không giới hạn trần cho thịt/hải sản, cơm, khoai tây, khoai lang, bánh canh, mì, bắp, chuối và trứng nguyên quả theo bước làm tròn thực tế, giữ cố định thành phần đóng gói và sốt/gia vị, cộng ngược tổng Calo/Đạm/Tinh bột/Chất béo trực tiếp từ các **Nguyên liệu** sau điều chỉnh. Thêm thanh chọn nhanh **Cấu trúc bữa ăn** 2 / 3 / 4 bữa cố định cho cả tuần ngay trên tab Thực đơn (miễn phí 100%), bảo toàn các món đang có và dấu tích đã ăn khi chuyển đổi giữa 2/3/4 bữa, khi sửa **Hồ sơ cơ thể** hoặc khi chạy **Hiệu chỉnh sinh học** (chỉ co giãn lại các bữa chưa ăn, chỉ bốc ngẫu nhiên lại toàn tuần khi bấm **Đổi mới**). Tương thích ngược dữ liệu cũ & **Bản sao lưu**.

**Blocked by:** adaptive-profile-checkpoint/issues/01-moc-khoi-diem-va-hieu-chinh-sinh-hoc-tuan.md

**Status:** ready-for-agent

**Model tier:** Mạnh — mở rộng schema thực đơn cùng thuật toán ghép món và co giãn lõi xuyên qua store tới giao diện Thực đơn.

- [ ] Phân loại và mở rộng **Co giãn có chọn lọc** không giới hạn trần cho thịt/hải sản, cơm, tinh bột củ/sợi/trái cây (khoai tây, khoai lang, bánh canh, mì, bắp, chuối) và trứng nguyên quả theo bước chẵn thực tế, giữ cố định thành phần đóng gói và sốt/gia vị.
- [ ] Cộng ngược tổng Calo/Đạm/Tinh bột/Chất béo trực tiếp từ các **Nguyên liệu** sau điều chỉnh.
- [ ] Thanh chọn nhanh **Cấu trúc bữa ăn** 2 / 3 / 4 bữa cố định cho cả tuần ngay trên tab Thực đơn (miễn phí 100% không khóa sau **Quyền Pro**).
- [ ] Bảo toàn các món đang có và dấu tích đã ăn khi chuyển đổi giữa 2/3/4 bữa.
- [ ] Khi sửa **Hồ sơ cơ thể** hoặc chạy **Hiệu chỉnh sinh học** chỉ co giãn lại các bữa chưa ăn, không xáo trộn món đã xếp.
- [ ] Chỉ bốc ngẫu nhiên lại toàn tuần khi người dùng chủ động bấm **Đổi mới**.
- [ ] Tương thích ngược dữ liệu cũ & **Bản sao lưu**.
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%, kiểm tra hiển thị trên viewport `390px` không tràn ngang, giữ lớp lõi thuần.
