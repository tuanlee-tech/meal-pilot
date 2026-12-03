# Drop-in Design Tokens, Modular CSS & Motion Presets

Organize `src/styles/app-ios.css` as a strict `@import` barrel in this exact order:
1. `./tokens.css`
2. `./base.css`
3. `./shell.css`
4. `./components.css`
5. `./features/*.css`

---

## 1. `src/styles/tokens.css`

```css
/* Design tokens: light + dark */
:root {
  --f7-font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, sans-serif;
  --app-font-num: 'Space Grotesk', 'Be Vietnam Pro', -apple-system, sans-serif;

  /* Strict 7-step Editorial Type Scale */
  --app-text-micro: 11px;
  --app-text-caption: 12px;
  --app-text-body-sm: 13px;
  --app-text-body: 15px;
  --app-text-title: 17px;
  --app-text-num-md: 22px;
  --app-text-display: 28px;

  /* Framework7 List & BlockTitle overrides */
  --f7-list-font-size: 14px;
  --f7-list-item-after-font-size: 13px;
  --f7-block-title-font-size: 13px;
  --f7-block-title-font-weight: 600;
  --f7-theme-color: #12b76a;
  --f7-theme-color-rgb: 18, 183, 106;
  --f7-theme-color-shade: #039855;
  --f7-theme-color-tint: #32d583;
  --f7-ios-primary: #12b76a;

  --f7-page-bg-color: #f6f5f1;
  --f7-bars-bg-color: rgba(246, 245, 241, 0.88);
  --f7-bars-translucent-opacity: 0.9;
  --f7-list-bg-color: #ffffff;
  --f7-card-bg-color: #ffffff;
  --f7-card-border-radius: 24px;
  --f7-list-inset-border-radius: 22px;
  --f7-sheet-bg-color: #f6f5f1;

  --app-surface: #ffffff;
  --app-surface-subtle: #efede6;
  --app-border: rgba(17, 19, 21, 0.08);
  --app-shadow: 0 2px 6px rgba(17, 19, 21, 0.02), 0 12px 28px -8px rgba(17, 19, 21, 0.055);
  --app-text-primary: #111315;
  --app-text-muted: #666c75;
  --app-topbar-bg: rgba(246, 245, 241, 0.88);

  --app-cta-bg: #111315;
  --app-cta-ink: #ffffff;

  --app-dock-bg: rgba(255, 255, 255, 0.92);
  --app-dock-border: rgba(17, 19, 21, 0.09);
  --app-dock-shadow: 0 14px 36px rgba(17, 19, 21, 0.12), 0 2px 8px rgba(17, 19, 21, 0.05);
  --app-dock-active-bg: #111315;
  --app-dock-active-ink: #ffffff;
}

.dark,
html.dark {
  --f7-theme-color: #22c55e;
  --f7-theme-color-rgb: 34, 197, 94;
  --f7-theme-color-shade: #16a34a;
  --f7-theme-color-tint: #4ade80;
  --f7-ios-primary: #22c55e;

  --f7-page-bg-color: #0b0d10;
  --f7-bars-bg-color: rgba(11, 13, 16, 0.84);
  --f7-list-bg-color: #14171d;
  --f7-list-item-border-color: rgba(255, 255, 255, 0.07);
  --f7-card-bg-color: #14171d;
  --f7-block-title-text-color: #8e95a2;
  --f7-sheet-bg-color: #111419;

  --app-surface: #14171d;
  --app-surface-subtle: rgba(255, 255, 255, 0.07);
  --app-border: rgba(255, 255, 255, 0.08);
  --app-shadow: 0 14px 34px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.05);
  --app-text-primary: #f8fafc;
  --app-text-muted: #8e95a2;
  --app-topbar-bg: rgba(11, 13, 16, 0.84);

  --app-cta-bg: #22c55e;
  --app-cta-ink: #051b0d;

  --app-dock-bg: rgba(22, 25, 32, 0.88);
  --app-dock-border: rgba(255, 255, 255, 0.1);
  --app-dock-shadow: 0 20px 44px rgba(0, 0, 0, 0.62);
  --app-dock-active-bg: #f8fafc;
  --app-dock-active-ink: #0b0d10;
}
```

---

## 2. `src/styles/base.css`

```css
html,
body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  font-family: var(--f7-font-family);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.tabular-nums {
  font-family: var(--app-font-num);
  font-variant-numeric: tabular-nums;
}

/* Prevent Framework7 from stretching custom buttons to 100% width */
button:not(.button) {
  width: auto;
  max-width: 100%;
  font-family: inherit;
}

.page-content,
.app-h-scroll {
  scrollbar-width: none;
  -ms-overflow-style: none;
  -webkit-overflow-scrolling: touch;
}

.page-content::-webkit-scrollbar,
.app-h-scroll::-webkit-scrollbar {
  display: none;
}

/* Keep fixed floating dock clear of bottom action buttons */
.views.tabs .page-content {
  padding-bottom: calc(92px + var(--f7-safe-area-bottom, 0px)) !important;
}

.app-page-end {
  padding-bottom: 24px;
}
```

