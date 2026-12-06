**Status:** ready-for-agent

# Liên kết công thức (Bookmark) & Chuẩn hóa Macro 21 món

## Problem Statement

Hiện tại người dùng gặp hai bất cập lớn khi theo dõi thực đơn và vào bếp nấu ăn:

1. Đường dẫn hướng dẫn nấu ăn thực tế của người dùng là dạng **Liên kết công thức** kiểu bookmark đa nền tảng (chủ yếu là Facebook Reel, hoặc TikTok, YouTube, website) chứ không chỉ gói gọn trong YouTube; việc ép nhúng trình phát YouTube hoặc hiện nút tìm kiếm YouTube khi thiếu link khiến người dùng không mở lại được đúng video đã lưu, và cảm thấy thừa nút tìm kiếm đối với các món không cần link.
2. Bộ **Món ăn** mặc định hiện tại chưa khớp với bảng 21 món chuẩn hóa của người dùng, đồng thời cơ chế co giãn theo TDEE (`targetCalories / 1750`) rồi làm tròn số nguyên và nhảy bậc `10g` làm sai lệch chỉ số calo, đạm, tinh bột, chất béo so với bảng công thức gốc, cũng như thiếu thông tin định lượng ước lượng và macro chi tiết cho từng **Nguyên liệu** trên trang chi tiết.

## Solution

Thay thế hoàn toàn cơ chế modal/tìm kiếm YouTube bằng **Liên kết công thức** kiểu bookmark đa nền tảng mở trực tiếp đường dẫn gốc khi người dùng bấm vào (và ẩn hẳn khu vực này nếu món chưa lưu link); cập nhật **Kho món** mặc định sang bộ 21 món Sáng/Trưa/Tối chuẩn hóa (gắn sẵn 21 link Facebook Reel) kết hợp 3 món **Bữa** xế nhẹ; giữ cố định định lượng **1 khẩu phần chuẩn** theo ADR 0005 để màn hình chi tiết hiển thị chính xác `Calo / Đạm / Tinh bột / Chất béo` tới 1 chữ số thập phân kèm bảng định lượng và macro từng **Nguyên liệu**; đồng thời hỗ trợ nhập **Liên kết công thức** và tổng macro thập phân trong biểu mẫu **Món của tôi**.

## User Stories

