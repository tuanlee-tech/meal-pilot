# 02: Đăng nhập Google & Email (Supabase) và Cô lập Hồ sơ cơ thể theo từng User

**What to build:** Tích hợp Supabase Auth cho phép đăng nhập/đăng ký bằng **Google OAuth** và **Email** (từ bước 1 của **Luồng khởi tạo ban đầu** lẫn từ thẻ **Tài khoản người dùng** trong tab Tài khoản). Mỗi **Tài khoản người dùng** được cấp một không gian lưu trữ IndexedDB riêng biệt (`user:<id>` tách hẳn khỏi `guest`), đảm bảo đăng xuất hoặc đổi tài khoản trên cùng thiết bị không bao giờ làm lẫn **Hồ sơ cơ thể**, **Mốc khởi điểm** hay **Thực đơn tuần** giữa các người dùng.

**Blocked by:** auth-and-onboarding/issues/01-luong-khoi-tao-lan-dau-onboarding.md

**Status:** ready-for-agent

**Model tier:** Mạnh — tích hợp Auth SDK, phân vùng IndexedDB theo người dùng và chạm vòng đời hydrate của store.

- [ ] Tích hợp Supabase client đọc cấu hình từ biến môi trường, hỗ trợ đăng nhập **Google** và **Email** (đăng ký / đăng nhập / đăng xuất).
- [ ] Phân vùng khóa lưu trữ IndexedDB theo định danh phiên (`guest` vs `user:<id>`) để cô lập hoàn toàn dữ liệu giữa các tài khoản.
- [ ] Thẻ **Tài khoản người dùng** trên tab Tài khoản hiển thị trạng thái **Chế độ Khách** hoặc email/tên tài khoản đang đăng nhập kèm nút Đăng nhập / Đăng xuất.
- [ ] Nối nút đăng nhập ở bước 1 **Luồng khởi tạo ban đầu** với luồng xác thực Google & Email.
- [ ] Đổi tài khoản hoặc đăng xuất nạp đúng dữ liệu của phiên mới, không rò rỉ **Hồ sơ cơ thể** cũ.
- [ ] Viết test trước (TDD red-green, mock Supabase client), `npm run verify` xanh 100%, kiểm tra mobile `390px`.
