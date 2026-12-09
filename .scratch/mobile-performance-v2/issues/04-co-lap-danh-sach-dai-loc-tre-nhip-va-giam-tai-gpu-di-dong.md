# 04: Cô lập hiển thị danh sách dài, lọc trễ nhịp bàn phím ảo & giảm tải GPU / độ trễ chạm di động

## Parent

- [spec.md](../spec.md)

**What to build:** Giữ tốc độ cuộn 60 khung hình/giây và độ trễ gõ phím/chạm tức thì trên điện thoại tầm trung khi người dùng thao tác với các danh sách lớn và bảng trượt: áp dụng cơ chế CSS containment trì hoãn dàn trang/vẽ ngoài màn hình cho toàn bộ các mục nằm dưới vùng nhìn đầu tiên trong **Kho món** (cá nhân và **Món cộng đồng**), **Kho nguyên liệu** (cá nhân và **Nguyên liệu cộng đồng**) cùng bảng trượt chọn **Món ăn** vào **Bữa**; tách nhịp gõ bàn phím ảo khỏi nhịp lọc và dựng lại danh sách trên các thanh tìm kiếm bằng cơ chế giá trị trì hoãn để ô nhập liệu không bao giờ bị khựng; tắt lớp làm mờ kính toàn màn hình chồng chéo phía sau các bảng trượt và hộp thoại trên khung nhìn điện thoại; và chuẩn hóa thuộc tính phản hồi chạm tức thì cho toàn bộ nút bấm và điều khiển tương tác.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Model tier:** Vừa — vertical slice giao diện và CSS có ranh giới rõ ràng cùng bộ bài test tích hợp containment và compositor sẵn có để bám theo.

## Acceptance criteria

- [ ] Các dòng danh sách nằm ngoài khung nhìn đầu tiên (từ vị trí thứ 8 trở đi) trong **Kho món** (cả mục cá nhân và **Món cộng đồng**), **Kho nguyên liệu** (cả mục cá nhân và **Nguyên liệu cộng đồng**) và danh sách chọn **Món ăn** trong bảng trượt của tab *Thực đơn* được áp dụng `content-visibility: auto` đi kèm kích thước giữ chỗ `contain-intrinsic-size` hợp lý và nhánh dự phòng `contain: layout style paint` cho trình duyệt chưa hỗ trợ; các mục đầu danh sách nằm trong màn hình mở đầu tuyệt đối không bị gắn thuộc tính này.
- [ ] Các ô tìm kiếm trong **Thực đơn tuần**, **Kho món**, **Kho nguyên liệu**, danh sách cộng đồng và bảng trượt chọn **Món ăn** cập nhật chuỗi hiển thị trên ô nhập tức thì theo từng phím gõ nhưng thực hiện lọc và dựng danh sách kết quả qua giá trị trì hoãn (`useDeferredValue`) để không làm nghẽn phản hồi bàn phím ảo.
- [ ] Trên khung nhìn điện thoại (`<= 520px`), lớp phủ nền tối phía sau các bảng trượt và hộp thoại tắt hiệu ứng làm mờ kính `backdrop-filter` và dùng nền bán trong suốt thuần màu có độ tương phản phù hợp để tránh quá tải GPU khi chạy hoạt ảnh trượt mở/đóng.
- [ ] Toàn bộ các phần tử tương tác chuẩn (nút bấm, liên kết, phần tử có vai trò nút, ô nhập liệu, nhãn công tắc) được áp dụng `touch-action: manipulation` để triệt tiêu độ trễ chạm trên trình duyệt di động mà không phá vỡ các cử chỉ vuốt quay lại hay vuốt đóng bảng trượt hiện có.
- [ ] Viết bài kiểm thử tích hợp theo Seam 3 (TDD red-green), kiểm tra trực quan các danh sách và bảng trượt ở khung nhìn điện thoại trên cổng preview mới và đảm bảo bộ kiểm định tổng xanh 100%.
