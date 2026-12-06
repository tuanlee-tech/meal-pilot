**Status:** ready-for-agent

# Thực đơn động theo Cấu trúc bữa ăn, CRUD hai lớp & Truy vết Mua sắm

## Problem Statement

Thực đơn hiện tại khóa cứng 4 bữa và 1 khẩu phần tĩnh cho mọi người dùng bất kể **Kế hoạch dinh dưỡng** cần `1200` hay `2500 kcal`. Người dùng chưa thể thiết lập số bữa ăn trong ngày, chưa thể chọn đích danh/sửa khẩu phần/xóa bữa ăn ngoài hay **Đổi buổi** xuyên ngày, chưa sửa/quản lý **Kho món** trực tiếp từ tab Thực đơn, và danh sách Mua sắm thiếu truy vết nguồn gốc bữa ăn cũng như báo khống "đã mua đủ" khi đổi món làm tăng khối lượng nguyên liệu.

## Solution

Xây dựng bộ ghép thực đơn và **Co giãn có chọn lọc** tất định trên thiết bị (chi phí `$0`) theo **Cấu trúc bữa ăn** (2/3/4 bữa), bổ sung CRUD hai lớp ngay trên tab Thực đơn (lớp **Ngày thực đơn** kèm **Đổi buổi** xuyên ngày và lớp **Kho món** đồng bộ ngược tức thì), đồng thời liên kết chéo hai chiều với tab Mua sắm qua truy vết bữa ăn và ghi nhận khối lượng thực tế đã chốt mua.

## User Stories

1. Là người dùng, tôi muốn dùng cơ chế **Co giãn có chọn lọc** không giới hạn trần để tổng các bữa có món khớp 100% định mức calo mục tiêu ngày của **Kế hoạch dinh dưỡng**.

2. Là người dùng, khi cần mở rộng diện co giãn, tôi muốn hệ thống cho phép điều chỉnh thịt/hải sản, cơm, tinh bột củ/sợi/ngũ cốc (khoai tây, khoai lang, bánh canh, mì, bắp, chuối) và trứng nguyên quả theo bước làm tròn thực tế (`10g` cho thịt cá/tinh bột, `1 quả` cho trứng nguyên quả) trong khi giữ cố định thành phần đóng gói và sốt/gia vị.

3. Là người dùng, tôi muốn tính tổng Calo/Đạm/Tinh bột/Chất béo của mỗi bữa ăn trực tiếp bằng tổng các **Nguyên liệu** sau điều chỉnh, để chi tiết món và tổng bữa khớp tuyệt đối.

4. Là người dùng, tôi muốn giữ nguyên những thành phần đóng gói hoặc đếm chiếc cố định (như Mandu, đậu hũ hộp, sữa chua hộp, bánh tráng, phô mai) và gia vị/sốt không bị co giãn khi tính toán thực đơn.

5. Là người dùng, tôi muốn chọn nhanh **Cấu trúc bữa ăn** (2 bữa Trưa-Tối, 3 bữa Sáng-Trưa-Tối, 4 bữa Sáng-Trưa-Xế-Tối) ngay trên thanh công cụ tab Thực đơn, áp dụng cho cả tuần.

6. Là người dùng, khi giảm số bữa ăn trong ngày, tôi muốn chỉ gỡ khung bữa bị tắt và co giãn lại các bữa chưa ăn còn lại, giữ nguyên các món và dấu tích đã ăn.

7. Là người dùng, khi tăng số bữa ăn trong ngày, tôi muốn chỉ điền thêm món vào khung bữa mới mở mà giữ nguyên các món và dấu tích đã ăn của các bữa cũ.

8. Là người dùng, mỗi **Bữa** tôi muốn chứa tối đa **1 Món ăn** hoặc để trống khi ăn ngoài.