---

## 3. `src/styles/shell.css`

```css
@media (min-width: 521px) {
  body {
    display: flex;
    align-items: center;
    justify-content: center;
    background: #e7e5de;
    transition: background-color 0.25s ease;
  }

  html.dark body {
    background: radial-gradient(circle at 28% 18%, #121820 0%, #060709 68%);
  }

  #root {
    width: 408px;
    height: min(872px, 94dvh);
    border-radius: 46px;
    overflow: hidden;
    position: relative;
    transform: translateZ(0);
    box-shadow:
      0 28px 80px rgba(17, 19, 21, 0.14),
      0 0 0 1px rgba(17, 19, 21, 0.08);
  }

  html.dark #root {
    box-shadow:
      0 36px 96px rgba(0, 0, 0, 0.72),
      0 0 0 1px rgba(255, 255, 255, 0.1);
  }
}

@media (max-width: 520px) {
  #root {
    width: 100vw;
    height: 100dvh;
    position: relative;
  }
}

/* Concentric Floating Dock (render outside </Views>, above .views z-index: 5000) */
.app-dock {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: calc(12px + var(--f7-safe-area-bottom, 0px));
  z-index: 5500;
  height: 64px;
  padding: 6px;
  box-sizing: border-box;
  border-radius: 32px;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
  align-items: center;
  background: var(--app-dock-bg);
  backdrop-filter: saturate(190%) blur(24px);
  -webkit-backdrop-filter: saturate(190%) blur(24px);
  border: 1px solid var(--app-dock-border);
  box-shadow: var(--app-dock-shadow);
}

.app-dock-btn {
  position: relative;
  height: 52px;
  border-radius: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  color: var(--app-text-muted);
  transition: color 0.18s ease;
  -webkit-tap-highlight-color: transparent;
}

.app-dock-btn.is-active {
  color: var(--app-dock-active-ink);
}

.app-dock-active-pill {
  position: absolute;
  inset: 0;
  border-radius: 26px;
  background: var(--app-dock-active-bg);
  z-index: 0;
}

.app-dock-item-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
}

.app-dock-label {
  font-size: var(--app-text-micro);
  font-weight: 600;
  letter-spacing: -0.01em;
}
```

---

## 4. `src/styles/components.css` (Core Shared Primitives)

```css
/* Sticky Frosted Topbar & Subpage Bar */
.app-topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 18px 12px;
  background: var(--app-topbar-bg);
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
}

.app-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--app-text-micro);
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--app-text-muted);
}

.app-eyebrow-dot {
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background: var(--f7-theme-color);
}

.app-page-heading {
  margin: 2px 0 0;
  font-size: var(--app-text-display);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.12;
  color: var(--app-text-primary);
}

button.app-cta-pill,
.app-cta-pill {
  width: auto !important;
  min-width: max-content;
  height: 36px;
  padding: 0 14px;
  border-radius: 9999px;
  border: none;
  background: var(--app-cta-bg);
  color: var(--app-cta-ink);
  font-size: var(--app-text-body-sm);
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  white-space: nowrap;
  flex: 0 0 auto !important;
  cursor: pointer;
}

/* Compact Framework7 iOS Toggle (true circular 24x24px knob) */
.toggle {
  --f7-toggle-width: 46px;
  --f7-toggle-height: 28px;
}

.ios .toggle-icon {
  width: calc(var(--f7-toggle-height) - 4px);
  height: calc(var(--f7-toggle-height) - 4px);
  border-radius: 50%;
}

.ios .toggle:has(input[type='checkbox']:checked) {
  --f7-toggle-knob-tx: calc(var(--f7-toggle-width) - var(--f7-toggle-height));
}

/* Editorial Action Buttons */
button.app-btn-primary,
.app-btn-primary {
  width: 100% !important;
  height: 48px;
  padding: 0 18px;
  border-radius: 9999px;
  border: none;
  background: var(--app-cta-bg);
  color: var(--app-cta-ink);
  font-size: var(--app-text-body);
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
}

/* Floating Toast above BottomDock */
.app-toast-layer {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: calc(86px + var(--f7-safe-area-bottom, 0px));
  z-index: 9500;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.app-toast-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(340px, 100%);
  padding: 10px 16px;
  border-radius: 9999px;
  background: rgba(17, 19, 21, 0.92);
  color: #ffffff;
  font-size: var(--app-text-body-sm);
  font-weight: 600;
  line-height: 1.3;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
}

.dark .app-toast-pill {
  background: rgba(244, 246, 248, 0.94);
  color: #0b0d10;
}
```

---

## 5. `src/config/motion.ts`

```ts
import type { Variants } from 'motion/react';

/** Smooth iOS / Linear deceleration curve (no bouncy overshoot). */
export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const WIDGET_TAP = { scale: 0.975 } as const;

export const widgetContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.042,
      delayChildren: 0.02,
    },
  },
};

export const widgetItemVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 10,
    scale: 0.985,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.34,
      ease: MOTION_EASE,
    },
  },
};
```
