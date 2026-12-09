# MealPilot — Engineering & Framework7 iOS Guardrails

## UI & Framework7 v9 iOS Invariants
- Use `framework7-react` + `framework7/css/bundle` + `src/styles/app-ios.css` (`theme="ios"`) exclusively for UI; never re-introduce Tailwind utility resets or ad-hoc card/modal wrappers that conflict with Framework7 hairlines and translucency.
- Keep `.views.tabs .page-content` bottom padding at `calc(92px + var(--f7-safe-area-bottom, 0px))` so fixed bottom Tabbar never overlaps action buttons.
- Always verify `framework7-icons` glyph names exist under `node_modules/framework7-icons/react/esm/` before using them (e.g. use `wallet_fill` and `heart_fill`, not `crown_fill` or `scalemass_fill`).
- Enable `mediaList` on `<List>` whenever `<ListItem>` renders `subtitle`, and set `sortableMoveElements={false}` when React state controls list order.
- Use a collapsible full-viewport day picker (`.fm-day-picker-bar` + `.fm-day-grid` `repeat(4, minmax(0, 1fr))`) so all 7 days (`Thứ 2`–`Chủ Nhật`) fit inside `390px` with zero horizontal overflow.

## UI Copy & End-User Presentation Guardrails
- **Never expose internal system mechanics on end-user UI**: Do not mention storage isolation, local persistence, env var names, backend service names, file formats, or internal image processing (forbidden examples: `"Dữ liệu tách biệt theo tài khoản (Google)"`, `"tách hồ sơ"`, `"lưu cục bộ"`, `"VITE_SUPABASE_URL"`, `"Supabase Storage"`, `"IndexedDB"`, `"iOS PWA"`, `"JSON"`, `"WebP"`, `"cắt vuông 1:1 và nén nhẹ"`). Describe user-facing value/outcomes only, or omit when self-evident.
- **Never duplicate information already visible on the same screen/adjacent card**: Do not repeat balances, statuses, or labels across neighboring cards (e.g., repeating `"Hiện có X điểm tích lũy"` when the wallet card immediately above already shows the balance).
- **Keep tier/plan labels concise on summary cards**: Show only the short tier name (`Early Bird`, `Pro`, `Dùng thử`, `Cơ bản`) on summary widgets and link to `/plans/` for full details.

## Testing, Zod & PWA Verification
- Pin `@testing-library/jest-dom@^6.6.3` when running `vitest@^3`.
- In Zod schemas, always place `.optional().default('...')` before `.transform(...)`.
- In `jsdom` integration tests rendering Framework7 React, import `f7-init` and stub `window.matchMedia`, `Element.prototype.scrollTo`, and `window.ResizeObserver`.
- After rebuilding a PWA with `vite-plugin-pwa`, verify visual changes on a fresh preview port (to avoid stale Service Worker cache) and inspect captured screenshots directly via `read_file` before reporting completion.

## UI & React Native Portability Reference
- Read [docs/UI_ARCHITECTURE_GUIDE.md](docs/UI_ARCHITECTURE_GUIDE.md) before modifying UI components or porting features to React Native (Expo). Keep `src/core/`, `src/types/`, `src/config/`, `src/store/`, and `src/features/*/use*.ts` free of DOM/Framework7 imports.

## Agent skills

### Issue tracker

Ticket và spec lưu dạng file markdown cục bộ trong `.scratch/<feature-slug>/` (commit lên Git, không dùng GitHub Issues). See `docs/agents/issue-tracker.md`.

### Triage labels

Dùng 5 nhãn mặc định: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix` (ghi ở dòng `Status:` đầu mỗi ticket). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: một `GLOSSARY.md` ở gốc repo + ADR trong `docs/adr/`. See `docs/agents/domain.md`.

### Model routing

Mỗi ticket có dòng `Model tier:` (Nhẹ/Vừa/Mạnh), chấm theo skill riêng `model-routing`. Bảng quy đổi hạng → tên model: `docs/agents/model-routing.md`.