9. Là người dùng, tôi muốn chọn đích danh bất kỳ món nào từ **Kho món** (có tìm kiếm và lọc theo **Bữa**/**Phong cách nấu**) gán vào khung bữa đang có món hoặc đang trống.

10. Là người dùng, khi xóa một bữa vì đi ăn ngoài, tôi muốn chuyển thành khung bữa trống hiển thị rõ ngân sách chừa riêng, tuyệt đối không dồn calo của bữa đó sang các bữa khác, và cho phép chọn món lại bất cứ lúc nào.

11. Là người dùng, tôi muốn sửa khẩu phần riêng của một bữa trên lịch ngày bằng nút hệ số nhanh hoặc tăng/giảm trực tiếp định lượng từng nguyên liệu của riêng bữa hôm đó, không đổi công thức gốc trong **Kho món**.

12. Là người dùng, khi ngày có đầy đủ các bữa, tôi muốn phần calo chênh lệch từ món cố định hoặc bữa tôi vừa chỉnh tay tự động san sẻ sang các bữa chưa ăn còn lại trong ngày để tổng ngày khớp 100% mục tiêu.

13. Là người dùng, tôi muốn thực hiện **Đổi buổi** cả trong cùng một ngày lẫn sang ngày khác trong tuần (kể cả hoán đổi một bữa có món với một khung bữa đang để trống).

14. Là người dùng, sau khi hoán đổi hai bữa, tôi muốn định lượng tự động được co giãn lại theo ngân sách của vị trí mới và danh sách **Mục đi chợ** cập nhật tức thì theo ngày/đợt tương ứng.

15. Là người dùng, tôi muốn quản lý **Kho món** trực tiếp từ nút trên tab Thực đơn (đồng nhất với điểm truy cập trong tab Tài khoản), hiển thị hợp nhất cả 24 món mặc định và **Món của tôi** kèm tìm kiếm và bộ lọc.

16. Là người dùng, tôi muốn tạo mới, sửa thông tin/nguyên liệu (bao gồm tùy chọn đánh dấu nguyên liệu được phép co giãn) và xóa cả món mặc định thông qua lớp ghi đè cục bộ, có nút **Khôi phục mặc định** để hoàn nguyên món gốc.

17. Là người dùng, khi sửa một món trong **Kho món**, tôi muốn mọi **Bữa đã lên** chưa ăn đang dùng món đó trong 7 ngày được cập nhật nguyên liệu và tính co giãn lại định lượng ngay lập tức.

18. Là người dùng, khi xóa một món khỏi **Kho món**, tôi muốn gỡ món đó khỏi mọi bữa chưa ăn về trạng thái khung bữa trống, giữ nguyên bản chụp các bữa đã tích ăn và dọn khỏi danh sách ẩn.

19. Là người dùng, mọi thao tác thêm/chọn/sửa khẩu phần/xóa bữa/**Đổi món**/**Đổi buổi**/đổi **Cấu trúc bữa ăn**/sửa **Kho món** tôi muốn tính lại danh sách Mua sắm tức thì.

20. Là người dùng, khi chạm vào một **Mục đi chợ** tôi muốn mở rộng danh sách truy vết chi tiết từng **Ngày - Bữa - Tên món - Định lượng** tạo nên tổng khối lượng đó, và bấm vào một dòng truy vết điều hướng thẳng sang tab Thực đơn đúng ngày và bữa tương ứng.

21. Là người dùng, khi tích mua một **Mục đi chợ** tôi muốn hệ thống lưu khối lượng thực tế đã chốt mua để nếu sau đó đổi món/**Đổi buổi**/tăng khẩu phần làm tổng lượng cần mua vượt khối lượng đã mua thì mục đó tự chuyển sang trạng thái **Mua thiếu một phần** hiển thị rõ *`Cần mua thêm ...`*, tích lần nữa chốt mua đủ 100%.

22. Là người dùng, tôi muốn nguyên liệu mới phát sinh hiện ở trạng thái chưa mua và nguyên liệu không còn bữa nào sử dụng tự động rút khỏi danh sách Mua sắm.

23. Là người dùng, tôi muốn toàn bộ thao tác thiết lập **Cấu trúc bữa ăn**, co giãn theo hồ sơ, CRUD lịch ngày, **Đổi buổi**, CRUD **Kho món** và truy vết Mua sắm đều miễn phí 100%, chỉ giữ khóa **Quyền Pro** cho 2 nút máy xoay ngẫu nhiên là **Đổi mới 7 ngày** và **Xúc xắc đổi món**.

24. Là người dùng, tôi muốn dữ liệu đã lưu và **Bản sao lưu** JSON tương thích ngược hoàn toàn sau khi kích hoạt tính năng này.

## Implementation Decisions

- Phân loại khả năng co giãn nguyên liệu (`scalable` tường minh tùy chọn trên **Nguyên liệu**, mặc định suy luận thông minh cho kho hiện có gồm `protein_meat`, `carb_rice`, `egg` nguyên quả và các tinh bột củ/sợi/trái cây năng lượng như khoai tây, khoai lang, bánh canh, mì, bắp, chuối; khóa cố định đồ đóng gói/gia vị/trứng nhúng áo lẻ gram) cùng bước làm tròn thực tế (`10g` cho thịt cá/tinh bột, `1 quả` cho trứng nguyên quả).
- Tỷ trọng phân bổ ngân sách chuẩn theo **Cấu trúc bữa ăn**: 4 bữa (`Sáng 25%`, `Trưa 35%`, `Xế 10%`, `Tối 30%`), 3 bữa (`Sáng 28%`, `Trưa 40%`, `Tối 32%`), 2 bữa (`Trưa 52%`, `Tối 48%`).
- Mô hình **Bữa đã lên** và khung bữa trống trong **Ngày thực đơn**: cho phép biểu diễn trạng thái khung bữa bỏ trống (ăn ngoài) và cờ `isManualPortion` khi người dùng tự chỉnh định lượng của bữa đó; bộ cân bằng calo ngày chừa riêng tỷ trọng của các khung bữa trống và các bữa đã ăn/chỉnh tay, rồi phân bổ phần ngân sách còn lại cho các bữa tự động chưa ăn.
- Lớp ghi đè món mặc định trong trạng thái lưu trữ (`defaultFoodOverrides` lưu bản sửa và `deletedDefaultFoodIds` lưu danh sách món mặc định đã xóa cục bộ, khai báo `.optional().default(...)` trước `.transform(...)`, không tăng `SCHEMA_VERSION`).
- Mô hình lưu khối lượng đã mua (`purchasedGroceryAmounts` ánh xạ khóa nguyên liệu theo phạm vi sang số lượng đã mua, kèm cơ chế đọc tương thích ngược từ `checkedGroceryKeys` cũ) và cấu trúc danh sách nguồn gốc `sources` trên mỗi **Mục đi chợ** (`dayIndex`, `dayLabel`, `slot`, `foodId`, `foodName`, `amount`, `unit`, `friendlyDisplay`).

## Testing Decisions

- **Nguyên tắc kiểm thử**: Chỉ kiểm thử hành vi công khai qua các ranh giới module và giao diện người dùng; giữ test độc lập với chi tiết cài đặt bên trong.
- **3 seam kiểm thử chính**:
  1. Thuật toán lõi co giãn chọn lọc, cân bằng ngân sách 2/3/4 bữa, bữa trống ăn ngoài, gộp ghi đè kho món, gom giỏ đi chợ kèm truy vết và khối lượng thiếu; tương thích ngược dữ liệu cũ & **Bản sao lưu**.
  2. Action của store ứng dụng cho CRUD 2 lớp trên lịch ngày, **Đổi buổi** xuyên ngày (kể cả với bữa trống), đồng bộ ngược kho món, chốt mua thiếu một phần và giỏ đi chợ.
  3. Test tích hợp UI Framework7 trên viewport mobile `390px` không tràn ngang, bật `mediaList` khi `ListItem` có `subtitle`.

## Out of Scope

- Dùng AI/LLM gợi ý món hoặc tự sinh công thức mới.
- Ghép nhiều món khác nhau vào cùng một khung **Bữa**.
- Đặt hàng siêu thị trực tuyến.

## Further Notes

Tham chiếu `ADR-0006`, `ADR-0007` và `.scratch/phase-2-design/design-tree.md`.
