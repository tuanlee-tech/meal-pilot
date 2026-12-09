# Prompts thực thi cho Phase 8 — Tối ưu hiệu năng di động đợt 2 (`mobile-performance-v2`)

Bạn có thể chọn **1 trong 2 cách** thực thi tùy nhu cầu:
- **Cách A — Chạy tự động toàn bộ 4 ticket bằng 1 prompt điều phối duy nhất (`/implement-spec`):** Agent chính sẽ tự tạo nhánh tích hợp, chạy song song các subagent cho các ticket không chặn nhau (`01`, `02`, `04` chạy trước → `03` nối tiếp sau `02`), gộp nhánh và chạy `/code-review` tổng ở cuối.
- **Cách B — Chạy từng ticket trong từng phiên chat mới sạch bối cảnh (`/implement`):** Kiểm soát chặt từng bước và tối ưu quota theo đúng hạng model tại `docs/agents/model-routing.md`.

---

## Cách A — 1 Prompt duy nhất chạy toàn bộ Spec (`/implement-spec`)

- **Model gợi ý cho phiên điều phối:** `Gemini 4 Carbon (High)` hoặc `Orchestrator: Neon (Planner) + Hydrogen (Executor)`

```text
/implement-spec .scratch/mobile-performance-v2/spec.md

Triển khai toàn bộ đồ thị ticket trong `.scratch/mobile-performance-v2/issues/` (01, 02, 04 có thể chạy song song; 03 chạy sau khi 02 đã merge xong).

Lưu ý bắt buộc cho mọi subagent thực thi:
- Đọc kỹ `.scratch/mobile-performance-v2/spec.md`, `GLOSSARY.md`, `AGENTS.md` và `docs/UI_ARCHITECTURE_GUIDE.md` trước khi sửa code.
- Tuân thủ nghiêm ngặt kiến trúc lõi thuần TypeScript (`ADR-0002`) và guardrail giữ nguyên `framework7/css/bundle` trong `AGENTS.md`.
- Áp dụng TDD tại 3 seam kiểm thử đã chốt trong spec và đảm bảo `npm run verify` xanh 100% ở từng chặng và trên nhánh tích hợp cuối.
- Sau khi build PWA, kiểm tra giao diện thực tế trên một cổng preview mới (tránh cache Service Worker cũ) và kiểm tra ảnh chụp màn hình trước khi kết thúc.
- Khi hoàn tất: cập nhật `Status: resolved` cho cả 4 ticket và đồng bộ bảng Frontier Phase 8 trong `.scratch/README.md`.
```

---

## Cách B — Chạy từng Ticket trong phiên chat riêng (`/implement`)

### Đợt 1a — Ticket 01: Khởi động nhanh cục bộ & gộp nhịp lưu trữ nền

- **Model gợi ý:** `Gemini 4 Carbon (High)` (hạng **Mạnh** — thay thế: `Claude Medium` / `Claude Opus 5.5`) — *có thể chạy song song với Ticket 02 và Ticket 04*

```text
/implement .scratch/mobile-performance-v2/issues/01-khoi-dong-nhanh-cuc-bo-va-gop-nhip-luu-tru-nen.md

Trước khi code, hãy đọc kỹ:
- .scratch/mobile-performance-v2/spec.md
- docs/adr/0002-portable-core-for-expo.md
- docs/adr/0004-indexeddb-single-document-idb-keyval.md
- docs/adr/0008-supabase-auth-sync-and-guest-migration.md
- GLOSSARY.md
- AGENTS.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi Ticket 01, tuyệt đối không làm lấn sang phạm vi các ticket 02, 03, 04.
- Giữ `src/core/`, `src/types/`, `src/config/`, `src/store/` và các hook `use*.ts` hoàn toàn không import DOM/Framework7.
- Mọi API lập lịch hiện đại (`scheduler.postTask` / `scheduler.yield`) phải có nhánh fallback an toàn trên Safari iOS và môi trường jsdom/node test.
- Áp dụng TDD (viết test trước theo Seam 2) và chạy `npm run verify` xanh 100%.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```

---

### Đợt 1b — Ticket 02: Tách tải lười 3 tab ẩn & hạ Motion xuống `domAnimation`

- **Model gợi ý:** `Gemini 4 Carbon (High)` (hạng **Mạnh** — thay thế: `Claude Medium` / `Claude Opus 5.5`) — *có thể chạy song song với Ticket 01 và Ticket 04*

