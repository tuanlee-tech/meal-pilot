# 05: Nguyên liệu cộng đồng (đối xứng với Món cộng đồng)

## Parent

- [spec.md](../spec.md)

## What to build

Mở rộng toàn bộ cơ chế chia sẻ cộng đồng sang **Kho nguyên liệu** trong **Tab Mua sắm**, đối xứng với **Món cộng đồng**: ô tích *"Chia sẻ cho cộng đồng"* (mặc định tắt, ẩn ở **Chế độ Khách**, kiểm tra năng lượng <= 900 kcal/100g), mục *"Cộng đồng"* để duyệt/tìm kiếm/thêm về theo tham chiếu cố định phiên bản, ảnh công khai, đèn *"Có bản cập nhật"*, **Bản tách nhánh** khi tự sửa, và nhãn *"Tác giả đã gỡ"*. Đồng thời đảm bảo khi người dùng tạo **Món ăn** mới, ô chọn nguyên liệu chỉ hiển thị các **Nguyên liệu** đã có trong **Kho nguyên liệu** của họ (bao gồm mặc định, tự tạo và **Nguyên liệu cộng đồng** đã thêm).

**Blocked by:** community-sharing/issues/03-ban-cap-nhat-tach-nhanh-va-tac-gia-da-go.md, community-sharing/issues/04-anh-cong-khai-cho-mon-cong-dong.md

**Status:** ready-for-agent

**Model tier:** Vừa — áp dụng lại mô hình và adapter đã hoàn thiện ở các ticket trước cho thực thể Nguyên liệu.

## Acceptance criteria

- [ ] Migration SQL tạo bảng `community_ingredients`, `community_ingredient_versions` và chính sách RLS tương ứng.
- [ ] Form thêm/sửa **Nguyên liệu** có ô tích chia sẻ (mặc định tắt, kiểm tra <= 900 kcal/100g); hỗ trợ hàng đợi offline và nhắc tên hiển thị lần đầu.
- [ ] **Tab Mua sắm → Kho nguyên liệu** có mục *"Cộng đồng"* cho phép tìm kiếm, thêm về theo tham chiếu cố định phiên bản, chống thêm trùng và hiển thị dấu vết tác giả.
- [ ] Hỗ trợ đầy đủ đèn *"Có bản cập nhật"*, **Bản tách nhánh** khi sửa và nhãn *"Tác giả đã gỡ"* cho **Nguyên liệu cộng đồng**.
- [ ] Ô chọn nguyên liệu khi tạo/sửa **Món ăn** chỉ liệt kê nguyên liệu đã có trong **Kho nguyên liệu** cá nhân.
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%.
