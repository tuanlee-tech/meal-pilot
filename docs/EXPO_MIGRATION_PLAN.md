# Kế Hoạch Nâng Cấp Chi Tiết Sang Expo (React Native & Monorepo)

> **Mục tiêu**: Đưa ứng dụng MealPilot lên iOS App Store và Google Play Store bằng Expo SDK 52+, tái sử dụng **100% logic cốt lõi TypeScript (`src/core/`)** và chia sẻ chung Backend Cloudflare Workers.

---

## 1. Kiến Trúc Monorepo Cấu Trúc Dự Án

Sử dụng `pnpm workspaces` hoặc `turborepo` để tổ chức mã nguồn:

```text
meal-pilot/
├── packages/
│   └── shared/                 # 100% Mã nguồn tái sử dụng
│       ├── src/core/           # calculator.ts, meal-matcher.ts, quota-engine.ts, unit-converter.ts
│       ├── src/types/          # Domain interfaces & Zod schemas
│       ├── src/config/         # Constants, nutrient ratios, app settings
│       └── src/store/          # Zustand store logic (trung lập với storage driver)
├── apps/
│   ├── pwa/                    # Framework7 v9 + React 19 (Web PWA hiện tại)
│   └── mobile/                 # Expo React Native App (iOS & Android)
│       ├── app/                # Expo Router (File-based routing)
│       ├── components/         # React Native Native UI components
│       └── adapters/           # MMKV Storage Adapter, Native Notification Adapter
└── workers/                    # Cloudflare Workers API & D1 Backend
```

---

## 2. Kiểm Thuật Tái Sử Dụng Mã Nguồn (Codebase Reuse Audit)

| Thành Phần | Trạng Thái Tái Sử Dụng | Giải Pháp Chuyển Đổi Nền Tảng (PWA vs Native) |
| :--- | :--- | :--- |
| `src/core/*` | **100% Tái sử dụng** | Không phụ thuộc DOM, giữ nguyên 21/21 Unit Tests. |
| **State Management** | **100% Tái sử dụng** | Zustand 5 giữ nguyên. Thay driver Storage (`IndexedDB` -> `react-native-mmkv`). |
| **Storage Layer** | Chuyển đổi Adapter | PWA dùng `Dexie.js / IndexedDB`. Mobile dùng `react-native-mmkv` (tốc độ cao) & `expo-secure-store` (lưu token). |
| **Clipboard & Share** | Chuyển đổi API | PWA dùng `navigator.clipboard`. Mobile dùng `expo-clipboard` & `Share.share` native. |
| **Video Hướng Dẫn** | Chuyển đổi Component| PWA dùng `<iframe>`. Mobile dùng `react-native-youtube-iframe` hoặc `expo-video`. |

---

## 3. Danh Mục Thư Viện Kỹ Thuật Cho Expo

| Hạng Mục | Thư Viện Được Chọn | Lý Do Kỹ Thuật |
| :--- | :--- | :--- |
| **Framework & Routing** | `expo-router` | Routing dựa trên file system tương đương Next.js/Framework7 Router, hỗ trợ Native Tabs. |
| **Storage Engine** | `react-native-mmkv` | Lưu trữ Synchronous Key-Value cực nhanh trên C++, nhanh hơn Async storage 30x. |
| **Secure Token Storage**| `expo-secure-store` | Lưu trữ JWT / Auth tokens an toàn trong iOS Keychain & Android Keystore. |
| **UI Components** | React Native Native Components | Sử dụng `<View>`, `<Text>`, `<Pressable>` tối ưu hiệu năng native 60/120fps. |
| **Icon System** | `lucide-react-native` / `react-native-svg` | Tương thích icon vector mượt mà trên cả iOS và Android. |
| **Notifications** | `expo-notifications` | Lập lịch thông báo nhắc nhở ăn uống local hoàn toàn offline, không tốn quota server. |
| **File System / Export** | `expo-file-system` & `expo-sharing` | Cho phép xuất file JSON backup thực đơn ra bộ nhớ máy hoặc chia sẻ qua ứng dụng khác. |

