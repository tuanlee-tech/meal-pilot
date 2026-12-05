# 03: Cô lập render tab ẩn, đưa chuyển động lên GPU và tối ưu INP/cuộn 60fps

**What to build:** Khắc phục tình trạng khựng khi chạm, giật khi chuyển tab và tụt khung hình khi cuộn trên điện thoại bằng cách cô lập render các tab đang ẩn, bỏ chạy lại stagger animation khi đổi tab, chuyển hiệu ứng sang compositor GPU, áp dụng CSS containment cho danh sách dưới màn hình đầu và nhường luồng chính khi lưu trạng thái.

**Blocked by:** mobile-performance/issues/02-thu-gon-bundle-khoi-dong-va-tach-chunk-trang-con.md

**Status:** resolved

- [x] Ngăn các tab không hoạt động tính toán lại dữ liệu dẫn xuất nặng và re-render toàn bộ cây giao diện khi người dùng thao tác ở tab đang mở.
- [x] Loại bỏ việc chạy lại chuỗi animation stagger `hidden <-> visible` trên toàn bộ thẻ mỗi lần chuyển đổi qua lại giữa 4 tab chính.
- [x] Chuyển các animation thanh tiến độ và ngăn thu/mở từ `width`/`height` sang thuộc tính compositor (`transform`, `opacity`) và tôn trọng đầy đủ tùy chọn `prefers-reduced-motion` của hệ thống.
- [x] Áp dụng `content-visibility: auto` kèm `contain-intrinsic-size` (và fallback `@supports not (content-visibility: auto)` dùng `contain: layout style paint`) cho các khối danh sách dưới màn hình đầu tiên (tuyệt đối không đặt lên phần tử above-the-fold), đồng thời giảm áp lực vẽ lại từ các lớp `backdrop-filter` chồng chéo trên viewport di động.
- [x] Tách thao tác tuần tự hóa JSON và ghi trạng thái đồng bộ khỏi luồng phản hồi chạm trực tiếp bằng cơ chế nhường luồng chính (`scheduler.yield()` kèm fallback `setTimeout`) để cải thiện độ phản hồi INP.
- [x] Chỉ kích hoạt quy trình `memory-leak-debugging` (so sánh heap snapshot trước và sau 10 chu kỳ chuyển tab + đóng/mở Sheet) nếu kiểm tra sau tối ưu phát hiện bộ nhớ tăng không thu hồi về mức nền.
- [x] Viết test trước (red → green) cho cơ chế lập lịch ghi không chặn luồng và hành vi cô lập cập nhật giữa các tab, đảm bảo `npm run verify` xanh 100%.
- [x] Không dùng magic number hoặc magic string; giữ lớp lõi (`core`, `types`, `config`, `store`, headless hooks) hoàn toàn không import DOM hoặc Framework7.

## Comments

- **Kiến trúc đã triển khai**:
  - **Cô lập render tab ẩn & bỏ stagger replay**: Thêm `useActiveAppStore` (dựa trên `useSyncExternalStore`, ngắt subscribe và trả về snapshot cache khi `isActive = false`), `IsolatedTabPage` (giữ nguyên `<Page>` của Framework7 nhưng trì hoãn mount lần đầu và đóng băng re-render khi ẩn), tách `FloatingToastHost` độc lập khỏi `App.tsx`, memoize `BottomDock`, và giữ `initial="hidden" animate="visible"` một lần duy nhất trên `.fm-page-end` của 4 tab chính.
  - **GPU Compositor & Reduced Motion**: Chuyển thanh tiến độ (`fm-macro-fill`, `fm-grocery-partial-fill`, `fm-wallet-progress-fill`) sang `transform: scaleX(...)` dùng `clampUnitRatio` và `PROGRESS_SPRING_TRANSITION`; chuyển ngăn tìm kiếm & chọn 7 ngày sang `drawerRevealVariants` (`opacity`, `y`, `scaleY`); hợp nhất `RollingDiceIcon` có `useReducedMotion()` cho `DiceRollButton` và `MealDetailPage`; bọc hiệu ứng `:active`/transition trong `prefers-reduced-motion: no-preference`.
  - **CSS Containment & `backdrop-filter`**: Áp dụng `.fm-deferred-section`, `.fm-deferred-meal-slot` (index >= 3), `.fm-deferred-metric-row` (index >= 8) bằng `content-visibility: auto` kèm `contain-intrinsic-size` và fallback `@supports not (content-visibility: auto)` (`contain: layout style paint`), không đặt trên Dashboard; bỏ `backdrop-filter` khỏi `.fm-toast-pill` và `.fm-topbar`/`.fm-subpage-bar` dưới `520px`, giảm blur `.fm-dock` trên di động.
  - **Nhường luồng chính (INP)**: Bổ sung `yieldToMainThread`, `createDeferredStatePersister` (`scheduler.yield()` với fallback `setTimeout(..., FALLBACK_YIELD_DELAY_MS)`), `scheduleSaveAppState`, `flushPendingAppState` kèm safeguard `visibilitychange`/`pagehide` trong `src/storage/app-storage.ts`, và chuyển `persistAndSet` ở `useAppStore.ts` sang ghi trì hoãn gom cụm.
- **Kiểm chứng tự động (`npm run verify`)**:
  - `tsc --noEmit` + `vitest run`: **19 test files, 52/52 test cases PASS** (bao gồm 4 suite mới: `calculator.test.ts` `clampUnitRatio`, `persistence-scheduler.test.ts`, `useAppStore.persistence.test.ts`, `TabIsolation.integration.test.tsx`, `CompositorAndContainment.integration.test.tsx`).
  - Bundle budget (`check-bundle-budget.mjs`): Entry JS `129,803 bytes` (-85.7% so với `908,556 bytes`), Startup JS `917,711 bytes` (-34.9% so với `1,410,389 bytes`), `PASS`.
- **Kiểm chứng trực quan trên preview cổng `4327` & ổn định 10 chu kỳ**:
  - Xác minh 4 tab, search & 7-day drawers, sheets, 3 trang con tải lười, Light/Dark mode trên `390x844` và shell `1280x820` không lỗi tràn ngang; `0` console/page errors.
  - Vòng lặp 10 chu kỳ chuyển 4 tab + đóng/mở Profile Sheet cho thấy số lượng DOM node giữ phẳng ở mức `1248` từ Chu kỳ 1 đến Chu kỳ 10 (không tăng tuyến tính), do đó không cần kích hoạt quy trình chụp heap snapshot `memory-leak-debugging`.
