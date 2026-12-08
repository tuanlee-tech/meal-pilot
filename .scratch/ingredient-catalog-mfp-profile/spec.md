**Status:** ready-for-agent

# Kho nguyên liệu hợp nhất, Thực đơn đa món kiểu MyFitnessPal, Hồ sơ cơ thể mới & Chuẩn hóa UI

## Problem Statement

1. **Tab Mua sắm và Kho món tách rời dữ liệu nguyên liệu:** Nút `+ Thêm món` trên Tab Mua sắm chỉ tạo ghi chú mua lẻ không có dinh dưỡng hay ảnh thu nhỏ, trong khi tạo **Món của tôi** ở **Kho món** lại phải nhập tay Calo/Macro của món và gõ lại nguyên liệu rời rạc, dễ gây lệch số liệu giữa nguyên liệu và món ăn.
2. **Phân loại cứng nhắc ở Kho món và Tab Thực đơn:** Người dùng bị ràng buộc bởi nhãn buổi ăn (Sáng/Trưa/Xế/Tối), bộ lọc **Phong cách nấu** (`Tất cả / Nhanh 10p / Món Việt / Siêu thị`) và công tắc *"Món khô bữa trưa"*, đồng thời mỗi **Bữa** chỉ chứa được đúng 1 món và ép dùng thanh hệ số `0.75x–1.5x` thay vì tự do ghép nhiều món vào một buổi như MyFitnessPal.
3. **Màn hình Hồ sơ cơ thể chật chội và công thức chưa tối ưu cho thể trạng người Việt:** Giao diện **Hồ sơ cơ thể** đang nhồi trong Bottom Sheet cao 90%, thiếu trực quan ở tiến độ **Hiệu chỉnh sinh học**, và công thức tính BMR khi chưa đo `% mỡ` chưa dùng phương trình nhân trắc phù hợp.
4. **Lỗi hiển thị và font chữ sau đăng nhập:** Các nút hành động chính đang dùng 2 hệ nút khác nhau (nút `17px` chữ trắng của Framework7 lệch hẳn với nút `15px`/`13px` của app), và thẻ **Tài khoản người dùng** sau khi đăng nhập email dài bị ép nút rộng `100%`, làm email rớt từng chữ theo chiều dọc và đẩy nút tràn khỏi khung màn hình `390px`.

## Solution

1. **Chuẩn hóa UI nút Primary & sửa tràn khung Tài khoản:** Hợp nhất mọi nút hành động chính về một kiểu nút Primary duy nhất (`Be Vietnam Pro` `600`, `14px`, tương phản chuẩn WCAG), đồng thời gỡ ép `width: 100%` trên nút hành động của thẻ **Tài khoản người dùng** và thanh đồng bộ để email dài hiển thị gọn gàng.
2. **Động cơ TDEE/BMI ngầm & Trang con Hồ sơ cơ thể:** Nâng cấp **Hồ sơ cơ thể** thành màn hình trang con toàn màn hình (`/body-profile/`) theo bố cục Bento Hero, đồng bộ sang Bước 2 **Luồng khởi tạo ban đầu**; chạy ngầm trên thiết bị công thức Ganpule et al. (2007) khi chưa có `% mỡ` (`bodyFatPct = 0`), tự chuyển Katch-McArdle khi có `% mỡ`, kèm ngưỡng BMI chuẩn WHO WPRO (`18.5–22.9`) mà không hiển thị nhãn vùng miền trên giao diện.
3. **Kho nguyên liệu hợp nhất:** Tách **Tab Mua sắm** thành 2 chế độ (*"Cần mua"* và *"Kho nguyên liệu"*), đổi nút đầu trang thành `+ Thêm nguyên liệu` (hỗ trợ ảnh thumbnail vuông `1:1` WebP Hybrid IndexedDB + Cloud Storage, khai báo Calo/Macro trên mốc chuẩn `100g / 100ml / 1 đơn vị`, đơn giá VNĐ và tùy chọn *"Cần mua ngay tuần này"*).
4. **Kho món phi phân loại liên kết 2 chiều:** Gỡ bỏ toàn bộ phân loại buổi ăn, **Phong cách nấu** và *"Món khô bữa trưa"* khỏi **Kho món**, **Tab Thực đơn** và Bước 3 **Luồng khởi tạo ban đầu**; khi tạo/sửa **Món ăn**, người dùng tìm chọn **Nguyên liệu** từ **Kho nguyên liệu** hoặc tạo mới ngay tại chỗ (đồng bộ ngược sang **Tab Mua sắm**), và tổng Calo/Macro của món được cộng trực tiếp 100% từ các nguyên liệu thành phần.
5. **Thực đơn đa món kiểu MyFitnessPal:** Mỗi **Bữa** trong **Cấu trúc bữa ăn** (2/3/4 bữa) cho phép thêm nhiều **Món ăn** qua nút `+ Thêm món` từ **Kho món** chung (vẫn giữ *"Đổi mới"* 7 ngày và Xúc xắc **Đổi món** bốc mặc định 1 món/buổi chống trùng); bỏ thanh hệ số `0.75x–1.5x` ở Chi tiết bữa ăn, cho phép chỉnh trực tiếp khối lượng từng **Nguyên liệu** kèm nút *"Tự động cân theo hồ sơ"*.

