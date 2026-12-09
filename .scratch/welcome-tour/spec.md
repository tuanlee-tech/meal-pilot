# Đặc tả: Tour làm quen 4 bước (Welcome Tour)

**Status:** ready-for-agent

## Problem Statement

Sau khi hoàn tất **Luồng khởi tạo ban đầu** (3 bước thiết lập tài khoản, **Hồ sơ cơ thể** và **Cấu trúc bữa ăn**), người dùng mới lần đầu vào màn hình chính có thể chưa nắm ngay vai trò của 4 khu vực trên thanh tab dưới (*Hôm nay*, *Thực đơn*, *Mua sắm*, *Tài khoản*). Tuy nhiên, nếu làm một hướng dẫn quá dài hoặc tự động chuyển tab liên tục sẽ gây rối và làm người dùng mất phương hướng.

## Solution

Bổ sung **Tour làm quen** ngắn gọn gồm đúng **4 bước**, mỗi bước chỉ 1 câu mô tả tương ứng với 1 biểu tượng trên thanh tab dưới:

1. **Hôm nay:** theo dõi calo/macro trong ngày.
2. **Thực đơn:** thực đơn 7 ngày, đổi món nhanh.
3. **Mua sắm:** danh sách đi chợ tự gom từ thực đơn.
4. **Tài khoản:** **Hồ sơ cơ thể**, **Gói dịch vụ**, **Bản sao lưu**.

Tour tự hiện **một lần duy nhất** ngay khi người dùng mới vừa hoàn tất **Luồng khởi tạo ban đầu** (người dùng cũ không bị tự hiện). Giao diện làm mờ màn hình, làm nổi biểu tượng tab tương ứng kèm bong bóng nhỏ có nút *"Tiếp"* (bước cuối là *"Xong"*), *"Bỏ qua"* và chấm tiến độ, không tự chuyển tab. Người dùng có thể mở lại bất cứ lúc nào qua mục *"Xem lại hướng dẫn"* trong tab Tài khoản.

## User Stories

1. Là người dùng mới vừa hoàn tất **Luồng khởi tạo ban đầu**, tôi muốn **Tour làm quen** tự động hiện ở bước 1/4 ngay khi vào màn hình chính lần đầu, để nắm nhanh bố cục ứng dụng.
2. Là người dùng cũ đã qua **Luồng khởi tạo ban đầu** từ phiên bản trước, tôi muốn **Tour làm quen** không tự động bật lên làm phiền, để tiếp tục dùng app bình thường.
3. Là người dùng đang xem **Tour làm quen**, tôi muốn mỗi bước chỉ có 1 câu ngắn gọn và làm nổi đúng biểu tượng tab tương ứng trên thanh tab dưới, để dễ nhớ mà không bị loạn thông tin.
4. Là người dùng đang xem **Tour làm quen**, tôi muốn ứng dụng giữ nguyên màn hình hiện tại và không tự ý chuyển tab khi bấm *"Tiếp"*, để không bị đưa đi lung tung.
5. Là người dùng đang xem **Tour làm quen**, tôi muốn thấy chấm tiến độ (ví dụ `●○○○`) và nút *"Tiếp"* (đổi thành *"Xong"* ở bước 4/4), để biết mình đang ở đâu và còn bao nhiêu bước.
6. Là người dùng không muốn xem hết, tôi muốn bấm *"Bỏ qua"* hoặc chạm ra ngoài bong bóng để đóng tour ngay lập tức và đánh dấu là đã xem.
7. Là người dùng đã hoàn thành hoặc bỏ qua **Tour làm quen**, tôi muốn trạng thái đã xem được lưu cùng dữ liệu người dùng và đồng bộ lên đám mây, để khi đăng nhập trên thiết bị mới không bị hiện lại.
8. Là người dùng ở **Chế độ Khách** đã xem **Tour làm quen**, khi tôi đăng nhập và gộp dữ liệu Khách lên **Tài khoản người dùng**, tôi muốn trạng thái đã xem tour cũng được gộp theo.
9. Là người dùng (cả mới lẫn cũ) muốn xem lại phần giới thiệu, tôi muốn bấm mục *"Xem lại hướng dẫn"* trong tab Tài khoản để mở lại **Tour làm quen** bất cứ lúc nào.
10. Là người dùng trên điện thoại màn hình `390px`, tôi muốn bong bóng **Tour làm quen** nằm gọn trong khung nhìn, không bị tràn ngang và không che khuất vùng an toàn dưới (safe-area-bottom).
11. Là người dùng đọc nội dung **Tour làm quen**, tôi muốn lời văn tự nhiên, dùng đúng tên hiển thị của 4 tab trên thanh tab dưới và không chứa thuật ngữ kỹ thuật.
12. Là nhà phát triển, tôi muốn **Tour làm quen** tự viết bằng Framework7 và React sẵn có (không thêm thư viện tour bên ngoài), để giữ dung lượng bundle nhẹ.

