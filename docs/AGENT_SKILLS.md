# AGENT SKILLS — TIÊU CHUẨN CODE CLEAN & TEST THỰC TẾ

## Kỹ Năng 1: Tách Biệt Headless Hook & Presentational Component
- Mỗi component UI giữ gọn sạch, chỉ làm nhiệm vụ render giao diện Framework7 React (`theme="ios"`) và gọi callbacks.
- Toàn bộ state mutation, tính toán dẫn xuất, lọc danh sách đặt trong Custom Hook (`useMealPlan`, `useGrocery`, `useDashboard`, `useWalletSync`) để Phase 2 tái sử dụng gần như 100% cho React Native Expo.

## Kỹ Năng 2: State Versioning & Safe Storage
1. **Storage Schema Versioning:**
   - Mọi state lưu ở `localStorage` dùng key `STORAGE_KEYS.APP_STATE_V1` kèm `schemaVersion: STORAGE_KEYS.SCHEMA_VERSION`.
   - Khi đọc dữ liệu lên, luôn dùng `AppStateSchema.safeParse(raw)`. Nếu `success === false`, ghi log cảnh báo và trả về `DEFAULT_APP_STATE` thay vì để app văng lỗi `TypeError`.

## Kỹ Năng 3: Phòng Thủ Edge Cases & Cô Lập Lỗi
1. **Xử lý Kho Món Rỗng (Empty Pool Guard):**
   - Nếu người dùng ẩn/xóa toàn bộ món ăn của một bữa (ví dụ xóa sạch món bữa sáng) hoặc chọn bộ lọc không có món nào khớp, hàm `generateWeeklyPlan` không được ném lỗi `undefined` mà phải trả về `{ status: ERROR_CODES.EMPTY_FOOD_POOL, missingMealType: 'breakfast' }` để UI hiển thị thẻ `EmptyState` kèm nút **"Khôi phục món ăn mặc định"**, tuyệt đối không dùng vòng lặp `while` vô hạn.
2. **Ngăn Chặn Đệ Quy / Vòng Lặp Vô Hạn:**
   - Khi chọn món ngẫu nhiên không trùng lặp trong 3 ngày liên tiếp (`meal-matcher.ts`), nếu kho món còn ít hơn 3 món, thuật toán phải tự động nới lỏng điều kiện không trùng lặp (fallback sang danh sách đầy đủ của bữa đó) thay vì lặp vô tận.
3. **Kiến Trúc Cô Lập Lỗi (Fault Isolation / Error Boundaries):**
   - Tạo component `src/components/ui/FeatureErrorBoundary.tsx` (React Error Boundary) và bọc riêng từng màn hình tính năng (`MealPlanFeature`, `GroceryFeature`, `DashboardFeature`, `WalletFeature`).
   - Viết test bắt buộc chứng minh: khi 1 component con bên trong `MealPlanFeature` ném lỗi `throw new Error('Crash test')`, thanh điều hướng chính và các tab khác vẫn hiển thị và bấm chuyển tab bình thường.

## Kỹ Năng 4: Checklist Tự Kiểm Tra Trước Khi Hoàn Thành Mỗi Ticket
1. [ ] Đã viết file `*.test.ts(x)` **trước** khi tạo/sửa file code tính năng chưa?
2. [ ] Lệnh `npm run verify` (`tsc --noEmit && vitest run && vite build`) có chạy xanh 100% không?
3. [ ] Đã loại bỏ hoàn toàn Magic Numbers/Strings và đọc mọi cấu hình từ `src/config/constants.ts` & `src/config/env.ts` chưa?
4. [ ] Mỗi tính năng lớn đã được bọc trong `<FeatureErrorBoundary>` để chống sập dây chuyền chưa?
5. [ ] Mọi con số gram nguyên liệu hiển thị cho người dùng đã đi qua `formatFriendlyUnit()` chưa?