```text
/implement .scratch/mobile-performance-v2/issues/02-tai-luoi-ba-tab-an-va-thu-gon-motion-dom-animation.md

Trước khi code, hãy đọc kỹ:
- .scratch/mobile-performance-v2/spec.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi Ticket 02, tuyệt đối không làm lấn sang phạm vi các ticket 01, 03, 04.
- Đảm bảo điều hướng Framework7 router vào các trang con từ cả 4 tab vẫn hoạt động ổn định 100% sau khi tách lazy 3 tab ẩn.
- Áp dụng TDD (viết test trước theo Seam 1 & Seam 3) và chạy `npm run verify` xanh 100% với ngưỡng ngân sách bundle mới.
- Sau khi build PWA, kiểm tra chuyển tab và thanh trượt phân đoạn trên cổng preview mới (tránh cache Service Worker cũ) và đọc trực tiếp ảnh chụp màn hình trước khi báo hoàn thành.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```

---

### Đợt 1c — Ticket 04: Cô lập danh sách dài, lọc trễ nhịp & giảm tải GPU di động

- **Model gợi ý:** `Gemini 4 Carbon (Medium)` (hạng **Vừa** — thay thế: `Claude Medium`) — *có thể chạy song song với Ticket 01 và Ticket 02*

```text
/implement .scratch/mobile-performance-v2/issues/04-co-lap-danh-sach-dai-loc-tre-nhip-va-giam-tai-gpu-di-dong.md

Trước khi code, hãy đọc kỹ:
- .scratch/mobile-performance-v2/spec.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi Ticket 04, tuyệt đối không làm lấn sang phạm vi các ticket 01, 02, 03.
- Tuyệt đối không gắn `content-visibility: auto` lên các phần tử nằm trong khung nhìn đầu tiên (above-the-fold), luôn đi kèm `contain-intrinsic-size` và fallback `@supports not (content-visibility: auto)`.
- Đảm bảo `touch-action: manipulation` không ảnh hưởng tới cử chỉ vuốt quay lại trang con hay vuốt đóng Sheet.
- Áp dụng TDD (viết test trước theo Seam 3) và chạy `npm run verify` xanh 100%.
- Kiểm tra giao diện trên cổng preview mới ở kích thước mobile (`390x844`) và xem ảnh chụp màn hình trước khi báo hoàn thành.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```

---

### Đợt 2 — Ticket 03: Tự host font `.woff2` subset, `bfcache`, ảnh Kho nguyên liệu & tinh giản precache PWA *(chạy sau Ticket 02)*

- **Model gợi ý:** `Gemini 4 Carbon (High)` (hạng **Mạnh** — thay thế: `Claude Medium` / `Claude Opus 5.5`)

```text
/implement .scratch/mobile-performance-v2/issues/03-tu-host-font-woff2-bfcache-anh-nguyen-lieu-va-precache.md

Trước khi code, hãy đọc kỹ:
- .scratch/mobile-performance-v2/spec.md
- docs/adr/0001-local-first-cloudflare-free-tier.md
- GLOSSARY.md
- AGENTS.md
- docs/UI_ARCHITECTURE_GUIDE.md

Lưu ý bắt buộc:
- Chỉ làm đúng phạm vi Ticket 03 (chạy sau khi Ticket 02 đã hoàn thành).
- Giữ nguyên import `framework7/css/bundle` theo guardrail trong `AGENTS.md`, chỉ inline CSS tối thiểu của màn chờ vào `index.html`.
- Kiểm tra kỹ tiếng Việt có dấu trên font `.woff2` tự host và bộ ký tự số/đơn vị trên `.tabular-nums`, kèm `font-size-adjust: from-font`.
- Áp dụng TDD (viết test trước theo Seam 1 & Seam 3) và chạy `npm run verify` xanh 100%.
- Bắt buộc mở bản build trên một cổng preview hoàn toàn mới (tránh cache Service Worker cũ), chụp màn hình kiểm tra hiển thị tiếng Việt, số liệu và ảnh thu nhỏ Kho nguyên liệu qua `read_file` trước khi báo hoàn thành.
- Khi xong: đổi `Status:` trong file ticket thành `resolved` và cập nhật dòng tương ứng trong `.scratch/README.md`.
```
