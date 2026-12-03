# Framework7 v9 iOS, UX, Zod & Vitest Guardrails (`/learn` Runbook)

Follow these battle-tested rules to avoid costly debugging detours.

---

## 1. Framework7 v9 iOS Layout & Component Traps

- **Button `width: 100%` Trap**: Framework7 CSS forces `width: 100%` on `<button>` inside several containers, crushing pill button text into vertical columns. Always keep `button:not(.button) { width: auto; }` in `base.css` and `width: auto !important; flex: 0 0 auto !important; white-space: nowrap;` on pill buttons.
- **`BottomDock` Occluded by `.views`**: Framework7 sets `z-index: 5000` on `.views` and `.view`. Always render `<BottomDock />` **outside `</Views>`** as a sibling inside `<F7App>`, set `.app-dock { z-index: 5500; }` (above `.views` `5000`, below `.sheet-backdrop` `11000`), and keep `transform: translateZ(0)` on `#root` on desktop so `position: absolute` anchors inside the phone frame.
- **Tabbar Bottom Padding**: Never let fixed bottom navigation overlap bottom action buttons. Always keep:
  ```css
  .views.tabs .page-content {
    padding-bottom: calc(92px + var(--f7-safe-area-bottom, 0px)) !important;
  }
  ```
- **`<Sheet>` Modal Close Reliability**: Do **not** enable `swipeToClose` or `push` on `<Sheet>` (they cause stuck backdrops/broken closes in React). Always use `backdrop closeByBackdropClick` and call `f7?.sheet?.close('.my-sheet-class')` inside close/submit handlers.
- **Oval `<Toggle>` Knob Fix**: Framework7 v9 iOS hardcodes `width: 38px` on `.ios .toggle-icon`, stretching the knob when resized. Always override `.ios .toggle-icon` with `width: calc(var(--f7-toggle-height) - 4px); height: calc(var(--f7-toggle-height) - 4px); border-radius: 50%;`.
- **Lists & Reordering**: Always pass `mediaList` to `<List>` whenever `<ListItem>` renders `subtitle`. Pass `sortableMoveElements={false}` when React state controls list order.
- **Collapsible Full-Viewport Day Picker (No Horizontal Overflow)**: Avoid horizontal `overflow-x: auto` day strips (`58px` chips overflow off `390px` viewports and hide `CN`/Sunday). Instead, use a collapsible full-width bar that expands into a `grid-template-columns: repeat(4, minmax(0, 1fr))` drawer showing all 7 days cleanly inside the viewport.
- **Motion `AnimatePresence` + Search Input Pitfall**: Never include live `searchQuery` in the `key` of an `<AnimatePresence mode="wait">` list container (rapid typing leaves the list stuck empty during exit transitions). Also use `type="text"` instead of `type="search"` when providing a custom clear `×` button to avoid duplicate browser cancel icons.
- **Verify `framework7-icons` Glyphs**: Check `node_modules/framework7-icons/react/esm/` before importing icon names (e.g. `wallet_fill` and `heart_fill` exist; `crown_fill` or `scalemass_fill` do not), or prefer custom SVG icons in `ModernIcons.tsx`.

---

## 2. Mobile UX & Form Patterns

- **2-Tier Spotlight Cards**: When a spotlight card has a `68px` thumbnail, dish title, and CTA button (e.g. "Ăn xong"), place `[Thumbnail + Text]` on the top row and the CTA button in a subtle top-bordered footer row—never cram all three onto one horizontal line.
- **Scoped Sub-Filters & Per-Day Grocery Progress**: When a tab has sub-filters (e.g., `Nửa tuần` batch filter), guard the filter predicate by the active parent mode (`mode === 'split_2'`) so switching to `Cả tuần` or `Theo ngày` never hides all items. Track purchased state per `(ingredientId, dayIndex)` (`${id}@day${d}`) so checking an item for 1–2 days in `Theo ngày` shows accurate partial progress bars (`Đã mua X / Y (%)`) in `Cả tuần` / `Nửa tuần` rather than falsely marking the whole week complete.

- **Replace Native `<select>` Inside Sheets**: Browser native `<select>` dropdowns look jarring inside dark/light iOS sheets and render duplicate triangles. Replace short option lists with a **2-column pill selector grid** (`border-radius: 12px`, active border/accent highlight).
- **Auto-Formatted Currency & Numeric Inputs**: Use `type="text" inputMode="numeric"` (not `type="number"`) so mobile devices show the numeric keypad while allowing live thousand-separator formatting (e.g. `275.000`). Strip non-digits on parse.
- **Market-Friendly Units**: Never ask end users for prices per `1g` or `1ml`. Display and edit in natural market units (`VNĐ/kg`, `VNĐ/lít`, `VNĐ/quả`) with quick-adjust pills (`-10.000đ`, `+10.000đ`, `+50.000đ`), converting to base units in `src/core/`.
- **Separate Touch Zones on List Rows**: When a list row has both a completion checkbox and an editable price/value badge, isolate them into distinct touch targets (`.check-zone` vs `.price-edit-btn`) so tapping to edit never toggles completion.
- **Thumbnail Interaction Split**:
  - **Primary list cards**: Clickable thumbnail (`role="button"`) opening a full-size preview modal/lightbox.
  - **Summary/focus cards**: View-only thumbnail (`pointer-events: none` or plain `<img>` with clean fallback) when previewing isn't needed.
- **End-User Copywriting**: Never surface internal implementation rules or system mechanics in UI labels/subtitles (e.g., avoid phrases like `(Không trần)` or quota mechanics; write human-friendly copy like `Tặng mỗi lượt mời bạn`).

---

## 3. Data, Testing & PWA Verification Traps

- **Zod Schema Defaults**: In Zod v3, always place `.optional().default(...)` **before** `.transform(...)`, otherwise Zod skips default injection or fails type inference.
- **Vitest + Framework7 `jsdom` Setup**:
  - Pin `@testing-library/jest-dom@^6.6.3` when using `vitest@^3`.
  - Import `f7-init` and stub `window.matchMedia`, `Element.prototype.scrollTo`, and `window.ResizeObserver` in `jsdom` integration tests rendering Framework7 React.
- **Stale PWA Service Worker Cache**: After rebuilding with `vite-plugin-pwa`, always verify visual changes on a **fresh preview port** (or dev server) and inspect captured screenshots via `read_file`—never trust a cached `localhost` port serving an old Service Worker.

---

## 4. React Native (Expo) Component Mapping

When porting the thin UI shell to Expo:
- `BottomDock` -> Expo Router `<Tabs>` (`expo-blur` + `react-native-reanimated`)
- `SegmentedTabs` (`layoutId`) -> `Animated.View` / `moti` sliding pill
- `FloatingToast` -> Animated bottom pill above TabBar
- `<Sheet>` modals -> `@gorhom/bottom-sheet`
- Thumbnails / Image Modal -> `expo-image` (`contentFit="cover"`) + modal viewer
- SVG Charts -> `react-native-svg` (reuse pure coordinate math)
