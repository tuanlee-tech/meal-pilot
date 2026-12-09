# Đặc tả: Tối ưu hiệu năng di động đợt 2 (Cold-Start, INP, Danh sách lớn & bfcache)

**Status:** ready-for-agent

## Problem Statement

Sau khi MealPilot phát triển thêm nhiều tính năng lớn qua các giai đoạn gần đây (**Tài khoản người dùng** và đồng bộ đám mây, **Luồng khởi tạo ban đầu**, **Kho nguyên liệu** hợp nhất có ảnh thu nhỏ, **Thực đơn tuần** đa món mỗi **Bữa**, cùng kho chia sẻ **Món cộng đồng** và **Nguyên liệu cộng đồng**), trải nghiệm thực tế trên điện thoại tầm trung và mạng di động 3G/4G xuất hiện các điểm nghẽn hiệu năng mới:

- **Khởi động lạnh (Cold-Start) và hiển thị màn hình đầu tiên (LCP) bị chặn bởi chuỗi khởi tạo nặng:** Khi mở ứng dụng trên mạng di động, người dùng bị giữ ở màn hình chờ *"Đang tải dữ liệu..."* trong lúc trình duyệt phải tải thêm thư viện đám mây nặng gần 230 KB và chờ kiểm tra phiên đăng nhập qua mạng trước khi đọc dữ liệu có sẵn trên máy — ngay cả khi người dùng chỉ đang dùng **Chế độ Khách** chưa từng đăng nhập. Đồng thời, ngay lúc nạp mã nguồn, ứng dụng lại âm thầm chạy thuật toán sinh sẵn một **Thực đơn tuần** mặc định trên bộ vi xử lý điện thoại rồi lập tức vứt bỏ ngay khi đọc xong dữ liệu đã lưu.
- **Khối lượng mã nguồn khởi động chạm sát ngưỡng trần và chữ bị trễ/nhảy bố cục:** Toàn bộ mã giao diện của cả 4 tab chính (*Hôm nay*, *Thực đơn*, *Mua sắm*, *Tài khoản*) vẫn bị đóng gói chung vào gói khởi động (~975 KB JavaScript chưa nén), bắt điện thoại phải tải và biên dịch cả 3 tab đang ẩn trước khi vẽ tab đầu tiên. Ngoài ra, phông chữ tiếng Việt và chữ số phải tải chéo miền từ dịch vụ bên ngoài trên đường găng hiển thị, vừa chậm trên mạng yếu, vừa không hoạt động trọn vẹn khi ngoại tuyến lần đầu và gây xê dịch khung chữ khi phông tải xong.
- **Mất bộ nhớ đệm quay lại tức thì (bfcache) khi mở liên kết ngoài:** Mỗi khi người dùng đang nấu ăn bấm mở **Liên kết công thức** sang trình duyệt/ứng dụng ngoài hoặc chuyển luồng xác thực rồi bấm nút Quay lại trên điện thoại, cấu hình bộ nhớ đệm của trang chủ hiện cấm trình duyệt giữ trang trong bộ nhớ, buộc ứng dụng phải nạp lại từ đầu gần 1 MB mã nguồn.
- **Tải thừa thư viện chuyển động, ảnh thu nhỏ nguyên liệu chưa tối ưu và tranh chấp băng thông nền:** Ứng dụng phải tải gói tính năng chuyển động đầy đủ hơn 100 KB chỉ để phục vụ hiệu ứng trượt của viên thuốc chọn tab trên thanh điều hướng dưới và các thanh phân đoạn. Ảnh thu nhỏ của hàng chục **Nguyên liệu** ở kích thước hiển thị rất nhỏ vẫn dùng chung một tệp ảnh gốc duy nhất chưa có biến thể nhỏ gọn, trong khi trình chạy nền ngoại tuyến lại tự tải trước hơn 2 MB tài nguyên ngay giây đầu mở ứng dụng, cạnh tranh băng thông với hình ảnh trên màn hình chính.
- **Khựng phản hồi chạm (INP cao) và tụt khung hình khi gõ tìm kiếm, chỉnh định lượng hoặc mở bảng trượt:** Khi người dùng gõ bàn phím ảo để tìm kiếm hoặc cuộn qua danh sách dài trong **Kho món**, **Kho nguyên liệu**, danh sách **Nguyên liệu cộng đồng** hay bảng chọn **Món ăn** vào **Bữa**, toàn bộ hàng chục đến hàng trăm dòng phức tạp đều được dựng và tính toán lại đồng bộ trên từng ký tự gõ mà chưa có vùng cô lập hiển thị. Khi chỉnh tay từng chữ số khối lượng **Nguyên liệu** trong **Bữa đã lên**, mỗi phím bấm đều kích hoạt tuần tự hóa toàn bộ dữ liệu ứng dụng thành chuỗi lớn và ghi xuống bộ nhớ thiết bị ngay lập tức. Thêm vào đó, nhiều lớp làm mờ nền chồng lên nhau khi mở các bảng trượt/hộp thoại trên màn hình điện thoại làm quá tải bộ xử lý đồ họa tầm trung.

