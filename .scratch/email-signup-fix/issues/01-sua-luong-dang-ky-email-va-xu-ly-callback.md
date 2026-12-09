# 01: Sửa luồng đăng ký bằng Email, phát hiện email trùng và xử lý lỗi liên kết xác nhận

**What to build:** Sửa toàn diện luồng đăng ký bằng Email trên cửa sổ **Tài khoản người dùng** để liên kết xác nhận đưa người dùng quay về đúng ứng dụng, phát hiện chính xác trường hợp email đã được đăng ký trước đó (khi bật xác nhận email), bắt trọn mọi lỗi mạng/ngoại lệ, xử lý lỗi trả về trên đường dẫn khi người dùng bấm liên kết xác nhận hết hạn hoặc không hợp lệ, và hoàn thiện biểu mẫu nhập Email/Mật khẩu (gửi bằng phím Enter, hỗ trợ tự điền).

**Blocked by:** None (can start immediately)

**Status:** resolved

**Model tier:** Mạnh — chạm vòng đời khởi tạo xác thực (xử lý callback URL), adapter xác thực và form nhập liệu của cửa sổ tài khoản.

- [x] Truyền địa chỉ quay về ứng dụng khi đăng ký bằng Email để liên kết xác nhận đưa người dùng trở lại đúng ứng dụng.
- [x] Phát hiện trường hợp email đã tồn tại khi bật xác nhận email và hiển thị thông báo tiếng Việt rõ ràng hướng dẫn chuyển sang Đăng nhập hoặc tiếp tục với Google thay vì báo giả đã gửi email.
- [x] Bắt trọn lỗi mạng/ngoại lệ khi gọi xác thực và ánh xạ đầy đủ các lỗi đăng ký phổ biến sang tiếng Việt tự nhiên (không lộ thuật ngữ kỹ thuật nội bộ).
- [x] Đọc lỗi trả về trên đường dẫn sau khi bấm liên kết xác nhận hết hạn/không hợp lệ lúc khởi động ứng dụng, hiển thị thông báo rõ ràng và làm sạch đường dẫn.
- [x] Biểu mẫu Email hỗ trợ nhấn Enter/Gửi trên bàn phím, tự điền trình duyệt, tự động xóa mật khẩu khi chuyển sang trạng thái chờ xác nhận email.
- [x] Test đơn vị và tích hợp xanh (`npm run verify`).

## Comments

- Hoàn thành toàn bộ luồng đăng ký Email, phát hiện email trùng (`identities: []`), xử lý callback URL lỗi và form `<ListInput>` hỗ trợ `onChange` + `onSubmit`. 17/17 auth tests xanh.
