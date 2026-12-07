# 01: Luồng khởi tạo ban đầu (Onboarding Screen) 3 bước cho người dùng mới

**What to build:** Khi người dùng mới mở MealPilot lần đầu (chưa có **Mốc khởi điểm** và chưa hoàn tất onboarding), hiển thị **Luồng khởi tạo ban đầu** 3 bước gọn nhẹ: (1) Chào mừng + chọn *Dùng ngay không cần đăng nhập* (**Chế độ Khách**) hoặc nút dẫn sang đăng nhập, (2) Thiết lập **Hồ sơ cơ thể** kèm xem trước **Kế hoạch dinh dưỡng** và chốt **Mốc khởi điểm**, (3) Chọn **Cấu trúc bữa ăn** (2/3/4 bữa) + **Phong cách nấu** rồi tạo **Thực đơn tuần** đầu tiên và vào màn hình chính. Người dùng cũ đã có dữ liệu trên máy tự động bỏ qua màn hình này.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Model tier:** Mạnh — chạm vòng đời khởi động ứng dụng, tương thích ngược dữ liệu cũ và điều hướng Framework7 iOS.

- [ ] Chỉ hiển thị **Luồng khởi tạo ban đầu** khi người dùng chưa có **Mốc khởi điểm** và chưa hoàn tất onboarding; người dùng cũ đã có dữ liệu bỏ qua tự động.
- [ ] Bước 1 có lựa chọn **Chế độ Khách** (dùng ngay) và lối vào đăng nhập sẵn sàng nối với ticket Auth.
- [ ] Bước 2 nhập **Hồ sơ cơ thể** với xem trước **Kế hoạch dinh dưỡng** theo thời gian thực và chốt **Mốc khởi điểm** bất biến.
- [ ] Bước 3 chọn **Cấu trúc bữa ăn** (2/3/4 bữa) và **Phong cách nấu**, sinh **Thực đơn tuần** đầu tiên và chuyển mượt vào tab Hôm nay.
- [ ] Tương thích ngược dữ liệu cũ & **Bản sao lưu** JSON (`.optional().default(...)` trước `.transform(...)`, không tăng `SCHEMA_VERSION`).
- [ ] Viết test trước (TDD red-green), `npm run verify` xanh 100%, kiểm tra mobile `390px` không tràn ngang.