## User Stories

1. Là người dùng đã đăng nhập, tôi muốn thẻ **Tài khoản người dùng** hiển thị email dài gọn gàng trên một dòng/khối hợp lý và nút *Đăng xuất* / *Đồng bộ ngay* nằm gọn trong khung, để không bị rớt từng chữ dọc hay tràn màn hình `390px`.
2. Là người dùng, tôi muốn mọi nút hành động chính trên toàn ứng dụng dùng chung một kiểu font chữ, kích thước và màu sắc hài hòa với các nút phụ, để giao diện đồng bộ và dễ nhìn.
3. Là người dùng, tôi muốn mở **Hồ sơ cơ thể** dưới dạng màn hình riêng rộng rãi từ cả Tab Hôm nay và Tab Tài khoản, để dễ dàng xem và chỉnh sửa thông số mà không bị bí bách trong Bottom Sheet.
4. Là người dùng, tôi muốn thấy ngay Hero Bento hiển thị Calo mục tiêu, thanh tỷ lệ Đạm/Tinh bột/Chất béo, BMR, TDEE, LBM và BMI khi mở **Hồ sơ cơ thể**, để nắm rõ kế hoạch dinh dưỡng của mình.
5. Là người dùng, tôi muốn chọn nhanh số bước đi bộ hằng ngày bằng các chip gợi ý bên cạnh ô nhập liệu và xem tiến độ **Hiệu chỉnh sinh học** (`x/7 ngày`, `y/3 lần cân`) trực quan, để thao tác nhanh và biết khi nào đủ điều kiện hiệu chỉnh.
6. Là người dùng chưa đo tỷ lệ mỡ cơ thể, tôi muốn hệ thống tự động tính BMR/TDEE sát với thể trạng thực tế ngay trên thiết bị mà không cần kết nối mạng hay chọn công thức rườm rà.
7. Là người dùng mới, tôi muốn Bước 2 của **Luồng khởi tạo ban đầu** dùng chung giao diện **Hồ sơ cơ thể** mới, và Bước 3 chỉ chọn **Cấu trúc bữa ăn** (bỏ chọn **Phong cách nấu**), để bắt đầu nhanh hơn.
8. Là người dùng, tôi muốn **Tab Mua sắm** có 2 chế độ chuyển đổi mượt mà giữa *"Cần mua"* và *"Kho nguyên liệu"*, để vừa đi chợ theo tuần vừa quản lý toàn bộ nguyên liệu cá nhân ở một nơi.
9. Là người dùng, tôi muốn bấm nút `+ Thêm nguyên liệu` trên **Tab Mua sắm** để tạo **Nguyên liệu** mới kèm ảnh thumbnail, đơn vị (`g`, `ml`, `quả/cái`), Calo và Đạm/Tinh bột/Chất béo trên mốc chuẩn `100g / 100ml / 1 đơn vị` cùng đơn giá VNĐ.
10. Là người dùng, khi thêm nguyên liệu mới từ **Tab Mua sắm**, tôi muốn có tùy chọn *"Cần mua ngay tuần này"* (kèm khối lượng cần mua), để vừa lưu vào **Kho nguyên liệu** vừa đưa thẳng vào giỏ đi chợ hiện tại nếu cần.
11. Là người dùng, tôi muốn ảnh thumbnail của **Nguyên liệu** hiển thị rõ ràng trên cả danh sách đi chợ, **Kho nguyên liệu** và màn hình chọn nguyên liệu khi tạo món.
12. Là người dùng, tôi muốn ảnh thumbnail nguyên liệu được tự động cắt vuông `1:1`, nén WebP nhẹ trên thiết bị, dùng được khi offline và đồng bộ đám mây khi đăng nhập **Tài khoản người dùng**.
13. Là người dùng, khi tạo hoặc sửa **Món ăn** trong **Kho món**, tôi muốn tìm kiếm và chọn **Nguyên liệu** có sẵn từ **Kho nguyên liệu** rồi nhập khối lượng dùng trong món, để không phải nhập lại giá hay dinh dưỡng.
14. Là người dùng, nếu nguyên liệu tôi cần chưa có trong **Kho nguyên liệu** khi đang tạo món, tôi muốn thêm nhanh nguyên liệu mới ngay tại màn hình tạo món và thấy nó tự động đồng bộ sang **Tab Mua sắm**.
15. Là người dùng, tôi muốn Calo và Đạm/Tinh bột/Chất béo của **Món ăn** tự động cộng tổng 100% từ các **Nguyên liệu** thành phần, để số liệu thực đơn luôn khớp tuyệt đối với nguyên liệu.
16. Là người dùng, khi tôi sửa đơn giá, dinh dưỡng hoặc ảnh của một **Nguyên liệu** trong **Kho nguyên liệu**, tôi muốn mọi **Món ăn** chứa nguyên liệu đó và các **Bữa đã lên** chưa ăn trong tuần tự động cập nhật theo.
17. Là người dùng, tôi muốn **Kho món** là một danh mục chung duy nhất không phân loại Sáng/Trưa/Xế/Tối, không phân loại **Phong cách nấu** và không có công tắc *"Món khô bữa trưa"*, để tôi tự do dùng bất kỳ món nào cho bất kỳ buổi nào.
18. Là người dùng, tôi muốn **Tab Thực đơn** bỏ thanh lọc `Tất cả / Nhanh 10p / Món Việt / Siêu thị` để màn hình thoáng hơn và tập trung vào các buổi ăn trong ngày.
19. Là người dùng, tôi muốn mỗi **Bữa** (Sáng, Trưa, Xế, Tối) trên **Tab Thực đơn** hoạt động giống MyFitnessPal: cho phép bấm `+ Thêm món` để thêm nhiều **Món ăn** vào cùng một buổi, hoặc gỡ bớt từng món.
20. Là người dùng, tôi vẫn muốn giữ nút *"Đổi mới"* 7 ngày và Xúc xắc **Đổi món** để hệ thống tự bốc mặc định 1 món/buổi từ **Kho món** chung (chống trùng trong ngày và 2 ngày liên tiếp), sau đó tôi tự thêm món phụ nếu thích.
21. Là người dùng, khi một buổi có nhiều món ăn, tôi muốn hệ thống vẫn tự động co giãn khối lượng các nguyên liệu co giãn để tổng calo cả ngày khớp với **Kế hoạch dinh dưỡng** của hồ sơ.
22. Là người dùng, khi mở chi tiết một món trong **Thực đơn tuần**, tôi muốn chỉnh trực tiếp khối lượng từng **Nguyên liệu** (`+/-` hoặc nhập số) thay cho thanh hệ số `0.75x–1.5x`, và có nút *"Tự động cân theo hồ sơ"* để trả về mức tự động bất cứ lúc nào.
23. Là người dùng, tôi muốn truy vết ngược từ **Mục đi chợ** ở **Tab Mua sắm** vẫn nhảy đúng về ngày/buổi chứa món ăn dù buổi đó đang có nhiều món.
24. Là người dùng đang có dữ liệu cũ (món mặc định, **Món của tôi**, **Thực đơn tuần** cũ), tôi muốn ứng dụng tự động nâng cấp dữ liệu an toàn khi mở app hoặc khi **Khôi phục** từ **Bản sao lưu** JSON mà không bị mất món hay mất lịch ăn.
25. Là người dùng đã đăng nhập, tôi muốn toàn bộ **Kho nguyên liệu** (kèm ảnh thumbnail) và **Thực đơn tuần** đa món được đồng bộ đầy đủ lên đám mây.