1. Là người dùng, khi mở trang chi tiết một **Bữa đã lên** có **Liên kết công thức** hợp lệ (như Facebook Reel, TikTok, YouTube, web), tôi muốn thấy nút mở trực tiếp link đã lưu, để vào thẳng video công thức gốc chỉ với một chạm thay vì phải tìm kiếm lại.
2. Là người dùng, khi mở trang chi tiết một **Bữa đã lên** chưa gắn **Liên kết công thức** (như món **Bữa** xế hoặc **Món của tôi** để trống link), tôi muốn khu vực liên kết được ẩn hoàn toàn và không còn nút tìm kiếm YouTube gây rối mắt.
3. Là người dùng, tôi muốn 21 **Món ăn** chuẩn hóa (7 Bữa sáng, 7 Bữa trưa, 7 Bữa tối) được đưa đầy đủ vào **Kho món** mặc định kèm sẵn 21 đường dẫn Facebook Reel gốc của từng món, để dùng được ngay trong **Thực đơn tuần**.
4. Là người dùng, tôi muốn 3 món ít tinh bột (`Nấm Bò Nước Tương`, `Ức Gà Đậu Hũ Sốt Cà`, `Canh TomYum Chua Cay`) giữ đúng tổng calo và macro của bản gốc chưa gồm cơm (`310 / 339 / 336 kcal`) kèm ghi chú gợi ý ăn thêm 130g cơm nếu cần, để linh hoạt khi ăn kiêng low-carb buổi tối hoặc buổi sáng.
5. Là người dùng, tôi muốn vẫn có 3 món **Bữa** xế nhẹ (~230–250 kcal) trong **Kho món** mặc định, để thuật toán sinh **Thực đơn tuần** 4 bữa/ngày luôn hoạt động đầy đủ và không báo lỗi thiếu món.
6. Là người dùng, khi mở trang chi tiết một **Bữa đã lên**, tôi muốn thấy tổng `Calo`, `Đạm`, `Tinh bột`, `Chất béo` chính xác đến 1 chữ số thập phân khớp với bảng 21 món chuẩn hóa (ví dụ `39.0g`, `47.2g`, `4.9g`), thay vì bị làm tròn sai số.
7. Là người dùng, khi xem danh sách **Nguyên liệu** ở trang chi tiết **Bữa đã lên**, tôi muốn thấy đồng thời tên nguyên liệu, số lượng ước lượng đời thường (ví dụ `5 cái`, `1 lát`, `~1,2 lòng bàn tay`), khối lượng chuẩn (`175g`, `20ml`) và `Kcal · P · C · F` riêng của từng nguyên liệu, để cân đo và kiểm tra dinh dưỡng chính xác khi nấu.
8. Là người dùng, dù **Kế hoạch dinh dưỡng** của tôi có TDEE khác mức tham chiếu, tôi vẫn muốn mỗi món ăn giữ cố định đúng **1 khẩu phần chuẩn** theo công thức gốc, để các nguyên liệu đếm chiếc hoặc đóng gói (như *5 cái Mandu*, *1 lát phô mai*, *20ml sốt Teriyaki*) không bị nhân tỷ lệ làm hỏng công thức nấu.
9. Là người dùng, khi đi chợ với bộ 21 món chuẩn hóa, tôi muốn tổng lượng **Nguyên liệu** trong danh sách **Mục đi chợ** được cộng dồn nhất quán theo đúng đơn vị đo (`g`, `ml`, `piece`), không bị cộng nhầm hoặc lệch đơn vị.
10. Là người dùng, khi lọc **Kho món** theo bất kỳ **Phong cách nấu** nào (`Tất cả`, `Nhanh 10p`, `Món Việt`, `Siêu thị`), tôi muốn mỗi **Bữa** đều có đủ món hợp lệ (bao gồm các món trưa gọn khô) để không gặp lỗi rỗng kho.
11. Là người dùng, khi tạo hoặc sửa một **Món của tôi**, tôi muốn có ô tuỳ chọn **"Link video / công thức"** kiểu bookmark chấp nhận mọi URL `http://` hoặc `https://` hợp lệ, để lưu giữ bất kỳ video hay bài viết hướng dẫn nấu nào tôi thích.
12. Là người dùng, nếu tôi nhập đường dẫn sai định dạng hoặc giao thức không an toàn (như `javascript:` hoặc chuỗi văn bản thường) vào ô **Liên kết công thức** của **Món của tôi**, tôi muốn biểu mẫu báo lỗi rõ ràng và không lưu link hỏng.
13. Là người dùng, khi tạo **Món của tôi**, tôi muốn nhập nhanh tổng `Calo / Đạm / Tinh bột / Chất béo` (hỗ trợ số thập phân như `39.5g`) cho cả món mà không bị ép nhập macro lẻ cho từng dòng nguyên liệu, để thao tác thêm món trên điện thoại vẫn nhanh gọn.
14. Là người dùng, khi cập nhật **Liên kết công thức** của **Món của tôi**, tôi muốn trang chi tiết của các **Bữa đã lên** dùng món đó phản ánh ngay đường dẫn mới nhất.
15. Là người dùng cũ đã có dữ liệu lưu trên thiết bị hoặc **Bản sao lưu** JSON trước bản cập nhật này, tôi muốn ứng dụng vẫn tải lại bình thường không lỗi và các món có ảnh WebP khớp tên vẫn hiển thị ảnh, trong khi các món mới chưa có ảnh riêng hiển thị khung biểu tượng bữa ăn gọn gàng.

## Implementation Decisions

- **Mô hình Liên kết công thức (Bookmark đa nền tảng)**:
  - Chuẩn hóa bộ kiểm tra đường dẫn thuần chỉ chấp nhận URL có giao thức `http:` hoặc `https:`, từ chối chuỗi rỗng, chuỗi sai cú pháp URL hoặc giao thức không an toàn; giữ khả năng nhận link từ mọi nền tảng (Facebook Reel, TikTok, YouTube, website).
  - Giữ cơ chế tra cứu động `videoUrl` theo mã món từ **Kho món** đã gộp (mặc định + **Món của tôi**) qua hook không phụ thuộc DOM/Framework7.
  - Trên trang chi tiết **Bữa đã lên**: nếu có **Liên kết công thức** hợp lệ thì hiển thị nút **"Xem video / công thức gốc"** mở đường dẫn ở tab hoặc ứng dụng ngoài một cách an toàn; nếu chưa có thì ẩn hoàn toàn khối liên kết này. Gỡ bỏ modal phát nhúng YouTube và nút tìm kiếm YouTube.
- **Mô hình 1 khẩu phần chuẩn & Macro thập phân chính xác (ADR 0005)**:
  - Mở rộng kiểu **Nguyên liệu** với mô tả ước lượng khẩu phần (`portionNote`) và 4 chỉ số tuỳ chọn `calories`, `proteinGrams`, `carbsGrams`, `fatGrams` (đều là trường tuỳ chọn trong schema lưu trữ để tương thích ngược 100% với dữ liệu cũ và **Bản sao lưu**).
  - Khi tạo **Bữa đã lên**, giữ nguyên `baseAmount`, `baseCalories`, `baseProtein`, `baseCarbs`, `baseFat` của 1 khẩu phần chuẩn (không nhân theo tỷ lệ TDEE / mức tham chiếu). Làm tròn các chỉ số dinh dưỡng tối đa 1 chữ số thập phân khi tính và hiển thị (ví dụ `39g` hoặc `39.0g`, `47.2g`) để khớp tuyệt đối với bảng chuẩn 21 món.
  - Trên trang chi tiết **Bữa đã lên**, hiển thị macro thập phân chính xác ở phần tổng quan và hiển thị đầy đủ tên, ước lượng khẩu phần + khối lượng cùng `Kcal · P · C · F` cho từng **Nguyên liệu** trong danh sách có bật chế độ danh sách đa dòng chuẩn của Framework7.
