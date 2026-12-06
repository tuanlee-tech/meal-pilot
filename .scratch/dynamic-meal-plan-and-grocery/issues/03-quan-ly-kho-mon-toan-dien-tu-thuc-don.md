# 03: Quản lý Kho món toàn diện từ tab Thực đơn và Đồng bộ ngược vào tuần

**What to build:** Gắn nút mở màn hình quản lý **Kho món** trực tiếp trên tab Thực đơn (dùng chung nhất quán với lối vào từ tab Tài khoản), hiển thị hợp nhất cả 24 món mặc định và **Món của tôi** kèm tìm kiếm và bộ lọc. Cho phép sửa thông tin, nguyên liệu (kèm công tắc đánh dấu nguyên liệu co giãn) và xóa cả món mặc định thông qua lớp ghi đè cục bộ, có nút **Khôi phục mặc định** để hoàn nguyên món gốc. Khi sửa một món trong **Kho món**, tự động cập nhật ngay lập tức mọi **Bữa đã lên** chưa ăn trong 7 ngày đang dùng món đó và cân bằng co giãn lại định lượng. Khi xóa một món khỏi **Kho món**, gỡ món đó khỏi mọi bữa chưa ăn về trạng thái khung bữa trống (giữ nguyên bản chụp các bữa đã tích ăn) và dọn khỏi danh sách ẩn. Miễn phí 100%, tương thích ngược dữ liệu cũ & **Bản sao lưu**.

**Blocked by:** dynamic-meal-plan-and-grocery/issues/02-crud-lich-an-ngay-va-doi-buoi-xuyen-ngay.md

**Status:** ready-for-agent

**Model tier:** Mạnh — bổ sung lưu trữ bản ghi đè món mặc định trong schema/sao lưu và đồng bộ ngược tức thì vào Thực đơn tuần.

- [ ] Gắn nút mở màn hình quản lý **Kho món** trực tiếp trên tab Thực đơn (đồng nhất với lối vào từ tab Tài khoản).
- [ ] Hiển thị hợp nhất cả 24 món mặc định và **Món của tôi** kèm tìm kiếm và bộ lọc.
- [ ] Cho phép sửa thông tin, nguyên liệu (kèm công tắc đánh dấu nguyên liệu được phép co giãn) và xóa cả món mặc định qua lớp ghi đè cục bộ.
- [ ] Có nút **Khôi phục mặc định** cho từng món hoặc toàn bộ để hoàn nguyên món gốc.
- [ ] Khi sửa một món trong **Kho món**, tự động cập nhật ngay lập tức mọi **Bữa đã lên** chưa ăn trong 7 ngày đang dùng món đó và cân bằng co giãn lại định lượng.
- [ ] Khi xóa một món khỏi **Kho món**, gỡ khỏi mọi bữa chưa ăn về trạng thái khung bữa trống, giữ nguyên bản chụp các bữa đã tích ăn và dọn khỏi danh sách ẩn.
- [ ] Miễn phí 100%.
- [ ] Tương thích ngược dữ liệu cũ & **Bản sao lưu**.
- [ ] Bật `mediaList` trên Framework7 `List` có `subtitle`.
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%.
