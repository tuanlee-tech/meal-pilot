**Status:** ready-for-agent

# Sao lưu & Khôi phục JSON (Backup & Restore)

## Problem Statement

Toàn bộ dữ liệu cá nhân của người dùng MealPilot (**Hồ sơ cơ thể**, **Chỉ số cơ thể**, **Thực đơn tuần**, **Mục đi chợ**, **Ví điểm**, và **Món của tôi**) hiện chỉ nằm cục bộ trên trình duyệt của một thiết bị. Khi người dùng đổi điện thoại, xóa dữ liệu trình duyệt, hoặc muốn chuyển dữ liệu sang một thiết bị khác trước khi có đồng bộ đám mây, họ không có cách nào tự xuất và nhập lại dữ liệu một cách an toàn.

## Solution

Bổ sung màn hình con **"Sao lưu & Khôi phục"** trong mục **Cài đặt & Đồng bộ** của tab **Tài khoản**, cho phép người dùng xuất toàn bộ trạng thái ứng dụng thành một **Bản sao lưu** JSON chuẩn hóa và **Khôi phục** lại bất cứ lúc nào sau khi xác nhận, kèm kiểm tra tính toàn vẹn nghiêm ngặt để không làm hỏng dữ liệu hiện tại nếu file bị lỗi.

## User Stories

1. Là người dùng MealPilot, tôi muốn mở trang "Sao lưu & Khôi phục" từ nhóm "Cài đặt & Đồng bộ" trong tab Tài khoản, để quản lý việc sao lưu và khôi phục dữ liệu cá nhân tại một nơi tập trung.
2. Là người dùng, tôi muốn bấm nút "Xuất bản sao lưu" để tạo ra một **Bản sao lưu** chứa toàn bộ dữ liệu hiện tại của tôi, để lưu giữ an toàn trên máy hoặc ổ đĩa đám mây cá nhân.
3. Là người dùng trên iOS PWA, tôi muốn ứng dụng ưu tiên mở bảng chia sẻ hệ thống (Web Share API với file) khi xuất **Bản sao lưu**, để tôi lưu thẳng file vào Tệp (Files) hoặc gửi qua ứng dụng khác dễ dàng.
4. Là người dùng trên trình duyệt desktop hoặc thiết bị không hỗ trợ chia sẻ file, tôi muốn ứng dụng tự động tải xuống **Bản sao lưu** dạng file `.json`, để không bị kẹt ở bước xuất.
5. Là người dùng, tôi muốn tên **Bản sao lưu** có định dạng `mealpilot-backup-YYYY-MM-DD.json`, để dễ nhận biết ngày tạo khi lưu nhiều bản.
6. Là người dùng, tôi muốn **Bản sao lưu** bao gồm đầy đủ **Hồ sơ cơ thể**, lịch sử **Chỉ số cơ thể**, **Thực đơn tuần**, trạng thái đi chợ, đơn giá tùy chỉnh, **Ví điểm**, **Món của tôi** và cấu hình kết nối **Đồng bộ Google Sheet**, để không mất bất kỳ thiết lập nào khi chuyển máy.
7. Là người dùng, tôi muốn chọn một file `.json` từ thiết bị để **Khôi phục** dữ liệu vào ứng dụng, để tiếp tục sử dụng trên thiết bị mới.
8. Là người dùng, tôi muốn thấy hộp thoại xác nhận rõ ràng trước khi **Khôi phục** ghi đè dữ liệu hiện tại, để tránh bấm nhầm làm mất dữ liệu đang theo dõi.
9. Là người dùng, nếu tôi bấm Hủy ở hộp thoại xác nhận **Khôi phục**, tôi muốn mọi dữ liệu hiện tại giữ nguyên không thay đổi.
10. Là người dùng, nếu tôi chọn nhầm một file không phải JSON hợp lệ, tôi muốn thấy thông báo lỗi rõ ràng và dữ liệu hiện tại không bị ảnh hưởng.
11. Là người dùng, nếu tôi chọn một file JSON từ ứng dụng khác (sai trường nhận diện ứng dụng), tôi muốn ứng dụng từ chối **Khôi phục** và báo lỗi cụ thể.
12. Là người dùng, nếu tôi nhập một **Bản sao lưu** có phiên bản lớn hơn phiên bản ứng dụng đang hỗ trợ, tôi muốn thấy thông báo `"Bản sao lưu từ phiên bản mới hơn"` và dữ liệu hiện tại được bảo toàn.
13. Là người dùng, nếu file **Bản sao lưu** bị thiếu trường bắt buộc hoặc sai kiểu dữ liệu theo schema, tôi muốn ứng dụng từ chối **Khôi phục** và giữ nguyên trạng thái hiện tại.
14. Là người dùng, sau khi **Khôi phục** thành công, tôi muốn nhận thông báo xác nhận và thấy ngay **Hồ sơ cơ thể**, **Thực đơn tuần**, **Mục đi chợ** và **Ví điểm** cập nhật đúng như lúc xuất.

