---
name: ios-bento-pwa-architecture
description: >-
  Complete, production-tested blueprint for building mobile-first Editorial iOS
  Bento PWA apps with React 19, TypeScript, Vite 6 + vite-plugin-pwa,
  Framework7 v9 (theme="ios"), Motion (Framer Motion), Zustand v5, Zod v3, and
  Vitest v3. Use whenever creating a new mobile-first iOS-style web app,
  scaffolding a PWA with Framework7 iOS, or applying this Editorial Bento design
  system, motion presets, React Native (Expo) portability layering, and hard-won
  Framework7 v9 / Zod / Vitest guardrails without re-discovering pitfalls.
---

# Editorial iOS Bento PWA Architecture

Use this skill as a **zero-detour execution blueprint** when building mobile-first web apps or PWAs with an authentic iOS Editorial Bento aesthetic, smooth non-distracting motion, and clean React Native (Expo) portability.

## 1. Fixed Tech Stack

Install and pin this exact stack (no Tailwind CSS utility resets alongside Framework7):

- **UI Shell**: `react@^19.0.0`, `react-dom@^19.0.0`, `framework7@^9.4.0`, `framework7-react@^9.4.0`, `framework7-icons@^5.0.5`
- **Motion**: `motion@^14.14.0` (`motion/react`)
- **State & Validation**: `zustand@^5.0.3`, `zod@^3.24.2`
- **Build & PWA**: `vite@^6.2.0`, `@vitejs/plugin-react@^4.4.0`, `vite-plugin-pwa@^1.0.0`, `typescript@^5.8.2`
- **Testing**: `vitest@^3.0.8`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom@^6.6.3` (pin `^6.6.3` for `vitest@^3` compatibility)

## 2. 5-Layer React-Native-Portable Architecture

Keep UI as a **thin presentation shell** so business logic, state, and storage can be copied straight to React Native (Expo):

| Layer | Path | Rules |
| :--- | :--- | :--- |
| **Core Algorithms** | `src/core/` | Pure TypeScript only. **Zero** imports from `framework7`, `motion/react`, `window`, `document`, or CSS. |
| **Domain & Config** | `src/types/`, `src/config/` | Shared domain interfaces, constants, and `motion.ts` (only `import type { Variants } from 'motion/react'`). |
| **Storage & Schema** | `src/storage/` | Zod schemas + `StorageAdapter` (`getItem`, `setItem`) wrapping `localStorage` on web (swappable with MMKV/AsyncStorage). |
| **Store & Headless Hooks** | `src/store/`, `src/features/*/use*.ts` | Zustand store + derived state/action hooks. **Zero** JSX, DOM, or Framework7 imports. |
| **Thin UI Shell** | `src/components/`, `src/features/*/*.tsx`, `src/styles/` | Framework7 React (`theme="ios"`) + `motion/react` + modular CSS. No business math inside JSX. |

## 3. Editorial iOS Bento Design System

1. **Color & Surface Philosophy**:
   - **Light**: Warm editorial paper background (`#f6f5f1`), crisp white cards (`#ffffff`), subtle warm surface (`#efede6`), ink `#111315`, muted `#666c75`, emerald accent `#12b76a`.
   - **Dark (`html.dark`)**: Deep obsidian (`#0b0d10`), elevated card (`#14171d`), translucent hairlines (`rgba(255,255,255,0.08)`), text `#f8fafc`, muted `#8e95a2`, accent `#22c55e`.
2. **Typography & Strict 7-Step Scale**:
   - **Text**: `Be Vietnam Pro` (`--f7-font-family`).
   - **Numbers**: `Space Grotesk` + `font-variant-numeric: tabular-nums` (`.tabular-nums`, `--fm-font-num`) for all prices, counters, calories, weights, and timers.
   - **Scale**: `11px` (`micro`) · `12px` (`caption`) · `13px` (`body-sm`) · `15px` (`body`) · `17px` (`title`) · `22px` (`num-md`) · `28px` (`display`).
   - **Weights**: `400` (notes), `500` (secondary body), `600` (item titles/labels), `700` (headings & hero numbers). **Never use `font-weight: 800`**.
