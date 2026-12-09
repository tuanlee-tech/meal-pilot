# 04: Ảnh công khai cho Món cộng đồng

## Parent

- [spec.md](../spec.md)

## What to build

Tạo bucket Storage công khai tách biệt (`community-images`) để phục vụ ảnh cho **Món cộng đồng**, giữ nguyên bucket `meal-images` ở chế độ riêng tư. Khi **Người đóng góp** đăng hoặc cập nhật **Món cộng đồng** có **Ảnh món ăn tùy chỉnh**, hệ thống sao chép ảnh sang vùng công khai. Người duyệt mục *"Cộng đồng"* và người đã thêm món về **Kho món** đều hiển thị được ảnh này (cũng như avatar **Hồ sơ công khai** nếu có) mà không cần quyền truy cập vào bucket riêng tư của tác giả.

**Blocked by:** community-sharing/issues/02-duyet-tim-va-them-mon-cong-dong.md

**Status:** ready-for-agent

**Model tier:** Vừa — bổ sung migration bucket công khai và luồng sao chép/hiển thị ảnh theo mẫu adapter media sẵn có.

## Acceptance criteria

- [ ] Migration SQL tạo bucket công khai `community-images` với chính sách chỉ cho phép chủ sở hữu ghi/cập nhật và mọi người đọc công khai (kèm hướng dẫn chạy trên Supabase SQL Editor).
- [ ] Khi đăng hoặc cập nhật **Món cộng đồng** có ảnh tùy chỉnh, ảnh được sao chép sang `community-images` và gắn URL công khai vào phiên bản món.
- [ ] Bucket `meal-images` giữ nguyên chế độ riêng tư như hiện tại.
- [ ] Người duyệt mục *"Cộng đồng"* và người đã thêm món thấy đúng ảnh món ăn (và không lỗi khi món không có ảnh).
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%.
