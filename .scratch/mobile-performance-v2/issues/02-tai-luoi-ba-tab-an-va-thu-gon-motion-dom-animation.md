# 02: Tách tải lười 3 tab ẩn, chuyển viên thuốc trượt sang CSS compositor & hạ Motion xuống domAnimation

## Parent

- [spec.md](../spec.md)

**What to build:** Giảm mạnh lượng mã nguồn JavaScript phải tải và biên dịch trong lần mở đầu trên điện thoại bằng cách chỉ giữ tab mặc định (*Hôm nay*) trong gói khởi động chính, tách 3 tab còn lại (*Thực đơn*, *Mua sắm*, *Tài khoản*) thành các gói mã tải lười độc lập và tự động tải đón đầu ở chế độ nền ngay khi màn hình đầu tiên đã hiển thị ổn định để thao tác bấm chuyển tab vẫn tức thì. Đồng thời, chuyển hiệu ứng trượt viên thuốc đánh dấu mục đang chọn trên thanh điều hướng dưới và các thanh chuyển mục phân đoạn sang phép dịch chuyển vị trí ngang thuần túy trên tầng đồ họa GPU (bỏ hoàn toàn cơ chế đo bố cục động), từ đó hạ gói tính năng chuyển động tải lười từ bản tối đa (`domMax`) xuống bản hoạt ảnh gọn nhẹ (`domAnimation`) và khóa chặt ngưỡng ngân sách gói khởi động mới thấp hơn trong bộ kiểm định build.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Model tier:** Mạnh — chạm vòng đời tải lười khung điều hướng đa tab của UI framework, tái cấu trúc gói tính năng chuyển động và siết ngưỡng đo dung lượng bundle sản phẩm.

## Acceptance criteria

- [ ] Gói mã khởi động chính chỉ nạp sẵn giao diện của tab *Hôm nay*; 3 tab *Thực đơn*, *Mua sắm* và *Tài khoản* được tách thành các gói tải lười riêng biệt không nằm trong danh sách nạp sớm chặn khởi động của tài liệu HTML gốc, vẫn giữ ổn định khung trang và điều hướng trang con của UI framework.
- [ ] Sau khi màn hình chính đã hiển thị và luồng chính rảnh rỗi, ứng dụng tự động tải đón đầu ở nền (kèm nhánh dự phòng an toàn cho trình duyệt không có hàm lập lịch rảnh) các gói mã của 3 tab còn lại để lần chuyển tab đầu tiên của người dùng diễn ra mượt mà không nhấp nháy.
- [ ] Viên thuốc đánh dấu mục đang chọn trên thanh điều hướng 4 tab dưới và trên mọi thanh chuyển mục phân đoạn (*Cần mua* / *Kho nguyên liệu*, *Kho cá nhân* / *Cộng đồng*, **Cấu trúc bữa ăn**, **Chế độ đi chợ**) trượt mượt bằng phép biến đổi vị trí ngang trên GPU compositor mà không dùng tính năng chiếu bố cục `layoutId`, đồng thời tôn trọng thiết lập *"Giảm chuyển động"* của hệ điều hành.
- [ ] Toàn bộ ứng dụng không còn phụ thuộc vào gói tính năng chuyển động tối đa; gói tính năng chuyển động xuất ra khi build được hạ xuống bản hoạt ảnh tiêu chuẩn nhẹ hơn hơn một nửa so với trước.
- [ ] Cập nhật công cụ kiểm tra ngân sách bundle để xác nhận 3 tab phụ xuất thành các chunk tải lười độc lập và khóa ngưỡng trần dung lượng Entry JS cũng như Startup JS ở mức thấp mới.
- [ ] Viết bài kiểm thử tự động theo Seam 1 và Seam 3 (TDD red-green), kiểm tra trực quan giao diện chuyển tab/thanh phân đoạn trên cổng preview mới và đảm bảo bộ kiểm định tổng của dự án xanh 100%.
