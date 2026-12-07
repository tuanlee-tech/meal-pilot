// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../../f7-init';
import { App } from '../../../App';
import { useAppStore } from '../../../store/useAppStore';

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

describe('MealImageOptimization (above-the-fold vs lazy list vs modal 640w)', () => {
  afterEach(() => {
    cleanup();
  });

  it('xuất đúng srcset, sizes, width/height, decoding và loading/fetchpriority cho từng ngữ cảnh ảnh', async () => {
    useAppStore.getState().resetAllData();
    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);

    // 1. Ảnh "Bữa tiếp theo" above-the-fold trên tab Hôm nay (68x68, eager, fetchpriority="high")
    const spotlightImg = container.querySelector('.fm-upnext-card img.fm-meal-thumb-img');
    expect(spotlightImg).not.toBeNull();
    expect(spotlightImg!.getAttribute('src')).toMatch(/^\/meals\/[^/?#]+-160w\.webp$/);
    const spotlightSrcset = spotlightImg!.getAttribute('srcset') ?? '';
    expect(spotlightSrcset).toMatch(/-160w\.webp 160w/);
    expect(spotlightSrcset).toMatch(/-640w\.webp 640w/);
    expect(spotlightImg).toHaveAttribute('sizes', '68px');
    expect(spotlightImg).toHaveAttribute('width', '68');
    expect(spotlightImg).toHaveAttribute('height', '68');
    expect(spotlightImg).toHaveAttribute('decoding', 'async');
    expect(spotlightImg).toHaveAttribute('loading', 'eager');
    expect(spotlightImg).toHaveAttribute('fetchpriority', 'high');

    // 2. Chuyển sang tab Thực đơn: thumbnail danh sách 52x52 dùng loading="lazy" và không có fetchpriority
    const mealTabLink = container.querySelector('a[data-tab="#view-mealplan"]')!;
    fireEvent.click(mealTabLink);

    const listImages = Array.from(container.querySelectorAll('.fm-meal-stack img.fm-meal-thumb-img'));
    expect(listImages.length).toBeGreaterThan(0);

    for (const img of listImages) {
      expect(img.getAttribute('src')).toMatch(/^\/meals\/[^/?#]+-160w\.webp$/);
      const srcset = img.getAttribute('srcset') ?? '';
      expect(srcset).toMatch(/-160w\.webp 160w/);
      expect(srcset).toMatch(/-640w\.webp 640w/);
      expect(img).toHaveAttribute('sizes', '52px');
      expect(img).toHaveAttribute('width', '52');
      expect(img).toHaveAttribute('height', '52');
      expect(img).toHaveAttribute('decoding', 'async');
      expect(img).toHaveAttribute('loading', 'lazy');
      expect(img.getAttribute('fetchpriority')).toBeNull();
    }

    // 3. Bấm thumbnail mở hộp thoại phóng to ảnh -> phục vụ bản 640x640 WebP kèm decoding="async"
    const zoomBtn = Array.from(container.querySelectorAll('button.fm-meal-thumb')).find((btn) =>
      Boolean(btn.querySelector('img.fm-meal-thumb-img')),
    );
    expect(zoomBtn).toBeDefined();
    fireEvent.click(zoomBtn!);

    let previewImg: Element | null = null;
    await waitFor(() => {
      previewImg = container.querySelector('.fm-image-sheet img.fm-image-preview-img');
      expect(previewImg).not.toBeNull();
    });
    expect(previewImg!.getAttribute('src')).toMatch(/^\/meals\/[^/?#]+-640w\.webp$/);
    expect(previewImg).toHaveAttribute('width', '640');
    expect(previewImg).toHaveAttribute('height', '640');
    expect(previewImg).toHaveAttribute('decoding', 'async');
  });
});