---

## 4. Ánh Xạ UI Framework7 v9 Sang Expo Native

Để giữ trải nghiệm chuẩn iOS HIG như bản PWA hiện tại:

| Framework7 iOS Element | Expo React Native Native Equivalent | Cấu Hình / Styling |
| :--- | :--- | :--- |
| `<Page>` | `<SafeAreaView>` + `<View flex={1}>` | Xử lý notch và home indicator với `react-native-safe-area-context`. |
| `<Navbar>` | `Stack.Screen` Header / Custom TopBar | Dùng cấu hình header của `expo-router` hoặc BlurView native (`expo-blur`). |
| `<Toolbar tabbar labels>` | `Tabs` layout của `expo-router` | Chuyển tab native mượt mà với icon và label. |
| `<List mediaList>` | `<FlatList>` / `<FlashList>` | Tối ưu hóa render danh sách món ăn dài với `@shopify/flash-list`. |
| `<BlockTitle>` | `<Text className="text-xs uppercase text-gray-500 FW-semibold">` | Ánh xạ chính xác typography token từ `src/styles/app-ios.css`. |

---

## 5. Chuẩn Bị Cho Quy Định App Store (Apple & Google Guidelines)

1. **Apple Guideline 3.1.1 (In-App Purchase)**:
   - Ứng dụng MealPilot hoàn toàn miễn phí, không chứa liên kết thanh toán ngoài hoặc dịch vụ trả phí không qua IAP.
2. **Apple Guideline 5.1.1(v) (Account Deletion)**:
   - Cung cấp nút "Xóa tài khoản" trực tiếp trong app settings, gọi API `DELETE /api/auth/account` xóa toàn bộ D1 sync data của user.
3. **Quyền Riêng Tư (Privacy Manifest & Permissions)**:
   - Chỉ xin quyền Thông báo (`expo-notifications`) khi user bật nhắc nhở bữa ăn. Không thu thập vị trí hay IDFA.
4. **Offline Capability (Apple Guideline 2.1 - App Completeness)**:
   - App phải hoạt động bình thường kể cả khi bật chế độ máy bay (Airplane Mode) nhờ kiến trúc Local-First.

---

## 6. Lộ Trình Chuyển Đổi 4 Giai Đoạn (E1 - E4)

```mermaid
flowchart LR
    E1[E1: Tách Monorepo packages/shared] --> E2[E2: Viết Storage Adapter & Unit Tests]
    E2 --> E3[E3: Dung Dựng UI Expo Router]
    E3 --> E4[E4: Build EAS & Release App Store]
```

- **Giai đoạn E1: Tách Monorepo (`packages/shared`)**
  - Di chuyển `src/core`, `src/types`, `src/config`, `src/store` vào `packages/shared`.
  - Đảm bảo 21/21 Unit tests tiếp tục pass trong thư mục shared mới.
- **Giai đoạn E2: Xây Dựng Storage Adapter**
  - Viết `MMKVStorageAdapter` triển khai giao diện lưu trữ chung.
  - Cấu hình Zustand `persist` middleware hoạt động mượt mà trên cả Web (`IndexedDB`) và Native (`MMKV`).
- **Giai đoạn E3: Dựng Giao Diện Native Cho Expo App**
  - Cấu hình `expo-router` với cấu trúc tab: Nhật Ký, Thư Viện Món, Thống Kê, Cài Đặt.
  - Xây dựng component chi tiết món ăn, Modal Youtube Player Native.
- **Giai đoạn E4: Kiểm Thử Native & Release EAS Build**
  - Kiểm thử ứng dụng trên iOS Simulator và Android Emulator.
  - Cấu hình `eas.json` để build file `.ipa` và `.apk/.aab`.
  - Submit ứng dụng lên Apple App Store và Google Play Store.
