# 03: Tự phục vụ phông .woff2 subset chống nhảy chữ, nhúng khung màn chờ, bảo toàn bfcache & tối ưu ảnh Kho nguyên liệu / precache PWA

## Parent

- [spec.md](../spec.md)

**What to build:** Khắc phục trọn vẹn các điểm nghẽn tải tài nguyên tĩnh và bộ nhớ đệm điều hướng trên trình duyệt di động: nhúng định dạng tối thiểu của màn hình chờ trực tiếp vào tài liệu HTML gốc để hiện ngay khung chờ đúng màu sáng/tối trước khi các tệp giao diện lớn tải xong; gỡ bỏ liên kết phông chữ chéo miền chặn hiển thị và chuyển sang tự phục vụ các tệp phông `.woff2` cắt gọn đúng bộ ký tự tiếng Việt và dải ký tự số kèm chuẩn hóa tỷ lệ phông dự phòng để chữ không giật nhảy khung và dùng được ngoại tuyến 100%; mở lại khả năng thu phóng trợ năng trên khung nhìn di động; điều chỉnh chỉ thị bộ nhớ đệm của trang chủ để trình duyệt giữ nguyên trạng thái ứng dụng trong `bfcache` khi người dùng mở **Liên kết công thức** ra ngoài rồi bấm Quay lại; bổ sung biến thể ảnh thu nhỏ kích thước nhỏ gọn cho **Kho nguyên liệu**; và tinh giản danh sách tài nguyên tải trước của trình chạy nền ngoại tuyến để không chiếm băng thông mạng di động ở lần mở đầu.

**Blocked by:** 02: Tách tải lười 3 tab ẩn, chuyển viên thuốc trượt sang CSS compositor & hạ Motion xuống domAnimation

**Status:** ready-for-agent

**Model tier:** Mạnh — chạm cấu hình bundler, chiến lược precache/runtime của Service Worker, pipeline tài nguyên phông chữ/hình ảnh tĩnh và bộ kiểm định đầu ra build.

## Acceptance criteria

- [ ] Tài liệu HTML gốc không còn liên kết tải stylesheet phông chữ từ dịch vụ bên ngoài; phông văn bản chính (cắt gọn tiếng Việt + Latin) và phông hiển thị con số (khai báo dải mã ký tự số/đơn vị) được tự phục vụ bằng định dạng `.woff2` nội bộ, chỉ `preload` chọn lọc có `crossorigin` cho 1–2 trọng lượng thiết yếu nhất trên màn hình đầu và áp dụng `font-size-adjust: from-font` cho văn bản cùng nhóm chữ số để chống xê dịch bố cục khi phông nạp xong.
- [ ] Nhúng trực tiếp phần định dạng giao diện tối thiểu của màn hình chờ khởi động vào phần đầu tài liệu HTML gốc để khung chờ hiển thị tức thì ngay cả trước khi bộ stylesheet tổng tải xong (vẫn giữ nguyên bộ stylesheet tổng của UI framework theo quy chuẩn dự án), đồng thời gỡ bỏ các thuộc tính khóa thu phóng của người dùng khỏi thẻ cấu hình khung nhìn.
- [ ] Cấu hình tiêu đề HTTP tĩnh cho đường dẫn gốc và tài liệu HTML chính loại bỏ chỉ thị `no-store` (chuyển sang cơ chế bắt buộc xác thực lại `no-cache, max-age=0, must-revalidate`) để trình duyệt di động khôi phục trang tức thì từ `bfcache` khi bấm Quay lại từ **Liên kết công thức**, trong khi vẫn nhận diện ngay bản phát hành mới khi mở mới hoặc tải lại.
- [ ] Bộ ảnh tĩnh của **Kho nguyên liệu** có thêm biến thể kích thước nhỏ gọn phù hợp khung ảnh thu nhỏ trên màn hình điện thoại mật độ điểm ảnh cao; thành phần ảnh thu nhỏ **Nguyên liệu** xuất đầy đủ `srcset`, `sizes`, `width`, `height`, `loading="lazy"` và `decoding="async"`, tương thích trọn vẹn với quy tắc lưu đệm ảnh theo nhu cầu của Service Worker.
- [ ] Danh sách precache cứng của Service Worker được tinh giản chỉ giữ bộ khung cốt lõi và phông chữ thiết yếu (chuyển các tài nguyên phụ/ảnh sang lưu đệm runtime có giới hạn), giảm rõ rệt tổng dung lượng tải ngầm ngay lần mở đầu tiên.
- [ ] Mở rộng bộ kiểm thử tự động theo Seam 1 và Seam 3 (TDD red-green), xác minh thực tế giao diện phông chữ tiếng Việt/chữ số và ảnh **Kho nguyên liệu** trên cổng preview mới (tránh bộ nhớ đệm Service Worker cũ) và đảm bảo bộ kiểm định tổng xanh 100%.
