**Status:** ready-for-agent

# Tài khoản người dùng (Google & Email), Đồng bộ đám mây & Luồng khởi tạo lần đầu

## Problem Statement

Hiện tại MealPilot dùng chung một kho dữ liệu cục bộ trên thiết bị, chưa có **Luồng khởi tạo ban đầu** hướng dẫn người dùng mới thiết lập **Hồ sơ cơ thể**, và chưa hỗ trợ đăng nhập Google hoặc Email để mỗi **Tài khoản người dùng** có một **Hồ sơ cơ thể** riêng biệt và đồng bộ đa thiết bị.

## Solution

Bổ sung **Luồng khởi tạo ban đầu** 3 bước gọn nhẹ chỉ hiện một lần cho người dùng mới, kết hợp xác thực **Google** và **Email** trên Supabase Free Tier (`$0`) song song với **Chế độ Khách**. Mỗi **Tài khoản người dùng** sở hữu không gian dữ liệu riêng biệt cả trên Cloud (Postgres RLS) lẫn dưới IndexedDB cục bộ, hỗ trợ gộp dữ liệu từ **Chế độ Khách** lên tài khoản trong lần đăng nhập đầu tiên.

## User Stories

1. Là người dùng mới mở ứng dụng lần đầu (chưa có **Mốc khởi điểm**), tôi muốn thấy **Luồng khởi tạo ban đầu** 3 bước ngắn gọn để thiết lập nhanh mục tiêu và thực đơn đầu tiên.
2. Là người dùng cũ đã có dữ liệu trên máy, tôi muốn ứng dụng tự động bỏ qua **Luồng khởi tạo ban đầu** để không bị làm phiền.
3. Là người dùng ở bước 1 của **Luồng khởi tạo ban đầu**, tôi muốn chọn **Đăng nhập với Google**, **Đăng nhập / Đăng ký bằng Email**, hoặc **Dùng ngay không cần đăng nhập** (**Chế độ Khách**).
4. Là người dùng ở bước 2 và 3 của **Luồng khởi tạo ban đầu**, tôi muốn nhập **Hồ sơ cơ thể** (xem trước **Kế hoạch dinh dưỡng**), chọn **Cấu trúc bữa ăn** (2/3/4 bữa) và **Phong cách nấu** rồi vào thẳng app với **Thực đơn tuần** đã tạo sẵn và **Mốc khởi điểm** đã chốt.
5. Là người dùng đang ở **Chế độ Khách**, tôi muốn có thể bấm đăng nhập bằng Google hoặc Email bất cứ lúc nào từ tab Tài khoản để đồng bộ dữ liệu hiện tại lên **Tài khoản người dùng** của mình.
6. Là người dùng, khi đăng nhập lần đầu bằng một **Tài khoản người dùng** mới chưa có dữ liệu đám mây, tôi muốn toàn bộ **Hồ sơ cơ thể**, **Mốc khởi điểm**, **Chỉ số cơ thể**, **Thực đơn tuần** và **Kho món** từ **Chế độ Khách** tự động được lưu lên tài khoản đó.
7. Là người dùng, khi đăng xuất hoặc chuyển sang **Tài khoản người dùng** khác trên cùng một máy, tôi muốn dữ liệu của người dùng trước được tách biệt hoàn toàn, không bị lẫn **Hồ sơ cơ thể** hay lịch sử cân nặng sang người dùng mới.
8. Là người dùng, khi đã đăng nhập, tôi muốn mọi thay đổi quan trọng được đồng bộ tự động lên đám mây khi có mạng và vẫn dùng mượt khi mất mạng nhờ IndexedDB.

## Implementation Decisions

- Nền tảng xác thực & đồng bộ: Supabase Free Tier (`$0`) với Google OAuth, Email Auth (Email + mật khẩu / Magic Link), và bảng dữ liệu người dùng được bảo vệ bằng Row-Level Security (RLS) theo `user_id`.
- Phân vùng lưu trữ cục bộ: khóa lưu trữ IndexedDB được tách theo định danh phiên (`guest` hoặc `user:<id>`) để cô lập tuyệt đối dữ liệu giữa các tài khoản trên cùng thiết bị.
- Máy trạng thái **Luồng khởi tạo ban đầu**: chỉ kích hoạt khi trạng thái hiện tại chưa có **Mốc khởi điểm** và chưa hoàn tất onboarding; người dùng cũ đã có dữ liệu tự động được đánh dấu bỏ qua.
- Cơ chế gộp dữ liệu khi đăng nhập: nếu tài khoản đám mây trống, tự động đẩy snapshot từ **Chế độ Khách** lên; nếu tài khoản đám mây đã có dữ liệu, tải dữ liệu đám mây về không gian `user:<id>` (giữ nguyên dữ liệu Khách riêng ở khóa `guest` để không mất nhầm).
- Tương thích ngược dữ liệu cũ & **Bản sao lưu** JSON: mọi trường trạng thái mới đều tùy chọn có giá trị mặc định an toàn, giữ nguyên `SCHEMA_VERSION`.

## Testing Decisions

- Kiểm thử hành vi công khai qua lớp dịch vụ Auth/Sync (mock Supabase client ở unit/integration test), store phân vùng theo user, và giao diện **Luồng khởi tạo ban đầu** + thẻ **Tài khoản người dùng** trong tab Tài khoản.
- Kiểm thử 3 seam chính:
  1. Điều kiện hiển thị/bỏ qua **Luồng khởi tạo ban đầu** (người dùng mới vs người dùng cũ) và hoàn tất 3 bước tạo **Mốc khởi điểm** + **Thực đơn tuần**.
  2. Phân vùng IndexedDB theo `guest` vs `user:<id>` và chuyển đổi/đăng xuất sạch sẽ không rò rỉ dữ liệu giữa 2 tài khoản.
  3. Đồng bộ đám mây & gộp dữ liệu Khách lên tài khoản mới khi đăng nhập lần đầu.

## Out of Scope

- Đăng nhập bằng số điện thoại (OTP SMS) hoặc Apple Sign-In riêng cho iOS native (sẽ làm khi đóng gói Expo).
- Chia sẻ thực đơn thời gian thực giữa nhiều tài khoản khác nhau.
- Quản trị phân quyền nhóm / huấn luyện viên.

## Further Notes

Tham chiếu `ADR-0008`, `ADR-0002` và `GLOSSARY.md`.
