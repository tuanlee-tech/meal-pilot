# 0009. Lưu trữ Hybrid cho Ảnh món ăn tùy chỉnh và Một nguồn sự thật tại Kho món

Date: 2026-12-07

## Status

Accepted

## Context

Người dùng cần thêm **Ảnh món ăn tùy chỉnh** ngay khi tạo/sửa món trong **Kho món** và mở khóa nút **Cập nhật ảnh** trong hộp thoại xem ảnh món ăn. Nếu nhúng trực tiếp chuỗi ảnh base64 vào tài liệu trạng thái chính hoặc **Bản sao lưu** JSON sẽ làm phình kích thước lưu trữ, chậm quá trình hydrate và vượt giới hạn ngân sách bundle/lưu trữ.

## Decision

1. **Nén và chuẩn hóa ảnh ngay trên thiết bị**:
   - Ảnh người dùng chọn hoặc chụp được cắt vuông `1:1` ở trung tâm và nén sang định dạng WebP (`<= 640px`, mục tiêu `< 80KB`) trước khi lưu.
2. **Lưu trữ Hybrid tách khỏi tài liệu trạng thái chính**:
   - Bản nén luôn được lưu cục bộ trong **IndexedDB** (kho media riêng tách khỏi state JSON chính) để hiển thị tức thì và hoạt động 100% khi offline hoặc ở **Chế độ Khách**.
   - Khi đã đăng nhập **Tài khoản người dùng**, ảnh được tải lên **Supabase Storage** (bucket riêng theo `user_id`) và đồng bộ đường dẫn về **Kho món**.
3. **Một nguồn sự thật duy nhất tại Kho món**:
   - Mọi thao tác thêm hoặc **Cập nhật ảnh** đều ghi về **Kho món** (với 24 món mặc định lưu qua lớp ghi đè cục bộ `defaultFoodOverrides` kèm tùy chọn *Khôi phục ảnh mặc định*) và tự động đồng bộ tức thì sang mọi **Bữa đã lên** đang dùng món đó trong **Thực đơn tuần**.

## Consequences

- **Tích cực:** Giữ tài liệu trạng thái chính và **Bản sao lưu** JSON gọn nhẹ, ảnh tải nhanh, không cần backend xử lý ảnh trung gian, đồng bộ mượt giữa nhiều thiết bị khi đăng nhập.
- **Đánh đổi:** Cần dọn dẹp bản ghi ảnh mồ côi trong IndexedDB khi người dùng xóa **Món của tôi** hoặc khôi phục ảnh mặc định.
