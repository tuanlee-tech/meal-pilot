# 01: Chuẩn hóa hệ nút Primary toàn ứng dụng và sửa tràn khung thẻ Tài khoản sau đăng nhập

**Parent:** [Kho nguyên liệu hợp nhất, Thực đơn đa món kiểu MyFitnessPal, Hồ sơ cơ thể mới & Chuẩn hóa UI](../spec.md)

**What to build:** Chuẩn hóa toàn bộ nút hành động chính trên toàn ứng dụng về một kiểu nút Primary duy nhất dùng font `Be Vietnam Pro` `600`, cỡ `14px` (loại bỏ hoàn toàn nút Framework7 cỡ `17px` chữ trắng lệch chuẩn), đảm bảo tương phản WCAG ở cả Dark Mode và Light Mode và hài hòa với các nút phụ `13.5px`. Đồng thời, sửa dứt điểm lỗi nút *Đăng xuất* và *Đồng bộ ngay* trong thẻ **Tài khoản người dùng** bị ép rộng `100%` khiến email dài bị rớt từng chữ theo chiều dọc và đẩy nút tràn khỏi khung màn hình `390px`.

**Blocked by:** None (can start immediately)

**Status:** resolved

**Model tier:** Vừa — một vertical slice giao diện và hệ thống nút có đầu vào/đầu ra đã chốt rõ, không đổi schema lưu trữ, có bộ test tích hợp sẵn để bám theo.

- [x] Mọi nút hành động chính trên toàn bộ trang và sheet (Hồ sơ cơ thể, Đăng nhập, Thêm nguyên liệu, Sửa giá, Ghi cân, Khôi phục bộ món, Chi tiết món ăn, Onboarding) dùng chung một hệ nút Primary thống nhất (`Be Vietnam Pro` `600`, `14px`).
- [x] Thẻ **Tài khoản người dùng** và thanh đồng bộ khi đăng nhập email dài (ví dụ `tuanlexor@gmail.com`) hiển thị danh tính gọn gàng không rớt từng chữ dọc, nút *Đăng xuất* và *Đồng bộ ngay* nằm gọn trong khung.
- [x] Viết/cập nhật test tích hợp xác nhận không còn tràn khung trên viewport `390px`, `npm run verify` xanh 100% và kiểm tra ảnh chụp PWA thực tế trên cả Light Mode và Dark Mode.