## Solution

Thực hiện đợt tối ưu hiệu năng di động toàn diện thế hệ 2 theo các chuẩn thực hành Web hiện đại từ **Modern Web Guidance**, tập trung vào 3 mục tiêu mà người dùng cảm nhận trực tiếp trên điện thoại mà không làm thay đổi bất kỳ nghiệp vụ, giao diện iOS Bento hay khả năng hoạt động ngoại tuyến nào:

1. **Mở ứng dụng tức thì (Instant Cold-Start & LCP):**
   - Mở đường tắt khởi động cho **Chế độ Khách** và ưu tiên hiển thị ngay từ dữ liệu cục bộ trên thiết bị cho **Tài khoản người dùng** đã đăng nhập trước đó, đẩy toàn bộ việc nạp thư viện đám mây và đối soát phiên mạng ra hậu cảnh.
   - Bỏ hẳn bước sinh thừa **Thực đơn tuần** mặc định lúc nạp mã nguồn khi thiết bị đã có kho lưu trữ cục bộ.
   - Chỉ tải trước mã giao diện của tab *Hôm nay* ở lần mở đầu; tách 3 tab còn lại (*Thực đơn*, *Mua sắm*, *Tài khoản*) sang tải lười theo nhu cầu kèm nạp đón đầu ở chế độ nền khi máy rảnh.
   - Nhúng sẵn định dạng giao diện tối thiểu của màn hình chờ vào tài liệu HTML gốc, tự phục vụ các tệp phông chữ đã cắt gọn đúng bộ ký tự tiếng Việt và chữ số ngay từ máy chủ ứng dụng kèm cân chỉnh tỷ lệ phông dự phòng để chữ hiện ngay, không nhảy khung và dùng được ngoại tuyến 100%.

2. **Quay lại trang tức thì, giảm gánh nặng mạng và thu gọn thư viện chạy nền:**
   - Điều chỉnh chỉ thị lưu đệm của tài liệu HTML gốc để trình duyệt di động giữ nguyên trạng thái ứng dụng trong bộ nhớ đệm quay lại (`bfcache`) khi người dùng mở **Liên kết công thức** rồi quay về, đồng thời vẫn luôn kiểm tra bản cập nhật mới.
   - Chuyển hiệu ứng trượt viên thuốc trên thanh tab dưới và thanh chuyển mục sang phép biến đổi đồ họa thuần túy, hạ gói tính năng chuyển động xuống bản rút gọn nhẹ hơn một nửa.
   - Cung cấp biến thể ảnh thu nhỏ đa kích thước cho **Kho nguyên liệu** và tinh giản danh sách tài nguyên tải trước của trình chạy nền ngoại tuyến để nhường băng thông cho màn hình đầu tiên.

3. **Phản hồi chạm và gõ phím mượt dưới ngưỡng 50ms, cuộn 60 khung hình/giây:**
   - Mở rộng cơ chế trì hoãn dàn trang/vẽ ngoài khung nhìn cho toàn bộ danh sách dài trong **Kho món**, **Kho nguyên liệu** (cá nhân và cộng đồng) cùng bảng chọn **Món ăn**, kết hợp cập nhật danh sách trễ nhịp thông minh khi người dùng đang gõ bàn phím ảo để ô nhập liệu luôn mượt tức thì.
   - Gom các đợt chỉnh sửa liên tiếp (đặc biệt khi gõ số lượng hoặc bấm cộng/trừ định lượng **Nguyên liệu** trong **Bữa đã lên**) vào một cửa sổ chờ ngắn ở độ ưu tiên nền trước khi tuần tự hóa và lưu xuống thiết bị, nhưng vẫn đảm bảo lưu trọn vẹn ngay khi người dùng ẩn hoặc đóng trang.
   - Giảm chồng lớp làm mờ nền toàn màn hình trên khung nhìn điện thoại khi mở bảng trượt/hộp thoại và chuẩn hóa phản hồi chạm tức thì kèm hỗ trợ thu phóng trợ năng chuẩn di động.

