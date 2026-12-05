# 01: Xuất Bản sao lưu JSON

**What to build:** Từ mục **Cài đặt & Đồng bộ** trong tab **Tài khoản**, người dùng có thể mở trang **"Sao lưu & Khôi phục"** và bấm **"Xuất bản sao lưu"** để nhận một **Bản sao lưu** JSON (`mealpilot-backup-YYYY-MM-DD.json`) chứa toàn bộ dữ liệu hiện tại của mình (ưu tiên Web Share API với file trên iOS PWA, fallback tải xuống qua blob trên trình duyệt thường).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Trong tab **Tài khoản** → nhóm **Cài đặt & Đồng bộ** có mục **"Sao lưu & Khôi phục"** điều hướng tới trang con mới theo giao diện Framework7 iOS.
- [ ] Module thuần tạo **Bản sao lưu** xuất ra chuỗi JSON có envelope đúng chuẩn (`app: "mealpilot"`, `backupVersion: 1`, `exportedAt`, `state` chứa toàn bộ trạng thái đã lưu kể cả `gasUrl`) cùng tên file `mealpilot-backup-YYYY-MM-DD.json`.
- [ ] Khi bấm **"Xuất bản sao lưu"**, ứng dụng ưu tiên gọi Web Share API nếu `navigator.canShare({ files })` trả về `true`, ngược lại kích hoạt tải file `.json` qua blob link và hiện thông báo thành công.
- [ ] Viết test trước (red → green) cho module thuần tạo **Bản sao lưu** và luồng UI mở trang + bấm xuất, đảm bảo `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string — đưa tên ứng dụng, phiên bản sao lưu và tiền tố tên file vào module hằng số trung tâm.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
