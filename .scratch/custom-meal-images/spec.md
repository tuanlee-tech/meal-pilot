**Status:** ready-for-agent

# Ảnh món ăn tùy chỉnh & Mở khóa Cập nhật ảnh từ Kho món

## Problem Statement

Hiện tại người dùng chỉ xem được ảnh của 24 món mặc định, chưa thể thêm ảnh khi tạo **Món của tôi** trong **Kho món**, và nút **Cập nhật ảnh** trong hộp thoại phóng to ảnh món ăn vẫn đang bị khóa chờ kho ảnh.

## Solution

Cho phép người dùng chọn hoặc chụp ảnh cho bất kỳ món nào trong **Kho món** (cả **Món của tôi** lẫn 24 món mặc định qua lớp ghi đè cục bộ), đồng thời mở khóa nút **Cập nhật ảnh** ngay trong hộp thoại xem ảnh món ăn. Ảnh được cắt vuông `1:1` và nén WebP ngay trên thiết bị, lưu cục bộ trong IndexedDB để dùng offline và đồng bộ lên Cloud Storage khi người dùng đăng nhập, với **Kho món** là nguồn sự thật duy nhất tự động cập nhật sang mọi **Bữa đã lên** trong tuần.

## User Stories

1. Là người dùng, khi tạo mới hoặc sửa một món trong **Kho món**, tôi muốn chọn ảnh từ thư viện hoặc chụp ảnh mới ngay trong biểu mẫu để món ăn có hình minh họa trực quan.
2. Là người dùng, khi đang xem chi tiết hoặc phóng to ảnh của một món trên tab Thực đơn, tôi muốn bấm nút **Cập nhật ảnh** (đã mở khóa) để đổi ảnh ngay mà không cần rời màn hình hiện tại.
3. Là người dùng, tôi muốn ảnh vừa chọn tự động được cắt vuông `1:1` và nén nhẹ định dạng WebP ngay trên thiết bị để tiết kiệm dung lượng và tải mượt.
4. Là người dùng, khi cập nhật ảnh cho một món mặc định, tôi muốn vẫn có thể bấm **Khôi phục ảnh mặc định** để quay lại ảnh gốc bất cứ lúc nào.
5. Là người dùng, khi đổi ảnh ở **Kho món** hoặc từ hộp thoại xem ảnh, tôi muốn mọi **Bữa đã lên** đang dùng món đó trong **Thực đơn tuần** hiển thị ảnh mới ngay lập tức.
6. Là người dùng, khi đang offline hoặc dùng **Chế độ Khách**, tôi vẫn muốn xem và cập nhật **Ảnh món ăn tùy chỉnh** bình thường nhờ bộ nhớ cục bộ IndexedDB.
7. Là người dùng đã đăng nhập **Tài khoản người dùng**, tôi muốn **Ảnh món ăn tùy chỉnh** của mình được đồng bộ lên Cloud Storage để mở trên thiết bị khác vẫn thấy đầy đủ ảnh.
8. Là người dùng, khi xóa một **Món của tôi** hoặc khôi phục ảnh gốc, tôi muốn dữ liệu ảnh cũ không còn dùng tự động được dọn dẹp để tránh rác bộ nhớ.

## Implementation Decisions

- Bộ xử lý ảnh thuần phía client: đọc file ảnh người dùng chọn, cắt vuông `1:1` tại tâm, thu nhỏ tối đa `640×640px` và nén sang WebP (`< 80KB`), trả về blob/URL cục bộ an toàn.
- Kho lưu trữ media cục bộ tách khỏi tài liệu trạng thái chính (lưu theo khóa `media:<foodId>` trong IndexedDB) để không làm phình kích thước state JSON chính hay **Bản sao lưu**.
- Mọi thao tác thêm hoặc **Cập nhật ảnh** đều đi qua một nguồn sự thật duy nhất tại **Kho món** (`customFoods` cho **Món của tôi**, `defaultFoodOverrides` cho món mặc định) và kích hoạt đồng bộ ngược sang các **Bữa đã lên** chưa ăn và đã ăn đang hiển thị món đó.
- Mở khóa nút **Cập nhật ảnh** trong hộp thoại xem ảnh món ăn để gọi thẳng bộ chọn ảnh và cập nhật vào **Kho món**.
- Khi đã tích hợp **Tài khoản người dùng** (Cloud Storage), ảnh cục bộ được tải lên bucket riêng theo người dùng và lưu đường dẫn đồng bộ; khi chưa đăng nhập hoặc offline, ứng dụng dùng bản cục bộ trong IndexedDB.

## Testing Decisions

- Chỉ kiểm thử hành vi công khai qua ranh giới module xử lý/lưu trữ ảnh, store ứng dụng và giao diện **Kho món** + hộp thoại xem ảnh.
- Kiểm thử 3 seam chính:
  1. Bộ xử lý & lưu trữ ảnh cục bộ (cắt vuông, nén WebP, lưu/đọc/xóa khóa `media:<foodId>` trong IndexedDB, dọn rác khi xóa món).
  2. Action store cập nhật/khôi phục ảnh tại **Kho món** và đồng bộ tức thì sang **Thực đơn tuần**.
  3. Giao diện người dùng: biểu mẫu **Kho món** có ô chọn/xem trước/xóa ảnh; nút **Cập nhật ảnh** trong hộp thoại phóng to ảnh hoạt động được (không còn disabled) trên viewport `390px`.

## Out of Scope

- Dùng AI tạo ảnh trực tiếp trong ứng dụng.
- Chỉnh sửa ảnh nâng cao (bộ lọc màu, vẽ, thêm chữ).
- Chia sẻ công khai kho ảnh giữa nhiều người dùng khác nhau.

## Further Notes

Tham chiếu `ADR-0009` và `GLOSSARY.md`.
