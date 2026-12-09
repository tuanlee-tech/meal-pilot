# 01: Khởi động nhanh từ dữ liệu cục bộ theo phân vùng phiên & gộp nhịp lưu trữ nền

## Parent

- [spec.md](../spec.md)

**What to build:** Mở khóa màn hình chính tức thì ngay khi mở ứng dụng trên mạng di động bằng cách bỏ bước sinh thừa **Thực đơn tuần** và **Kho nguyên liệu** mặc định lúc nạp mã nguồn khi trình duyệt đã có kho lưu trữ cục bộ, đồng thời tách hoàn toàn việc nạp thư viện đám mây và kiểm tra phiên qua mạng ra khỏi đường găng hiển thị: người dùng **Chế độ Khách** vào thẳng giao diện từ dữ liệu trên máy mà không tải thư viện đám mây, còn người dùng đã có dấu vết phiên **Tài khoản người dùng** thấy ngay dữ liệu cục bộ gần nhất trong khi việc xác thực phiên và đối soát đồng bộ đám mây diễn ra âm thầm ở hậu cảnh. Song song đó, nâng cấp bộ lập lịch lưu trữ để gộp các thao tác chỉnh sửa dồn dập (như gõ liên tiếp từng chữ số khối lượng **Nguyên liệu** trong **Bữa đã lên**) vào một cửa sổ chờ ngắn ở độ ưu tiên nền trước khi tuần tự hóa và ghi xuống bộ nhớ thiết bị, nhưng vẫn xả tức thì không mất dữ liệu khi ẩn/đóng trang hoặc chuyển đổi phiên.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Model tier:** Mạnh — chạm vòng đời khởi động ứng dụng, đổi luồng đồng bộ/bất đồng bộ giữa hydrate cục bộ và xác thực đám mây, cùng cơ chế lập lịch lưu trữ nền.

## Acceptance criteria

- [ ] Khi chạy trên môi trường có IndexedDB, quá trình nạp mã nguồn khởi tạo store chỉ dựng khung trạng thái tối giản trong bộ nhớ và không chạy thuật toán sinh **Thực đơn tuần** hay dựng **Kho nguyên liệu** mặc định; dữ liệu mặc định chỉ được tạo khi đọc kho lưu trữ xác nhận người dùng thực sự chưa có dữ liệu (vẫn dẫn người dùng mới vào **Luồng khởi tạo ban đầu** bình thường).
- [ ] Bổ sung kiểm tra nhẹ dấu vết phiên xác thực cục bộ mà không cần tải thư viện đám mây: nếu không có dấu vết phiên (**Chế độ Khách**), ứng dụng hoàn tất hydrate trực tiếp từ phân vùng khách trên IndexedDB và hiển thị màn hình chính mà không nạp hay gọi vào adapter xác thực/đồng bộ đám mây.
- [ ] Nếu có dấu vết phiên của **Tài khoản người dùng**, ứng dụng nạp ngay bản dữ liệu cục bộ của phân vùng tài khoản gần nhất từ IndexedDB để mở khóa giao diện chính trước khi cuộc gọi kiểm tra phiên mạng hoàn tất, sau đó mới tải thư viện đám mây ở nền để xác thực phiên thực tế và đối soát đồng bộ an toàn.
- [ ] Khi người dùng thực hiện nhiều thay đổi trạng thái liên tiếp trong khoảng thời gian ngắn (như gõ nhiều ký tự số lượng hoặc bấm cộng/trừ định lượng **Nguyên liệu** trong **Bữa đã lên**), bộ lập lịch lưu trữ gộp các thay đổi đó trong một cửa sổ chờ ngắn và thực thi tuần tự hóa kèm ghi lưu trữ đúng 1 lần ở hàng đợi ưu tiên nền (kèm nhánh dự phòng an toàn cho trình duyệt chưa hỗ trợ lập lịch ưu tiên như Safari iOS).
- [ ] Khi phát sinh sự kiện ẩn trang, đóng trang hoặc chuyển đổi phiên tài khoản, mọi thay đổi đang chờ trong bộ lập lịch đều được xả và ghi xuống kho lưu trữ ngay lập tức mà không bị mất dữ liệu.
- [ ] Giữ lớp lõi nghiệp vụ, kiểu dữ liệu, cấu hình, store và các hook nghiệp vụ hoàn toàn độc lập với DOM và UI framework; viết bài kiểm thử tự động theo Seam 2 (TDD red-green) và chạy toàn bộ bộ kiểm định của dự án xanh 100%.
