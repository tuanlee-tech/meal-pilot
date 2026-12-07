// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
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

describe('TabIsolation & Stagger De-Replay', () => {
  afterEach(() => {
    flushPendingAppState();
    cleanup();
  });

  it('giữ Framework7 <Page> cho cả 4 tab, trì hoãn mount lần đầu, 0 DOM mutation ở tab ẩn khi state đổi, và cập nhật đúng khi quay lại tab', async () => {
    useAppStore.getState().resetAllData();
    useAppStore.setState({ onboardingCompleted: true });
    flushPendingAppState();

    const { container } = render(<App />);

    expect(container.querySelector('#view-dashboard .page[data-name="dashboard"]')).not.toBeNull();
    expect(container.querySelector('#view-mealplan .page[data-name="mealplan"]')).not.toBeNull();
    expect(container.querySelector('#view-grocery .page[data-name="grocery"]')).not.toBeNull();
    expect(container.querySelector('#view-wallet .page[data-name="wallet"]')).not.toBeNull();

    expect(container.querySelectorAll('#view-grocery .fm-grocery-row')).toHaveLength(0);
    expect(container.querySelectorAll('#view-mealplan .fm-meal-card')).toHaveLength(0);

    fireEvent.click(container.querySelector('a[data-tab="#view-mealplan"]')!);
    expect(container.querySelectorAll('#view-mealplan .fm-meal-card').length).toBeGreaterThan(0);

    fireEvent.click(container.querySelector('a[data-tab="#view-grocery"]')!);
    expect(container.querySelectorAll('#view-grocery .fm-grocery-row').length).toBeGreaterThan(0);

    fireEvent.click(container.querySelector('a[data-tab="#view-dashboard"]')!);

    // Đợi các animation mount đầu tiên của Motion kết thúc hoàn toàn trước khi đo mutation
    await new Promise((resolve) => setTimeout(resolve, 600));

    const groceryView = container.querySelector('#view-grocery')!;
    const mealPlanView = container.querySelector('#view-mealplan')!;

    const groceryMutations: MutationRecord[] = [];
    const mealPlanMutations: MutationRecord[] = [];

    const groceryObserver = new MutationObserver((records) => groceryMutations.push(...records));
    const mealPlanObserver = new MutationObserver((records) => mealPlanMutations.push(...records));

    groceryObserver.observe(groceryView, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
    mealPlanObserver.observe(mealPlanView, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });

    const firstIngId = useAppStore.getState().days[0].meals[0].ingredients[0].ingredientId;
    act(() => {
      useAppStore.getState().toggleMealEaten(0, 0);
      useAppStore.getState().toggleGroceryChecked(firstIngId, [0]);
      useAppStore.getState().watchAdForPoints();
    });

    await act(async () => {
      await Promise.resolve();
    });

    groceryMutations.push(...groceryObserver.takeRecords());
    mealPlanMutations.push(...mealPlanObserver.takeRecords());
    groceryObserver.disconnect();
    mealPlanObserver.disconnect();

    expect(groceryMutations).toHaveLength(0);
    expect(mealPlanMutations).toHaveLength(0);

    fireEvent.click(container.querySelector('a[data-tab="#view-grocery"]')!);
    const updatedIndicators = container.querySelectorAll(
      '#view-grocery .fm-grocery-partial-wrap, #view-grocery .fm-check-circle.is-checked, #view-grocery .fm-check-circle.is-partial',
    );
    expect(updatedIndicators.length).toBeGreaterThan(0);
  });

  it('không reset .fm-page-end về opacity: 0 để chạy lại stagger khi chuyển qua lại giữa các tab', async () => {
    useAppStore.getState().resetAllData();
    useAppStore.setState({ onboardingCompleted: true });
    flushPendingAppState();

    const { container } = render(<App />);

    const dashPageEnd = container.querySelector('#view-dashboard .fm-page-end') as HTMLElement | null;
    expect(dashPageEnd).not.toBeNull();
    await waitFor(() => expect(dashPageEnd!.style.opacity).toBe('1'));

    fireEvent.click(container.querySelector('a[data-tab="#view-mealplan"]')!);
    const mealPageEnd = container.querySelector('#view-mealplan .fm-page-end') as HTMLElement | null;
    expect(mealPageEnd).not.toBeNull();
    await waitFor(() => expect(mealPageEnd!.style.opacity).toBe('1'));

    fireEvent.click(container.querySelector('a[data-tab="#view-dashboard"]')!);
    expect(mealPageEnd!.style.opacity).toBe('1');
    expect(dashPageEnd!.style.opacity).toBe('1');

    fireEvent.click(container.querySelector('a[data-tab="#view-mealplan"]')!);
    expect(dashPageEnd!.style.opacity).toBe('1');
    expect(mealPageEnd!.style.opacity).toBe('1');
  });
});
