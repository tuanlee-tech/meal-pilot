// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

afterEach(() => {
  cleanup();
});

describe('Wave 4a & 4b Integration — Kho món từ Thực đơn & Truy vết chéo Mua sắm', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-04-01T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      earlyBirdFreeMode: false,
      wallet: {
        ...fresh.wallet,
        trialStartedAt: '2025-01-01T00:00:00.000Z',
        proExpiresAt: null,
      },
      groceryMode: 'weekly_1',
      toast: null,
      pendingMealFocus: null,
    });
  });

  it('mở Kho món trực tiếp từ tab Thực đơn (miễn phí 100%) và hiển thị hợp nhất 24 món mặc định với mediaList', async () => {
    const { container } = render(<App />);

    const mealplanDockBtn = screen.getByRole('link', { name: /Thực đơn/i });
    fireEvent.click(mealplanDockBtn);

    const openCatalogBtn = await screen.findByRole('button', { name: 'Mở Kho món' });
    expect(openCatalogBtn).toBeInTheDocument();

    fireEvent.click(openCatalogBtn);

    await waitFor(() => {
      const catalogPage = container.querySelector('.page[data-name="custom-foods"]');
      expect(catalogPage).not.toBeNull();
      expect(catalogPage?.querySelector('[aria-busy="true"]')).toBeNull();
    });

    const catalogPage = container.querySelector('.page[data-name="custom-foods"]') as HTMLElement;
    expect(catalogPage.textContent).toContain('24');
    expect(catalogPage.querySelector('.media-list')).not.toBeNull();
  });

  it('từ tab Mua sắm mở rộng truy vết nguồn bữa ăn, bấm dòng truy vết nhảy thẳng sang tab Thực đơn đúng Ngày & Bữa, và xử lý Mua thiếu một phần trên UI', async () => {
    const { container } = render(<App />);

    // Chuyển sang tab Mua sắm
    const groceryDockBtn = screen.getByRole('link', { name: /Mua sắm/i });
    fireEvent.click(groceryDockBtn);

    const expandBtns = await screen.findAllByRole('button', { name: /Xem \d+ bữa dùng/i });
    expect(expandBtns.length).toBeGreaterThan(0);

    // Mở rộng truy vết cho nguyên liệu đầu tiên
    fireEvent.click(expandBtns[0]);

    const sourceRows = await screen.findAllByRole('button', { name: /^Mở /i });
    const traceRow = sourceRows.find((btn) => btn.getAttribute('aria-label') !== 'Mở Kho món');
    expect(traceRow).toBeDefined();

    // Tích chốt mua 100% nguyên liệu đầu tiên trên UI
    const checkZones = container.querySelectorAll('#view-grocery .fm-grocery-check-zone');
    expect(checkZones.length).toBeGreaterThan(0);
    fireEvent.click(checkZones[0]);

    // Tăng khẩu phần một bữa trong ngày 0..6 dùng nguyên liệu đó để kích hoạt Mua thiếu một phần
    const purchasedEntries = Object.keys(useAppStore.getState().purchasedGroceryAmounts);
    expect(purchasedEntries.length).toBe(1);
    const ingredientId = purchasedEntries[0].split('__')[0];

    act(() => {
      const days = useAppStore.getState().days;
      outer: for (let d = 0; d < days.length; d += 1) {
        for (let m = 0; m < days[d].meals.length; m += 1) {
          const meal = days[d].meals[m];
          const ingIdx = meal.ingredients.findIndex((i) => i.ingredientId === ingredientId);
          if (ingIdx >= 0) {
            useAppStore
              .getState()
              .setMealIngredientAmount(d, m, ingIdx, meal.ingredients[ingIdx].scaledAmount + 100);
            break outer;
          }
        }
      }
    });

    await waitFor(() => {
      expect(container.querySelector('#view-grocery')?.textContent).toContain('Mua thiếu một phần');
      expect(container.querySelector('#view-grocery')?.textContent).toContain('Cần mua thêm');
    });

    // Bấm vào dòng truy vết -> chuyển sang tab Thực đơn đúng Ngày & focus đúng Bữa
    fireEvent.click(traceRow!);

    await waitFor(() => {
      const mealplanView = container.querySelector('#view-mealplan');
      expect(mealplanView).not.toBeNull();
      const focusedCard = mealplanView?.querySelector('.fm-meal-card.is-focused-from-grocery');
      expect(focusedCard).not.toBeNull();
    });
  });

  it('truy vết ngược từ Tab Mua sắm khi buổi ăn có nhiều món vẫn nhảy đúng Ngày, Bữa và tô sáng đúng Món ăn', async () => {
    act(() => {
      useAppStore.getState().addMealSlotFood(0, 'lunch', 'food_ln_suon_cot_let');
    });

    const { container } = render(<App />);

    const groceryDockBtn = screen.getByRole('link', { name: /Mua sắm/i });
    fireEvent.click(groceryDockBtn);

    const expandBtns = await screen.findAllByRole('button', { name: /Xem \d+ bữa dùng/i });
    fireEvent.click(expandBtns[0]);

    const sourceRows = await screen.findAllByRole('button', { name: /^Mở /i });
    const traceRow = sourceRows.find((btn) => btn.getAttribute('aria-label') !== 'Mở Kho món');
    expect(traceRow).toBeDefined();

    fireEvent.click(traceRow!);

    await waitFor(() => {
      const mealplanView = container.querySelector('#view-mealplan');
      expect(mealplanView?.querySelector('.fm-meal-card.is-focused-from-grocery')).not.toBeNull();
      expect(mealplanView?.querySelector('.fm-dish-row.is-focused-from-grocery')).not.toBeNull();
    });
  });
});
