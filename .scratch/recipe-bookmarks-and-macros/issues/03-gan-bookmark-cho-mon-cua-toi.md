# 03: Gắn Liên kết công thức (Bookmark) và nhập Macro thập phân cho Món của tôi

**What to build:** Trong biểu mẫu tạo/sửa **Món của tôi**, người dùng có thể nhập tuỳ chọn **"Link video / công thức"** kiểu bookmark (nhận mọi URL `http(s)://` hợp lệ, báo lỗi nếu sai định dạng) và nhập tổng `Calo / Đạm / Tinh bột / Chất béo` hỗ trợ số thập phân, để bấm mở trực tiếp link đã lưu ngay trên trang chi tiết **Bữa đã lên**.

**Blocked by:** recipe-bookmarks-and-macros/issues/01-lien-ket-cong-thuc-bookmark.md, custom-foods/issues/01-them-mon-cua-toi.md

**Status:** ready-for-agent

**Model tier:** Vừa — tái sử dụng bộ kiểm tra Liên kết công thức từ ticket 01 và mở rộng biểu mẫu Món của tôi trong 2 tầng.

- [ ] Biểu mẫu **Món của tôi** có ô nhập tuỳ chọn **"Link video / công thức"** kiểu bookmark; để trống vẫn lưu món bình thường.
- [ ] Nếu người dùng nhập chuỗi không phải URL `http(s)://` hợp lệ (dùng chung bộ kiểm tra **Liên kết công thức** từ ticket 01), biểu mẫu báo lỗi rõ ràng và không cho lưu.
- [ ] Các ô nhập tổng `Đạm`, `Tinh bột`, `Chất béo` của **Món của tôi** hỗ trợ nhập số thập phân (bước `0.1g`) mà không bắt buộc nhập macro lẻ cho từng dòng nguyên liệu.
- [ ] Khi tạo mới hoặc cập nhật **Liên kết công thức** của **Món của tôi**, trang chi tiết **Bữa đã lên** dùng món đó tra cứu được ngay đường dẫn mới nhất và hiển thị nút **"Xem video / công thức gốc"**.
- [ ] Viết test trước (red → green) cho validation bookmark URL và macro thập phân khi lưu **Món của tôi**, cùng luồng cập nhật nút mở liên kết trên trang chi tiết, đảm bảo `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string — sử dụng hằng số từ module hằng số trung tâm.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
