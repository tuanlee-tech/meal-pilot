# MealPilot — Hướng Dẫn Kiến Trúc UI & Lộ Trình Chuyển Sang React Native

Tài liệu này là chuẩn mực bắt buộc cho mọi lập trình viên và AI Agent tiếp quản dự án **MealPilot** ("chế độ lái tự động" cho dinh dưỡng hàng ngày) trên bất kỳ máy nào.

---

## 1. Kiến Trúc Tách Lớp Để Chuyển Thẳng Sang React Native (Expo)

Nguyên tắc cốt lõi của MealPilot là **UI chỉ là lớp vỏ mỏng (thin presentation shell)**; toàn bộ não tính toán, trạng thái và lưu trữ phải **100% độc lập với DOM, CSS và Framework7**.

### Bản đồ thư mục & mức độ tái sử dụng sang React Native

| Thư mục / Tệp | Vai trò | Tương thích React Native (Phase 2) |
| :--- | :--- | :--- |
| `src/core/` (`calculator.ts`, `meal-matcher.ts`, `unit-converter.ts`, `quota-engine.ts`) | Thuật toán thuần TypeScript: BMR/LBM/BMI/Deurenberg BF%/TDEE, sinh thực đơn 7 ngày, quy đổi đơn vị đời thường, ví điểm & quota. | **Copy nguyên 100%** (0 phụ thuộc DOM/Web API). |
| `src/types/domain.ts` | Toàn bộ type domain dùng chung (`BodyProfileInput`, `NutritionPlanResult`, `GroceryItem`, ...). | **Copy nguyên 100%**. |
| `src/config/` (`constants.ts`, `env.ts`) | Single Source of Truth cho mọi hằng số nghiệp vụ & ngưỡng an toàn. | **Copy nguyên 100%**. |
| `src/data/food-database.json` | Cơ sở dữ liệu món ăn & nguyên liệu. | **Copy nguyên 100%**. |
| `src/storage/app-storage.ts` | Schema Zod (`AppStateSchema`) + `StorageAdapter` (`getItem`, `setItem`). | **Tái sử dụng 95%**: chỉ thay `browserStorageAdapter` (`localStorage`) bằng adapter `AsyncStorage` / `react-native-mmkv`. |
| `src/store/useAppStore.ts` | Zustand store trung tâm quản lý state & actions toàn app. | **Copy nguyên 95%+** (chỉ tách phần gọi Web CSV download / browser clipboard nếu đưa ra adapter). |
| `src/features/*/use*.ts` (`useDashboard`, `useMealPlan`, `useGrocery`, `useWalletSync`) | **Headless Feature Hooks** — tính derived state, lọc, sắp xếp, hành động UI. | **Tái sử dụng 90%+** (trừ helper Web `Blob` CSV trong `useDashboard`). |
| `src/components/ui/`, `src/components/layout/`, `src/features/*/*.tsx` | Lớp UI Web hiện tại (Framework7 React `theme="ios"` + `motion/react`). | **Thay bằng React Native primitives** (Expo Router, Reanimated/Moti, `@gorhom/bottom-sheet`, `react-native-svg`). |
| `src/styles/` | Design tokens & CSS modules cho bản Web PWA. | Quy đổi trực tiếp sang `theme/tokens.ts` trong React Native. |

### Luật vàng để giữ khả năng port sang React Native
1. **Không bao giờ** import `framework7`, `framework7-react`, `motion/react`, `window`, `document`, hoặc CSS vào `src/core/`, `src/types/`, `src/config/`, `src/store/`.
2. **Không viết logic tính toán (TDEE, giá tiền, lọc món, macro) bên trong JSX** của `*.tsx`. Mọi logic dẫn xuất phải nằm trong `src/core/` hoặc headless hook `use*.ts`.
3. **Mọi biểu đồ / SVG phức tạp** (như `WeightTrendChart.tsx`) dùng tọa độ thuần toán học (`viewBox`, path string) để sang React Native chỉ cần đổi `<svg>`/`<path>` thành `<Svg>`/`<Path>` của `react-native-svg`.
4. **Hành động đặc thù nền tảng** (export CSV, copy clipboard, mở toast) luôn đi qua Store action hoặc helper riêng, không nhúng trực tiếp vào thuật toán core.

### Bảng ánh xạ Component Web -> React Native (Expo)

