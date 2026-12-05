**Status:** ready-for-agent

# Tối ưu hiệu năng PWA trên điện thoại (Mobile Performance)

## Problem Statement

Khi sử dụng MealPilot dưới dạng PWA trên điện thoại, người dùng gặp tình trạng tải chậm, khựng khi chạm và tụt khung hình khi cuộn hoặc chuyển tab:
- Bộ 22 ảnh món ăn tĩnh đều ở định dạng PNG `1024x1024` (nặng tổng cộng ~45.7 MB, trung bình ~2.08 MB/ảnh) dù khung thumbnail trên giao diện chỉ rộng `52x52px` đến `68x68px`, gây nghẽn băng thông, tốn CPU giải mã và chiếm nhiều RAM/VRAM trên thiết bị di động. Ảnh "Bữa tiếp theo" nằm ngay màn hình đầu tiên lại bị gắn `loading="lazy"`, thiếu kích thước tường minh và chưa có runtime cache trong Service Worker.
- Bundle JavaScript khởi động chính nặng tới 885 KB (tổng JS ~1.38 MB) vì khởi tạo UI framework bằng gói đầy đủ kéo theo hàng loạt thành phần không dùng (Swiper, Calendar, Picker, PhotoBrowser, TextEditor...), kèm 539 KB file font biểu tượng rời không được sử dụng, và các trang con điều hướng sâu chưa được tách chunk tải lười.
- Cả 4 tab chính luôn mount đồng thời và cùng tính toán lại khi trạng thái thay đổi; mỗi lần chuyển tab lại kích hoạt toàn bộ animation stagger `hidden <-> visible` cùng với đo layout `layoutId`; các thanh tiến độ và ngăn đóng/mở animate trực tiếp `width`/`height` trên main thread; thao tác chạm tích bữa ăn hoặc đi chợ chạy tuần tự hóa và ghi `localStorage` đồng bộ ngay trên luồng phản hồi; nhiều lớp kính mờ `backdrop-filter` chồng chéo khi cuộn danh sách dài chưa có CSS containment.

## Solution

Tối ưu toàn diện hiệu năng PWA trên điện thoại theo 3 trụ cột dựa trên chuẩn thực hành từ **Modern Web Guidance**, kèm hàng rào kiểm chứng có điều kiện từ **Memory Leak Debugging**:
1. **Tài nguyên ảnh & PWA Cache**: Chuyển bộ ảnh món ăn sang WebP đa kích thước (`160x160` và `640x640`) với `srcset`/`sizes`, `width`/`height`, `decoding="async"`, phân tách đúng `loading="eager"` cho ảnh màn hình đầu và `loading="lazy"` cho ảnh bên dưới, kèm Workbox runtime cache `CacheFirst` giới hạn số lượng.
2. **Thu gọn Bundle & Code-Splitting**: Chuyển khởi tạo JS của UI framework sang bản lõi tối giản chỉ đăng ký đúng thành phần thực dùng (giữ nguyên stylesheet hệ thống), gỡ import font biểu tượng thừa, tách `React.lazy` cho các trang con và chuẩn hóa chia vendor chunk.
3. **Cô lập Render, Compositor GPU & INP**: Ngăn các tab đang ẩn tính toán lại và re-render, bỏ re-trigger stagger khi đổi tab, đưa chuyển động sang `transform`/`opacity` và tôn trọng `prefers-reduced-motion`, áp dụng `content-visibility: auto` kèm `contain-intrinsic-size` cho danh sách dưới màn hình đầu, giảm áp lực `backdrop-filter` trên di động và nhường luồng chính bằng `scheduler.yield()` trước khi ghi bộ nhớ đồng bộ.

## User Stories

