// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

describe('Cấu trúc bữa ăn 2/3/4 & Co giãn có chọn lọc trên tab Thực đơn', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-12-01T08:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      earlyBirdFreeMode: false,
      wallet: {
        ...fresh.wallet,
        trialStartedAt: '2020-01-01T00:00:00.000Z',
        proExpiresAt: null,
      },
      toast: null,
      onboardingCompleted: true,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('cho phép chọn 2/3/4 bữa miễn phí 100% trên tab Thực đơn, bảo toàn dấu tích đã ăn và hiển thị đúng số thẻ bữa', () => {
    const { container } = render(<App />);

    const mealTabLink = container.querySelector('a[data-tab="#view-mealplan"]')!;
    fireEvent.click(mealTabLink);

    const structureTablist = screen.getByRole('tablist', { name: /Cấu trúc bữa ăn/i });
    expect(structureTablist).toBeInTheDocument();

    // Đánh dấu bữa trưa đã ăn (index 1 trong 4 bữa)
    const firstLunchName = useAppStore.getState().days[0].meals[1].name;
    fireEvent.click(screen.getByRole('button', { name: `Đánh dấu đã ăn ${firstLunchName}` }));
    expect(useAppStore.getState().days[0].meals[1].eaten).toBe(true);

    // Chuyển sang 3 bữa
    fireEvent.click(screen.getByRole('tab', { name: '3 bữa' }));
    expect(container.querySelectorAll('#view-mealplan .fm-meal-card')).toHaveLength(3);
    expect(useAppStore.getState().mealStructure).toBe(3);
    expect(useAppStore.getState().days[0].meals[1].eaten).toBe(true);

    // Chuyển sang 2 bữa
    fireEvent.click(screen.getByRole('tab', { name: '2 bữa' }));
    expect(container.querySelectorAll('#view-mealplan .fm-meal-card')).toHaveLength(2);
    expect(useAppStore.getState().mealStructure).toBe(2);
    expect(useAppStore.getState().days[0].meals[0].eaten).toBe(true);

    // Chuyển lại 4 bữa
    fireEvent.click(screen.getByRole('tab', { name: '4 bữa' }));
    expect(container.querySelectorAll('#view-mealplan .fm-meal-card')).toHaveLength(4);
    expect(useAppStore.getState().mealStructure).toBe(4);
  });
});
