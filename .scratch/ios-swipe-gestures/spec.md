# Đặc tả: Cử chỉ vuốt kiểu iOS (Vuốt quay lại & Vuốt đóng Sheet)

**Status:** ready-for-agent

## Problem Statement

Trên điện thoại, người dùng thường thao tác bằng một tay nhưng hiện tại phải với tay bấm chính xác vào nút *"‹ Quay lại"* ở góc trên hoặc nút đóng trên từng sheet. Dù ứng dụng đã bật `iosSwipeBack`, vùng kích hoạt mặc định chỉ là dải hẹp ~30px sát mép trái nên rất khó vuốt trúng, và mới chỉ có 4/14 sheet hỗ trợ vuốt xuống để đóng. Điều này làm trải nghiệm điều hướng kém mượt mà so với ứng dụng iOS gốc.

## Solution

Bổ sung hai cử chỉ vuốt kiểu iOS nhất quán trên toàn ứng dụng mà vẫn giữ nguyên các nút *"‹ Quay lại"* và nút đóng hiện có:

1. **Vuốt sang phải để quay lại trên mọi trang con:** Mở rộng vùng bắt đầu vuốt từ dải 30px lên khoảng **nửa trái màn hình**, chỉ nhận khi hướng vuốt chủ yếu là ngang và tự động bỏ qua khi bắt đầu trên các vùng có thao tác vuốt/kéo ngang riêng.
2. **Vuốt xuống để đóng trên mọi sheet:** Mọi sheet đều có **thanh nắm (grabber)** nhỏ ở mép trên để gợi ý trực quan; kéo từ thanh nắm hoặc tiêu đề luôn đóng được, kéo trong vùng nội dung chỉ đóng khi nội dung đã cuộn lên đầu. Riêng các sheet có form nhập liệu sẽ hỏi *"Bỏ thay đổi?"* nếu người dùng đã sửa dữ liệu để tránh mất thông tin do vuốt nhầm.

## User Stories

