# 0008. Supabase Auth, Đồng bộ đám mây và Chế độ Khách cô lập theo người dùng

Date: 2026-12-07

## Status

Accepted

## Context

MealPilot cần hỗ trợ đăng nhập bằng **Google** và **Email** để mỗi **Tài khoản người dùng** sở hữu một **Hồ sơ cơ thể** và toàn bộ dữ liệu thực đơn, **Kho món**, chỉ số cân nặng tách biệt hoàn toàn, đồng thời có **Luồng khởi tạo ban đầu** cho người dùng mới.

Trước đó ứng dụng vận hành thuần local-first trên một tài liệu IndexedDB duy nhất (và đã gỡ bỏ cơ chế đồng bộ thủ công qua Google Sheet DB). Nếu chỉ tách dữ liệu cục bộ trên một trình duyệt thì người dùng không thể đăng nhập lại trên thiết bị khác; ngược lại nếu tự dựng OAuth, gửi email xác thực và phân quyền trên Cloudflare Workers + D1 + R2 sẽ tốn công bảo trì hạ tầng và yêu cầu thẻ thanh toán để kích hoạt R2.

## Decision

1. **Chọn Supabase Free Tier (`$0`)** làm hạ tầng xác thực và đồng bộ:
   - Hỗ trợ sẵn Google OAuth và Email Auth (Email + mật khẩu / Magic Link).
   - Postgres với Row-Level Security (RLS) cô lập dữ liệu theo `user_id` ngay tại tầng cơ sở dữ liệu.
   - Tương thích trực tiếp với lộ trình đưa lên React Native (Expo) trong `ADR-0002`.
2. **Giữ Chế độ Khách (Guest Mode) offline-first** song song với đăng nhập:
   - Người dùng mới có thể chọn đăng nhập ngay ở bước 1 của **Luồng khởi tạo ban đầu** hoặc dùng ngay không cần đăng nhập.
   - Dữ liệu cục bộ trong IndexedDB được phân vùng theo khóa định danh (`guest` hoặc `user:<id>`) để tránh rò rỉ dữ liệu khi đổi tài khoản trên cùng thiết bị.
3. **Gộp dữ liệu Khách khi đăng nhập lần đầu**:
   - Khi chuyển từ **Chế độ Khách** sang **Tài khoản người dùng** chưa có dữ liệu đám mây, toàn bộ dữ liệu local hiện có được đẩy lên tài khoản mới; nếu tài khoản đã có dữ liệu đám mây, người dùng được quyền chọn giữ bản đám mây hoặc gộp/ghi đè rõ ràng.

## Consequences

- **Tích cực:** Zero-cost (`$0`), tách bạch dữ liệu an toàn theo từng người dùng, không làm mất trải nghiệm dùng ngay không ma sát của người dùng hiện tại, và tái sử dụng được cho Expo.
- **Đánh đổi:** Cần cấu hình biến môi trường Supabase (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) và chính sách RLS; khi offline vẫn hoạt động đầy đủ trên IndexedDB và đồng bộ lại khi có mạng.