## Implementation Decisions

- **Chuẩn hóa nút Primary & CSS thẻ Tài khoản:**
  - Thay thế toàn bộ nút hành động chính dùng component nút của Framework7 (`17px`, chữ trắng) bằng một hệ class nút Primary thống nhất dùng `Be Vietnam Pro` `600`, `14px`, chữ `#051b0d` trên nền `#22c55e` ở Dark Mode và nền đen chữ trắng ở Light Mode.
  - Gỡ bỏ quy tắc `width: 100% !important` khỏi nút hành động trong thẻ **Tài khoản người dùng** và thanh đồng bộ để khối danh tính (`min-width: 0; flex: 1`) không bị ép co về `0px`.
- **Động cơ TDEE/BMI ngầm & Trang con Hồ sơ cơ thể:**
  - Động cơ tính toán thuần ở tầng lõi:
    - Khi `bodyFatPct === 0`: dùng công thức Ganpule et al. (2007): `BMR = round((0.1238 + 0.0481 * weightKg + 0.0234 * heightCm - 0.0138 * ageYears - sexFactor) * 1000 / 4.186)` với `sexFactor = 0.5473` (Nam) và `1.0946` (Nữ).
    - Khi `bodyFatPct > 0`: dùng Katch-McArdle (`370 + 21.6 * LBM`).
    - Ngưỡng phân loại BMI áp dụng chuẩn `18.5 / 23.0 / 25.0` ở tầng lõi, không hiển thị nhãn *"Châu Á"* hay công tắc chọn công thức trên UI.
  - Chuyển **Hồ sơ cơ thể** thành trang con toàn màn hình (`/body-profile/`), mở được từ cả Tab Hôm nay và Tab Tài khoản, đồng bộ bố cục với Bước 2 của **Luồng khởi tạo ban đầu**.
