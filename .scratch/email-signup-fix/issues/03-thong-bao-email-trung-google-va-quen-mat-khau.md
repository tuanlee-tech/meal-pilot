# 03: Thông báo trùng email đã dùng với Google và luồng Quên mật khẩu

**What to build:** Khi người dùng đăng ký bằng Email nhưng email đã tồn tại (kể cả đã từng đăng nhập bằng Google), hiển thị thông báo rõ ràng giải thích tình trạng trùng email và cung cấp ngay nút gửi liên kết đặt mật khẩu cho email đó hoặc chuyển sang Đăng nhập. Đồng thời bổ sung luồng Quên mật khẩu trên tab Đăng nhập và tự động mở cửa sổ nhập mật khẩu mới khi người dùng bấm liên kết khôi phục quay về ứng dụng.

**Blocked by:** email-signup-fix/02

**Status:** resolved

**Model tier:** Mạnh — chạm vòng đời sự kiện khôi phục mật khẩu, adapter xác thực và cửa sổ đăng nhập/đăng ký.

- [x] Khi đăng ký bằng Email nhưng email đã tồn tại (kể cả đã từng đăng nhập Google), hiển thị thông báo rõ ràng giải thích khả năng email đã liên kết Google và hiện ngay nút gửi liên kết đặt mật khẩu cho email đó cùng nút chuyển sang tab Đăng nhập.
- [x] Trên tab Đăng nhập có nút "Quên mật khẩu?" mở màn hình nhập email gửi liên kết đặt lại mật khẩu kèm bộ đếm chờ 60 giây.
- [x] Khi người dùng bấm liên kết đặt lại mật khẩu quay về ứng dụng, ứng dụng nhận sự kiện khôi phục mật khẩu và tự động mở cửa sổ nhập mật khẩu mới + xác nhận mật khẩu.
- [x] Toàn bộ thông báo là tiếng Việt tự nhiên, không lộ thuật ngữ kỹ thuật nội bộ, không dùng ký tự nhiễu (`•·→↗✓`).
- [x] Viết test trước (TDD red-green) ở các seam core, adapter, store và UI; `npm run verify` xanh 100%.

## Comments

- Hoàn thành `sendPasswordResetEmail`, `onPasswordRecovery`, `updatePassword`, thông báo trùng email Google kèm nút đặt mật khẩu nhanh và `PasswordSheetModal`.
