# Handoff Phase 2 — MealPilot

## Trạng thái hiện tại
Toàn bộ tài liệu thiết kế Phase 2 (`ADR-0006`, `ADR-0007`, cây quyết định, 2 bản đặc tả `spec.md` và 5 ticket thực thi) đã hoàn tất và được commit vào nhánh `master`, sẵn sàng `git push` để chuyển sang máy mới. Gói tài liệu này không sửa mã nguồn trong `src/`.

Ranh giới Miễn phí và Quyền Pro: chỉ khóa **Quyền Pro** ở 2 nút xoay ngẫu nhiên (**Đổi mới 7 ngày** và **Xúc xắc đổi món**); toàn bộ thiết lập cấu trúc bữa, co giãn theo hồ sơ, CRUD lịch ngày, **Đổi buổi**, CRUD **Kho món** và truy vết Mua sắm đều miễn phí 100%.

## Thứ tự đọc tài liệu
1. `GLOSSARY.md` — từ điển thuật ngữ nghiệp vụ chuẩn của dự án
2. `docs/adr/0006-selective-scaling-and-meal-structure.md` — thực đơn động chi phí `$0`, co giãn có chọn lọc, cấu trúc 2/3/4 bữa
3. `docs/adr/0007-immutable-checkpoint-and-weekly-recalibration.md` — mốc khởi điểm bất biến, ghi cân độc lập và hiệu chỉnh sinh học chu kỳ 7 ngày
4. `.scratch/phase-2-design/design-tree.md` — tóm tắt 13 quyết định thiết kế (`Q1`–`Q13`)
5. `.scratch/adaptive-profile-checkpoint/spec.md` và `issues/01-moc-khoi-diem-va-hieu-chinh-sinh-hoc-tuan.md` — Đợt 1
6. `.scratch/dynamic-meal-plan-and-grocery/spec.md` và `issues/01` đến `04` — Đợt 2, 3, 4a, 4b
7. `.scratch/README.md` — bảng lộ trình thực thi (Frontier) Phase 2

## Checklist đổi PC
Trên PC cũ:
- Chạy `git push origin master` để đẩy các commit mới nhất lên GitHub.
- Tùy chọn: mở ứng dụng xuất **Bản sao lưu** JSON ở tab Tài khoản nếu muốn mang dữ liệu thử nghiệm sang máy mới.

Trên PC mới:
1. Tải mã nguồn về thư mục làm việc bất kỳ: `git clone https://github.com/tuanlee-tech/meal-pilot.git` rồi `cd meal-pilot` (hoặc `git pull origin master` nếu đã clone sẵn).
2. Cài đặt phụ thuộc: `npm install`
3. Kiểm tra toàn bộ hệ thống: `npm run verify` (`tsc --noEmit && vitest run && vite build`) — phải xanh 100%.
4. Chạy máy chủ phát triển: `npm run dev` — kiểm tra giao diện ở khung nhìn di động `390px` (iOS).
5. Đọc file `docs/HANDOFF_PHASE2.md` này và mở phiên chat mới ngay tại thư mục gốc dự án để làm từng ticket theo thứ tự bên dưới.

