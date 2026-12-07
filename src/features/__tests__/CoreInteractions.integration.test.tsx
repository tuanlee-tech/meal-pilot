// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../f7-init';
import { useAppStore } from '../../store/useAppStore';
import { App } from '../../App';
import { f7 } from 'framework7-react';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

describe('Tương tác cốt lõi (characterization trên lite-bundle)', () => {
  afterEach(() => {
    cleanup();
  });

  it('sheet profile, stepper, sheet metric, sheet price, dark toggle, sortable', async () => {
    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);

    // Profile sheet từ nút Vận động (tab Dashboard đang active)
    const profileBtn = screen.getByRole('button', { name: /Vận động/i });
    expect(profileBtn).not.toBeNull();
    fireEvent.click(profileBtn);
    await waitFor(() => expect(f7.sheet.get('.fm-profile-sheet')).toBeDefined());

    // Stepper tăng/giảm số buổi tập trong profile sheet
    const stepperPlus = container.querySelector('.stepper-button-plus');
    expect(stepperPlus).not.toBeNull();
    fireEvent.click(stepperPlus!);
    const stepperMinus = container.querySelector('.stepper-button-minus');
    expect(stepperMinus).not.toBeNull();

    // Metric sheet từ nút Ghi cân (mini-tile is-weight, không phải nút đóng sheet)
    const metricBtn = container.querySelector('button.fm-mini-tile.is-weight');
    expect(metricBtn).not.toBeNull();
    fireEvent.click(metricBtn!);
    await waitFor(() => expect(f7.sheet.get('.fm-metric-sheet')).toBeDefined());

    // Dark toggle trong tab Tài khoản
    const walletTab = container.querySelector('a[data-tab="#view-wallet"]');
    expect(walletTab).not.toBeNull();
    fireEvent.click(walletTab!);
    const darkToggle = f7.toggle.get('#view-wallet .toggle');
    expect(darkToggle).toBeDefined();
    fireEvent.click(darkToggle.el);
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // Sortable trong tab Thực đơn
    const mealTab = container.querySelector('a[data-tab="#view-mealplan"]');
    expect(mealTab).not.toBeNull();
    fireEvent.click(mealTab!);
    const sortBtn = screen.getByRole('button', { name: /Sắp xếp thứ tự bữa ăn/i });
    expect(sortBtn).toBeInTheDocument();
    fireEvent.click(sortBtn);
    expect(container.querySelector('.list.sortable.sortable-enabled')).toBeInTheDocument();

    // PriceSheetModal từ nút sửa đơn giá đầu tiên trong tab Mua sắm
    const groceryTab = container.querySelector('a[data-tab="#view-grocery"]');
    expect(groceryTab).not.toBeNull();
    fireEvent.click(groceryTab!);
    const priceEditBtn = container.querySelector('#view-grocery .fm-price-edit-btn');
    expect(priceEditBtn).not.toBeNull();
    fireEvent.click(priceEditBtn!);
    await waitFor(() => expect(f7.sheet.get('.fm-price-sheet')).toBeDefined());
  });
});
