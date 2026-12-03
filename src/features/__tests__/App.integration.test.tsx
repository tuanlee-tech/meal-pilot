// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../f7-init';
import { App } from '../../App';

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });

  if (!Element.prototype.scrollTo) {
    Element.prototype.scrollTo = () => {};
  }
  if (!window.ResizeObserver) {
    window.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (!window.IntersectionObserver) {
    window.IntersectionObserver = class IntersectionObserver {
      readonly root = null;
      readonly rootMargin = '';
      readonly thresholds: ReadonlyArray<number> = [];
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    };
  }
});

describe('MealPilot 2026 Bento + Framework7 App Integration', () => {
  afterEach(() => {
    cleanup();
  });

  it('render trọn vẹn 4 tab Bento iOS (Hôm nay, Thực đơn, Mua sắm, Tài khoản)', () => {
    const { container } = render(<App />);

    expect(screen.getByText(/3 Cột mốc cân nặng tự động/i)).toBeInTheDocument();
    expect(screen.getAllByText('Thực đơn').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Mua sắm').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Tài khoản').length).toBeGreaterThanOrEqual(1);

    const mealTabLink = container.querySelector('a[data-tab="#view-mealplan"]')!;
    fireEvent.click(mealTabLink);
    expect(screen.getByText('Nhanh 10p')).toBeInTheDocument();
    expect(screen.getAllByLabelText(/Đổi buổi/i).length).toBeGreaterThan(0);

    const groceryTabLink = container.querySelector('a[data-tab="#view-grocery"]')!;
    fireEvent.click(groceryTabLink);
    expect(screen.getByText(/Dự toán chi phí mua sắm/i)).toBeInTheDocument();
    expect(screen.getByText('Cả tuần')).toBeInTheDocument();
    expect(screen.getByText('Nửa tuần')).toBeInTheDocument();
    expect(screen.getByText('Theo ngày')).toBeInTheDocument();

    const walletTabLink = container.querySelector('a[data-tab="#view-wallet"]')!;
    fireEvent.click(walletTabLink);
    expect(screen.getByText(/Gói Tự Động Hóa MealPilot/i)).toBeInTheDocument();
    expect(screen.getByText(/Google Sheet DB/i)).toBeInTheDocument();
  });
});
