# 02: Động cơ tính TDEE/BMI ngầm trên thiết bị và màn hình trang con Hồ sơ cơ thể mới

**Parent:** [Kho nguyên liệu hợp nhất, Thực đơn đa món kiểu MyFitnessPal, Hồ sơ cơ thể mới & Chuẩn hóa UI](../spec.md)

**What to build:** Cập nhật động cơ tính **Kế hoạch dinh dưỡng** chạy 100% trên thiết bị (`0ms`, offline hoàn toàn): tự động dùng công thức Ganpule et al. (2007) khi người dùng chưa nhập tỷ lệ mỡ (`bodyFatPct = 0`), tự chuyển sang Katch-McArdle khi có `% mỡ` thực tế (`bodyFatPct > 0`), và đánh giá ngưỡng BMI theo chuẩn `18.5 / 23.0 / 25.0` ở tầng lõi (tuyệt đối không hiển thị chữ *"Châu Á"* hay công tắc chọn công thức trên UI; giữ nguyên khóa sàn an toàn `1200 kcal` và logic **Mốc khởi điểm** / **Hiệu chỉnh sinh học** 7 ngày). Đồng thời, nâng cấp **Hồ sơ cơ thể** từ Bottom Sheet lên màn hình trang con toàn màn hình (`/body-profile/`, mở được từ cả Tab Hôm nay và Tab Tài khoản) với bố cục Bento Hero (Calo mục tiêu, thanh tỷ lệ Đạm/Tinh bột/Chất béo, BMR · TDEE · LBM · BMI, lưới nhập liệu gọn, chip chọn nhanh bước chân, thẻ tiến độ `x/7 ngày` & `y/3 lần cân`), đồng bộ giao diện này sang Bước 2 của **Luồng khởi tạo ban đầu**.

**Blocked by:** 01

**Status:** resolved

**Model tier:** Mạnh — xuyên 3 tầng (động cơ công thức dinh dưỡng lõi → định tuyến & store Hồ sơ/Onboarding → giao diện trang con Hồ sơ cơ thể và Bước 2 Onboarding).

- [x] Động cơ lõi tính BMR bằng Ganpule et al. (2007) khi `bodyFatPct = 0` và Katch-McArdle khi `bodyFatPct > 0`, phân loại BMI theo ngưỡng `18.5 / 23.0 / 25.0`, giữ nguyên khóa sàn `1200 kcal` và không phụ thuộc DOM/Framework7.
- [x] Màn hình trang con `/body-profile/` hiển thị Hero Bento Calo/Macro/BMR/TDEE/BMI, chip chọn nhanh bước chân, thẻ **Mốc khởi điểm** và tiến độ **Hiệu chỉnh sinh học** trực quan; mở được từ cả Tab Hôm nay và Tab Tài khoản.
- [x] Bước 2 của **Luồng khởi tạo ban đầu** dùng chung ngôn ngữ thiết kế **Hồ sơ cơ thể** mới.
- [x] Tuyệt đối không hiển thị chữ *"Châu Á"* hay công tắc chọn công thức ở bất kỳ màn hình nào.
- [x] Viết test trước (TDD red-green), `npm run verify` xanh 100% và kiểm tra trực quan PWA trên viewport `390px`.
