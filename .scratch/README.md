# Danh Mục Spec & Ticket MealPilot

Quy ước quản lý issue cục bộ xem tại [docs/agents/issue-tracker.md](../docs/agents/issue-tracker.md).
Các quyết định thiết kế đã chốt của các đợt lưu tại [phase-2-design/design-tree.md](phase-2-design/design-tree.md) và [phase-4-design/design-tree.md](phase-4-design/design-tree.md).

> **Nguyên tắc thực thi**: Mỗi ticket triển khai trong **1 phiên chat mới sạch bối cảnh** bằng skill `/implement`, chọn model theo cột `Model` (tra tên model tại [docs/agents/model-routing.md](../docs/agents/model-routing.md)).

## Phase 8 (Đang thực hiện)

Đợt tối ưu hiệu năng di động thế hệ 2 theo chuẩn **Modern Web Guidance**: mở khóa Cold-Start tức thì từ dữ liệu cục bộ (fast-path cho **Chế độ Khách** và hydrate nền cho **Tài khoản người dùng**), tách tải lười 3 tab ẩn, tự phục vụ phông chữ `.woff2` subset kèm `font-size-adjust`, khôi phục `bfcache`, hạ gói Motion xuống `domAnimation`, bổ sung biến thể ảnh thu nhỏ cho **Kho nguyên liệu**, mở rộng `content-visibility: auto` + lọc `useDeferredValue` cho danh sách dài và gộp nhịp lưu trữ IndexedDB ở độ ưu tiên nền.

### Đặc tả Phase 8 (Specs)

- [Tối ưu hiệu năng di động đợt 2 (Cold-Start, INP, Danh sách lớn & bfcache)](mobile-performance-v2/spec.md)

### Thứ tự thực hiện đề xuất (Frontier) — Phase 8

| Đợt | Ticket | Blocked by | Trạng thái | Model |
| --- | --- | --- | --- | --- |
| 1a *(song song được với 1b, 1c)* | [mobile-performance-v2/01 — Khởi động nhanh từ dữ liệu cục bộ theo phân vùng phiên & gộp nhịp lưu trữ nền](mobile-performance-v2/issues/01-khoi-dong-nhanh-cuc-bo-va-gop-nhip-luu-tru-nen.md) | None | `ready-for-agent` | Mạnh |
| 1b *(song song được với 1a, 1c)* | [mobile-performance-v2/02 — Tách tải lười 3 tab ẩn, chuyển viên thuốc trượt sang CSS compositor & hạ Motion xuống domAnimation](mobile-performance-v2/issues/02-tai-luoi-ba-tab-an-va-thu-gon-motion-dom-animation.md) | None | `ready-for-agent` | Mạnh |
| 1c *(song song được với 1a, 1b)* | [mobile-performance-v2/04 — Cô lập hiển thị danh sách dài, lọc trễ nhịp bàn phím ảo & giảm tải GPU / độ trễ chạm di động](mobile-performance-v2/issues/04-co-lap-danh-sach-dai-loc-tre-nhip-va-giam-tai-gpu-di-dong.md) | None | `ready-for-agent` | Vừa |
| 2 | [mobile-performance-v2/03 — Tự phục vụ phông .woff2 subset chống nhảy chữ, nhúng khung màn chờ, bảo toàn bfcache & tối ưu ảnh Kho nguyên liệu / precache PWA](mobile-performance-v2/issues/03-tu-host-font-woff2-bfcache-anh-nguyen-lieu-va-precache.md) | `mobile-performance-v2/02` | `ready-for-agent` | Mạnh |

## Sửa lỗi Đăng ký bằng Email (Hotfix)

Khắc phục triệt để luồng đăng ký bằng Email (redirect URL, phát hiện email trùng, bắt lỗi mạng/callback URL hết hạn, biểu mẫu tự điền/Enter và gửi lại email xác nhận).