## Implementation Decisions

- **Envelope của Bản sao lưu**:

| Trường | Kiểu | Ý nghĩa |
| --- | --- | --- |
| `app` | Chuỗi cố định `"mealpilot"` | Định danh ứng dụng để tránh nhập nhầm file JSON khác |
| `backupVersion` | Số nguyên (`1`) | Phiên bản định dạng **Bản sao lưu** |
| `exportedAt` | Chuỗi ISO 8601 | Thời điểm xuất **Bản sao lưu** |
| `state` | Đối tượng trạng thái đã lưu | Toàn bộ document trạng thái hợp lệ (bao gồm `gasUrl`, `customFoods`, v.v.) |

- **Module thuần tạo và đọc Bản sao lưu**:
  - Hàm tạo **Bản sao lưu** nhận vào trạng thái đã lưu hiện tại và thời điểm xuất, trả về chuỗi JSON đã định dạng cùng tên file `mealpilot-backup-YYYY-MM-DD.json`.
  - Hàm đọc **Bản sao lưu** nhận vào chuỗi JSON thô, trả về kết quả phân biệt rõ thành công (kèm trạng thái đã được xác thực) hoặc thất bại với mã lỗi cụ thể: JSON hỏng, sai ứng dụng (`app`), phiên bản mới hơn (`backupVersion > CURRENT`), hoặc sai schema trạng thái (kiểm tra bằng cùng schema Zod của tầng lưu trữ).
- **Trung tâm hằng số**: Bổ sung tên định danh ứng dụng, phiên bản sao lưu hiện tại, tiền tố tên file, và các mã lỗi đọc **Bản sao lưu** vào module hằng số tập trung; không dùng magic string hay magic number rải rác.
- **Store ứng dụng**: Bổ sung action khôi phục toàn bộ trạng thái từ một document đã xác thực, ghi xuống tầng lưu trữ ngay lập tức và phát thông báo toast thành công. Không thực hiện merge một phần.
- **Trang con Sao lưu & Khôi phục**: Trang trình bày dùng Framework7 React (`theme="ios"`), bổ sung liên kết từ nhóm "Cài đặt & Đồng bộ" trong tab Tài khoản. Phần giao diện chỉ xử lý tương tác DOM (kiểm tra `navigator.canShare({ files })` để chia sẻ file hoặc fallback tải blob, đọc file qua input `.json`, hiển thị hộp thoại xác nhận của Framework7 trước khi gọi action store). Không mã hóa và không nén file.

## Testing Decisions

- **Nguyên tắc kiểm thử**: Kiểm thử hành vi bên ngoài qua giao diện công khai, không kiểm tra chi tiết cài đặt nội bộ.
- **Các seam kiểm thử**:
  1. Hàm thuần tạo/đọc **Bản sao lưu**: kiểm tra cấu trúc envelope, tên file theo ngày, round-trip xuất rồi đọc lại, và đủ 4 trường hợp lỗi (JSON hỏng, sai `app`, `backupVersion` mới hơn, sai schema).
  2. Action khôi phục của store ứng dụng: kiểm tra trạng thái sau khi khôi phục thay thế hoàn toàn dữ liệu cũ và được ghi bền vững qua storage adapter.
  3. Test tích hợp UI theo mẫu test tích hợp App hiện có (stub `matchMedia`, `scrollTo`, `ResizeObserver`): mở trang Sao lưu & Khôi phục, kích hoạt xuất và mô phỏng luồng chọn file + xác nhận khôi phục.

## Out of Scope

- Sao lưu tự động theo lịch định kỳ.
- Đồng bộ lên Cloudflare R2 / D1 hoặc đám mây khác.
- Hợp nhất (merge) một phần giữa dữ liệu cũ và dữ liệu trong **Bản sao lưu**.
- Mã hóa mật khẩu hoặc nén file `.zip` cho **Bản sao lưu**.

## Further Notes

- Thứ tự triển khai tổng thể của Phase 1 là **A (Sao lưu & Khôi phục) → B (Món của tôi) → C (Video hướng dẫn) → D (IndexedDB)**.
- Toàn bộ các quyết định thiết kế đã chốt được lưu tại `.scratch/phase-1-design/design-tree.md`.
