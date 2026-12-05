# 02: Thu gọn bundle khởi động Framework7, gỡ font thừa và tách chunk trang con

**What to build:** Giảm mạnh dung lượng JavaScript và tài nguyên tải lúc khởi động trên điện thoại bằng cách chuyển khởi tạo JS của Framework7 sang lõi tối giản chỉ đăng ký đúng các thành phần thực dùng (giữ nguyên bộ stylesheet iOS), gỡ import font biểu tượng không dùng, và tách tải lười (`React.lazy`) cho các trang con điều hướng sâu.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Đổi phần khởi tạo JS của UI framework từ gói gộp đầy đủ sang lõi tối giản và chỉ đăng ký tường minh các thành phần ứng dụng thực dùng (như View, Tabs, Sheet, Dialog, Toggle, List, Sortable, PieChart, Input), loại bỏ các module nặng không dùng (Swiper, Calendar, Picker, PhotoBrowser, TextEditor, ColorPicker...) khỏi bundle sản phẩm mà vẫn giữ nguyên stylesheet hệ thống `theme="ios"`.
- [ ] Gỡ import stylesheet font biểu tượng rời không được sử dụng để bản build sản phẩm không còn xuất kèm ~539 KB file font thừa.
- [ ] Chuyển các trang con điều hướng sâu (Lịch sử chỉ số, Chi tiết bữa ăn, Đồng bộ Google Sheet) sang `React.lazy` kèm `Suspense` với fallback nhẹ, đồng thời rà soát cấu hình chia vendor chunk.
- [ ] Tổng dung lượng bundle JS khởi động chính giảm tối thiểu 40% so với mức ~885 KB trước tối ưu.
- [ ] Toàn bộ tương tác hiện có (Sheet chỉnh hồ sơ/chỉ số/giá, Sortable kéo đổi thứ tự, Toggle, PieChart dinh dưỡng và điều hướng qua lại các trang con) hoạt động nguyên vẹn không lỗi runtime.
- [ ] Viết hoặc cập nhật test tích hợp trước (red → green) bao phủ việc điều hướng trang con tải lười và tương tác cốt lõi, đảm bảo `npm run verify` xanh 100%.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