### Thứ tự thực hiện đề xuất (Frontier) — Email Signup Fix

| Đợt | Ticket | Blocked by | Trạng thái | Model |
| --- | --- | --- | --- | --- |
| 1 | [email-signup-fix/01 — Sửa luồng đăng ký bằng Email, phát hiện email trùng và xử lý lỗi liên kết xác nhận](email-signup-fix/issues/01-sua-luong-dang-ky-email-va-xu-ly-callback.md) | None | `resolved` | Mạnh |
| 2 | [email-signup-fix/02 — Gửi lại email xác nhận đăng ký và điều hướng sau xác nhận](email-signup-fix/issues/02-gui-lai-email-xac-nhan-dang-ky.md) | `email-signup-fix/01` | `resolved` | Vừa |
| 3 | [email-signup-fix/03 — Thông báo trùng email đã dùng với Google và luồng Quên mật khẩu](email-signup-fix/issues/03-thong-bao-email-trung-google-va-quen-mat-khau.md) | `email-signup-fix/02` | `resolved` | Mạnh |
| 4 | [email-signup-fix/04 — Đặt mật khẩu cho tài khoản Google và Đổi mật khẩu trong tab Tài khoản](email-signup-fix/issues/04-dat-va-doi-mat-khau-trong-tab-tai-khoan.md) | `email-signup-fix/03` | `resolved` | Vừa |

## Phase 7 (Đã hoàn thành)

Thêm **Tour làm quen** 4 bước giới thiệu nhanh 4 tab chính sau khi hoàn tất **Luồng khởi tạo ban đầu**, kèm mục *"Xem lại hướng dẫn"* ở tab Tài khoản.

### Đặc tả Phase 7 (Specs)

- [Tour làm quen 4 bước (Welcome Tour)](welcome-tour/spec.md)

### Thứ tự thực hiện đề xuất (Frontier) — Phase 7

| Đợt | Ticket | Blocked by | Trạng thái | Model |
| --- | --- | --- | --- | --- |
| 1 | [welcome-tour/01 — Tour làm quen 4 bước (Welcome Tour)](welcome-tour/issues/01-tour-lam-quen-4-buoc.md) | None | `resolved` | Vừa |

## Phase 6 (Đang thực hiện)

Bổ sung cử chỉ vuốt kiểu iOS: vuốt sang phải từ nửa trái màn hình để quay lại trang con và vuốt xuống để đóng mọi sheet (có thanh nắm và hỏi *"Bỏ thay đổi?"* với sheet form).

### Đặc tả Phase 6 (Specs)

- [Cử chỉ vuốt kiểu iOS (Vuốt quay lại & Vuốt đóng Sheet)](ios-swipe-gestures/spec.md)

### Thứ tự thực hiện đề xuất (Frontier) — Phase 6

| Đợt | Ticket | Blocked by | Trạng thái | Model |
| --- | --- | --- | --- | --- |
| 1a *(song song được với 1b)* | [ios-swipe-gestures/01 — Vuốt quay lại vùng rộng kèm loại trừ vùng xung đột](ios-swipe-gestures/issues/01-vuot-quay-lai-vung-rong.md) | None | `resolved` | Vừa |
| 1b *(song song được với 1a)* | [ios-swipe-gestures/02 — Vuốt đóng cho mọi Sheet không phải form và thanh nắm trực quan](ios-swipe-gestures/issues/02-vuot-dong-sheet-va-thanh-nam.md) | None | `resolved` | Vừa |
| 2 | [ios-swipe-gestures/03 — Vuốt đóng cho Sheet form và hỏi "Bỏ thay đổi?"](ios-swipe-gestures/issues/03-vuot-dong-sheet-form-va-hoi-bo-thay-doi.md) | `ios-swipe-gestures/02` | `resolved` | Mạnh |

## Phase 5 (Đang thực hiện)