1. Là người dùng trên điện thoại, tôi muốn vuốt sang phải từ khoảng **nửa trái màn hình** ở bất kỳ trang con nào (*Xu hướng & Lịch sử*, *Chi tiết món ăn*, *Sao lưu & Khôi phục*, **Kho món**, **Hồ sơ cơ thể**, *Các gói dịch vụ*…) để quay lại trang trước, để không phải với tay bấm nút *"‹ Quay lại"*.
2. Là người dùng đang ở trang con, tôi muốn nút *"‹ Quay lại"* trên thanh tiêu đề vẫn hoạt động bình thường, để có thể chọn bấm hoặc vuốt tùy tình huống.
3. Là người dùng cuộn dọc trang con (lên hoặc xuống), tôi muốn thao tác cuộn dọc không bị nhận nhầm thành vuốt quay lại, để đọc nội dung thoải mái.
4. Là người dùng thao tác trên thanh chọn ngày ở **Thực đơn tuần**, tôi muốn việc vuốt trên thanh chọn ngày không kích hoạt vuốt quay lại trang, để chọn ngày chính xác.
5. Là người dùng kéo thả sắp xếp thứ tự trong danh sách (sortable), tôi muốn thao tác kéo thả không bị cử chỉ vuốt quay lại hay vuốt đóng chen ngang.
6. Là người dùng bấm hoặc kéo trên các ô tăng giảm (stepper), thanh trượt (slider) hoặc hàng cuộn ngang, tôi muốn các thành phần này hoạt động bình thường mà không bị nhận nhầm thành vuốt quay lại.
7. Là người dùng trên các tab chính (**Hôm nay**, **Thực đơn tuần**, **Mua sắm**, **Tài khoản**), tôi muốn vuốt ngang không tự chuyển tab, để tránh đụng độ với các vùng vuốt ngang trong từng tab.
8. Là người dùng mở bất kỳ sheet nào không phải form (xem ảnh món, chi tiết, bộ lọc, báo cáo, chọn nhanh…), tôi muốn thấy **thanh nắm** nhỏ ở mép trên sheet, để nhận biết ngay có thể kéo xuống để đóng.
9. Là người dùng mở sheet, tôi muốn kéo xuống từ **thanh nắm** hoặc phần tiêu đề của sheet để đóng ngay lập tức, bất kể nội dung bên dưới đang cuộn ở vị trí nào.
10. Là người dùng mở sheet có nội dung dài và đang cuộn xuống giữa trang, tôi muốn khi vuốt xuống trong vùng nội dung thì sheet cuộn nội dung lên trước, và chỉ đóng sheet khi nội dung đã cuộn lên đầu.
11. Là người dùng mở sheet, tôi muốn nút đóng (dấu X hoặc *"Đóng"*) vẫn hoạt động bình thường bên cạnh cử chỉ vuốt.
12. Là người dùng mở sheet có form nhập liệu (thêm/sửa **Món ăn**, thêm/sửa **Nguyên liệu**, nhập giá, nhập **Chỉ số cơ thể**) và **chưa sửa gì**, tôi muốn vuốt xuống là đóng sheet luôn không cần hỏi.
13. Là người dùng mở sheet có form nhập liệu và **đã thay đổi dữ liệu**, tôi muốn khi vuốt xuống để đóng, sheet bật lại và hiện hộp thoại *"Bỏ thay đổi?"* với hai lựa chọn *"Bỏ"* và *"Tiếp tục sửa"*, để không bị mất công nhập liệu vì vuốt nhầm.
14. Là người dùng chọn *"Bỏ"* trong hộp thoại *"Bỏ thay đổi?"*, tôi muốn sheet đóng lại và hủy các thay đổi chưa lưu.
15. Là người dùng chọn *"Tiếp tục sửa"* trong hộp thoại *"Bỏ thay đổi?"*, tôi muốn hộp thoại đóng và sheet vẫn giữ nguyên dữ liệu đang nhập dở.
16. Là người dùng mở sheet đăng nhập hoặc đổi mật khẩu, tôi muốn hành vi vuốt đóng hiện tại được giữ nguyên (có thêm thanh nắm nếu thiếu).
17. Là người dùng thay đổi kích thước cửa sổ hoặc xoay ngang/dọc màn hình, tôi muốn vùng kích hoạt vuốt quay lại tự động cập nhật theo nửa trái chiều rộng màn hình mới.
18. Là người dùng ở **Luồng khởi tạo ban đầu (Onboarding Flow)**, tôi muốn các bước 1–3 giữ nguyên nút điều hướng hiện tại (không vuốt quay lại giữa các bước).
19. Là người dùng đọc các hộp thoại xác nhận khi vuốt đóng sheet form, tôi muốn lời văn hoàn toàn tự nhiên, không nhắc thuật ngữ kỹ thuật.
20. Là nhà phát triển, tôi muốn các hàm tính vùng kích hoạt vuốt và kiểm tra form đã thay đổi tách thành hàm thuần không phụ thuộc DOM, để dễ kiểm thử và tái sử dụng.

## Implementation Decisions

- **Cấu hình vùng vuốt quay lại:**
  - Tận dụng cơ chế `iosSwipeBack` sẵn có của router trên cả 4 View tab, điều chỉnh `iosSwipeBackActiveArea` theo khoảng nửa trái chiều rộng viewport (và `iosSwipeBackThreshold` phù hợp) thông qua một hàm thuần nhỏ tính từ chiều rộng màn hình, cập nhật khi viewport thay đổi kích thước.
  - Gắn class `no-swipeback` cho các vùng có thao tác vuốt/kéo ngang riêng: thanh chọn ngày (`.fm-day-picker-bar`), danh sách sortable, stepper, slider và các hàng cuộn ngang.