| Web Component hiện tại | Thư viện / Pattern tương ứng ở React Native (Expo) |
| :--- | :--- |
| `BottomDock` (`src/components/layout/BottomDock.tsx`) | Expo Router `<Tabs>` với floating pill bar (`expo-blur` + `react-native-reanimated`) |
| `SegmentedTabs` (`motion layoutId`) | Custom sliding tab pill dùng `Animated.View` / `moti` |
| `FloatingToast` (`src/components/ui/FloatingToast.tsx`) | Animated bottom toast pill phía trên TabBar (`zIndex` cao hơn dock) |
| `DiceRollButton` (`src/components/ui/DiceRollButton.tsx`) | `MotiView` xoay 360° + `expo-haptics` (`ImpactFeedbackStyle.Light`) |
| `ProfileSheetModal`, `MetricSheetModal`, `PriceSheetModal`, `AddGrocerySheetModal` | `@gorhom/bottom-sheet` |
| `MealThumbnail` + `MealImageModal` (`imageUrl?: string`) | `expo-image` (`contentFit="cover"`) + `@gorhom/bottom-sheet` hoặc `Modal` phóng to |
| `WeightTrendChart` (`src/features/dashboard/WeightTrendChart.tsx`) | `react-native-svg` (giữ nguyên toàn bộ hàm tính tọa độ) |
| `FeatureErrorBoundary` | React Error Boundary giữ nguyên logic fallback |

---

## 2. Quy Chuẩn Thiết Kế UI/UX Hiện Tại (MealPilot Editorial iOS)

1. **Typography & Thứ bậc thị giác**:
   - Font chữ: `Be Vietnam Pro` cho chữ tiếng Việt (`--f7-font-family`) và `Space Grotesk` kèm `font-variant-numeric: tabular-nums` (`--fm-font-num`, class `.tabular-nums`) cho số calo, cân nặng, giá tiền.
   - Thang độ đậm chuẩn: `400` (caption/note), `500` (body phụ), `600` (label/title item), `700` (heading/con số nhấn mạnh). **Không dùng `font-weight: 800`** tràn lan.
2. **Sạch ký tự nhiễu & Emoji**:
   - **Cấm** dùng emoji (`⚠️`, `🔥`, `✅`) hoặc symbol text rời (`•`, `·`, `→`, `↗`, `✓`) trong văn bản/nút bấm UI.
   - Luôn dùng bộ icon SVG nét `1.75px–1.9px` đồng bộ trong `src/components/ui/ModernIcons.tsx` (hoặc export qua barrel `src/components/ui/index.ts`).
3. **Hệ thống nút & Header đồng nhất**:
   - Trang chính (4 tab) dùng `<Page noNavbar>` + `<header className="fm-topbar">` (eyebrow + `.fm-page-heading` + `.fm-top-actions`).
   - Trang con (`MealDetailPage`, `MetricsHistoryPage`, `SheetSyncPage`) tải lười qua `createLazySubpage` (`<Page noNavbar>`) kết hợp `SubpageHeader` (`<header className="fm-subpage-bar">` với `.fm-back-btn` + `.fm-subpage-title`).
   - Bộ nút hành động: `.fm-btn-primary`, `.fm-btn-soft`, `.fm-btn-danger-soft`, `.fm-cta-pill`, `.fm-secondary-btn`, `.fm-icon-btn`.
4. **Đơn vị & Tiền tệ thân thiện đời thường**:
   - Không bao giờ bắt người dùng nhập đơn giá theo `1g` hoặc `1ml`.
   - `PriceSheetModal` luôn hiển thị/chỉnh theo **thị trường (`VNĐ/kg`, `VNĐ/lít`, `VNĐ/quả`)**, kèm nút tăng/giảm nhanh (`-10.000đ`, `+10.000đ`, `+50.000đ`) và tự chia/nhân `1000` khi lưu về `src/core/`.
   - Ô nhập tiền dùng `type="text" inputMode="numeric"` để bật bàn phím số trên điện thoại và **auto-format dấu chấm hàng nghìn (`275.000`) ngay khi gõ**.
5. **Tách rõ vùng chạm trên danh sách Đi chợ**:
   - Bên trái `.fm-grocery-check-zone` chỉ để tích đã mua; bên phải `.fm-price-edit-btn` đóng khung riêng để mở sheet sửa đơn giá.
6. **Toast thông báo (`FloatingToast`)**:
   - Hiển thị căn giữa **ngay phía trên `.fm-dock`** (`.fm-toast-layer`), nền tương phản ngược với theme (`#111315` ở Light mode, `#f4f6f8` ở Dark mode) để không bao giờ che tiêu đề trang.
