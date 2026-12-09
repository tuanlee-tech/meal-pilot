# Prompts `/implement` cho từng ticket (Phase 7 — Welcome Tour)

Mỗi ticket triển khai trong **1 phiên chat mới sạch bối cảnh**, chọn đúng model gợi ý theo `docs/agents/model-routing.md`.

---

## Ticket 01 — Tour làm quen 4 bước (Welcome Tour)

- **Model gợi ý:** `Gemini 4 Carbon (Medium)` (hạng Vừa)

```text
/implement .scratch/welcome-tour/issues/01-tour-lam-quen-4-buoc.md

Trước khi code, hãy đọc kỹ:
- .scratch/welcome-tour/spec.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi ticket 01.
- Tự viết bằng Framework7 và React sẵn có, tuyệt đối không thêm thư viện tour bên ngoài.
- Đảm bảo người dùng cũ (`onboardingCompleted === true` nhưng thiếu cờ tour) không bị tự động hiện tour.
- Áp dụng TDD (viết test trước) và chạy `npm run verify` xanh 100%.
- Kiểm tra giao diện ở màn hình `390px` trên cổng preview mới (tránh cache Service Worker) và xem ảnh chụp màn hình trước khi báo hoàn thành.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```