3. **Clean Iconography (Zero Emojis)**:
   - **Never** render raw emojis (`🔥`, `✅`, `⚠️`) or loose text symbols (`•`, `·`, `→`, `↗`, `✓`) in UI labels or buttons.
   - Use crisp `1.75px–1.9px` stroke inline SVG icons (`src/components/ui/ModernIcons.tsx`) or verified `framework7-icons` glyphs.
4. **Layout Shell & Navigation**:
   - **Desktop (`>= 521px`)**: Centered `408px` phone frame (`height: min(872px, 94dvh)`, `border-radius: 46px`, `transform: translateZ(0)`).
   - **Mobile (`<= 520px`)**: Full-bleed `100vw × 100dvh`.
   - **Main Tabs**: `<Page noNavbar>` + sticky frosted `<header className="app-topbar">` (eyebrow + dot + heading + right action pills).
   - **Subpages**: `<Page noNavbar>` + sticky frosted `<header className="app-subpage-bar">` (circular back button + title).
   - **Bottom Navigation**: Custom concentric floating dock (`.app-dock`) placed **outside `</Views>`** at `z-index: 5500` with a sliding active pill (`motion` `layoutId`).
   - **Toast**: Centered pill (`.app-toast-layer`) floating just above the dock (`bottom: calc(86px + var(--f7-safe-area-bottom, 0px))`, `z-index: 9500`) with inverted high-contrast theme colors.
5. **Forms, Inputs & End-User Copy**:
   - Replace clunky native `<select>` inside sheets with **2-column pill selector grids**.
   - Use `type="text" inputMode="numeric"` with live thousand-separator formatting (e.g. `275.000`) for currency/numeric inputs, and always accept **human-friendly market units** (kg/lít/quả, never per-gram).
   - Write crisp, natural **end-user copy**—never expose internal system mechanics or technical jargon in UI labels/subtitles.

## 4. Modern, Non-Distracting Motion System

Use a single shared preset in `src/config/motion.ts`:
- **Easing**: `MOTION_EASE = [0.22, 1, 0.36, 1]` (smooth iOS/Linear deceleration, zero bouncy overshoot).
- **Container**: `staggerChildren: 0.042`, `delayChildren: 0.02`.
- **Widget Item**: `opacity: 0 -> 1`, `y: 10 -> 0`, `scale: 0.985 -> 1`, `duration: 0.34`.
- **Tap Feedback**: `WIDGET_TAP = { scale: 0.975 }`.
- **Tab Replay Pattern**: Framework7 keeps `<View tab>` nodes mounted in the DOM. Pass `isActive={activeTab === '...'}` to each tab page and bind `initial="hidden" animate={isActive ? 'visible' : 'hidden'}` on the page's `<motion.div variants={widgetContainerVariants}>` wrapper so widgets smoothly re-stagger on tab switch without remounting Framework7 DOM.

## 5. References (Read Only When Needed)

- **Drop-in Tokens, Modular CSS & `motion.ts`**: Read [design-tokens-and-css.md](./references/design-tokens-and-css.md) when scaffolding `src/styles/` and `src/config/motion.ts`.
- **Hard-Won `/learn` Guardrails & Framework7 v9 Pitfalls**: Read [f7-pitfalls-and-patterns.md](./references/f7-pitfalls-and-patterns.md) before writing Framework7 components, `<Sheet>` modals, `<Toggle>` switches, Zod schemas, or Vitest integration tests.

## 6. Mandatory Verification Protocol

Before reporting any feature or app complete:
1. Run `npm run verify` (`tsc --noEmit && vitest run && vite build`) — must exit `0` with 0 TypeScript errors and all tests passing.
2. Verify PWA/UI on a **fresh preview port** (to bypass stale `vite-plugin-pwa` Service Worker caches).
3. Inspect live browser screenshots at **Mobile (`390×844`)** and **Desktop (`1280×820`)** across both **Light and Dark modes** directly via `read_file`, confirming 0 console errors and clean visual alignment.
