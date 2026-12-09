# 06: Báo cáo nội dung và tự ẩn sau 3 báo cáo

## Parent

- [spec.md](../spec.md)

## What to build

Thêm nút *"Báo cáo"* trên thẻ **Món cộng đồng** và **Nguyên liệu cộng đồng** trong mục *"Cộng đồng"* (mỗi **Tài khoản người dùng** chỉ báo cáo tối đa 1 lần cho mỗi mục). Khi một mục bị từ 3 tài khoản khác nhau báo cáo, hệ thống tự động chuyển trạng thái sang ẩn khỏi mục *"Cộng đồng"* nhưng vẫn giữ nguyên trong **Kho món** / **Kho nguyên liệu** của những người đã thêm trước đó. Không xây dựng giao diện admin trong ứng dụng; quản trị viên xử lý thủ công trên dashboard và khi xác nhận vi phạm sẽ chuyển trạng thái sang *"Tác giả đã gỡ"* đối với người đã thêm.

**Blocked by:** community-sharing/issues/05-nguyen-lieu-cong-dong.md

**Status:** ready-for-agent

**Model tier:** Vừa — thêm bảng báo cáo, trigger tự ẩn trên Supabase và nút báo cáo trên UI.

## Acceptance criteria

- [ ] Migration SQL tạo bảng `community_reports` với ràng buộc unique `(target_type, target_id, reporter_id)` và trigger tự động ẩn mục khi đạt 3 báo cáo từ 3 tài khoản khác nhau.
- [ ] Thẻ **Món cộng đồng** và **Nguyên liệu cộng đồng** có nút *"Báo cáo"* (trừ món/nguyên liệu của chính mình); báo cáo thành công hiển thị phản hồi rõ ràng và không cho báo cáo lại cùng một mục.
- [ ] Mục bị tự ẩn biến mất khỏi danh sách duyệt *"Cộng đồng"*, nhưng người đã thêm trước đó vẫn sử dụng bình thường trong kho cá nhân.
- [ ] Khi trạng thái chuyển sang `removed` (quản trị viên xác nhận vi phạm), người đã thêm thấy nhãn *"Tác giả đã gỡ"*.
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%.