## User Stories

1. Là người dùng đang sử dụng **Chế độ Khách** mở ứng dụng trên điện thoại qua mạng 4G yếu, tôi muốn màn hình *Hôm nay* hiện lên ngay từ dữ liệu trên máy mà không phải tải thư viện đám mây hay chờ kiểm tra đăng nhập mạng, để xem ngay lượng calo còn lại trong ngày.
2. Là người dùng đã đăng nhập **Tài khoản người dùng** mở lại ứng dụng trên điện thoại, tôi muốn thấy ngay **Kế hoạch dinh dưỡng** và **Thực đơn tuần** gần nhất đã lưu trên thiết bị trong tích tắc trong khi việc kiểm tra phiên và đồng bộ đám mây diễn ra âm thầm ở nền, để không bị chặn trước màn hình chờ khi sóng chập chờn.
3. Là người dùng đã có dữ liệu trên điện thoại, tôi muốn ứng dụng không tốn pin và bộ vi xử lý để âm thầm tính toán một **Thực đơn tuần** mặc định rồi bỏ đi mỗi lần khởi động, để thời gian mở ứng dụng trên máy tầm trung nhanh và nhẹ nhất.
4. Là người dùng mới mở ứng dụng lần đầu khi bộ nhớ thiết bị hoàn toàn trống, tôi muốn hệ thống vẫn khởi tạo đầy đủ trạng thái mặc định và dẫn vào **Luồng khởi tạo ban đầu** mượt mà, để thiết lập **Hồ sơ cơ thể** và chốt **Mốc khởi điểm** bình thường.
5. Là người dùng mở ứng dụng vào buổi sáng chỉ để xem nhanh tab *Hôm nay* và đánh dấu bữa sáng đã ăn, tôi muốn điện thoại chỉ phải tải và biên dịch mã giao diện của tab *Hôm nay* lúc khởi động thay vì gánh cả 3 tab chưa mở, để vào màn hình chính nhanh hơn rõ rệt.
6. Là người dùng sau khi xem xong tab *Hôm nay* chuyển sang tab *Thực đơn*, *Mua sắm* hoặc *Tài khoản*, tôi muốn các tab này đã được nạp đón đầu nhẹ nhàng lúc máy rảnh (hoặc hiển thị khung chuyển mượt không nhấp nháy), để cảm giác chuyển tab vẫn liền mạch tức thì.
7. Là người dùng mở ứng dụng lần đầu khi mạng chậm, tôi muốn khung màn hình chờ mang đúng màu nền sáng/tối và bố cục chuẩn hiện ra ngay từ khoảnh khắc đầu tiên trước khi toàn bộ tệp giao diện lớn tải xong, để không gặp màn hình trắng trơ trọi.
8. Là người dùng đọc chữ tiếng Việt và các con số dinh dưỡng trên màn hình chính, tôi muốn phông chữ được phục vụ trực tiếp cùng ứng dụng với kích thước tệp gọn nhẹ và tỷ lệ chữ dự phòng khớp khít, để chữ hiện nhanh, không bị giật nhảy khung khi phông nạp xong và luôn đồng nhất ngay cả khi mất mạng.
9. Là người dùng đang xem chi tiết một **Món ăn** rồi bấm mở **Liên kết công thức** sang trang web/video hướng dẫn bên ngoài và bấm nút Quay lại trên điện thoại, tôi muốn ứng dụng khôi phục tức thì đúng vị trí màn hình đang xem từ bộ nhớ trình duyệt thay vì phải tải lại từ đầu.
10. Là người dùng vừa có bản cập nhật ứng dụng mới trên máy chủ, tôi muốn khi mở lại hoặc tải lại trang thì trình duyệt vẫn kiểm tra và nhận diện đúng bản tài liệu gốc mới nhất mà không bị kẹt ở bản cũ.
11. Là người dùng chạm chuyển qua lại giữa 4 mục trên thanh điều hướng dưới hoặc các thanh chuyển mục (*Cần mua* / *Kho nguyên liệu*, *Kho cá nhân* / *Cộng đồng*, **Cấu trúc bữa ăn**, **Chế độ đi chợ**), tôi muốn viên thuốc đánh dấu mục đang chọn trượt mượt ở tốc độ 60 khung hình/giây mà không cần tải thư viện đo bố cục nặng nề.
12. Là người dùng bật chế độ *"Giảm chuyển động"* trên hệ điều hành điện thoại, tôi muốn viên thuốc chuyển mục và các hiệu ứng giao diện đổi trạng thái gọn gàng, tôn trọng thiết lập trợ năng của tôi.
13. Là người dùng mở tab *Mua sắm* hoặc duyệt **Kho nguyên liệu**, tôi muốn ảnh thu nhỏ của hàng chục **Nguyên liệu** được tải ở độ phân giải nhỏ gọn vừa đúng kích thước ô hiển thị trên màn hình điện thoại, để danh sách hiện ảnh nhanh, tiết kiệm dữ liệu di động và ít tốn bộ nhớ giải mã ảnh.
14. Là người dùng vừa mở ứng dụng lần đầu trên mạng di động, tôi muốn trình chạy nền ngoại tuyến chỉ tải trước bộ khung thiết yếu thay vì kéo ngầm hơn 2 MB tài nguyên phụ ngay lập tức, để băng thông được ưu tiên hoàn toàn cho màn hình hiện tại.
15. Là người dùng mở trang **Kho món** có hàng chục đến hàng trăm **Món ăn** (gồm món mặc định, **Món của tôi** và **Món cộng đồng**), tôi muốn trang mở lên và cuộn dọc mượt mà không bị khựng nhờ trình duyệt chỉ dàn trang và vẽ những dòng nằm gần vùng nhìn thấy.
16. Là người dùng duyệt **Kho nguyên liệu** ở cả mục cá nhân lẫn mục **Nguyên liệu cộng đồng**, tôi muốn cuộn qua danh sách hơn 65 **Nguyên liệu** mượt mà ở 60 khung hình/giây trên điện thoại tầm trung.
17. Là người dùng bấm *"Thêm món"* hoặc *"Chọn món"* trên một **Bữa** trong **Thực đơn tuần**, tôi muốn bảng trượt chọn món mở lên trơn tru ngay lập tức mà không bị giật khung hình do phải dựng đồng loạt toàn bộ danh sách **Kho món** cùng lúc.
18. Là người dùng gõ nhanh nhiều ký tự tiếng Việt trên bàn phím ảo để tìm kiếm trong **Thực đơn tuần**, **Kho món**, **Kho nguyên liệu**, danh sách cộng đồng hoặc bảng chọn món, tôi muốn từng phím gõ hiện lên ô tìm kiếm tức thì không trễ nhịp trong khi danh sách kết quả bên dưới lọc mượt theo sau.
19. Là người dùng mở chi tiết một **Bữa đã lên** và gõ liên tiếp nhiều chữ số (hoặc bấm nút cộng/trừ liên tục) để chỉnh khối lượng từng **Nguyên liệu**, tôi muốn con số và lượng dinh dưỡng phản hồi mượt trên màn hình mà không bị khựng luồng chính bởi việc tuần tự hóa và ghi toàn bộ dữ liệu ứng dụng sau từng phím bấm.
20. Là người dùng vừa chỉnh khối lượng **Nguyên liệu** hoặc đánh dấu **Mục đi chợ** xong và lập tức vuốt thoát ứng dụng hoặc khóa màn hình điện thoại, tôi muốn thay đổi vừa thao tác vẫn được xả và lưu an toàn 100% xuống thiết bị mà không bị mất dữ liệu.
21. Là người dùng trên điện thoại Android tầm trung hoặc iPhone đời cũ khi mở các bảng trượt (chỉnh giá, thêm **Nguyên liệu**, chọn **Món ăn**, đăng nhập) hoặc hộp thoại xác nhận, tôi muốn hoạt ảnh trượt mở/đóng mượt mà không bị tụt khung hình do phải tính toán làm mờ kính chồng nhiều lớp trên toàn màn hình.
22. Là người dùng thao tác chạm một tay liên tục trên các nút bấm và thẻ tương tác của ứng dụng, tôi muốn mọi cú chạm phản hồi ngay không có độ trễ chờ nhấp đúp, đồng thời người dùng thị lực kém vẫn có thể dùng cử chỉ phóng to màn hình theo chuẩn trợ năng di động.
23. Là nhà phát triển duy trì dự án, tôi muốn các ngưỡng ngân sách gói khởi động mới, cấu hình lưu đệm hỗ trợ `bfcache`, cơ chế khởi động nhanh và cô lập hiển thị danh sách dài đều được kiểm chứng tự động trong quy trình kiểm tra chuẩn để ngăn thoái lui hiệu năng về sau.

