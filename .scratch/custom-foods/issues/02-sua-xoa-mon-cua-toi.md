# 02: Sửa và xóa Món của tôi

**What to build:** Trên trang **"Món ăn của tôi"**, người dùng có thể chỉnh sửa thông tin món đã tạo hoặc xóa món (có xác nhận) mà không làm hỏng **Thực đơn tuần** đang ăn hiện tại.

**Blocked by:** custom-foods/issues/01-them-mon-cua-toi.md

**Status:** ready-for-agent

**Model tier:** Vừa — thao tác sửa/xóa trên schema đã có từ custom-foods/01, chạm store và UI.

- [ ] Bấm vào một **Món của tôi** mở lại biểu mẫu đã điền sẵn giá trị hiện tại để chỉnh sửa và lưu cập nhật.
- [ ] Sửa **Món của tôi** cập nhật dữ liệu trong **Kho món** và chỉ ảnh hưởng đến các lần sinh **Thực đơn tuần** hoặc **Đổi món** tiếp theo (không tự ý ghi đè bữa đang hiển thị trước đó).
- [ ] Xóa **Món của tôi** luôn có bước xác nhận; sau khi xóa, các **Bữa đã lên** hiện có trong tuần vẫn giữ nguyên bản chụp để không làm vỡ lịch ăn hiện tại.
- [ ] Món đã xóa không còn xuất hiện trong **Kho món**, không bao giờ được chọn lại ở các lần sau, và id của nó được dọn sạch khỏi danh sách món ẩn (`excludedFoodIds`).
- [ ] Viết test trước (red → green) cho các action sửa/xóa của store và luồng UI tương ứng, đảm bảo `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string — sử dụng hằng số từ module hằng số trung tâm.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