1. Là người dùng mở PWA trên mạng di động, tôi muốn ứng dụng khởi động và hiển thị màn hình "Hôm nay" nhanh chóng mà không phải tải hàng trăm KB JavaScript và font thừa không dùng tới.
2. Là người dùng xem mục "Bữa tiếp theo" ở màn hình đầu tiên, tôi muốn ảnh món ăn xuất hiện ngay lập tức với kích thước vừa khít màn hình Retina và không gây giật bố cục (CLS).
3. Là người dùng cuộn danh sách **Thực đơn tuần**, tôi muốn ảnh thumbnail món ăn tải mượt mà ở độ phân giải nhỏ gọn (~160px WebP) thay vì giải mã ảnh PNG 2 MB gây khựng cuộn.
4. Là người dùng bấm phóng to xem ảnh món ăn trong modal, tôi muốn được phục vụ phiên bản ảnh sắc nét (640px WebP) phù hợp kích thước hộp thoại.
5. Là người dùng sử dụng lại ứng dụng hoặc mở khi mạng yếu, tôi muốn các ảnh món ăn đã xem được Service Worker lưu đệm hợp lý (`CacheFirst` có giới hạn) để hiển thị tức thì và không làm tràn bộ nhớ thiết bị.
6. Là người dùng chạm tích "Đã ăn xong" trên thẻ bữa ăn hoặc tích một **Mục đi chợ**, tôi muốn nút phản hồi và cập nhật giao diện tức thì (INP thấp) mà không bị khựng bởi việc các tab ẩn phía sau tính toán lại hay việc ghi dữ liệu đồng bộ chặn luồng chính.
7. Là người dùng chuyển đổi qua lại giữa 4 tab (**Hôm nay**, **Thực đơn**, **Mua sắm**, **Tài khoản**), tôi muốn thao tác chuyển tab diễn ra tức thì, không phải chờ hàng chục thẻ chạy lại hoạt ảnh xuất hiện từ đầu mỗi lần quay lại tab.
8. Là người dùng cuộn trang **Mua sắm** có nhiều danh mục nguyên liệu, tôi muốn trình duyệt bỏ qua việc dàn trang và vẽ các nhóm nằm ngoài màn hình để giữ tốc độ cuộn ổn định 60fps.
9. Là người dùng mở rộng/thu gọn ô tìm kiếm hoặc bảng chọn 7 ngày, hoặc xem thanh tiến độ dinh dưỡng/mua sắm cập nhật, tôi muốn chuyển động mượt mà trên GPU compositor thay vì làm rung giật bố cục.
10. Là người dùng bật tùy chọn "Giảm chuyển động" (`prefers-reduced-motion`) trên điện thoại, tôi muốn ứng dụng tôn trọng hoàn toàn và giữ nguyên trạng thái hiển thị rõ ràng.
11. Là người dùng mở các trang con ít dùng hơn (Lịch sử chỉ số, Chi tiết bữa ăn, Google Sheet DB), tôi muốn mã nguồn trang con chỉ được tải khi điều hướng tới mà vẫn mượt mà nhờ fallback gọn nhẹ.
12. Là người dùng điện thoại tầm trung có GPU yếu, tôi muốn giao diện hạn chế các lớp kính mờ chồng chéo nặng nề khi cuộn để tránh nóng máy và tụt khung hình.
13. Là người dùng mở và đóng các Sheet/Modal hoặc chuyển tab liên tục trong thời gian dài, tôi muốn bộ nhớ trình duyệt ổn định và không bị rò rỉ DOM tách rời hay event listener.
14. Là người dùng sử dụng đầy đủ các thành phần tương tác hiện có (Sheet chỉnh hồ sơ, kéo đổi thứ tự bữa ăn, biểu đồ tròn dinh dưỡng, Toggle), tôi muốn mọi tính năng hoạt động nguyên vẹn 100% sau khi thu gọn bundle UI framework.
15. Là lập trình viên, tôi muốn các tiêu chí tối ưu ảnh, tách chunk và cô lập render được bảo vệ bởi bài test tự động để không bị thoái lui ở các tính năng Phase 1 tiếp theo.

## Implementation Decisions

- **Tối ưu ảnh món ăn & PWA Cache**:
  - Chuyển đổi toàn bộ bộ ảnh món ăn tĩnh từ PNG 1024x1024 sang WebP gồm 2 biến thể kích thước: `160x160` (thumbnail 52–68px cho màn hình mật độ điểm ảnh cao) và `640x640` (xem phóng to trong modal). Cập nhật tham chiếu ảnh trong kho dữ liệu món ăn mặc định và dọn bỏ các file PNG 1024x1024 gốc quá khổ.
  - Thành phần hiển thị ảnh món ăn cung cấp `srcset`, `sizes`, `width`, `height` và `decoding="async"`. Ảnh nằm trên màn hình đầu tiên (above-the-fold, như "Bữa tiếp theo" ở tab Hôm nay) sử dụng `loading="eager"`; các ảnh danh sách bên dưới màn hình đầu sử dụng `loading="lazy"` (không gắn `fetchpriority="low"` lên ảnh lazy-loaded thông thường).
  - Cấu hình PWA Service Worker bổ sung chiến lược `runtimeCaching` dạng `CacheFirst` cho đường dẫn ảnh món ăn kèm giới hạn số mục (`maxEntries`) và thời hạn lưu (`maxAgeSeconds`).
- **Thu gọn bundle JS khởi động & tách chunk**:
  - Giữ nguyên thư viện React wrapper và bộ stylesheet bundle chuẩn iOS của Framework7 theo guardrail dự án, nhưng đổi phần khởi tạo JS từ bản gộp đầy đủ sang lõi tối giản (`lite`) và chỉ đăng ký tường minh các thành phần ứng dụng thực dùng (như View, Tabs, Sheet, Dialog, Toggle, List, Sortable, PieChart, Input), loại bỏ các module nặng không dùng (Swiper, Calendar, Picker, PhotoBrowser, TextEditor, ColorPicker...).
  - Gỡ import stylesheet font biểu tượng rời đang xuất kèm ~539 KB font không dùng do giao diện đã dùng 100% SVG nội bộ.
  - Tách các trang con điều hướng sâu bằng `React.lazy` và `Suspense` với fallback nhẹ; điều chỉnh cấu hình chia vendor chunk cho phù hợp.
