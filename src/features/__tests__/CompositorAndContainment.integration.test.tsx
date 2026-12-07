// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { flushPendingAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

describe('Compositor GPU & Below-the-Fold CSS Containment', () => {
  afterEach(() => {
    flushPendingAppState();
    cleanup();
  });

  it('thanh tiến độ dùng transform: scaleX thay vì width và drawer dùng transform/opacity thay vì height', () => {
    useAppStore.getState().resetAllData();
    useAppStore.setState({ onboardingCompleted: true });
    const days = useAppStore.getState().days;
    const day0IngIds = new Set(days[0].meals.flatMap((m) => m.ingredients.map((i) => i.ingredientId)));
    const otherDaysIngIds = new Set(
      days.slice(1).flatMap((d) => d.meals.flatMap((m) => m.ingredients.map((i) => i.ingredientId))),
    );
    const partialIngId =
      Array.from(day0IngIds).find((id) => otherDaysIngIds.has(id)) ??
      days[0].meals[0].ingredients[0].ingredientId;
    useAppStore.getState().toggleGroceryChecked(partialIngId, [0]);
    useAppStore.getState().setGroceryMode('weekly_1');
    flushPendingAppState();

    const { container } = render(<App />);

    fireEvent.click(container.querySelector('a[data-tab="#view-mealplan"]')!);
    fireEvent.click(container.querySelector('a[data-tab="#view-grocery"]')!);
    fireEvent.click(container.querySelector('a[data-tab="#view-wallet"]')!);

    const macroFills = Array.from(container.querySelectorAll('.fm-macro-fill')) as HTMLElement[];
    const partialFills = Array.from(container.querySelectorAll('.fm-grocery-partial-fill')) as HTMLElement[];
    const walletFills = Array.from(container.querySelectorAll('.fm-wallet-progress-fill')) as HTMLElement[];

    expect(macroFills.length).toBeGreaterThanOrEqual(4);
    expect(partialFills.length).toBeGreaterThanOrEqual(1);
    expect(walletFills.length).toBeGreaterThanOrEqual(1);

    for (const el of [...macroFills, ...partialFills, ...walletFills]) {
      expect(el.style.width).toBe('');
      expect(el.style.transform).toMatch(/scaleX\(/);
    }

    fireEvent.click(container.querySelector('a[data-tab="#view-mealplan"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Tìm kiếm món ăn' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chọn ngày trong tuần' }));

    const searchWrap = container.querySelector('#view-mealplan .fm-search-wrap') as HTMLElement | null;
    const dayDrawer = container.querySelector('#view-mealplan .fm-day-grid-drawer') as HTMLElement | null;
    expect(searchWrap).toBeInTheDocument();
    expect(dayDrawer).toBeInTheDocument();
    expect(searchWrap!.style.height).toBe('');
    expect(dayDrawer!.style.height).toBe('');
  });

  it('chỉ áp dụng CSS containment cho các khối dưới màn hình đầu (tuyệt đối không đặt ở Dashboard)', () => {
    useAppStore.getState().resetAllData();
    useAppStore.setState({ onboardingCompleted: true });
    useAppStore.getState().setGroceryMode('weekly_1');
    flushPendingAppState();

    const { container } = render(<App />);

    expect(
      container.querySelectorAll(
        '#view-dashboard .fm-deferred-section, #view-dashboard .fm-deferred-meal-slot, #view-dashboard .fm-deferred-metric-row',
      ),
    ).toHaveLength(0);

    fireEvent.click(container.querySelector('a[data-tab="#view-mealplan"]')!);
    const mealCards = Array.from(container.querySelectorAll('#view-mealplan .fm-meal-card'));
    expect(mealCards.length).toBeGreaterThanOrEqual(4);
    mealCards.forEach((card, idx) => {
      const slotWrapper = card.closest('.fm-deferred-meal-slot');
      if (idx < 3) {
        expect(slotWrapper).toBeNull();
      } else {
        expect(slotWrapper).not.toBeNull();
      }
    });

    fireEvent.click(container.querySelector('a[data-tab="#view-grocery"]')!);
    const groceryCards = Array.from(
      container.querySelectorAll('#view-grocery .fm-grocery-card'),
    );
    expect(groceryCards.length).toBeGreaterThan(1);
    groceryCards.forEach((card, idx) => {
      const deferredSection = card.closest('.fm-deferred-section');
      if (idx === 0) {
        expect(deferredSection).toBeNull();
      } else {
        expect(deferredSection).not.toBeNull();
      }
    });
  });
});