## Implementation Decisions

- **Khởi động nhanh theo phân vùng lưu trữ & tách kiểm tra phiên đám mây khỏi đường găng hiển thị:**
  - Khi môi trường trình duyệt có hỗ trợ IndexedDB, tầng khởi tạo store chỉ dựng khung trạng thái tối giản trong bộ nhớ thay vì chạy thuật toán sinh **Thực đơn tuần** và dựng **Kho nguyên liệu** mặc định ngay lúc nạp module. Bộ dữ liệu mặc định chỉ được tính toán khi đọc kho lưu trữ cục bộ xác nhận người dùng thực sự chưa có dữ liệu.
  - Bổ sung cơ chế nhận diện nhanh dấu vết phiên xác thực cục bộ (ví dụ khóa phiên đã lưu của nhà cung cấp xác thực hoặc dấu phạm vi hoạt động gần nhất) thông qua một hàm kiểm tra cực nhẹ không phụ thuộc thư viện đám mây:
    - Nếu không có dấu vết phiên đăng nhập (**Chế độ Khách**): nạp thẳng dữ liệu phân vùng khách từ IndexedDB và mở giao diện chính ngay lập tức mà không tải hay khởi tạo bất kỳ module xác thực/đồng bộ đám mây nào trên đường găng khởi động.
    - Nếu có dấu vết phiên của **Tài khoản người dùng**: ưu tiên nạp ngay bản dữ liệu cục bộ của phân vùng tài khoản gần nhất từ IndexedDB để mở khóa giao diện tức thì (`hydrated = true`), sau đó mới tải thư viện xác thực ở nền để kiểm tra phiên thực tế, làm mới quyền truy cập và chạy đối soát đồng bộ đám mây (nếu phiên đã hết hạn không thể làm mới thì chuyển trạng thái an toàn theo quy tắc phân vùng hiện có mà không làm hỏng dữ liệu cục bộ).
  - Giữ toàn bộ lớp lõi nghiệp vụ, kiểu dữ liệu, cấu hình, store và các hook nghiệp vụ hoàn toàn độc lập với DOM và UI framework để bảo toàn khả năng tái sử dụng sang ứng dụng di động gốc theo quyết định kiến trúc hiện hành.

