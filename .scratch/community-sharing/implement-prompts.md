# Prompts `/implement` cho từng ticket (Phase 5 — Community Sharing)

Mỗi ticket triển khai trong **1 phiên chat mới sạch bối cảnh**, chọn đúng model gợi ý theo `docs/agents/model-routing.md`.

---

## Ticket 01 — Hồ sơ công khai và chia sẻ Món ăn lên Cộng đồng

- **Model gợi ý:** `Gemini 4 Carbon (High)` (hạng Mạnh)

```text
/implement .scratch/community-sharing/issues/01-ho-so-cong-khai-va-chia-se-mon-an.md

Trước khi code, hãy đọc kỹ:
- .scratch/community-sharing/spec.md
- docs/adr/0012-community-catalog-version-pinned-references.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi ticket 01, tuyệt đối không làm phần thuộc các ticket khác (02–06).
- File migration SQL phải kèm hướng dẫn chạy thủ công trên Supabase SQL Editor ở đầu file (theo mẫu các file migration hiện có).
- Áp dụng TDD (viết test trước) và chạy `npm run verify` xanh 100%.
- Kiểm tra giao diện trên cổng preview mới (tránh cache Service Worker) và xem ảnh chụp màn hình trước khi báo hoàn thành.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```

---

## Ticket 02 — Duyệt, tìm và thêm Món cộng đồng về Kho món

- **Model gợi ý:** `Gemini 4 Carbon (High)` (hạng Mạnh)

```text
/implement .scratch/community-sharing/issues/02-duyet-tim-va-them-mon-cong-dong.md

Trước khi code, hãy đọc kỹ:
- .scratch/community-sharing/spec.md
- docs/adr/0012-community-catalog-version-pinned-references.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi ticket 02, tuyệt đối không làm phần thuộc các ticket khác (03–06).
- Áp dụng TDD (viết test trước) và chạy `npm run verify` xanh 100%.
- Kiểm tra giao diện trên cổng preview mới (tránh cache Service Worker) và xem ảnh chụp màn hình trước khi báo hoàn thành.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```

---

## Ticket 03 — Đèn "Có bản cập nhật", tách nhánh khi sửa và nhãn "Tác giả đã gỡ"

- **Model gợi ý:** `Gemini 4 Carbon (High)` (hạng Mạnh) — *có thể chạy song song với Ticket 04 sau khi xong Ticket 02*

```text
/implement .scratch/community-sharing/issues/03-ban-cap-nhat-tach-nhanh-va-tac-gia-da-go.md

Trước khi code, hãy đọc kỹ:
- .scratch/community-sharing/spec.md
- docs/adr/0012-community-catalog-version-pinned-references.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi ticket 03, tuyệt đối không làm phần thuộc các ticket khác (04–06).
- Áp dụng TDD (viết test trước) và chạy `npm run verify` xanh 100%.
- Kiểm tra giao diện trên cổng preview mới (tránh cache Service Worker) và xem ảnh chụp màn hình trước khi báo hoàn thành.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```

---

## Ticket 04 — Ảnh công khai cho Món cộng đồng

- **Model gợi ý:** `Gemini 4 Carbon (Medium)` (hạng Vừa) — *có thể chạy song song với Ticket 03 sau khi xong Ticket 02*

```text
/implement .scratch/community-sharing/issues/04-anh-cong-khai-cho-mon-cong-dong.md

Trước khi code, hãy đọc kỹ:
- .scratch/community-sharing/spec.md
- docs/adr/0012-community-catalog-version-pinned-references.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi ticket 04, tuyệt đối không làm phần thuộc các ticket khác (03, 05, 06).
- Áp dụng TDD (viết test trước) và chạy `npm run verify` xanh 100%.
- Kiểm tra giao diện trên cổng preview mới (tránh cache Service Worker) và xem ảnh chụp màn hình trước khi báo hoàn thành.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```

---

## Ticket 05 — Nguyên liệu cộng đồng (đối xứng với Món cộng đồng)

- **Model gợi ý:** `Gemini 4 Carbon (Medium)` (hạng Vừa)

```text
/implement .scratch/community-sharing/issues/05-nguyen-lieu-cong-dong.md

Trước khi code, hãy đọc kỹ:
- .scratch/community-sharing/spec.md
- docs/adr/0012-community-catalog-version-pinned-references.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi ticket 05, tuyệt đối không làm phần thuộc ticket 06.
- Áp dụng TDD (viết test trước) và chạy `npm run verify` xanh 100%.
- Kiểm tra giao diện trên cổng preview mới (tránh cache Service Worker) và xem ảnh chụp màn hình trước khi báo hoàn thành.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```

---

## Ticket 06 — Báo cáo nội dung và tự ẩn sau 3 báo cáo

- **Model gợi ý:** `Gemini 4 Carbon (Medium)` (hạng Vừa)

```text
/implement .scratch/community-sharing/issues/06-bao-cao-va-tu-an-noi-dung.md

Trước khi code, hãy đọc kỹ:
- .scratch/community-sharing/spec.md
- docs/adr/0012-community-catalog-version-pinned-references.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi ticket 06.
- Áp dụng TDD (viết test trước) và chạy `npm run verify` xanh 100%.
- Kiểm tra giao diện trên cổng preview mới (tránh cache Service Worker) và xem ảnh chụp màn hình trước khi báo hoàn thành.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```