Kho dùng chung **Món cộng đồng** và **Nguyên liệu cộng đồng** theo mô hình tham chiếu cố định phiên bản, kèm **Hồ sơ công khai**, đèn *"Có bản cập nhật"*, **Bản tách nhánh**, ảnh công khai và báo cáo tự ẩn.

### Đặc tả Phase 5 (Specs)

- [Chia sẻ Món cộng đồng và Nguyên liệu cộng đồng](community-sharing/spec.md)

### Thứ tự thực hiện đề xuất (Frontier) — Phase 5

| Đợt | Ticket | Blocked by | Trạng thái | Model |
| --- | --- | --- | --- | --- |
| 1 | [community-sharing/01 — Hồ sơ công khai và chia sẻ Món ăn lên Cộng đồng](community-sharing/issues/01-ho-so-cong-khai-va-chia-se-mon-an.md) | None | `resolved` | Mạnh |
| 2 | [community-sharing/02 — Duyệt, tìm và thêm Món cộng đồng về Kho món (tham chiếu cố định phiên bản)](community-sharing/issues/02-duyet-tim-va-them-mon-cong-dong.md) | `community-sharing/01` | `resolved` | Mạnh |
| 3a *(song song được với 3b)* | [community-sharing/03 — Đèn "Có bản cập nhật", tách nhánh khi sửa và nhãn "Tác giả đã gỡ"](community-sharing/issues/03-ban-cap-nhat-tach-nhanh-va-tac-gia-da-go.md) | `community-sharing/02` | `resolved` | Mạnh |
| 3b *(song song được với 3a)* | [community-sharing/04 — Ảnh công khai cho Món cộng đồng](community-sharing/issues/04-anh-cong-khai-cho-mon-cong-dong.md) | `community-sharing/02` | `resolved` | Vừa |
| 4 | [community-sharing/05 — Nguyên liệu cộng đồng (đối xứng với Món cộng đồng)](community-sharing/issues/05-nguyen-lieu-cong-dong.md) | `community-sharing/03`, `community-sharing/04` | `resolved` | Vừa |
| 5 | [community-sharing/06 — Báo cáo nội dung và tự ẩn sau 3 báo cáo](community-sharing/issues/06-bao-cao-va-tu-an-noi-dung.md) | `community-sharing/05` | `resolved` | Vừa |

## Phase 4 (Đã hoàn thành)

Hợp nhất **Kho nguyên liệu** làm nguồn sự thật duy nhất (kèm ảnh thumbnail & Tab Mua sắm 2 chế độ), chuyển **Kho món** sang phi phân loại, nâng cấp **Tab Thực đơn** sang đa món mỗi Bữa kiểu MyFitnessPal, làm mới trang con **Hồ sơ cơ thể** với động cơ TDEE/BMI ngầm trên thiết bị, chuẩn hóa nút Primary và sửa tràn khung thẻ Tài khoản.

### Đặc tả Phase 4 (Specs)

- [Kho nguyên liệu hợp nhất, Thực đơn đa món kiểu MyFitnessPal, Hồ sơ cơ thể mới & Chuẩn hóa UI](ingredient-catalog-mfp-profile/spec.md)

### Thứ tự thực hiện đề xuất (Frontier) — Phase 4

