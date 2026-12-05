**Status:** ready-for-agent

# Lưu trữ bền vững trên IndexedDB (IndexedDB Storage)

## Problem Statement

Hiện tại toàn bộ dữ liệu ứng dụng đang lưu đồng bộ trong `localStorage`. Khi người dùng tạo nhiều **Món của tôi** và tích lũy lịch sử **Chỉ số cơ thể** dài hạn, `localStorage` dễ bị giới hạn dung lượng (~5MB), có nguy cơ bị trình duyệt dọn dẹp khi thiếu bộ nhớ, và thao tác tuần tự hóa JSON đồng bộ có thể làm khựng luồng giao diện.

## Solution

Nâng cấp tầng lưu trữ sang mô hình bất đồng bộ lưu toàn bộ document trạng thái vào IndexedDB thông qua thư viện gọn nhẹ `idb-keyval`, tự động di chuyển dữ liệu từ `localStorage` ở lần khởi chạy đầu tiên (giữ bản `localStorage` làm dự phòng), fallback an toàn về `localStorage` khi IndexedDB bị chặn (như chế độ ẩn danh), và hiển thị màn chờ ngắn trong lúc ứng dụng hydrate dữ liệu.

## User Stories

1. Là người dùng mới, khi mở ứng dụng lần đầu, tôi muốn trạng thái mặc định được khởi tạo và lưu bền vững vào IndexedDB.
2. Là người dùng cũ đã có dữ liệu trong `localStorage`, khi cập nhật lên phiên bản mới và mở ứng dụng, tôi muốn toàn bộ **Hồ sơ cơ thể**, **Thực đơn tuần**, **Chỉ số cơ thể**, **Ví điểm** và **Món của tôi** tự động được chuyển sang IndexedDB mà không bị mất bất kỳ dữ liệu nào.
3. Là người dùng, trong quá trình ứng dụng đang đọc và nạp dữ liệu từ IndexedDB khi khởi động, tôi muốn thấy màn hình chờ ngắn gọn, sạch sẽ thay vì thấy dữ liệu mặc định nhấp nháy rồi mới đổi sang dữ liệu thật.
4. Là người dùng, khi ứng dụng phát hiện trình duyệt hỗ trợ API `navigator.storage.persist()`, tôi muốn ứng dụng đề nghị cấp quyền lưu trữ bền vững để giảm nguy cơ hệ điều hành tự xóa dữ liệu PWA.
5. Là người dùng mở ứng dụng trong môi trường IndexedDB không khả dụng hoặc bị lỗi (ví dụ chế độ duyệt riêng tư nghiêm ngặt), tôi muốn ứng dụng tự động fallback sang `localStorage` hoặc bộ nhớ tạm để vẫn sử dụng được bình thường mà không sập trang.
6. Là người dùng, sau khi thực hiện các thao tác (đổi cân nặng, **Đổi món**, tích **Mục đi chợ**, thêm **Món của tôi**), tôi muốn dữ liệu được lưu xuống IndexedDB và giữ nguyên sau khi tải lại trang.
7. Là người dùng, nếu dữ liệu trong IndexedDB bị hỏng JSON hoặc sai schema Zod, tôi muốn ứng dụng ghi cảnh báo và fallback an toàn về trạng thái mặc định thay vì treo ở màn chờ.
8. Là người dùng, khi tôi xuất **Bản sao lưu** sau khi chuyển sang IndexedDB, tôi muốn file xuất ra vẫn chứa đầy đủ dữ liệu mới nhất.
9. Là người dùng, khi tôi **Khôi phục** từ một **Bản sao lưu**, tôi muốn dữ liệu mới được ghi vào IndexedDB và tồn tại bền vững sau khi tải lại ứng dụng.
10. Là người dùng, trong giai đoạn chuyển tiếp một phiên bản sau nâng cấp, tôi muốn bản dữ liệu trong `localStorage` chưa bị xóa ngay lập tức để làm lớp dự phòng an toàn.
11. Là lập trình viên, tôi muốn tầng lưu trữ bất đồng bộ nhận adapter qua tham số để các bài unit test và integration test chạy nhanh bằng memory adapter mà không phụ thuộc trình duyệt thật.
12. Là lập trình viên, tôi muốn toàn bộ 24+ test hiện có của ứng dụng tiếp tục chạy xanh sau khi store hỗ trợ hydrate bất đồng bộ.

