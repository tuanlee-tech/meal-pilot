# 02: Vuốt đóng cho mọi Sheet không phải form và thanh nắm trực quan

## Parent

- [spec.md](../spec.md)

## What to build

Bật cử chỉ vuốt xuống để đóng cho toàn bộ các sheet **không** chứa form tạo/sửa dữ liệu, đồng thời bổ sung **thanh nắm (grabber)** nhỏ ở mép trên mọi sheet vuốt-đóng được (kể cả sheet đăng nhập và đổi mật khẩu nếu thiếu, nhưng giữ nguyên hành vi đóng hiện tại của hai sheet này). Đảm bảo nội dung cuộn nằm trong `.page-content` để kéo từ thanh nắm/tiêu đề luôn đóng được, còn kéo trong vùng nội dung chỉ đóng khi đã cuộn lên đầu. Không đụng tới 4 sheet có form nhập liệu (để riêng cho ticket 03).

**Blocked by:** None

**Status:** resolved

**Model tier:** Vừa — bật `swipeToClose`, chuẩn hóa `.page-content` và thanh nắm trên các sheet hiện có.

## Acceptance criteria

- [x] Tất cả các sheet không phải form đều bật `swipeToClose` và hiển thị thanh nắm (grabber) nhỏ ở mép trên.
- [x] Sheet đăng nhập và đổi mật khẩu có thanh nắm nhất quán (nếu thiếu) và giữ nguyên hành vi vuốt đóng hiện tại.
- [x] Kéo từ thanh nắm hoặc tiêu đề luôn đóng được sheet; kéo trong vùng nội dung chỉ đóng khi nội dung đang ở đầu (`scrollTop === 0`).
- [x] Các nút đóng hiện có vẫn hoạt động bình thường.
- [x] Viết test trước (TDD red-green), `npm run verify` xanh 100%, và kiểm thủ công trên iPhone PWA theo checklist trong spec.
