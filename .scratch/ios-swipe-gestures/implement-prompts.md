# Prompts `/implement` cho từng ticket (Phase 6 — iOS Swipe Gestures)

Mỗi ticket triển khai trong **1 phiên chat mới sạch bối cảnh**, chọn đúng model gợi ý theo `docs/agents/model-routing.md`.

---

## Ticket 01 — Vuốt quay lại vùng rộng kèm loại trừ vùng xung đột

- **Model gợi ý:** `Gemini 4 Carbon (Medium)` (hạng Vừa) — *có thể chạy song song với Ticket 02*

```text
/implement .scratch/ios-swipe-gestures/issues/01-vuot-quay-lai-vung-rong.md

Trước khi code, hãy đọc kỹ:
- .scratch/ios-swipe-gestures/spec.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi ticket 01, tuyệt đối không làm phần thuộc các ticket khác (02, 03).
- Áp dụng TDD (viết test trước) và chạy `npm run verify` xanh 100%.
- Kiểm tra giao diện trên cổng preview mới (tránh cache Service Worker), xem ảnh chụp màn hình và kiểm thủ công trên iPhone PWA theo checklist trong spec.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```

---

## Ticket 02 — Vuốt đóng cho mọi Sheet không phải form và thanh nắm trực quan

- **Model gợi ý:** `Gemini 4 Carbon (Medium)` (hạng Vừa) — *có thể chạy song song với Ticket 01*

```text
/implement .scratch/ios-swipe-gestures/issues/02-vuot-dong-sheet-va-thanh-nam.md

Trước khi code, hãy đọc kỹ:
- .scratch/ios-swipe-gestures/spec.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi ticket 02, tuyệt đối không làm phần thuộc các ticket khác (01, 03).
- Áp dụng TDD (viết test trước) và chạy `npm run verify` xanh 100%.
- Kiểm tra giao diện trên cổng preview mới (tránh cache Service Worker), xem ảnh chụp màn hình và kiểm thủ công trên iPhone PWA theo checklist trong spec.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```

---

## Ticket 03 — Vuốt đóng cho Sheet form và hỏi "Bỏ thay đổi?"

- **Model gợi ý:** `Gemini 4 Carbon (High)` (hạng Mạnh)

```text
/implement .scratch/ios-swipe-gestures/issues/03-vuot-dong-sheet-form-va-hoi-bo-thay-doi.md

Trước khi code, hãy đọc kỹ:
- .scratch/ios-swipe-gestures/spec.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi ticket 03.
- Xác minh API sheet của Framework7 v9 trước khi chọn cách chặn đóng khi form đã sửa (`isDirty`).
- Áp dụng TDD (viết test trước) và chạy `npm run verify` xanh 100%.
- Kiểm tra giao diện trên cổng preview mới (tránh cache Service Worker), xem ảnh chụp màn hình và kiểm thủ công trên iPhone PWA theo checklist trong spec.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```
