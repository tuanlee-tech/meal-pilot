**Status:** ready-for-agent

# Món của tôi (Custom Foods)

## Problem Statement

Hiện tại **Kho món** của MealPilot chỉ gồm 24 **Món ăn** cố định trong cơ sở dữ liệu có sẵn. Người dùng không thể tự thêm các món ăn quen thuộc hằng ngày của riêng mình, cũng không thể tùy chỉnh nguyên liệu hay giá trị dinh dưỡng để hệ thống đưa vào **Thực đơn tuần** và **Mục đi chợ**.

## Solution

Xây dựng tính năng **"Món ăn của tôi"** truy cập từ nhóm **Cài đặt & Đồng bộ** trong tab **Tài khoản**, cho phép người dùng tạo, sửa, xóa **Món của tôi** kèm thông tin dinh dưỡng, **Bữa**, **Phong cách nấu** và danh sách **Nguyên liệu**. **Món của tôi** được lưu chung trong document trạng thái và gộp tự động vào **Kho món** khi sinh thực đơn hoặc **Đổi món**.

## User Stories

1. Là người dùng, tôi muốn mở trang "Món ăn của tôi" từ nhóm "Cài đặt & Đồng bộ" trong tab Tài khoản, để xem và quản lý danh sách các **Món của tôi** đã tạo.
2. Là người dùng, khi chưa tạo món nào, tôi muốn thấy màn hình trạng thái rỗng dễ hiểu kèm nút tạo mới, để biết cách bắt đầu thêm món đầu tiên.
3. Là người dùng, tôi muốn tạo một **Món của tôi** mới với tên món (tối đa 80 ký tự), lượng calo (50–2000 kcal), đạm/tinh bột/chất béo (≥ 0g), chọn ít nhất một **Bữa**, chọn **Phong cách nấu** tuỳ chọn, đánh dấu món khô cho bữa trưa và ghi chú cách chế biến.
4. Là người dùng, nếu tôi nhập thiếu tên, không chọn **Bữa** nào, hoặc nhập calo ngoài khoảng 50–2000, tôi muốn biểu mẫu báo lỗi rõ ràng và không cho lưu dữ liệu sai.
5. Là người dùng, tôi muốn **Món của tôi** không bị khóa sau **Quyền Pro**, để mọi người dùng đều có thể cá nhân hóa thực đơn cơ bản.
6. Là người dùng, sau khi thêm **Món của tôi**, tôi muốn món đó tự động tham gia vào **Kho món** khi tôi tạo lại **Thực đơn tuần** hoặc thực hiện **Đổi món** ở các **Bữa** phù hợp.
7. Là người dùng, tôi muốn có thể ẩn một **Món của tôi** khỏi thực đơn bằng thao tác ẩn món giống hệt như món mặc định.
8. Là người dùng, tôi muốn chỉnh sửa thông tin của một **Món của tôi** đã tạo; thay đổi sẽ áp dụng cho các lần sinh **Thực đơn tuần** hoặc **Đổi món** tiếp theo mà không tự ý xáo trộn các bữa đã lên từ trước.
9. Là người dùng, tôi muốn xóa một **Món của tôi** (sau khi xác nhận) khi không còn ăn nữa.
10. Là người dùng, khi xóa một **Món của tôi**, tôi muốn các **Bữa đã lên** hiện có trong **Thực đơn tuần** vẫn giữ nguyên bản chụp món ăn để không làm vỡ lịch ăn hiện tại, đồng thời món đó không bao giờ được chọn lại ở các lần sau và được dọn khỏi danh sách món ẩn.
11. Là người dùng, tôi muốn thêm hoặc xóa danh sách **Nguyên liệu** (0..n mục) cho **Món của tôi** gồm tên, định lượng gốc, đơn vị (`g`, `ml`, `piece`), nhóm đơn vị hiển thị (**Đơn vị thân thuộc**), nhóm đi chợ và đơn giá VNĐ.
12. Là người dùng, khi **Món của tôi** có **Nguyên liệu** được đưa vào **Thực đơn tuần**, tôi muốn thấy định lượng bằng **Đơn vị thân thuộc** ở trang chi tiết và thấy các **Nguyên liệu** đó được cộng dồn vào danh sách **Mục đi chợ**.
13. Là người dùng cũ đã có dữ liệu lưu trước khi có tính năng này (chưa có trường danh sách **Món của tôi**), tôi muốn ứng dụng vẫn tải dữ liệu cũ bình thường với danh sách **Món của tôi** mặc định rỗng.
14. Là người dùng, khi xuất và khôi phục **Bản sao lưu**, tôi muốn toàn bộ **Món của tôi** được sao lưu và khôi phục nguyên vẹn.