- **Cô lập render, GPU Compositor & INP**:
  - Ngăn các tab không active thực hiện tính toán dẫn xuất nặng hoặc re-render toàn bộ cây giao diện khi state thay đổi từ tab khác (ví dụ tách vùng đăng ký store hoặc giữ kết xuất nhẹ cho tab ẩn).
  - Không chạy lại chuỗi animation stagger `hidden <-> visible` mỗi khi chuyển tab; giữ trạng thái hiển thị ổn định sau lần nạp đầu.
  - Chuyển hiệu ứng thanh tiến độ và ngăn đóng/mở từ thuộc tính gây Layout/Paint (`width`, `height`) sang thuộc tính chạy trên compositor (`transform`, `opacity`), đồng thời tôn trọng `prefers-reduced-motion`.
  - Áp dụng `content-visibility: auto` kèm `contain-intrinsic-size` (và fallback `@supports not (content-visibility: auto)` dùng `contain: layout style paint`) cho các khối danh sách nằm dưới màn hình đầu tiên (tuyệt đối không áp cho phần tử above-the-fold); tiết chế độ mờ/số lớp `backdrop-filter` chồng nhau trên viewport di động.
  - Tách thao tác tuần tự hóa JSON và ghi bộ nhớ đồng bộ khỏi đường xử lý sự kiện chạm trực tiếp bằng cơ chế nhường luồng chính (`scheduler.yield()` kèm fallback `setTimeout`), đặt tại tầng ứng dụng/adapter trình duyệt mà không phá tính thuần khiết của lớp lõi.
- **Kiểm chứng rò rỉ bộ nhớ có điều kiện (`memory-leak-debugging`)**:
  - Quét tĩnh hiện tại cho thấy 0 listener/timer/observer bị rò rỉ. Do đó chỉ kích hoạt quy trình Chrome DevTools MCP (chụp và so sánh 3 mốc heap snapshot Baseline → lặp 10 chu kỳ chuyển tab và đóng/mở Sheet/Modal → Revert bằng bộ lọc `objectsRetainedByDetachedDomNodes` và `objectsRetainedByEventHandlers`) nếu kiểm thử sau khi tối ưu ảnh và render vẫn thấy bộ nhớ tăng tuyến tính không thu hồi.

## Testing Decisions

- **Nguyên tắc kiểm thử**: Kiểm thử hành vi qua giao diện công khai và xác minh kết quả build thực tế (`npm run verify`).
- **Các seam kiểm thử**:
  1. Logic dựng đường dẫn ảnh đa kích thước và thuộc tính thẻ ảnh (kiểm tra `srcset`, `sizes`, `width`, `height`, `decoding`, và `loading="eager"` vs `loading="lazy"` theo chế độ hiển thị).
  2. Test tích hợp App và kiểm tra bundle sau build: xác nhận mọi tab, Sheet, Sortable, PieChart, Toggle và các trang con tải lười hoạt động bình thường; kiểm tra tổng dung lượng thư mục ảnh giảm mạnh (>90%), bundle JS chính giảm đáng kể (>40%) và không còn file font biểu tượng thừa trong đầu ra build.
  3. Logic nhường luồng chính khi lưu trạng thái (scheduler yield wrapper với fallback khi môi trường không có `scheduler.yield`) và hành vi chuyển tab không kích hoạt tính toán lại ở tab ẩn.
  4. Điều kiện kiểm tra rò rỉ bộ nhớ: chỉ chạy chụp/so sánh heap snapshot nếu phát hiện tăng RAM bất thường sau khi đã áp dụng các tối ưu trên.

## Out of Scope

- Thay đổi ngôn ngữ thiết kế iOS Bento hoặc gỡ bỏ stylesheet chuẩn của Framework7.
- Chuyển đổi sang UI framework khác ngoài React + Framework7.
- Dựng dịch vụ xử lý/biến đổi ảnh động phía server (giữ kiến trúc tĩnh 100% trên Cloudflare Free Tier).
- Thực hiện lại thiết kế các tính năng mới của Phase 1 (đã có spec riêng ở các thư mục khác).

## Further Notes

- Trong lộ trình Phase 1, mảng này là **P0 (Đợt 0)** — ưu tiên thực hiện trước chuỗi **A (Sao lưu & Khôi phục) → B (Món của tôi) → C (Video hướng dẫn) → D (IndexedDB)**.
- Toàn bộ quyết định thiết kế liên quan được ghi tại `.scratch/phase-1-design/design-tree.md` (Q1, Q2, Q13–Q16).