| Đợt | Ticket | Blocked by | Trạng thái | Model |
| --- | --- | --- | --- | --- |
| 1 | [ingredient-catalog-mfp-profile/01 — Chuẩn hóa hệ nút Primary toàn ứng dụng và sửa tràn khung thẻ Tài khoản sau đăng nhập](ingredient-catalog-mfp-profile/issues/01-chuan-hoa-nut-primary-va-sua-tran-khung-tai-khoan.md) | None | `resolved` | Vừa |
| 2a *(song song được với 2b)* | [ingredient-catalog-mfp-profile/02 — Động cơ tính TDEE/BMI ngầm trên thiết bị và màn hình trang con Hồ sơ cơ thể mới](ingredient-catalog-mfp-profile/issues/02-dong-co-tdee-ngam-va-man-hinh-ho-so-co-the-moi.md) | `ingredient-catalog-mfp-profile/01` | `resolved` | Mạnh |
| 2b *(song song được với 2a)* | [ingredient-catalog-mfp-profile/03 — Kho nguyên liệu hợp nhất kèm ảnh thumbnail và Tab Mua sắm hai chế độ](ingredient-catalog-mfp-profile/issues/03-kho-nguyen-lieu-hop-nhat-thumbnail-va-tab-mua-sam.md) | `ingredient-catalog-mfp-profile/01` | `resolved` | Mạnh |
| 3 | [ingredient-catalog-mfp-profile/04 — Kho món phi phân loại liên kết hai chiều với Kho nguyên liệu và tự tính 100% Macro](ingredient-catalog-mfp-profile/issues/04-kho-mon-phi-phan-loai-dong-bo-hai-chieu-kho-nguyen-lieu.md) | `ingredient-catalog-mfp-profile/03` | `resolved` | Mạnh |
| 4 | [ingredient-catalog-mfp-profile/05 — Thực đơn đa món mỗi Bữa kiểu MyFitnessPal và chỉnh trực tiếp khối lượng Nguyên liệu](ingredient-catalog-mfp-profile/issues/05-thuc-don-da-mon-kieu-myfitnesspal-va-chinh-khoi-luong-nguyen-lieu.md) | `ingredient-catalog-mfp-profile/04` | `resolved` | Mạnh |

## Phase 3 (Đã hoàn thành)

Thêm **Ảnh món ăn tùy chỉnh** & mở khóa **Cập nhật ảnh** từ **Kho món**, bổ sung **Luồng khởi tạo ban đầu** (Onboarding) và đăng nhập **Google / Email** (Supabase) để mỗi **Tài khoản người dùng** có **Hồ sơ cơ thể** và dữ liệu đồng bộ riêng.

### Đặc tả Phase 3 (Specs)

- [Ảnh món ăn tùy chỉnh & Mở khóa Cập nhật ảnh từ Kho món](custom-meal-images/spec.md)
- [Tài khoản người dùng (Google & Email), Đồng bộ đám mây & Luồng khởi tạo lần đầu](auth-and-onboarding/spec.md)

### Thứ tự thực hiện đề xuất (Frontier) — Phase 3

| Đợt | Ticket | Blocked by | Trạng thái | Model |
| --- | --- | --- | --- | --- |
| 1a *(song song được với 1b)* | [custom-meal-images/01 — Thêm và Cập nhật ảnh món ăn cục bộ từ Kho món & Hộp thoại ảnh](custom-meal-images/issues/01-them-va-cap-nhat-anh-mon-an-cuc-bo.md) | None | `resolved` | Mạnh |
| 1b *(song song được với 1a)* | [auth-and-onboarding/01 — Luồng khởi tạo ban đầu (Onboarding Screen) 3 bước cho người dùng mới](auth-and-onboarding/issues/01-luong-khoi-tao-lan-dau-onboarding.md) | None | `resolved` | Mạnh |
| 2 | [auth-and-onboarding/02 — Đăng nhập Google & Email (Supabase) và Cô lập Hồ sơ cơ thể theo từng User](auth-and-onboarding/issues/02-dang-nhap-google-email-va-tach-ho-so-theo-user.md) | `auth-and-onboarding/01` | `resolved` | Mạnh |
| 3 | [auth-and-onboarding/03 — Đồng bộ đám mây theo User và Gộp dữ liệu Khách khi đăng nhập lần đầu](auth-and-onboarding/issues/03-dong-bo-dam-may-va-gop-du-lieu-khach.md) | `auth-and-onboarding/02` | `resolved` | Mạnh |
| 4 | [custom-meal-images/02 — Đồng bộ Ảnh món ăn tùy chỉnh lên Cloud Storage theo User](custom-meal-images/issues/02-dong-bo-anh-mon-an-len-cloud-storage.md) | `custom-meal-images/01`, `auth-and-onboarding/03` | `resolved` | Vừa |