- **Tách tải lười cho 3 tab không hiển thị đầu tiên & nạp đón đầu khi rảnh:**
  - Giữ tab mặc định (*Hôm nay*) trong gói khởi động chính để hiển thị tức thì ngay sau khi hydrate.
  - Chuyển nội dung của 3 tab còn lại (*Thực đơn*, *Mua sắm*, *Tài khoản*) sang cơ chế tải lười thành các gói mã nguồn tách biệt, kết hợp cùng lớp vỏ cô lập tab hiện có để khung điều hướng của Framework7 luôn ổn định.
  - Sau khi màn hình đầu tiên đã vẽ xong và luồng chính rảnh (ưu tiên lập lịch ở mức nền kèm cơ chế dự phòng `requestIdleCallback` / `setTimeout`), tự động tải đón đầu các gói mã của 3 tab còn lại để lần bấm chuyển tab đầu tiên của người dùng không có độ trễ mạng.
  - Siết lại các hằng số ngân sách dung lượng gói khởi động trong công cụ kiểm tra sau khi build để khóa chặt mức giảm mới và xác nhận 3 tab phụ xuất thành các chunk tải lười độc lập.

- **Nhúng định dạng màn hình chờ, tự phục vụ phông chữ cắt gọn & chống nhảy chữ:**
  - Giữ nguyên bộ stylesheet tổng của Framework7 iOS theo quy chuẩn bắt buộc của dự án, nhưng nhúng trực tiếp phần định dạng thiết yếu của màn hình chờ khởi động vào phần đầu tài liệu HTML để trình duyệt vẽ ngay khung chờ đúng giao diện sáng/tối trước khi tải xong các tệp CSS lớn.
  - Loại bỏ liên kết tải phông chữ chéo miền từ Google Fonts trong tài liệu HTML gốc. Chuyển sang tự phục vụ các tệp phông `.woff2` tĩnh ngay trong thư mục tài nguyên của ứng dụng: cắt gọn đúng tập ký tự tiếng Việt và Latin thiết yếu cho phông văn bản chính, và chỉ giữ tập ký tự chữ số/dấu phân cách/ký hiệu đơn vị cho phông hiển thị con số thông qua khai báo dải mã ký tự (`unicode-range`).
  - Khai báo tải trước (`preload` có `crossorigin`) cho duy nhất 1–2 trọng lượng phông chữ thiết yếu nhất trên màn hình đầu tiên (không lạm dụng tải trước toàn bộ các biến thể phông để tránh nghẽn băng thông), đồng thời áp dụng thuộc tính chuẩn hóa kích thước phông dự phòng (`font-size-adjust: from-font`) cho văn bản và nhóm chữ số để ngăn giật bố cục khi chuyển từ phông hệ thống sang phông chính.