## Implementation Decisions

- **Lưu trữ trong document trạng thái**:
  - Thêm trường `customFoods` vào document trạng thái (mặc định mảng rỗng `[]` qua `.optional().default([])` đặt trước mọi `.transform(...)` trong schema Zod).
  - Không tăng `SCHEMA_VERSION` để giữ tương thích ngược 100% với dữ liệu cũ và **Bản sao lưu** trước đó.
  - Mỗi **Món của tôi** được gán định danh có tiền tố `custom_` để phân biệt nguồn tạo riêng với món mặc định.
- **Kiểm tra hợp lệ trong lõi**:
  - Định nghĩa schema và hàm kiểm tra **Món của tôi** trong tầng lõi/kiểu dữ liệu thuần: tên không rỗng và ≤ 80 ký tự, ít nhất 1 **Bữa**, calo trong khoảng `50..2000`, đạm/tinh bột/chất béo `>= 0`. Đưa các giới hạn này vào module hằng số trung tâm.
- **Gộp Kho món thuần**:
  - Tạo hàm thuần gộp kho món mặc định và danh sách `customFoods` thành **Kho món** hoàn chỉnh.
  - Cập nhật toàn bộ các điểm gọi sinh **Thực đơn tuần** và **Đổi món** trong store ứng dụng để luôn truyền **Kho món** đã gộp vào thuật toán lõi.
- **Quản lý Nguyên liệu**:
  - Form tạo/sửa **Món của tôi** hỗ trợ thêm/xóa nhiều **Nguyên liệu**, bao gồm lựa chọn nhóm đơn vị (`unitCategory`) để `formatFriendlyUnit()` hiển thị đúng **Đơn vị thân thuộc** và `buildGroceryList` gom đúng vào **Mục đi chợ**.
- **Giao diện Framework7 React**:
  - Trang danh sách và trang/sheet form nhập liệu dùng Framework7 `List`, `ListInput`, bật `mediaList` khi `ListItem` có `subtitle`.
  - Store cung cấp các action thêm, sửa, xóa **Món của tôi**; khi xóa sẽ dọn `foodId` tương ứng khỏi `excludedFoodIds` nhưng giữ nguyên bản chụp trong `days`.

## Testing Decisions

- **Nguyên tắc kiểm thử**: Kiểm thử hành vi qua giao diện công khai của hàm lõi, store và luồng UI.
- **Các seam kiểm thử**:
  1. Hàm thuần kiểm tra hợp lệ **Món của tôi**, hàm gộp **Kho món**, và khả năng tương thích schema khi dữ liệu cũ thiếu `customFoods`.
  2. Các action của store ứng dụng: thêm món mới rồi sinh lại thực đơn / **Đổi món** thấy món xuất hiện; sửa món chỉ ảnh hưởng lần sinh sau; xóa món giữ nguyên bản chụp hiện tại, không chọn lại và xóa khỏi danh sách ẩn; nguyên liệu món của tôi cộng dồn vào danh sách đi chợ.
  3. Test tích hợp UI theo mẫu test App hiện có: mở trang "Món ăn của tôi", tạo mới, sửa và xóa món.

## Out of Scope

- Tải lên hoặc chụp ảnh cho **Món của tôi** (tuân thủ ADR 0003).
- Chia sẻ **Món của tôi** lên mạng xã hội nội bộ hoặc thư viện công thức công khai.
- Đồng bộ **Món của tôi** lên đám mây (thuộc Phase 2).
- Giới hạn **Món của tôi** chỉ dành cho tài khoản **Quyền Pro**.

## Further Notes

- Thứ tự triển khai Phase 1: **A (Sao lưu & Khôi phục) → B (Món của tôi) → C (Video hướng dẫn) → D (IndexedDB)**.
- Các quyết định thiết kế chi tiết được ghi tại `.scratch/phase-1-design/design-tree.md`.
