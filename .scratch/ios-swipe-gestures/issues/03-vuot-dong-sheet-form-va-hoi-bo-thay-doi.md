# 03: Vuốt đóng cho Sheet form và hỏi "Bỏ thay đổi?"

## Parent

- [spec.md](../spec.md)

## What to build

Bổ sung cử chỉ vuốt xuống để đóng kèm thanh nắm cho 4 sheet có form nhập liệu: thêm/sửa **Món ăn**, thêm/sửa **Nguyên liệu**, nhập giá và nhập **Chỉ số cơ thể**. Nếu người dùng chưa sửa gì thì vuốt xuống sẽ đóng sheet ngay. Nếu người dùng đã thay đổi dữ liệu, sheet không tự đóng mà mở hộp thoại xác nhận *"Bỏ thay đổi?"* với hai lựa chọn *"Bỏ"* (đóng sheet và hủy thay đổi) và *"Tiếp tục sửa"* (giữ nguyên dữ liệu đang nhập).

**Lưu ý kỹ thuật:** Sheet của Framework7 v9 không có hook hủy đóng giữa chừng khi đang vuốt. Cần xác minh API sheet trước khi cài đặt; hướng đề xuất là tách hàm thuần `isDirty` so sánh form hiện tại với form gốc, khi `isDirty === true` thì tắt `swipeToClose` và gắn cử chỉ kéo xuống riêng trên thanh nắm/tiêu đề để mở hộp thoại *"Bỏ thay đổi?"* khi kéo vượt ngưỡng.

**Blocked by:** ios-swipe-gestures/issues/02-vuot-dong-sheet-va-thanh-nam.md

**Status:** resolved

**Model tier:** Mạnh — xử lý trạng thái `isDirty` cho 4 form khác nhau và giải quyết hạn chế hook hủy vuốt đóng của Framework7.

## Acceptance criteria

- [x] Tách hàm thuần `isDirty` (so sánh form hiện tại với giá trị gốc lúc mở sheet) cho cả 4 sheet form.
- [x] Cả 4 sheet form đều có thanh nắm ở mép trên; khi `isDirty === false`, vuốt xuống đóng sheet ngay.
- [x] Khi `isDirty === true`, vuốt xuống không làm mất dữ liệu mà mở hộp thoại *"Bỏ thay đổi?"* với hai nút *"Bỏ"* và *"Tiếp tục sửa"* (lời văn tự nhiên, không thuật ngữ kỹ thuật).
- [x] Chọn *"Bỏ"* đóng sheet và hủy thay đổi; chọn *"Tiếp tục sửa"* đóng hộp thoại và giữ nguyên dữ liệu đang nhập.
- [x] Viết test trước (TDD red-green), `npm run verify` xanh 100%, và kiểm thủ công trên iPhone PWA theo checklist trong spec.