## Thứ tự thực thi 5 ticket (kèm điều kiện phụ thuộc)
1. **Đợt 1** — `.scratch/adaptive-profile-checkpoint/issues/01-moc-khoi-diem-va-hieu-chinh-sinh-hoc-tuan.md`: Chốt **Mốc khởi điểm** bất biến, tách riêng ghi cân buổi sáng và thêm nút **Hiệu chỉnh sinh học** chu kỳ 7 ngày. **Phụ thuộc:** không có (bắt đầu ngay).
2. **Đợt 2** — `.scratch/dynamic-meal-plan-and-grocery/issues/01-co-gian-chon-loc-va-cau-truc-bua-an.md`: **Co giãn có chọn lọc** và thanh chọn **Cấu trúc bữa ăn** 2/3/4 bữa. **Phụ thuộc:** xong Đợt 1 (`adaptive-profile-checkpoint/01`).
3. **Đợt 3** — `.scratch/dynamic-meal-plan-and-grocery/issues/02-crud-lich-an-ngay-va-doi-buoi-xuyen-ngay.md`: CRUD bữa trên lịch ngày (chọn món, sửa khẩu phần bữa, xóa bữa ăn ngoài) và **Đổi buổi** xuyên ngày. **Phụ thuộc:** xong Đợt 2 (`dynamic-meal-plan-and-grocery/01`).
4. **Đợt 4a** *(có thể làm song song với 4b)* — `.scratch/dynamic-meal-plan-and-grocery/issues/03-quan-ly-kho-mon-toan-dien-tu-thuc-don.md`: Quản lý **Kho món** toàn diện ngay từ tab Thực đơn (gồm ghi đè/khôi phục 24 món mặc định) và đồng bộ ngược vào tuần. **Phụ thuộc:** xong Đợt 3 (`dynamic-meal-plan-and-grocery/02`).
5. **Đợt 4b** *(có thể làm song song với 4a)* — `.scratch/dynamic-meal-plan-and-grocery/issues/04-truy-vet-cheo-mua-sam-va-khoi-luong-da-mua.md`: Truy vết chéo Thực đơn - Mua sắm và ghi nhận khối lượng thực tế đã mua (**Mua thiếu một phần**). **Phụ thuộc:** xong Đợt 3 (`dynamic-meal-plan-and-grocery/02`).

## Prompt mẫu cho phiên chat đầu tiên trên PC mới
```text
Tôi tiếp tục dự án MealPilot trên nhánh master. Hãy đọc AGENTS.md, GLOSSARY.md, docs/HANDOFF_PHASE2.md, .scratch/adaptive-profile-checkpoint/spec.md và triển khai ticket đầu tiên:
.scratch/adaptive-profile-checkpoint/issues/01-moc-khoi-diem-va-hieu-chinh-sinh-hoc-tuan.md
Yêu cầu: TDD red-green, giữ lớp lõi thuần không phụ thuộc DOM/Framework7, tương thích ngược dữ liệu cũ và chạy npm run verify xanh 100%.
```

## Các bẫy kỹ thuật cần nhớ
- **Tách bạch ghi cân**: Các action thêm/xóa **Chỉ số cơ thể** trong store chỉ cập nhật mảng `metrics`, tuyệt đối **không chạm** vào `profile`, `baselineCheckpoint`, `metabolicAdjustment` hay `days`.
- **Tương thích ngược Zod**: Luôn đặt `.optional().default(...)` **trước** `.transform(...)` trong schema Zod và không tăng `SCHEMA_VERSION` để tải an toàn dữ liệu cũ lẫn **Bản sao lưu** JSON.
- **Giữ lớp lõi độc lập nền tảng**: Các thư mục `src/core/`, `src/types/`, `src/config/`, `src/store/` và `src/features/*/use*.ts` không được import DOM hay Framework7 (`ADR-0002`) để sẵn sàng tái sử dụng cho React Native (Expo).
- **Ranh giới Miễn phí và Quyền Pro**: Toàn bộ cấu trúc bữa, co giãn định lượng, CRUD lịch ngày, **Đổi buổi**, CRUD **Kho món** và truy vết Mua sắm đều miễn phí; chỉ giữ khóa **Quyền Pro** cho 2 thao tác xoay ngẫu nhiên (**Đổi mới 7 ngày**, **Xúc xắc đổi món**).
- **Quy chuẩn giao diện Framework7 iOS**: Giữ khoảng đệm đáy `.views.tabs .page-content` là `calc(92px + var(--f7-safe-area-bottom, 0px))`; luôn kiểm tra tên icon tồn tại trong `node_modules/framework7-icons/react/esm/` trước khi dùng; bật `mediaList` trên `<List>` khi `<ListItem>` có `subtitle`; đảm bảo bộ chọn 7 ngày (`.fm-day-picker-bar` + `.fm-day-grid` `repeat(4, minmax(0, 1fr))`) hiển thị gọn trong `390px` không tràn ngang.
- **Kiểm tra PWA sau khi build**: Mở trên cổng preview mới để tránh cache Service Worker cũ và kiểm tra trực tiếp ảnh chụp màn hình qua `read_file` trước khi báo hoàn tất.