- **Chuẩn hóa Kho món mặc định (21 món chính + 3 món Bữa xế)**:
  - Thay thế toàn bộ món Sáng/Trưa/Tối cũ trong cơ sở dữ liệu mặc định bằng đúng 21 món chuẩn hóa (7 Sáng, 7 Trưa, 7 Tối) kèm nguyên liệu chi tiết, macro từng nguyên liệu và 21 đường dẫn Facebook Reel gốc; giữ lại 3 món **Bữa** xế nhẹ (`Khoai lang + Sữa chua`, `Chuối + Trứng luộc`, `Sữa chua + Bắp Mỹ`).
  - Với 3 món ít tinh bột (`Nấm Bò Nước Tương`, `Ức Gà Đậu Hũ Sốt Cà`, `Canh TomYum Chua Cay`), lưu thông số bản gốc chưa gồm cơm và ghi gợi ý ăn kèm cơm trong ghi chú chế biến.
  - Gán nhãn **Phong cách nấu** và cờ món khô bữa trưa hợp lý sao cho mọi bộ lọc phong cách đều có đủ món cho cả 4 **Bữa** (và tối thiểu 3 món trưa khô để chống lặp 3 ngày liên tiếp).
  - Chuẩn hóa đơn vị (`g`, `ml`, `piece`) đồng nhất cho cùng một mã nguyên liệu giữa các món để bộ gộp **Mục đi chợ** cộng dồn chính xác. Tái sử dụng các ảnh WebP sẵn có cho 10 món chính + 2 món xế khớp tên và để trống ảnh (dùng placeholder biểu tượng bữa ăn) cho 11 món mới còn lại.
- **Mở rộng biểu mẫu Món của tôi**:
  - Bổ sung ô tuỳ chọn **"Link video / công thức"** dùng chung bộ kiểm tra **Liên kết công thức** `http(s)://` khi lưu (để trống vẫn hợp lệ).
  - Cho phép nhập số thập phân ở các ô tổng `Đạm`, `Tinh bột`, `Chất béo` của món mà không bắt buộc nhập macro lẻ cho từng nguyên liệu.

## Testing Decisions

- **Nguyên tắc kiểm thử**: Chỉ kiểm thử hành vi công khai qua các ranh giới module và giao diện người dùng; giữ test độc lập với chi tiết cài đặt bên trong.
- **3 seam kiểm thử chính**:
  1. **Seam lõi xử lý Liên kết công thức, sinh Thực đơn 1 khẩu phần & Mục đi chợ**: kiểm tra bộ kiểm tra URL đa nền tảng (Facebook Reel, TikTok, YouTube, web, chuỗi rỗng, `javascript:`), kiểm tra cơ sở dữ liệu mặc định đủ 24 món (21 món gắn link hợp lệ + 3 món xế), số liệu macro thập phân khớp bảng chuẩn, mọi **Phong cách nấu** sinh đủ 7 ngày × 4 bữa, cộng dồn **Mục đi chợ** không lệch đơn vị, và tương thích ngược schema lưu trữ cũ.
  2. **Seam giao diện trang chi tiết Bữa đã lên**: kiểm tra hiển thị nút **"Xem video / công thức gốc"** trỏ đúng link ngoài (`target="_blank"`) khi món có **Liên kết công thức**, ẩn hoàn toàn khu vực liên kết (không còn nút tìm kiếm YouTube hay iframe) khi không có link, hiển thị đúng tổng macro thập phân và bảng khối lượng + macro từng **Nguyên liệu**.
  3. **Seam biểu mẫu Món của tôi**: kiểm tra tạo/sửa **Món của tôi** với **Liên kết công thức** hợp lệ hoặc để trống, báo lỗi khi nhập URL sai giao thức, lưu đúng macro thập phân và cập nhật tức thì nút mở liên kết ở trang chi tiết **Bữa đã lên**.

## Out of Scope

- Nhúng trình phát video Facebook Reel, TikTok hoặc YouTube trực tiếp trong ứng dụng.
- Tạo mới bộ ảnh chụp AI `.webp` cho 11 món chưa có ảnh riêng trong thư mục ảnh tĩnh.
- Tự động cào (scrape) tiêu đề, ảnh bìa hoặc danh sách nguyên liệu từ đường dẫn công thức bên ngoài.

## Further Notes

- Bảng dữ liệu chuẩn đầy đủ của 21 món (tên món, link Facebook Reel, bảng macro từng nguyên liệu) được lưu cố định tại `reference-21-dishes.md` trong cùng thư mục đặc tả.
- Tuân thủ ADR 0002 (lõi TypeScript độc lập DOM/Framework7), ADR 0003 (không lưu ảnh Base64) và ADR 0005 (giữ cố định 1 khẩu phần chuẩn & mở trực tiếp Liên kết công thức).