- **Bảo toàn Back-Forward Cache (`bfcache`) và tinh giản Precache ngoại tuyến:**
  - Cập nhật cấu hình tiêu đề phản hồi HTTP tĩnh cho đường dẫn gốc và tài liệu HTML chính: gỡ bỏ chỉ thị `no-store` (vốn chặn hoàn toàn `bfcache` trên trình duyệt di động) và sử dụng `no-cache, max-age=0, must-revalidate` để trình duyệt vừa khôi phục trang tức thì khi người dùng bấm Quay lại từ liên kết ngoài, vừa luôn xác thực lại bản phát hành mới khi mở mới hoặc tải lại.
  - Tinh chỉnh cấu hình trình tạo Service Worker: chỉ đưa vào danh sách precache cứng các tài nguyên khung cốt lõi và phông chữ thiết yếu, chuyển các tài nguyên phụ/ảnh sang cơ chế lưu đệm theo nhu cầu sử dụng (`runtimeCaching` có giới hạn số lượng và thời hạn) để giảm mạnh dung lượng tải nền ở lần mở đầu tiên trên mạng di động.

- **Thu gọn gói chuyển động sang `domAnimation` & chuyển viên thuốc trượt sang biến đổi đồ họa:**
  - Thiết kế lại phần hiển thị viên thuốc đánh dấu mục đang chọn trên thanh điều hướng dưới (4 cột bằng nhau) và thành phần thanh chuyển mục phân đoạn (N cột chia đều) sang phần tử chỉ báo trượt bằng phép biến đổi vị trí ngang (`transform: translateX`) trên tầng tổng hợp đồ họa (compositor), tự động tắt hoạt ảnh trượt khi người dùng bật chế độ giảm chuyển động.
  - Loại bỏ hoàn toàn sự phụ thuộc vào tính năng đo đạc và chiếu bố cục động (`layoutId`) trên toàn ứng dụng, từ đó hạ gói tính năng tải lười của thư viện chuyển động từ bản tối đa (`domMax`) xuống bản hoạt ảnh tiêu chuẩn (`domAnimation`).

- **Ảnh thu nhỏ đa kích thước cho Kho nguyên liệu:**
  - Bổ sung quy trình/biến thể ảnh thu nhỏ kích thước nhỏ (ví dụ `96w` WebP cho khung hiển thị `36px–46px` trên màn hình mật độ điểm ảnh cao, giữ bản lớn hơn cho khung xem trước khi chỉnh sửa) cho bộ ảnh tĩnh của **Kho nguyên liệu**, tương tự kiến trúc ảnh đa kích thước đã áp dụng cho **Món ăn**.
  - Mở rộng bộ dựng thuộc tính ảnh và thành phần hiển thị ảnh thu nhỏ **Nguyên liệu** để xuất đầy đủ `srcset`, `sizes`, `width`, `height`, `loading="lazy"` và `decoding="async"`, đồng thời đảm bảo quy tắc lưu đệm runtime của Service Worker khớp trọn vẹn các biến thể tên tệp mới.

