# 03: Đồng bộ đám mây theo User và Gộp dữ liệu Khách khi đăng nhập lần đầu

**What to build:** Kết nối bảng dữ liệu người dùng trên Supabase Postgres (bảo vệ bằng Row-Level Security theo `user_id`) để tự động đồng bộ **Hồ sơ cơ thể**, **Mốc khởi điểm**, **Chỉ số cơ thể**, **Thực đơn tuần**, **Kho món** và **Danh sách đi chợ** của **Tài khoản người dùng** giữa các thiết bị. Khi người dùng đang ở **Chế độ Khách** đăng nhập lần đầu vào một tài khoản mới chưa có dữ liệu đám mây, hệ thống tự động gộp toàn bộ dữ liệu Khách hiện có lên tài khoản đó.

**Blocked by:** auth-and-onboarding/issues/02-dang-nhap-google-email-va-tach-ho-so-theo-user.md

**Status:** ready-for-agent

**Model tier:** Mạnh — thiết kế cơ chế đồng bộ offline-first, xử lý xung đột và migration dữ liệu Khách → Tài khoản người dùng.

- [ ] Định nghĩa schema Postgres + chính sách RLS cô lập dữ liệu theo `user_id` (lưu tài liệu trạng thái người dùng kèm mốc thời gian cập nhật).
- [ ] Khi đăng nhập tài khoản mới chưa có dữ liệu đám mây, tự động đẩy toàn bộ dữ liệu từ **Chế độ Khách** lên tài khoản đó.
- [ ] Khi đăng nhập tài khoản đã có dữ liệu đám mây trên thiết bị mới, tự động tải dữ liệu về không gian `user:<id>` và hydrate vào app.
- [ ] Tự động đồng bộ thay đổi lên đám mây khi có mạng và giữ nguyên hoạt động mượt khi offline trên IndexedDB.
- [ ] Hiển thị trạng thái đồng bộ rõ ràng trong thẻ **Tài khoản người dùng** trên tab Tài khoản.
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%.
