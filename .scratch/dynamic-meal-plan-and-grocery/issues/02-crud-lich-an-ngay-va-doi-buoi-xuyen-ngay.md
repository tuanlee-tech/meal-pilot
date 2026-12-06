# 02: CRUD Bữa đã lên trên Lịch ngày và Đổi buổi xuyên ngày

**What to build:** CRUD trên **Ngày thực đơn**: chọn đích danh một món từ **Kho món** (có tìm kiếm và lọc theo **Bữa**/**Phong cách nấu**) gán vào bất kỳ khung bữa đang có món hoặc đang trống; xóa bữa ăn ngoài chuyển thành khung bữa trống hiển thị rõ ngân sách chừa riêng, tuyệt đối không dồn calo sang các bữa khác, cho phép chọn món lại bất cứ lúc nào. Sửa khẩu phần riêng từng bữa bằng nút hệ số nhanh hoặc tăng/giảm trực tiếp định lượng từng nguyên liệu (không đổi công thức gốc trong **Kho món**), tự động san sẻ phần calo chênh lệch sang các bữa chưa ăn còn lại khi ngày có đầy đủ các bữa để tổng ngày khớp 100% mục tiêu. Nâng cấp **Đổi buổi** cho phép hoán đổi cả trong ngày lẫn sang ngày khác trong tuần (kể cả hoán đổi với khung bữa trống) kèm tự động co giãn lại định lượng theo ngân sách vị trí mới và cập nhật ngay danh sách đi chợ. Miễn phí 100%, tương thích **Bản sao lưu**.

**Blocked by:** dynamic-meal-plan-and-grocery/issues/01-co-gian-chon-loc-va-cau-truc-bua-an.md

**Status:** ready-for-agent

**Model tier:** Mạnh — mở rộng mô hình Ngày thực đơn hỗ trợ khung bữa trống, khẩu phần chỉnh tay và hoán đổi xuyên ngày qua 3 tầng.

- [ ] Chọn đích danh một món từ **Kho món** (có tìm kiếm và lọc theo **Bữa** / **Phong cách nấu**) gán vào khung bữa có món hoặc trống.
- [ ] Xóa bữa đi ăn ngoài chuyển thành khung bữa trống hiển thị rõ ngân sách chừa riêng, không dồn calo sang bữa khác, chọn món lại bất cứ lúc nào.
- [ ] Sửa khẩu phần riêng của một bữa trên lịch ngày bằng nút hệ số nhanh hoặc tăng/giảm trực tiếp định lượng từng nguyên liệu (không đổi công thức gốc trong **Kho món**).
- [ ] Tự động san sẻ phần calo chênh lệch sang các bữa chưa ăn còn lại khi ngày đủ bữa để tổng ngày khớp 100% mục tiêu.
- [ ] Nâng cấp **Đổi buổi** cho phép hoán đổi trong ngày và sang ngày khác trong tuần (kể cả hoán đổi với khung bữa trống).
- [ ] Sau hoán đổi tự động co giãn lại định lượng theo ngân sách vị trí mới và cập nhật ngay danh sách đi chợ.
- [ ] Miễn phí 100% không khóa sau **Quyền Pro**.
- [ ] Tương thích **Bản sao lưu**.
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%, kiểm tra mobile `390px` không tràn ngang.