- **Cô lập hiển thị danh sách dài, lọc trễ nhịp thông minh & gộp nhịp lưu trữ nền:**
  - Áp dụng lớp CSS containment trì hoãn dàn trang/vẽ ngoài màn hình (`content-visibility: auto` đi kèm kích thước giữ chỗ ước lượng `contain-intrinsic-size`, và nhánh dự phòng `@supports not (content-visibility: auto)` dùng `contain: layout style paint`) cho các phần tử nằm ngoài vùng nhìn đầu tiên (từ vị trí thứ 8 trở đi) trong: danh sách **Kho món** (cá nhân và **Món cộng đồng**), danh sách **Kho nguyên liệu** (cá nhân và **Nguyên liệu cộng đồng**), và danh sách chọn **Món ăn** trong bảng trượt của tab *Thực đơn*. Tuyệt đối không áp dụng lên các dòng đầu tiên nằm ngay trong khung nhìn mở đầu.
  - Sử dụng giá trị trì hoãn của React (`useDeferredValue`) cho chuỗi từ khóa đầu vào trước khi chạy phép lọc và dựng danh sách trên các thanh tìm kiếm của **Thực đơn tuần**, **Kho món**, **Kho nguyên liệu**, danh sách cộng đồng và bảng trượt chọn món, giúp ô nhập liệu luôn phản hồi bàn phím ảo tức thì.
  - Nâng cấp bộ lập lịch lưu trạng thái bất đồng bộ: thay vì tuần tự hóa `JSON.stringify` và ghi xuống IndexedDB ngay sau đúng 1 nhịp nhường luồng 0ms, bổ sung một khoảng gom nhịp ngắn (debounce khoảng vài trăm mili-giây) và đẩy tác vụ tuần tự hóa + ghi lưu trữ sang hàng đợi ưu tiên nền (`scheduler.postTask` mức `background` khi trình duyệt hỗ trợ, tự động dự phòng về `setTimeout` trên Safari và trình duyệt chưa hỗ trợ). Sự kiện ẩn trang (`visibilitychange`), đóng trang (`pagehide`) hoặc chuyển đổi phiên tài khoản vẫn gọi hàm xả đồng bộ/tức thì để đảm bảo không bao giờ mất dữ liệu vừa nhập.

- **Giảm tải GPU trên khung nhìn di động & chuẩn hóa tương tác chạm:**
  - Trên khung nhìn điện thoại (`<= 520px`), tắt hiệu ứng làm mờ kính (`backdrop-filter`) trên lớp phủ nền tối phía sau các bảng trượt và hộp thoại (thay bằng màu nền bán trong suốt có độ phủ phù hợp) để tránh việc GPU phải tính toán làm mờ thời gian thực chồng lên thanh điều hướng dưới trong suốt quá trình chạy hoạt ảnh trượt.
  - Áp dụng `touch-action: manipulation` cho toàn bộ các phần tử tương tác chuẩn (nút bấm, liên kết, ô nhập liệu, nhãn công tắc, phần tử có vai trò nút) và gỡ bỏ các thuộc tính khóa cứng tỷ lệ thu phóng (`maximum-scale=1`, `user-scalable=no`) khỏi thẻ cấu hình khung nhìn HTML để vừa triệt tiêu độ trễ chạm trên di động, vừa đạt chuẩn trợ năng thu phóng.

## Testing Decisions

