# 01: Tour làm quen 4 bước (Welcome Tour)

## Parent

- [spec.md](../spec.md)

## What to build

Xây dựng **Tour làm quen** 4 bước tự viết bằng Framework7 + React (không dùng thư viện ngoài), tự động hiện một lần duy nhất ngay sau khi người dùng mới hoàn tất **Luồng khởi tạo ban đầu** và vào màn hình chính lần đầu. Mỗi bước làm mờ nền, làm nổi đúng 1 biểu tượng tab trên thanh tab dưới (`BottomDock`) kèm bong bóng nhỏ gồm 1 câu mô tả, chấm tiến độ (`●○○○`), nút *"Tiếp"* (bước 4 là *"Xong"*) và *"Bỏ qua"* — không tự chuyển tab. Bấm *"Bỏ qua"*, *"Xong"* hoặc chạm ra ngoài bong bóng đều lưu trạng thái đã xem vào dữ liệu người dùng (đồng bộ cloud và gộp khi Khách đăng nhập). Dữ liệu cũ đã có `onboardingCompleted === true` nhưng thiếu cờ tour phải được coi là đã xem. Bổ sung mục *"Xem lại hướng dẫn"* trong tab Tài khoản để mở lại tour bất cứ lúc nào.

**Blocked by:** None

**Status:** resolved

**Model tier:** Vừa — thêm cờ trạng thái + migration người dùng cũ, hàm thuần kiểm tra hiển thị, overlay 4 bước neo vào thanh tab dưới và nút xem lại.

## Acceptance criteria

- [x] Thêm cờ trạng thái đã xem **Tour làm quen** vào state lưu trữ & đồng bộ; người dùng cũ (`onboardingCompleted === true` nhưng thiếu cờ tour) được coi là đã xem, không tự hiện tour.
- [x] Hàm thuần quyết định hiển thị **Tour làm quen** trong core có unit test đầy đủ (người mới, người đã xem, người dùng cũ).
- [x] **Tour làm quen** gồm 4 bước (mỗi bước 1 câu, dùng đúng nhãn tab của `BottomDock`), làm nổi biểu tượng tab tương ứng, có chấm tiến độ, *"Tiếp"* / *"Xong"* và *"Bỏ qua"*, không tự chuyển tab, không cài thư viện ngoài.
- [x] Bấm *"Bỏ qua"*, *"Xong"* hoặc chạm ra ngoài đều đóng tour và lưu trạng thái đã xem (hỗ trợ gộp từ **Chế độ Khách** lên **Tài khoản người dùng**).
- [x] Tab Tài khoản có mục *"Xem lại hướng dẫn"* mở lại **Tour làm quen** từ bước 1/4.
- [x] Viết test trước (TDD red-green), `npm run verify` xanh 100%, kiểm UI ở `390px` trên cổng preview mới.
