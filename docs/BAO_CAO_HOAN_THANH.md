# BÁO CÁO HOÀN THÀNH DỰ ÁN — FITMACRO PRO (FRAMEWORK7 iOS EDITION)

> **Kiến trúc:** Decision-Free Nutrition OS • Pure TypeScript Core (sẵn sàng migrate 100% sang React Native Expo ở Phase 2) • React 19 + **Framework7 v9 (`framework7-react`) + `framework7-icons`** chuẩn iOS Cupertino / Apple Health + Zustand + Zod + PWA.

---

## 1. Tổng Quan Những Gì Đã Xây Dựng

### A. Lõi Nghiệp Vụ Pure TypeScript (`src/core/` — Sẵn sàng Expo Phase 2)
Toàn bộ logic trong `src/core/` **không phụ thuộc React, Framework7, DOM hay Web APIs**:
1. **[calculator.ts](file:///g:/fitmacro/src/core/calculator.ts)**: Tính LBM, BMR (Katch-McArdle), PAL, TDEE, Macro (`2.4g/kg LBM` Protein, sàn `40g` Fat, khóa sàn `1200 kcal`), chia 3 cột mốc cân nặng và tự động tính lại khẩu phần khi chạm mốc mới.
2. **[unit-converter.ts](file:///g:/fitmacro/src/core/unit-converter.ts)**: Co giãn định lượng theo Calo mục tiêu và quy đổi sang đơn vị thân thuộc (`lòng bàn tay`, `chén lưng cơm` / `chén cơm`, `quả trứng nguyên lòng đỏ`, `thìa cà phê dầu`).
3. **[meal-matcher.ts](file:///g:/fitmacro/src/core/meal-matcher.ts)**: Sinh thực đơn 7 ngày từ [food-database.json](file:///g:/fitmacro/src/data/food-database.json), lọc sở thích chế biến & món ẩn, Empty Pool Guard (`EMPTY_FOOD_POOL`), Anti-Infinite-Loop Guard khi kho `< 3` món, đổi buổi bất biến, xúc xắc đổi món lẻ, và tổng hợp giỏ đi chợ theo 3 chế độ (`weekly_1`, `split_2`, `custom_days`) + sửa đơn giá.
4. **[quota-engine.ts](file:///g:/fitmacro/src/core/quota-engine.ts)**: Reverse Trial 7 ngày, Early Bird, điểm danh/xem QC (`+10đ` lượt đầu, `+3đ` lượt sau, trần `300đ/tháng`), mời bạn bè (`+30đ`), và đổi `300đ` mở khóa `30 ngày` Pro.

### B. Giao Diện Chuẩn App Store iOS Với Framework7 v9 React
- **[App.tsx](file:///g:/fitmacro/src/App.tsx)** & **[app-ios.css](file:///g:/fitmacro/src/styles/app-ios.css)**: Hệ thống màu Apple Health (Dark `#000000` / `#1c1c1e`, Light `#f2f2f7` / `#ffffff`, xanh `#30d158`), thanh Tabbar đáy kính mờ 4 tab, khung mô phỏng iPhone thanh lịch trên Desktop (tràn viền trên Mobile), ẩn thanh cuộn thô nhưng giữ cuộn quán tính mượt mà, và **4 `<FeatureErrorBoundary>`** cô lập lỗi từng tab.
- **Điều hướng nhiều trang & Vuốt cạnh quay lại (`iosSwipeBack`):** [routes.ts](file:///g:/fitmacro/src/routes.ts) kết nối 3 trang con:
  - [MealDetailPage.tsx](file:///g:/fitmacro/src/features/meal-plan/MealDetailPage.tsx): Biểu đồ tròn Macro (`<PieChart>`), định lượng đơn vị thân thuộc, hướng dẫn chế biến, nút thao tác nhanh.
  - [MetricsHistoryPage.tsx](file:///g:/fitmacro/src/features/dashboard/MetricsHistoryPage.tsx): Biểu đồ đường `<AreaChart>`, lịch sử cân nặng hỗ trợ vuốt trái xóa (`Swipeout`), xuất CSV.
  - [SheetSyncPage.tsx](file:///g:/fitmacro/src/features/wallet/SheetSyncPage.tsx): Kết nối Google Apps Script (`/exec`) và copy `Code.gs`.
- **4 Màn hình chính & Ngăn kéo trượt `push` (`<Sheet push swipeToClose backdrop>`):**
  - **Hôm nay** ([DashboardPage.tsx](file:///g:/fitmacro/src/features/dashboard/DashboardPage.tsx), [ProfileSheetModal.tsx](file:///g:/fitmacro/src/features/dashboard/ProfileSheetModal.tsx), [MetricSheetModal.tsx](file:///g:/fitmacro/src/features/dashboard/MetricSheetModal.tsx)): Large Title Navbar, vòng `<Gauge>` năng lượng, 3 `<Progressbar>` Macro, 3 cột mốc cân nặng, Inset Grouped List chỉ số sinh học.
  - **Thực đơn 7 ngày** ([MealPlanPage.tsx](file:///g:/fitmacro/src/features/meal-plan/MealPlanPage.tsx)): `Segmented` lọc sở thích, dải chip ngày `T2..CN`, hỗ trợ đồng thời **Swipeout vuốt trái**, **Sortable kéo-thả đổi vị trí**, nút bấm nhanh **Đổi buổi** mở `<Actions>` kính mờ, **Xúc xắc**, và thẻ `EmptyState` khôi phục kho món mặc định.
  - **Đi chợ** ([GroceryPage.tsx](file:///g:/fitmacro/src/features/grocery/GroceryPage.tsx), [PriceSheetModal.tsx](file:///g:/fitmacro/src/features/grocery/PriceSheetModal.tsx), [AddGrocerySheetModal.tsx](file:///g:/fitmacro/src/features/grocery/AddGrocerySheetModal.tsx)): 3 chế độ đi chợ, tổng dự toán kiểu Apple Wallet, danh sách `checkbox` tròn chuẩn iOS kèm đơn vị đời thường và sửa đơn giá.
  - **Tài khoản** ([WalletPage.tsx](file:///g:/fitmacro/src/features/wallet/WalletPage.tsx)): Thẻ Apple Wallet Pass, tích điểm, công tắc gạt `<Toggle>` iOS cho Dark Mode & Early Bird, và đồng bộ Google Sheet.

---

## 2. Kết Quả Kiểm Chứng Thực Tế

1. **`npm run verify` (`tsc --noEmit && vitest run && vite build`)**:
   - TypeScript strict check: **0 lỗi**.
   - Kiểm thử tự động (**7 files, 21/21 tests PASS 100%**).
   - Production PWA Build (`vite build`): Đóng gói thành công `dist/manifest.webmanifest`, `dist/sw.js`, `dist/registerSW.js`, font `Framework7Icons-Regular.*`.
2. **Kiểm tra trực quan trên trình duyệt (390×844 iPhone viewport)**:
   - **0 console errors / 0 runtime errors**.
   - Đã mở xem trực tiếp ảnh chụp màn hình của toàn bộ các tab, Sheet `push`, trang con chi tiết và Dark/Light mode để xác nhận tính thẩm mỹ chuẩn App Store.

---

## 3. Hướng Dẫn Chạy Nhanh Trên Máy

```bash
cd g:\fitmacro
npm run dev      # Chạy bản phát triển tại http://localhost:5173
npm run verify   # Chạy đầy đủ kiểm tra kiểu + 21 unit/integration tests + build PWA
```
