# 02: Đồng bộ Ảnh món ăn tùy chỉnh lên Cloud Storage theo User

**What to build:** Mở rộng cơ chế lưu trữ **Ảnh món ăn tùy chỉnh** để khi người dùng đã đăng nhập **Tài khoản người dùng**, ảnh WebP cục bộ được tải lên Supabase Storage (bucket riêng theo `user_id`) và lưu đường dẫn đồng bộ vào **Kho món**, giúp đăng nhập trên thiết bị khác vẫn hiển thị đầy đủ ảnh món ăn đã thêm/cập nhật, đồng thời dọn tệp cũ khi xóa món hoặc khôi phục ảnh mặc định.

**Blocked by:** custom-meal-images/issues/01-them-va-cap-nhat-anh-mon-an-cuc-bo.md, auth-and-onboarding/issues/03-dong-bo-dam-may-va-gop-du-lieu-khach.md

**Status:** ready-for-agent

**Model tier:** Vừa — nối thêm lớp đồng bộ Storage vào kiến trúc ảnh cục bộ và luồng sync đã có sẵn.

- [ ] Khi đã đăng nhập, ảnh WebP mới thêm hoặc cập nhật từ **Kho món** / hộp thoại ảnh được upload lên bucket riêng của `user_id` trên Supabase Storage.
- [ ] Khi đăng nhập trên thiết bị khác, ảnh từ Cloud Storage hiển thị mượt mà trên **Kho món** và **Thực đơn tuần** (kèm fallback offline từ IndexedDB).
- [ ] Khi xóa **Món của tôi** hoặc bấm *Khôi phục ảnh mặc định*, tệp ảnh tương ứng trên Cloud Storage cũng được dọn sạch.
- [ ] Chế độ Khách hoặc trạng thái offline vẫn hoạt động không lỗi.
- [ ] Viết test trước (TDD red-green, mock Storage client), `npm run verify` xanh 100%.