- **Kho nguyên liệu hợp nhất & Lưu trữ ảnh Hybrid:**
  - Định nghĩa `CatalogIngredient` làm nguồn sự thật duy nhất về dinh dưỡng trên mốc chuẩn (`100g`, `100ml` hoặc `1 đơn vị`), đơn giá VNĐ, nhóm đi chợ, nhóm đơn vị thân thuộc, cờ `scalable` và `imageUrl`:
    ```ts
    interface CatalogIngredient {
      id: string;
      name: string;
      unit: 'g' | 'ml' | 'piece';
      referenceAmount: 100 | 1; // 100 cho g/ml, 1 cho piece
      caloriesPerRef: number;
      proteinPerRef: number;
      carbsPerRef: number;
      fatPerRef: number;
      unitCategory: IngredientUnitCategory;
      groceryCategory: GroceryCategory;
      pricePerUnitVnd: number;
      scalable: boolean;
      imageUrl?: string;
      origin: 'default' | 'custom';
    }
    ```
  - Ảnh thumbnail nguyên liệu được cắt vuông `1:1`, nén WebP (`<= 640px`, `< 80KB`), lưu tách khỏi state JSON chính trong IndexedDB theo khóa `media:ing:<ingredientId>` và đồng bộ lên Cloud Storage theo tài khoản.
  - **Tab Mua sắm** có 2 chế độ: *"Cần mua"* (gom từ **Thực đơn tuần** + các nguyên liệu người dùng đánh dấu *"Cần mua ngay tuần này"*) và *"Kho nguyên liệu"* (quản lý toàn bộ `CatalogIngredient`).