## Implementation Decisions

- **Thư viện lưu trữ (theo ADR 0004)**: Dùng `idb-keyval` (một key duy nhất lưu toàn bộ document `PersistedAppState`) thay cho Dexie.js.
- **Giao diện Storage Adapter bất đồng bộ**:
  - Định nghĩa giao diện bất đồng bộ (`getItem(key): Promise<string | null>`, `setItem(key, value): Promise<void>`).
  - Triển khai adapter chính dùng `idb-keyval` (bọc `try/catch` để fallback sang `localStorage` hoặc bộ nhớ tạm nếu IndexedDB từ chối truy cập).
  - Triển khai helper đọc dữ liệu có chiến lược migrate: đọc từ IndexedDB trước → nếu trống thì kiểm tra `localStorage` → nếu có thì parse bằng `AppStateSchema.safeParse`, ghi sang IndexedDB và trả về dữ liệu (vẫn giữ bản `localStorage` dự phòng) → nếu cả hai đều trống hoặc lỗi thì dùng trạng thái mặc định.
  - Gọi `navigator.storage?.persist?.()` một cách an toàn (không chặn khởi động nếu từ chối).
- **Hydrate bất đồng bộ trong Store & App**:
  - Store khởi tạo bằng trạng thái mặc định kèm cờ `hydrated: boolean` (mặc định `false`, hoặc hỗ trợ `hydrate()` bất đồng bộ trả về `Promise<void>`).
  - Khi ghi dữ liệu từ các action trong store, gọi hàm lưu bất đồng bộ (có thể debounce nhẹ nếu cần nhưng phải đảm bảo action `restore` và các test kiểm chứng được kết quả ghi).
  - Shell ứng dụng hiển thị màn chờ tối giản (theo phong cách iOS) cho đến khi `hydrated === true` mới render các tab chính, đảm bảo không nhấp nháy state mặc định.

## Testing Decisions

- **Nguyên tắc kiểm thử**: Kiểm thử hành vi migrate, fallback và hydrate qua giao diện adapter và store.
- **Các seam kiểm thử**:
  1. Hàm tải/lưu bất đồng bộ với memory adapter (hoặc `fake-indexeddb` nếu kiểm chứng adapter `idb-keyval` thật): kiểm tra trường hợp IndexedDB có dữ liệu, trường hợp migrate từ `localStorage`, trường hợp dữ liệu hỏng fallback về mặc định, và trường hợp adapter ném lỗi fallback an toàn.
  2. Store ứng dụng: kiểm tra vòng đời `hydrate()`, cập nhật trạng thái sau khi hydrate, và tương tác với **Bản sao lưu** / **Món của tôi**.
  3. Toàn bộ bộ test tích hợp UI hiện có và luồng mới đều chạy xanh sau khi App chờ hydrate.

## Out of Scope

- Tách dữ liệu thành nhiều bảng/object store có chỉ mục (không cần thiết với mô hình một document).
- Đồng bộ đa thiết bị qua Cloudflare D1/R2 (thuộc Phase 2–3).
- Mã hóa dữ liệu lưu trữ cục bộ trong IndexedDB.

## Further Notes

- Thứ tự triển khai Phase 1: **A (Sao lưu & Khôi phục) → B (Món của tôi) → C (Video hướng dẫn) → D (IndexedDB)**.
- Các quyết định thiết kế chi tiết được ghi tại `.scratch/phase-1-design/design-tree.md` và `docs/adr/0004-indexeddb-single-document-idb-keyval.md`.
