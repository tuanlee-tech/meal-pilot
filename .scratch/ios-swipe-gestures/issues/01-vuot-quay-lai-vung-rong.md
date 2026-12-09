# 01: Vuốt quay lại vùng rộng kèm loại trừ vùng xung đột

## Parent

- [spec.md](../spec.md)

## What to build

Mở rộng vùng kích hoạt cử chỉ vuốt sang phải để quay lại trên tất cả các trang con của router từ dải hẹp ~30px lên khoảng **nửa trái màn hình** (tính động theo chiều rộng viewport và cập nhật khi đổi kích thước). Cử chỉ chỉ nhận khi hướng vuốt chủ yếu là ngang, giữ nguyên nút *"‹ Quay lại"* trên thanh tiêu đề, và tự động bỏ qua khi thao tác bắt đầu trên các vùng có cử chỉ/kéo ngang riêng (thanh chọn ngày, danh sách sortable, stepper, slider, hàng cuộn ngang).

**Blocked by:** None

**Status:** resolved

**Model tier:** Vừa — cấu hình tham số router và gắn class loại trừ vùng xung đột trên các màn hình liên quan.

## Acceptance criteria

- [x] Tách hàm thuần tính `iosSwipeBackActiveArea` theo chiều rộng viewport (và cấu hình `iosSwipeBackThreshold` phù hợp), tự cập nhật khi viewport thay đổi kích thước.
- [x] Mọi trang con mở qua router đều vuốt quay lại được từ khoảng nửa trái màn hình, trong khi nút *"‹ Quay lại"* vẫn hoạt động bình thường.
- [x] Các vùng xung đột (thanh chọn ngày, danh sách sortable, stepper, slider, hàng cuộn ngang) được gắn `no-swipeback` và không kích hoạt vuốt quay lại nhầm.
- [x] Không bật vuốt ngang chuyển tab.
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%, và kiểm thủ công trên iPhone PWA theo checklist trong spec.