- **Kho món phi phân loại & Thực đơn đa món kiểu MyFitnessPal:**
  - Gỡ bỏ `mealTypes`, `cookingStyles`, `isDryForLunch` khỏi luồng lọc/tạo/sửa **Kho món**, **Tab Thực đơn** và Bước 3 **Luồng khởi tạo ban đầu**.
  - Mỗi **Món ăn** lưu danh sách tham chiếu nguyên liệu (`ingredientId` + `baseAmount`); tổng `baseCalories` và macro của món được tính 100% từ **Kho nguyên liệu**.
  - Cấu trúc **Ngày thực đơn** nâng cấp để mỗi **Bữa** (`breakfast`, `lunch`, `snack`, `dinner`) chứa mảng các món (`meals: PlannedMeal[]` hoặc nhóm theo `slotType` cho phép nhiều phần tử cùng `slotType`). Thuật toán **Co giãn có chọn lọc** phân bổ ngân sách calo cho toàn bộ các món có nguyên liệu co giãn trong ngày, bảo toàn bữa đã ăn và bữa chỉnh tay.
  - Bỏ thanh hệ số `0.75x–1.5x` ở Chi tiết món ăn; người dùng chỉnh trực tiếp khối lượng từng nguyên liệu hoặc bấm *"Tự động cân theo hồ sơ"*.
- **Tương thích ngược & Migration khi Hydrate:**
  - Khi nạp state cũ hoặc **Bản sao lưu** JSON cũ: tự động trích xuất nguyên liệu từ bộ mặc định và **Món của tôi** sang **Kho nguyên liệu**; với **Món của tôi** cũ không có danh sách nguyên liệu thì tự sinh 1 **Nguyên liệu** tổng hợp tương đương để giữ nguyên Calo/Macro.

## Testing Decisions

- Chỉ kiểm thử hành vi quan sát được từ bên ngoài qua ranh giới công khai của module lõi, store ứng dụng và giao diện người dùng; không kiểm thử chi tiết cài đặt nội bộ.
- Tập trung vào 3 Testing Seams chính:
  1. **Core & Storage Hydration Seam:** kiểm thử công thức Ganpule/Katch-McArdle/BMI ngầm, tính tổng dinh dưỡng từ **Kho nguyên liệu** → **Món ăn**, thuật toán **Co giãn có chọn lọc** đa món trong 1 buổi, gom **Mục đi chợ** (gồm cả mục đánh dấu mua thêm), và migration dữ liệu cũ khi hydrate.
  2. **Store & Hybrid Media/Cloud Sync Seam:** kiểm thử đồng bộ hai chiều **Kho nguyên liệu** ↔ **Kho món** ↔ **Thực đơn tuần** ↔ **Tab Mua sắm**, lưu/dọn ảnh thumbnail `media:ing:<id>`, thêm/gỡ nhiều món trong 1 buổi và chỉnh khối lượng nguyên liệu.
  3. **Framework7 Integration & `390px` Visual Seam:** kiểm thử giao diện Tab Mua sắm 2 chế độ, Kho món phi phân loại, Thực đơn đa món kiểu MyFitnessPal, trang con `/body-profile/` (không chứa chữ `"Châu Á"`), đồng bộ font nút Primary và thẻ Tài khoản với email dài không tràn khung trên viewport `390px`.
- Prior art: tái sử dụng mẫu test hiện có tại các bộ test lõi (`calculator`, `meal-matcher`, `grocery-tracker`), store (`useAppStore.*`) và tích hợp Framework7 (`jsdom` + `f7-init`).

## Out of Scope

- Quét mã vạch tự động hoặc gọi API dinh dưỡng/TDEE trả phí bên thứ ba.
- Hiển thị công tắc chọn vùng miền / công thức y khoa (*"Châu Á"* / *"Quốc tế"*) trên giao diện người dùng.
- Chỉnh sửa ảnh phức tạp ngoài cắt vuông `1:1` và nén WebP tự động.

## Further Notes

Tham chiếu `GLOSSARY.md`, `ADR-0001`, `ADR-0002`, `ADR-0007`, `ADR-0008`, `ADR-0009`, `ADR-0010` và `ADR-0011`.