- **Nguyên tắc viết bài kiểm thử tốt:** Chỉ kiểm thử hành vi quan sát được từ bên ngoài (đầu ra gói build thực tế, giao diện lập trình công khai của store/bộ lưu trữ, thuộc tính DOM xuất ra và trải nghiệm tương tác của người dùng), không kiểm thử chi tiết cài đặt nội bộ dễ gãy khi tái cấu trúc.
- **3 seam kiểm thử cấp cao nhất (tái sử dụng các ranh giới sẵn có trong dự án):**
  1. **Seam 1 — Kiểm định đầu ra Build, Ngân sách Bundle & Cấu hình Tĩnh** *(theo mẫu bộ kiểm tra ngân sách bundle hiện có)*:
     - Xác minh kết quả build sản phẩm thực tế tách riêng 3 tab phụ (*Thực đơn*, *Mua sắm*, *Tài khoản*) thành các gói tải lười không nằm trong danh sách nạp sớm của trang chủ, tổng dung lượng gói khởi động giảm xuống dưới ngưỡng ngân sách mới chặt hơn, và gói tính năng chuyển động thu gọn về mức của `domAnimation`.
     - Xác minh tài liệu HTML đầu ra không còn liên kết phông chữ chặn hiển thị từ dịch vụ bên ngoài, có nhúng định dạng màn hình chờ, thẻ khung nhìn không còn khóa thu phóng của người dùng, tệp cấu hình tiêu đề máy chủ không chứa `no-store` trên trang chủ/HTML gốc, bộ ảnh thu nhỏ **Nguyên liệu** có đủ biến thể kích thước nhỏ và danh sách precache của Service Worker nằm trong giới hạn dung lượng gọn nhẹ.
  2. **Seam 2 — Ranh giới Hydrate Store, Khởi động nhanh theo phiên & Bộ lập lịch lưu trữ gộp nhịp** *(theo mẫu các bộ test xác thực store và bộ lập lịch lưu trữ hiện có)*:
     - Xác minh trên môi trường có IndexedDB, quá trình nạp store không sinh thừa **Thực đơn tuần** mặc định khi đã có dữ liệu lưu trữ, nhưng vẫn khởi tạo đúng bộ mặc định khi kho lưu trữ trống.
     - Xác minh ở **Chế độ Khách** (không có dấu vết phiên đăng nhập), ứng dụng hoàn tất hydrate trực tiếp từ IndexedDB mà không gọi vào adapter xác thực đám mây; ở trạng thái có dấu vết phiên **Tài khoản người dùng**, ứng dụng mở khóa trạng thái `hydrated` ngay từ dữ liệu cục bộ trước khi cuộc gọi mạng `getSession()` hoàn tất và tự đối soát đồng bộ ở nền sau khi mạng trả về.
     - Xác minh khi phát sinh hàng loạt cập nhật trạng thái liên tiếp trong thời gian ngắn (như người dùng gõ nhiều ký tự khối lượng **Nguyên liệu**), bộ lập lịch lưu trữ gộp chúng lại thành đúng 1 lần tuần tự hóa và ghi xuống adapter lưu trữ sau khoảng nghỉ, đồng thời khi kích hoạt sự kiện ẩn trang hoặc xả khẩn cấp thì trạng thái mới nhất được ghi xuống ngay lập tức.
  3. **Seam 3 — Kiểm thử tích hợp giao diện cấp ứng dụng trên `jsdom`** *(theo mẫu các bài test tích hợp cô lập tab, containment và tối ưu ảnh hiện có, tuân thủ quy chuẩn khởi tạo Framework7 và stub môi trường trong quy tắc dự án)*:
     - Xác minh chuyển đổi qua lại giữa cả 4 tab (với 3 tab tải lười), thanh điều hướng dưới và các thanh phân đoạn dùng chỉ báo trượt CSS mới, cùng điều hướng vào các trang con hoạt động trơn tru không lỗi.
     - Xác minh các mục từ vị trí ngoài màn hình đầu trở đi trong **Kho món**, **Kho nguyên liệu** (cá nhân và cộng đồng) và bảng trượt chọn món được gắn lớp CSS containment trì hoãn vẽ (trong khi các mục đầu danh sách không bị gắn), và thao tác nhập từ khóa tìm kiếm lọc trả về đúng kết quả mong đợi.
     - Xác minh thành phần ảnh thu nhỏ **Nguyên liệu** xuất đúng tập thuộc tính ảnh đa kích thước (`srcset`, `sizes`, `width`, `height`, `loading="lazy"`, `decoding="async"`).

## Out of Scope

- Thay đổi ngôn ngữ thiết kế iOS Bento, thay đổi bố cục thẻ hiện có hoặc gỡ bỏ bộ stylesheet chuẩn `framework7/css/bundle` của dự án.
- Chuyển sang thư viện danh sách ảo hóa bên thứ ba bằng JavaScript (như `react-window`, `react-virtuoso`) vốn dễ xung đột với cấu trúc danh sách vuốt, kiểu dáng iOS của Framework7 và tìm kiếm trên trang; ưu tiên giải pháp `content-visibility: auto` gốc của nền tảng Web kết hợp lọc trễ nhịp.
- Xây dựng dịch vụ cắt/nén ảnh động phía máy chủ (giữ nguyên kiến trúc tài nguyên tĩnh chi phí `$0` trên Cloudflare Free Tier và xử lý ảnh tùy chỉnh tại thiết bị).
- Thay đổi mô hình một tài liệu IndexedDB trên mỗi phân vùng người dùng hoặc thay đổi lược đồ cơ sở dữ liệu đám mây Supabase hiện hành.

## Further Notes

- Toàn bộ các hạng mục trong đặc tả này được tổng hợp trực tiếp từ đợt kiểm toán hiệu năng di động theo bộ tiêu chuẩn **Modern Web Guidance**, đóng vai trò là đợt tối ưu hiệu năng thế hệ 2 sau khi ứng dụng hoàn tất các tính năng từ Phase 1 đến Phase 7.
- Mọi tính năng nền tảng Web chưa đạt độ phủ toàn diện trên mọi trình duyệt cũ (như `content-visibility: auto`, `font-size-adjust: from-font`, `scheduler.postTask` / `scheduler.yield`) đều bắt buộc đi kèm nhánh dự phòng an toàn như đã nêu trong phần quyết định triển khai, đặc biệt đảm bảo tương thích hoàn toàn trên Safari iOS.