## Phase 2 (Đã hoàn thành)

Thiết lập số bữa ăn động theo Cấu trúc bữa ăn, CRUD hai lớp trên tab Thực đơn, quản lý Kho món toàn diện, truy vết chéo Thực đơn-Mua sắm và Mốc khởi điểm bất biến & Hiệu chỉnh sinh học theo tuần.

### Đặc tả Phase 2 (Specs)

- [Mốc khởi điểm bất biến & Hiệu chỉnh sinh học theo tuần](adaptive-profile-checkpoint/spec.md)
- [Thực đơn động theo Cấu trúc bữa ăn, CRUD hai lớp & Truy vết Mua sắm](dynamic-meal-plan-and-grocery/spec.md)

### Thứ tự thực hiện đề xuất (Frontier) — Phase 2

| Đợt | Ticket | Blocked by | Trạng thái | Model |
| --- | --- | --- | --- | --- |
| 1 | [adaptive-profile-checkpoint/01 — Mốc khởi điểm bất biến, Ghi cân độc lập và Hiệu chỉnh sinh học chu kỳ 7 ngày](adaptive-profile-checkpoint/issues/01-moc-khoi-diem-va-hieu-chinh-sinh-hoc-tuan.md) | None | `resolved` | Mạnh |
| 2 | [dynamic-meal-plan-and-grocery/01 — Co giãn nguyên liệu có chọn lọc và Thiết lập Cấu trúc 2/3/4 bữa ăn](dynamic-meal-plan-and-grocery/issues/01-co-gian-chon-loc-va-cau-truc-bua-an.md) | `adaptive-profile-checkpoint/01` | `resolved` | Mạnh |
| 3 | [dynamic-meal-plan-and-grocery/02 — CRUD Bữa đã lên trên Lịch ngày và Đổi buổi xuyên ngày](dynamic-meal-plan-and-grocery/issues/02-crud-lich-an-ngay-va-doi-buoi-xuyen-ngay.md) | `dynamic-meal-plan-and-grocery/01` | `resolved` | Mạnh |
| 4a *(song song được)* | [dynamic-meal-plan-and-grocery/03 — Quản lý Kho món toàn diện từ tab Thực đơn và Đồng bộ ngược vào tuần](dynamic-meal-plan-and-grocery/issues/03-quan-ly-kho-mon-toan-dien-tu-thuc-don.md) | `dynamic-meal-plan-and-grocery/02` | `resolved` | Mạnh |
| 4b *(song song được)* | [dynamic-meal-plan-and-grocery/04 — Truy vết quan hệ chéo Thực đơn - Mua sắm và Ghi nhận khối lượng thực tế đã mua](dynamic-meal-plan-and-grocery/issues/04-truy-vet-cheo-mua-sam-va-khoi-luong-da-mua.md) | `dynamic-meal-plan-and-grocery/02` | `resolved` | Mạnh |

## Đặc tả (Specs) Phase 1 (Đã hoàn thành)

- [Tối ưu hiệu năng trên điện thoại (P0)](mobile-performance/spec.md)
- [Sao lưu & Khôi phục JSON](backup-restore/spec.md)
- [Món của tôi (Custom Foods)](custom-foods/spec.md)
- [Video hướng dẫn nấu ăn](cooking-video/spec.md)
- [Liên kết công thức (Bookmark) & Chuẩn hóa Macro 21 món](recipe-bookmarks-and-macros/spec.md)
- [Lưu trữ bền vững trên IndexedDB](indexeddb-storage/spec.md)

## Thứ tự thực hiện đề xuất (Frontier) Phase 1 (Đã hoàn thành)

