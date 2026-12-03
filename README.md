# MealPilot — Chế độ lái tự động dinh dưỡng hàng ngày

Ứng dụng dinh dưỡng thể hình tự động chuẩn **iOS Apple Health** (Phase 1: React 19 + Framework7 v9 + TypeScript PWA; Phase 2: lõi `src/core/` & `src/store/` Pure TypeScript sẵn sàng đưa thẳng sang React Native Expo).

## Tính năng cốt lõi
- **Tính toán sinh học & 3 cột mốc cân nặng:** Tự tính LBM, BMR (Katch-McArdle), PAL, TDEE, khóa sàn an toàn `1200 kcal/ngày`, chia 3 cột mốc giảm cân và tự động tính lại khẩu phần khi chạm mốc.
- **Thực đơn 7 ngày & Đơn vị đời thường:** Lọc sở thích nấu (`Tất cả`, `Nhanh 10p`, `Món Việt`, `Siêu thị`), ẩn món không thích, đổi buổi 1 chạm / kéo-thả, xúc xắc có hoạt ảnh đổi món, quy đổi `lòng bàn tay`, `chén cơm`, `quả trứng`, `thìa cà phê dầu`.
- **Giỏ đi chợ 3 chế độ:** `Cả tuần`, `Nửa tuần`, `Theo ngày`, tách vùng tích đã mua và nút sửa đơn giá theo `VNĐ/kg`, `VNĐ/lít`, `VNĐ/quả` (auto-format dấu chấm khi gõ).
- **Reverse Trial 7 ngày & Ví điểm:** Tích điểm hàng ngày (`+10đ` lượt đầu, `+3đ` lượt sau, trần `300đ/tháng`), mời bạn bè (`+30đ`), quy đổi `300đ` mở `30 ngày` Pro và đồng bộ Google Sheet 2 chiều.

## Tài liệu kiến trúc UI & Chuyển sang React Native
- Đọc chi tiết tại [docs/UI_ARCHITECTURE_GUIDE.md](docs/UI_ARCHITECTURE_GUIDE.md) và [AGENTS.md](AGENTS.md) trước khi chỉnh sửa giao diện hoặc port sang Expo.

## Chạy & Kiểm thử
```bash
npm install
npm run dev      # Phát triển tại http://localhost:5173
npm run verify   # Chạy tsc --noEmit + vitest run + vite build (PWA)
npm run preview  # Xem bản production PWA tại http://localhost:4173
```

## Đóng gói lên Store (App Store / Google Play)
- **PWA:** Deploy thư mục `dist/` lên Vercel/Cloudflare Pages để người dùng cài đặt trực tiếp ra màn hình chính iOS/Android.
- **Native Store (Nhanh nhất từ bản PWA):** Bọc thư mục `dist/` bằng `@capacitor/core` + `@capacitor/ios` / `@capacitor/android` — toàn bộ giao diện Framework7 iOS đã tối ưu sẵn cho `viewport-fit=cover` và `iosSwipeBack`.
- **React Native Expo (Phase 2):** Tái sử dụng 100% `src/core/`, `src/config/`, `src/types/`, `src/data/`, `src/storage/` và các Headless Hooks trong `src/features/*/use*.ts`.
