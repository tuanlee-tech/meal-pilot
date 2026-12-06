# 04: Truy vết quan hệ chéo Thực đơn - Mua sắm và Ghi nhận khối lượng thực tế đã mua

**What to build:** Mỗi **Mục đi chợ** hiển thị tóm tắt số bữa sử dụng và cho phép chạm mở rộng danh sách truy vết chi tiết từng **Ngày - Bữa - Tên món - Định lượng** tạo nên tổng khối lượng đó; bấm vào một dòng truy vết điều hướng thẳng sang tab Thực đơn mở đúng **Ngày thực đơn** / **Bữa** tương ứng. Ghi nhận khối lượng thực tế lúc người dùng tích mua (tương thích ngược với khóa đánh dấu cũ) sao cho khi đổi món, **Đổi buổi** hoặc tăng khẩu phần làm tổng lượng cần mua vượt khối lượng đã mua thì mục đó tự chuyển sang trạng thái **Mua thiếu một phần** hiển thị rõ lượng cần mua thêm (*`Cần mua thêm ...`*), tích lần nữa chốt mua đủ 100%. Nguyên liệu mới phát sinh hiện ở trạng thái chưa mua và nguyên liệu không còn bữa nào sử dụng tự động rút khỏi danh sách. Miễn phí 100%, tương thích **Bản sao lưu**.

**Blocked by:** dynamic-meal-plan-and-grocery/issues/02-crud-lich-an-ngay-va-doi-buoi-xuyen-ngay.md

**Status:** ready-for-agent

**Model tier:** Mạnh — nâng cấp lưu trữ khối lượng đã mua tương thích ngược dữ liệu cũ và liên kết điều hướng chéo hai tab.

- [ ] Mỗi **Mục đi chợ** hiển thị tóm tắt số bữa sử dụng và cho phép chạm mở rộng truy vết chi tiết từng **Ngày - Bữa - Tên món - Định lượng**.
- [ ] Bấm vào một dòng truy vết điều hướng thẳng sang tab Thực đơn mở đúng **Ngày thực đơn** / **Bữa** tương ứng.
- [ ] Ghi nhận khối lượng thực tế lúc tích mua (tương thích ngược với khóa đánh dấu cũ).
- [ ] Khi tổng lượng cần mua vượt khối lượng đã mua do đổi món/**Đổi buổi**/tăng khẩu phần thì mục tự chuyển sang trạng thái **Mua thiếu một phần** hiển thị rõ *`Cần mua thêm ...`*.
- [ ] Tích lần nữa chốt mua đủ phần chênh lệch đến 100%.
- [ ] Nguyên liệu mới phát sinh hiện ở trạng thái chưa mua; nguyên liệu không còn bữa nào sử dụng tự động rút khỏi danh sách.
- [ ] Miễn phí 100%.
- [ ] Tương thích **Bản sao lưu**.
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%, kiểm tra mobile `390px` không tràn ngang.