7. **Ngôn ngữ hướng người dùng cuối (Không phơi bày cơ chế hệ thống)**:
   - **Cấm** giải thích cơ chế kỹ thuật, lưu trữ, tên biến môi trường, tên dịch vụ nền hoặc định dạng tệp cho người dùng cuối (ví dụ cấm: `"Dữ liệu tách biệt theo tài khoản (Google)"`, `"tách hồ sơ"`, `"lưu cục bộ"`, `"VITE_SUPABASE_URL"`, `"Supabase Storage"`, `"IndexedDB"`, `"iOS PWA"`, `"JSON"`, `"WebP"`, `"cắt vuông 1:1 và nén nhẹ"`). **Nên dùng**: mô tả lợi ích trực tiếp cho người dùng (ví dụ: `"Đăng nhập để đồng bộ trên nhiều thiết bị"`, `"Sẽ tự đồng bộ khi có mạng"`, `"Đang dùng ảnh của bạn"`), hoặc bỏ qua nếu đã tự rõ nghĩa.
   - **Cấm** lặp lại thông tin đã hiển thị ở thẻ/vùng liền kề (ví dụ không lặp `"Hiện có 49 điểm tích lũy"` dưới thẻ ví đã hiện `49`).
   - **Nhãn gói dịch vụ**: Chỉ hiển thị tên ngắn (`Early Bird`, `Pro`, `Dùng thử`, `Cơ bản`) trên thẻ tóm tắt và dẫn tới `/plans/` để xem chi tiết.

---

## 3. Tổ Chức CSS Modular (`src/styles/`)

`src/styles/app-ios.css` chỉ đóng vai trò file barrel `@import` theo thứ tự:
1. `tokens.css`: Biến màu Light/Dark (`--fm-*`, `--f7-*`) và font.
2. `base.css`: Reset, `.tabular-nums`, rule chống F7 ép rộng button, ẩn scrollbar, và padding đáy `.views.tabs .page-content`.
3. `shell.css`: Khung mô phỏng điện thoại `408px` trên Desktop + `.fm-dock`.
4. `components.css`: Topbar, Subpage bar, `.fm-cta-pill`, `.fm-btn-*`, `SegmentedTabs`, `FloatingToast`, compact `Toggle`.
5. `features/*.css`: Style riêng từng domain (`dashboard.css`, `meal-plan.css`, `grocery.css`, `wallet.css`, `sheets.css`).

---

## 4. Các Cạm Bẫy Framework7 v9 Đã Khắc Phục (Không Tái Phạm)

- **Nút bị kéo giãn `100%` làm ép chữ thành 1 cột**: Framework7 ép `width: 100%` lên `<button>` trong một số ngữ cảnh; luôn giữ `button:not(.button) { width: auto; }` trong `base.css` và `flex: 0 0 auto` cho pill button.
- **Thanh điều hướng `.fm-dock` bị `.views` che khuất**: Framework7 đặt `z-index: 5000` cho `.views`/`.view`. Luôn đặt `<BottomDock />` **bên ngoài `</Views>`**, gán `z-index: 5500` (trên `.views` `5000`, dưới `.sheet-backdrop` `11000`), và giữ `transform: translateZ(0)` trên `#root` (desktop).
- **Khoảng đệm đáy Tabbar**: Luôn giữ `.views.tabs .page-content { padding-bottom: calc(92px + var(--f7-safe-area-bottom, 0px)) !important; }`.
- **Lỗi đóng `<Sheet>`**: Không bật `swipeToClose` hoặc `push` trên `<Sheet>`; luôn dùng `backdrop closeByBackdropClick` kèm gọi `f7?.sheet?.close('.fm-...')` trong handler đóng.
- **Núm gạt `<Toggle>` bị bè ngang**: Framework7 v9 iOS gán cứng `width: 38px` cho `.ios .toggle-icon`. Luôn giữ override trong `components.css` để núm gạt tròn chuẩn `24×24px` trong track `46×28px`.
- **Zod schema**: Mọi field mới có default trong `AppStateSchema` phải đặt `.optional().default(...)` trước `.transform(...)`.

---

## 5. Quy Trình Kiểm Chứng Bắt Buộc Cho Agent Mới

1. Chạy `npm run verify` (`tsc --noEmit && vitest run && vite build && node scripts/check-bundle-budget.mjs`) — phải thoát mã `0` với **0 lỗi TypeScript**, **toàn bộ test PASS** và **đạt ngưỡng ngân sách bundle**.
2. Kiểm tra trực quan trên trình duyệt ở cả **Mobile (`390×844`)** và **Desktop (`1280×820`)** (Light + Dark mode), mở xem ảnh chụp thực tế trước khi báo cáo hoàn thành.
3. Mọi hiệu ứng xuất hiện của widget dùng chung preset tại `src/config/motion.ts` (`MOTION_EASE`, `widgetContainerVariants`, `widgetItemVariants`, `PROGRESS_SPRING_TRANSITION`, `drawerRevealVariants`, `WIDGET_TAP`), kết hợp `IsolatedTabPage` (`initial="hidden" animate="visible"`) để chỉ chạy stagger một lần khi tab mở lần đầu mà không chạy lại khi đổi tab.
