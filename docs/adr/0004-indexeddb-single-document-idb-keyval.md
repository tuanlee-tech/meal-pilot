# Lưu trạng thái vào IndexedDB dạng một document qua idb-keyval

Toàn bộ document trạng thái ứng dụng được lưu vào IndexedDB dưới dạng một key duy nhất thông qua `idb-keyval`, tự động chuyển dữ liệu từ `localStorage` ở lần chạy đầu và fallback về `localStorage` nếu IndexedDB không khả dụng. Quyết định này thay thế hướng dùng Dexie.js trong kế hoạch ban đầu vì ứng dụng chỉ quản lý một document nhỏ, không cần truy vấn nhiều bảng hay chỉ mục phức tạp.

## Considered Options

- **Dexie.js** (ghi trong kế hoạch ban đầu): Bị loại vì tăng dung lượng bundle (~25KB) và dư thừa tính năng query/index cho mô hình một document.
- **Giữ nguyên `localStorage`**: Bị loại vì giới hạn dung lượng (~5MB) dễ chạm trần khi người dùng tích lũy nhiều **Món của tôi** và lịch sử **Chỉ số cơ thể**, đồng thời API đồng bộ có thể gây khựng luồng chính.

## Consequences

- Tầng lưu trữ chuyển sang giao diện bất đồng bộ; store ứng dụng phải hydrate xong từ IndexedDB trước khi render giao diện chính (hiển thị màn chờ ngắn).
- Giao diện bất đồng bộ này đồng nhất tự nhiên với adapter lưu trữ phía Expo khi tách monorepo sau này.
