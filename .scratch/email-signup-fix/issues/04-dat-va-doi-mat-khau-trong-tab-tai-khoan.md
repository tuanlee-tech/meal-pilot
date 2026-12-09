# 04: Đặt mật khẩu cho tài khoản Google và Đổi mật khẩu trong tab Tài khoản

**What to build:** Cho phép người dùng đã đăng nhập (bao gồm người dùng mới chỉ đăng nhập bằng Google) đặt mật khẩu mới hoặc đổi mật khẩu hiện tại ngay trong tab Tài khoản để có thể đăng nhập thêm bằng Email + Mật khẩu mà vẫn giữ nguyên toàn bộ dữ liệu hiện có.

**Blocked by:** email-signup-fix/03

**Status:** resolved

**Model tier:** Vừa — một vertical slice bổ sung mục đặt/đổi mật khẩu cho người dùng đã đăng nhập trên tab Tài khoản.

- [x] Nhận diện các phương thức đăng nhập đang gắn với **Tài khoản người dùng** (chỉ Google hay đã có Email + mật khẩu).
- [x] Trên tab Tài khoản khi đã đăng nhập, hiển thị mục "Đặt mật khẩu đăng nhập" (nếu tài khoản chưa có mật khẩu) hoặc "Đổi mật khẩu" (nếu đã có mật khẩu).
- [x] Bấm vào mở cửa sổ nhập Mật khẩu mới và Xác nhận mật khẩu, kiểm tra tối thiểu 6 ký tự và khớp nhau, cập nhật thành công và làm mới trạng thái phương thức đăng nhập mà không mất dữ liệu hiện có.
- [x] Giữ sạch các tầng core, store và hook không phụ thuộc DOM/Framework7.
- [x] Viết test trước (TDD red-green) và kiểm tra `npm run verify` xanh 100%.

## Comments

- Hoàn thành mục "Đặt mật khẩu đăng nhập" / "Đổi mật khẩu" trên `WalletPage` kết nối `PasswordSheetModal`, kèm integration test xác nhận luồng đặt mật khẩu cho tài khoản Google.
