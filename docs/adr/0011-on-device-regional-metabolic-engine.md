# Động cơ tính TDEE & BMI chuẩn nhân trắc Á Đông chạy ngầm trên thiết bị và Trang con Hồ sơ cơ thể

Date: 2026-12-08

## Status

Accepted

## Decision

1. **Động cơ phương trình y khoa mở chạy 100% trên thiết bị (`0ms`, offline hoàn toàn):** Theo `ADR-0001` và `ADR-0002`, **Kế hoạch dinh dưỡng** được tính trực tiếp tại tầng lõi:
   - Khi người dùng chưa nhập tỷ lệ mỡ (`bodyFatPct = 0`), hệ thống dùng công thức **Ganpule et al. (2007 — NIHN)**: `BMR (kcal/ngày) = round((0.1238 + 0.0481 * weightKg + 0.0234 * heightCm - 0.0138 * ageYears - sexFactor) * 1000 / 4.186)` (với `sexFactor = 0.5473` cho Nam và `1.0946` cho Nữ).
   - Khi người dùng đã nhập tỷ lệ mỡ thực tế (`bodyFatPct > 0`), hệ thống tự động chuyển sang **Katch-McArdle** (`370 + 21.6 * LBM`).
   - Ngưỡng phân loại BMI áp dụng chuẩn **WHO WPRO** (`18.5–22.9` bình thường, `>= 23.0` thừa cân, `>= 25.0` béo phì).
2. **Ẩn hoàn toàn nhãn vùng miền trên giao diện & Nâng cấp trang con Hồ sơ cơ thể:** Toàn bộ lựa chọn công thức và ngưỡng nhân trắc vận hành ngầm ở tầng lõi, tuyệt đối không hiển thị chữ *"Châu Á"* / *"Người Việt"* hay công tắc chọn công thức trên UI. Giao diện **Hồ sơ cơ thể** được nâng cấp từ Bottom Sheet lên màn hình trang con toàn màn hình (`/body-profile/`) với bố cục Bento trực quan, đồng bộ sang Bước 2 của **Luồng khởi tạo ban đầu**.

## Considered Options

- **Gọi HTTP REST API tính TDEE bên thứ ba qua mạng:** Bác bỏ vì các tổ chức y khoa lớn (WHO, NIH, Viện Dinh dưỡng) công bố phương trình mở chứ không mở public HTTP API; gọi API ngoài gây độ trễ, rate-limit và làm gãy trải nghiệm offline local-first.
- **Dùng công thức Âu-Mỹ mặc định (Harris-Benedict / Mifflin-St Jeor thuần) khi chưa đo % mỡ:** Bác bỏ vì thường ước tính dư 7–10% BMR trên thể trạng người Việt có tỷ lệ cơ-mỡ trung bình.
- **Hiển thị nút chọn công thức "Chuẩn Châu Á vs Quốc tế" trên UI:** Bác bỏ để giữ giao diện tinh gọn, không gắn nhãn vùng miền gây rối cho người dùng.