## Implementation Decisions

- **Logic quyết định hiển thị (hàm thuần trong core, không phụ thuộc DOM):**
  - Thêm một cờ trạng thái đã xem **Tour làm quen** vào state được lưu trữ và đồng bộ của người dùng (bên cạnh cờ `onboardingCompleted` hiện có).
  - **Bẫy cần xử lý khi hydrate / migration:** Nếu dữ liệu cũ của người dùng chưa có cờ tour nhưng `onboardingCompleted === true`, hệ thống phải coi là **đã xem** để người dùng cũ không bị tự động bật tour.
  - Viết hàm thuần kiểm tra có tự động hiện tour hay không (đặt cạnh logic `shouldShowOnboarding` hiện có).
- **Giao diện & Neo vị trí:**
  - Tự viết bằng Framework7 + React hiện có, không cài thêm thư viện ngoài.
  - Thanh tab dưới nằm trong component `BottomDock`; bong bóng tour neo vào từng mục tab tương ứng (lấy đúng nhãn hiển thị thực tế của `BottomDock`), làm mờ nền xung quanh và làm nổi biểu tượng tab đang giới thiệu.
  - Đảm bảo hiển thị gọn trong `390px` và chừa khoảng an toàn phía trên vùng `safe-area-bottom`.
- **Xem lại từ tab Tài khoản:**
  - Thêm mục *"Xem lại hướng dẫn"* trong tab Tài khoản để mở lại **Tour làm quen** từ bước 1/4 mà không làm thay đổi trạng thái dữ liệu khác.

## Testing Decisions

Áp dụng 2 điểm kiểm thử (seams), chỉ kiểm tra hành vi bên ngoài:

1. **Unit test hàm thuần quyết định hiện tour (theo mẫu `onboarding.test`):**
   - Người dùng mới vừa hoàn tất onboarding và chưa xem tour → trả về `true`.
   - Người dùng đã xem hoặc đã bỏ qua tour → trả về `false`.
   - Dữ liệu cũ có `onboardingCompleted === true` nhưng thiếu cờ tour → trả về `false` (người dùng cũ không bị tự hiện).
2. **Integration test jsdom (theo mẫu `Onboarding.integration` kèm các stub `f7-init`, `matchMedia`, `scrollTo`, `ResizeObserver` theo `AGENTS.md`):**
   - Hoàn tất onboarding → tour tự hiện ở bước 1/4.
   - Bấm *"Tiếp"* đi qua đủ 4 bước và bấm *"Xong"* → tour đóng và không hiện lại khi render lại.
   - Bấm *"Bỏ qua"* → tour đóng và đánh dấu đã xem.
   - Bấm *"Xem lại hướng dẫn"* ở tab Tài khoản → tour mở lại từ bước 1/4.

## Out of Scope

- Tour hướng dẫn chi tiết cho từng tính năng con (như **Kho món**, **Cộng đồng**, **Hiệu chỉnh sinh học**).
- Tự động chuyển tab theo từng bước của tour.
- Video, ảnh GIF hoặc hoạt ảnh phức tạp.
- Thư viện tour bên ngoài (như `driver.js`, `intro.js`, `react-joyride`).
- Tự động bật lại tour sau mỗi lần cập nhật phiên bản ứng dụng.

## Further Notes

- Thuật ngữ **Tour làm quen (Welcome Tour)** đã được bổ sung vào `GLOSSARY.md`.
- Không cần tạo ADR mới vì đây là thành phần UI độc lập, dễ thay đổi.