- **Vuốt đóng cho sheet không phải form:**
  - Bật `swipeToClose` trên tất cả các `<Sheet>` còn lại không chứa form nhập liệu.
  - Đảm bảo nội dung cuộn của sheet nằm trong `.page-content` để Framework7 tự kiểm tra vị trí cuộn (`scrollTop === 0`) khi kéo trong vùng nội dung, trong khi kéo từ thanh nắm/tiêu đề luôn đóng được.
  - Bổ sung thanh nắm (grabber) nhất quán ở mép trên mọi sheet vuốt-đóng được (kể cả sheet đăng nhập/mật khẩu nếu chưa có).
- **Vuốt đóng cho 4 sheet form (thêm/sửa món, thêm/sửa nguyên liệu, nhập giá, nhập chỉ số cơ thể):**
  - Tách hàm thuần kiểm tra trạng thái "đã sửa" (`isDirty`) bằng cách so sánh giá trị form hiện tại với giá trị gốc lúc mở sheet.
  - **Rủi ro kỹ thuật cần lưu ý:** Sheet của Framework7 không cung cấp hook để hủy thao tác đóng giữa chừng khi đang vuốt. Hướng xử lý đề xuất: khi form đã có thay đổi (`isDirty === true`), tắt `swipeToClose` và gắn cử chỉ kéo xuống riêng trên thanh nắm/tiêu đề; khi kéo vượt ngưỡng thì mở hộp thoại *"Bỏ thay đổi?"* (*"Bỏ"* / *"Tiếp tục sửa"*) mà không đóng sheet. Khi form chưa thay đổi (`isDirty === false`), dùng `swipeToClose` bình thường. Người thực hiện ticket cần xác minh lại API sheet của Framework7 v9 trước khi chốt cài đặt.

## Testing Decisions

Áp dụng 3 điểm kiểm thử (seams), chỉ kiểm tra hành vi bên ngoài:

1. **Unit test hàm thuần:**
   - Hàm tính `iosSwipeBackActiveArea` theo chiều rộng viewport (bao gồm các mốc màn hình nhỏ/lớn).
   - Các hàm so sánh form gốc và form hiện tại (`isDirty`) cho 4 sheet form.
2. **Integration test jsdom (theo mẫu `CustomFoods.integration` kèm các stub `f7-init`, `matchMedia`, `scrollTo`, `ResizeObserver` theo `AGENTS.md`):**
   - Kiểm tra các vùng xung đột (thanh chọn ngày, sortable, stepper, hàng cuộn ngang) đều có `no-swipeback`.
   - Kiểm tra mọi sheet không phải form đều bật cấu hình vuốt đóng và hiển thị thanh nắm.
   - Với sheet form: phát sự kiện pointer/touch kéo xuống lên thanh nắm khi form đã sửa → hiện hộp thoại *"Bỏ thay đổi?"* và sheet vẫn mở; khi form chưa sửa → sheet đóng.
3. **Checklist kiểm thử thủ công trên iPhone (chế độ PWA):**
   - Vuốt từ nửa trái màn hình trên từng trang con (và kiểm tra không bị kích hoạt nhầm khi cuộn dọc hoặc thao tác trên thanh chọn ngày).
   - Vuốt đóng sheet từ thanh nắm và từ vùng nội dung khi đang cuộn giữa trang vs. khi đã cuộn lên đầu.
   - Thử vuốt đóng sheet form khi chưa sửa (đóng ngay) và khi đã sửa (hỏi *"Bỏ thay đổi?"*).

## Out of Scope

- Vuốt ngang để chuyển giữa 4 tab chính.
- Vuốt quay lại giữa các bước 1–3 trong **Luồng khởi tạo ban đầu**.
- Xử lý xung đột với cử chỉ vuốt mép trình duyệt Safari khi người dùng chạy trên tab trình duyệt thường (không phải PWA).

## Further Notes

- Không cần tạo ADR mới vì các cấu hình cử chỉ UI này dễ đảo ngược.
- Không cần bổ sung thuật ngữ vào `GLOSSARY.md` vì đây là hành vi tương tác giao diện, không phải khái niệm nghiệp vụ mới.
