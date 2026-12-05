# 02: Khôi phục từ Bản sao lưu JSON

**What to build:** Trên trang **"Sao lưu & Khôi phục"**, người dùng có thể chọn một file `.json` từ thiết bị để **Khôi phục** toàn bộ dữ liệu sau khi xác nhận trên hộp thoại, đồng thời được bảo vệ an toàn trước mọi file hỏng, sai ứng dụng, sai schema hoặc từ phiên bản mới hơn.

**Blocked by:** backup-restore/issues/01-xuat-ban-sao-luu.md

**Status:** ready-for-agent

**Model tier:** Vừa — kiểm tra hợp lệ rồi thay toàn bộ trạng thái theo hợp đồng dữ liệu đã chốt trong spec, không đổi schema.

- [ ] Trang **"Sao lưu & Khôi phục"** có nút/input chọn file `.json`; sau khi chọn file sẽ hiển thị hộp thoại xác nhận trước khi ghi đè toàn bộ trạng thái hiện tại.
- [ ] Nếu người dùng hủy hộp thoại xác nhận, toàn bộ dữ liệu hiện tại giữ nguyên không đổi.
- [ ] Module thuần đọc **Bản sao lưu** và action **Khôi phục** của store thay thế toàn bộ trạng thái hiện tại bằng dữ liệu hợp lệ, lưu xuống tầng lưu trữ ngay lập tức và hiển thị toast thành công.
- [ ] Các trường hợp file lỗi (JSON hỏng, sai trường `app`, `backupVersion` lớn hơn bản hỗ trợ báo `"Bản sao lưu từ phiên bản mới hơn"`, hoặc sai schema Zod) đều hiển thị toast lỗi rõ ràng và giữ nguyên dữ liệu hiện tại.
- [ ] Kiểm thử round-trip xuất **Bản sao lưu** rồi **Khôi phục** cho ra trạng thái tương đương hoàn toàn.
- [ ] Viết test trước (red → green) cho module đọc **Bản sao lưu**, action store và luồng UI **Khôi phục**, đảm bảo `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string — các mã lỗi đọc **Bản sao lưu** đặt tại module hằng số trung tâm.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
