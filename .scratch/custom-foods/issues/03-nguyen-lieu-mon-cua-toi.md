# 03: Nhập Nguyên liệu cho Món của tôi vào Mục đi chợ

**What to build:** Trong biểu mẫu tạo/sửa **Món của tôi**, người dùng có thể thêm hoặc xóa danh sách **Nguyên liệu** chi tiết để khi món xuất hiện trong **Thực đơn tuần**, trang chi tiết hiển thị đúng **Đơn vị thân thuộc** và danh sách **Mục đi chợ** tự động cộng dồn đủ nguyên liệu cần mua.

**Blocked by:** custom-foods/issues/01-them-mon-cua-toi.md

**Status:** ready-for-agent

**Model tier:** Mạnh — xuyên 3 tầng (schema nguyên liệu → bộ gộp danh sách Đi chợ → UI).

- [ ] Biểu mẫu **Món của tôi** cho phép thêm và xóa 0..n **Nguyên liệu** với các trường: tên nguyên liệu, định lượng gốc (> 0), đơn vị (`g`, `ml`, `piece`), nhóm đơn vị hiển thị (`unitCategory`), nhóm đi chợ (`groceryCategory`) và đơn giá VNĐ (≥ 0).
- [ ] Khi **Món của tôi** nằm trong **Thực đơn tuần**, trang chi tiết **Bữa đã lên** hiển thị các **Nguyên liệu** đã quy đổi qua **Đơn vị thân thuộc** (`formatFriendlyUnit()`).
- [ ] Các **Nguyên liệu** của **Món của tôi** được cộng dồn chính xác vào danh sách **Mục đi chợ** qua hàm gộp giỏ hàng hiện có theo cả 3 **Chế độ đi chợ**.
- [ ] Viết test trước (red → green) cho validation nguyên liệu, tích hợp cộng dồn đi chợ từ store và luồng UI thêm/xóa nguyên liệu, đảm bảo `npm run verify` xanh 100%.
- [ ] Không dùng magic number hoặc magic string — sử dụng hằng số từ module hằng số trung tâm.
- [ ] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.
