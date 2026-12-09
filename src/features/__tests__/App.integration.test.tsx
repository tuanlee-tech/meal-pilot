// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../f7-init';
import { useAppStore } from '../../store/useAppStore';
import { App } from '../../App';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

describe('MealPilot 2026 Bento + Framework7 App Integration', () => {
  afterEach(() => {
    cleanup();
  });

  it('render trọn vẹn 4 tab Bento iOS (Hôm nay, Thực đơn, Mua sắm, Tài khoản)', () => {
    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);

    expect(screen.getByText(/3 Cột mốc cân nặng/i)).toBeInTheDocument();
    expect(screen.getAllByText('Thực đơn').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Mua sắm').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Tài khoản').length).toBeGreaterThanOrEqual(1);

    const mealTabLink = container.querySelector('a[data-tab="#view-mealplan"]')!;
    fireEvent.click(mealTabLink);
    expect(screen.queryByText('Nhanh 10p')).not.toBeInTheDocument();
    expect(screen.getAllByLabelText(/Đổi buổi/i).length).toBeGreaterThan(0);

    const groceryTabLink = container.querySelector('a[data-tab="#view-grocery"]')!;
    fireEvent.click(groceryTabLink);
    expect(screen.getByText(/Dự toán chi phí mua sắm/i)).toBeInTheDocument();
    expect(screen.getByText('Cả tuần')).toBeInTheDocument();
    expect(screen.getByText('Nửa tuần')).toBeInTheDocument();
    expect(screen.getByText('Theo ngày')).toBeInTheDocument();

    const walletTabLink = container.querySelector('a[data-tab="#view-wallet"]')!;
    fireEvent.click(walletTabLink);
    expect(screen.getByText('Early Bird')).toBeInTheDocument();
    expect(screen.getByText('Điểm tích lũy')).toBeInTheDocument();
    expect(screen.queryByText(/Gói Tự Động Hóa MealPilot/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Hiện có .* điểm tích lũy/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Sao lưu & Khôi phục/i)).toBeInTheDocument();
  });

  it('đồng bộ color-scheme trên documentElement theo themeMode light/dark để tránh scrollbar tối ở Light Mode', () => {
    useAppStore.setState({ onboardingCompleted: true, themeMode: 'light' });
    render(<App />);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe('light');

    act(() => {
      useAppStore.getState().setThemeMode('dark');
    });
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });
});
