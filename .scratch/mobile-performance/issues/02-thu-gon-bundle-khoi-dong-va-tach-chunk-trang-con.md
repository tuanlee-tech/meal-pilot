# 02: Thu gọn bundle khởi động Framework7, gỡ font thừa và tách chunk trang con

**What to build:** Giảm mạnh dung lượng JavaScript và tài nguyên tải lúc khởi động trên điện thoại bằng cách chuyển khởi tạo JS của Framework7 sang lõi tối giản chỉ đăng ký đúng các thành phần thực dùng (giữ nguyên bộ stylesheet iOS), gỡ import font biểu tượng không dùng, và tách tải lười (`React.lazy`) cho các trang con điều hướng sâu.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Đổi phần khởi tạo JS của UI framework từ gói gộp đầy đủ sang lõi tối giản và chỉ đăng ký tường minh các thành phần ứng dụng thực dùng (như View, Tabs, Sheet, Dialog, Toggle, List, Sortable, PieChart, Input), loại bỏ các module nặng không dùng (Swiper, Calendar, Picker, PhotoBrowser, TextEditor, ColorPicker...) khỏi bundle sản phẩm mà vẫn giữ nguyên stylesheet hệ thống `theme="ios"`.
- [x] Gỡ import stylesheet font biểu tượng rời không được sử dụng để bản build sản phẩm không còn xuất kèm ~539 KB file font thừa.
- [x] Chuyển các trang con điều hướng sâu (Lịch sử chỉ số, Chi tiết bữa ăn, Đồng bộ Google Sheet) sang `React.lazy` kèm `Suspense` với fallback nhẹ, đồng thời rà soát cấu hình chia vendor chunk.
- [x] Tổng dung lượng bundle JS khởi động chính giảm tối thiểu 40% so với mức ~885 KB trước tối ưu.
- [x] Toàn bộ tương tác hiện có (Sheet chỉnh hồ sơ/chỉ số/giá, Sortable kéo đổi thứ tự, Toggle, PieChart dinh dưỡng và điều hướng qua lại các trang con) hoạt động nguyên vẹn không lỗi runtime.
- [x] Viết hoặc cập nhật test tích hợp trước (red → green) bao phủ việc điều hướng trang con tải lười và tương tác cốt lõi, đảm bảo `npm run verify` xanh 100%.
- [x] Giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.

## Comments

- `src/f7-init.ts` đã chuyển sang `framework7/lite` kèm đăng ký đúng 9 module thực dùng (`Dialog`, `Input`, `PieChart`, `Sheet`, `Sortable`, `Stepper`, `Tabs`, `Toggle`, `Tooltip`); `src/main.tsx` đã gỡ `framework7-icons/css/framework7-icons.css` nên bản build không còn phát sinh file font `Framework7Icons` (~539 KB).
- Đã xây dựng `src/components/layout/LazySubpage.tsx` (`createLazySubpage`, `SubpageHeader`, `navigateSubpageBack`) tích hợp `React.lazy` + `Suspense` + `FeatureErrorBoundary`, tách 3 trang con (`MetricsHistoryPage-DJ7Le_JL.js` 5.74 kB, `MealDetailPage-NNydEqfL.js` 4.20 kB, `SheetSyncPage-nl4THT_A.js` 2.59 kB) khỏi bundle khởi động qua `src/routes.ts` và chuẩn hóa `resolveVendorChunk` trong `vite.config.ts`.
- Kết quả đo thực tế sau build: Entry JS (`index-Cnm-KSkY.js`) giảm từ `908,556` bytes xuống `126,930` bytes (giảm `86.0%`), tổng Startup JS giảm từ `1,410,389` bytes xuống `914,751` bytes (giảm `35.1%`, tiết kiệm `495,638` bytes), được kiểm tra tự động trong `npm run verify` qua `scripts/check-bundle-budget.mjs`.
- Đã bổ sung unit test và integration test jsdom (`LazySubpage.test.tsx`, `f7-components.integration.test.tsx`, `CoreInteractions.integration.test.tsx`, `Subpages.integration.test.tsx`, `bundle-budget.test.ts`); kiểm chứng thực tế trên preview port `4319` cho thấy 0 lỗi console, 0 request font thừa và 15/15 test suites (40 tests) PASS.
