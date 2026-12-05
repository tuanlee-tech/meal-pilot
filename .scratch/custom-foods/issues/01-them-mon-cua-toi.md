# 01: Thêm Món của tôi và đưa vào Thực đơn tuần

**What to build:** Từ mục **Cài đặt & Đồng bộ** trong tab **Tài khoản**, người dùng có thể mở trang **"Món ăn của tôi"** để tạo món ăn cá nhân (tên, calo, macro, **Bữa**, **Phong cách nấu**, cờ món khô, ghi chú chế biến). Món mới tự động tham gia **Kho món** khi sinh **Thực đơn tuần** hoặc **Đổi món**, tương thích ngược với dữ liệu cũ và được bao gồm trong **Bản sao lưu**.

**Blocked by:** backup-restore/issues/02-khoi-phuc-tu-ban-sao-luu.md

**Status:** ready-for-agent

**Model tier:** Mạnh — mở rộng schema trạng thái lưu trữ và xuyên 3 tầng (schema → store → UI thực đơn).

- [ ] Trong tab **Tài khoản** → nhóm **Cài đặt & Đồng bộ** có mục **"Món ăn của tôi"** mở trang quản lý mới (hiển thị trạng thái rỗng nếu chưa có món nào, bật `mediaList` nếu `ListItem` có `subtitle`).
- [ ] Biểu mẫu tạo **Món của tôi** kiểm tra hợp lệ: tên không rỗng và ≤ 80 ký tự, chọn ≥ 1 **Bữa**, calo từ 50–2000, đạm/tinh bột/béo ≥ 0, gán id tiền tố `custom_`; tính năng mở cho mọi người dùng (không khóa sau **Quyền Pro**).
- [ ] Lưu danh sách **Món của tôi** trong trường `customFoods` (mặc định `[]` qua `.optional().default([])`, không tăng `SCHEMA_VERSION`); dữ liệu cũ thiếu trường này vẫn tải lên bình thường.
- [ ] **Kho món** gộp kho mặc định và **Món của tôi** ở mọi luồng sinh **Thực đơn tuần** và **Đổi món**; món mới có thể xuất hiện đúng theo **Bữa** đã chọn.
- [ ] Xuất **Bản sao lưu** chứa đầy đủ **Món của tôi** và **Khôi phục** lại đúng nguyên vẹn.
- [ ] Viết test trước (red → green) cho validation, gộp **Kho món**, action store và luồng UI tạo mới, đảm bảo `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string — giới hạn calo/tên món và tiền tố id đặt ở module hằng số trung tâm.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
