# 01: Hồ sơ công khai và chia sẻ Món ăn lên Cộng đồng

## Parent

- [spec.md](../spec.md)

## What to build

Cho phép **Tài khoản người dùng** đã đăng nhập bật/tắt ô tích *"Chia sẻ cho cộng đồng"* (mặc định tắt) khi thêm mới hoặc chỉnh sửa **Món của tôi**. Nếu là lần đầu chia sẻ và **Hồ sơ công khai** chưa có tên hiển thị, mở hộp thoại yêu cầu đặt *"Tên hiển thị cộng đồng"* (tài khoản Google lấy sẵn tên và avatar, tuyệt đối không lộ email). Khi chia sẻ, hệ thống đóng gói **Món ăn** kèm bản sao các **Nguyên liệu** thành phần (giữ nguyên liệu gốc ở trạng thái riêng tư), kiểm tra điều kiện hợp lệ (có tên, ít nhất 1 nguyên liệu, tổng calo > 0) và tạo phiên bản mới trên cloud. Khi tắt chia sẻ hoặc xóa món, bản trên cloud chuyển sang lưu trữ ẩn. Hỗ trợ xếp hàng đồng bộ khi offline và hiển thị mục *"Cộng đồng"* tối thiểu để thấy món của chính mình kèm nhãn *"Của bạn"* và dấu vết tác giả nhỏ (~16px avatar + tên). Ở **Chế độ Khách**, ô tích chia sẻ bị ẩn hoặc vô hiệu kèm gợi ý đăng nhập.

**Blocked by:** None

**Status:** ready-for-agent

**Model tier:** Mạnh — thiết kế schema Supabase (bảng món, phiên bản append-only, hồ sơ công khai, RLS), cổng adapter, hàng đợi offline và luồng UI đầu tiên.

## Acceptance criteria

- [ ] Migration SQL tạo bảng `public_profiles`, `community_foods`, `community_food_versions` và chính sách RLS (kèm hướng dẫn chạy trên Supabase SQL Editor ở đầu file).
- [ ] Định nghĩa cổng `CommunityCatalogAdapter` trong core và adapter Supabase tương ứng (hỗ trợ inject client giả lập để test).
- [ ] Form thêm/sửa **Món của tôi** có ô tích *"Chia sẻ cho cộng đồng"* mặc định tắt; **Chế độ Khách** không thể chia sẻ và thấy gợi ý đăng nhập.
- [ ] Tài khoản chưa có tên hiển thị được nhắc nhập *"Tên hiển thị cộng đồng"* ở lần chia sẻ đầu tiên; không bao giờ hiển thị email.
- [ ] Món chia sẻ nhúng bản sao các **Nguyên liệu** thành phần; mỗi lần lưu món đang chia sẻ tạo phiên bản mới; tắt chia sẻ hoặc xóa món chuyển trạng thái sang lưu trữ ẩn.
- [ ] Kiểm tra điều kiện hợp lệ trước khi chia sẻ (có tên, >= 1 nguyên liệu, tổng calo > 0) và hỗ trợ xếp hàng khi offline để tự đăng khi có mạng lại.
- [ ] Mục *"Cộng đồng"* tối thiểu hiển thị món vừa chia sẻ kèm nhãn *"Của bạn"* và dòng nhỏ avatar (~16px hoặc chữ cái đầu) + tên hiển thị.
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%.