| Đợt | Ticket | Blocked by | Trạng thái | Model |
| --- | --- | --- | --- | --- |
| 0a *(ưu tiên số 1, song song được)* | [mobile-performance/01 — Tối ưu ảnh món ăn WebP & cache PWA](mobile-performance/issues/01-toi-uu-anh-mon-an-va-cache-pwa.md) | None | `resolved` | — |
| 0a *(ưu tiên số 1, song song được)* | [mobile-performance/02 — Thu gọn bundle Framework7, gỡ font & tách chunk](mobile-performance/issues/02-thu-gon-bundle-khoi-dong-va-tach-chunk-trang-con.md) | None | `resolved` | — |
| 0b *(ưu tiên số 1)* | [mobile-performance/03 — Cô lập render tab, GPU & tối ưu INP/cuộn](mobile-performance/issues/03-co-lap-render-tab-va-toi-uu-inp-cuon-trang.md) | `mobile-performance/02` (resolved) | `resolved` | — |
| 1 *(song song được)* | [backup-restore/01 — Xuất Bản sao lưu JSON](backup-restore/issues/01-xuat-ban-sao-luu.md) | None | `resolved` | — |
| 1 *(song song được)* | [cooking-video/01 — Xem Video hướng dẫn](cooking-video/issues/01-xem-video-huong-dan.md) | None | `resolved` | — |
| 1b *(song song được)* | [recipe-bookmarks-and-macros/01 — Liên kết công thức (Bookmark) mở trực tiếp](recipe-bookmarks-and-macros/issues/01-lien-ket-cong-thuc-bookmark.md) | None | `resolved` | Vừa |
| 2 | [backup-restore/02 — Khôi phục từ Bản sao lưu JSON](backup-restore/issues/02-khoi-phuc-tu-ban-sao-luu.md) | `backup-restore/01` | `resolved` | Vừa |
| 2b *(song song đợt 2)* | [recipe-bookmarks-and-macros/02 — Chuẩn hóa 21 món (21 link gốc) & Macro chi tiết](recipe-bookmarks-and-macros/issues/02-chuan-hoa-21-mon-va-macro-chi-tiet.md) | `recipe-bookmarks-and-macros/01` | `resolved` | Mạnh |
| 3 | [custom-foods/01 — Thêm Món của tôi và đưa vào Thực đơn](custom-foods/issues/01-them-mon-cua-toi.md) | `backup-restore/02` | `resolved` | Mạnh |
| 4 *(song song được)* | [custom-foods/02 — Sửa và xóa Món của tôi](custom-foods/issues/02-sua-xoa-mon-cua-toi.md) | `custom-foods/01` | `resolved` | Vừa |
| 4 *(song song được)* | [custom-foods/03 — Nhập Nguyên liệu cho Món của tôi](custom-foods/issues/03-nguyen-lieu-mon-cua-toi.md) | `custom-foods/01` | `resolved` | Mạnh |
| 4 *(thay thế bởi `recipe-bookmarks-and-macros/03`)* | [cooking-video/02 — Gắn Video hướng dẫn cho Món của tôi](cooking-video/issues/02-gan-video-cho-mon-cua-toi.md) | `cooking-video/01`, `custom-foods/01` | `wontfix` | — |
| 4 *(song song được)* | [recipe-bookmarks-and-macros/03 — Gắn Liên kết công thức & Macro thập phân cho Món của tôi](recipe-bookmarks-and-macros/issues/03-gan-bookmark-cho-mon-cua-toi.md) | `recipe-bookmarks-and-macros/01`, `custom-foods/01` | `resolved` | Vừa |
| 5 | [indexeddb-storage/01 — Lưu trữ IndexedDB qua idb-keyval](indexeddb-storage/issues/01-luu-tru-indexeddb.md) | `backup-restore/02`, `custom-foods/01` | `resolved` | Mạnh |
