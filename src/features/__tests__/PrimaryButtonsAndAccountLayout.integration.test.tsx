// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
// @ts-expect-error Node built-ins available in Vitest jsdom runtime
import { readFileSync } from 'node:fs';
// @ts-expect-error Node built-ins available in Vitest jsdom runtime
import { resolve } from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { createDefaultAppState, flushPendingAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

let styleEl: HTMLStyleElement | null = null;

function injectAppStylesheets() {
  // @ts-expect-error process.cwd() available in Vitest jsdom runtime
  const root = process.cwd();
  const cssFiles = [
    'src/styles/tokens.css',
    'src/styles/base.css',
    'src/styles/components.css',
    'src/styles/features/wallet.css',
  ];
  const combined = cssFiles.map((file) => readFileSync(resolve(root, file), 'utf8')).join('\n');
  styleEl = document.createElement('style');
  styleEl.setAttribute('data-test-styles', 'true');
  styleEl.textContent = combined;
  document.head.appendChild(styleEl);
}

beforeAll(() => {
  installF7JsdomStubs();
  injectAppStylesheets();
});

afterAll(() => {
  styleEl?.remove();
  styleEl = null;
});

describe('PrimaryButtonsAndAccountLayout — TDD Slice 1 (Account Card 390px)', () => {
  afterEach(async () => {
    await flushPendingAppState();
    document.documentElement.classList.remove('dark');
    cleanup();
  });

  it('hiển thị email dài gọn gàng và nút Đăng xuất / Đồng bộ ngay không bị ép width: 100%', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-08T00:00:00.000Z'));
    fresh.onboardingCompleted = true;
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      toast: null,
      authScope: 'user:usr-long-email',
      authUser: { id: 'usr-long-email', email: 'tuanlexor@gmail.com', provider: 'email' },
      authConfigured: true,
      authInitialized: true,
      authBusy: false,
      syncStatus: 'synced',
      lastSyncedAt: '2026-12-08T10:00:00.000Z',
    });

    const { container } = render(<App />);

    const walletTab = container.querySelector('a[data-tab="#view-wallet"]');
    expect(walletTab).not.toBeNull();
    fireEvent.click(walletTab!);

    const identityEl = await screen.findByText('tuanlexor@gmail.com');
    const metaEl = identityEl.closest('.fm-account-meta') as HTMLElement | null;
    expect(metaEl).not.toBeNull();

    const identityStyle = window.getComputedStyle(identityEl);
    const metaStyle = window.getComputedStyle(metaEl!);
    expect(identityStyle.whiteSpace).toBe('nowrap');
    expect(identityStyle.overflow).toBe('hidden');
    expect(identityStyle.textOverflow).toBe('ellipsis');
    expect(metaStyle.minWidth).toBe('0px');
    expect(metaStyle.flexGrow).toBe('1');

    const signOutBtn = await screen.findByRole('button', { name: /Đăng xuất/i });
    const syncNowBtn = await screen.findByRole('button', { name: /Đồng bộ ngay/i });

    const signOutStyle = window.getComputedStyle(signOutBtn);
    const syncNowStyle = window.getComputedStyle(syncNowBtn);

    expect(signOutStyle.width).toBe('auto');
    expect(signOutStyle.flexShrink).toBe('0');
    expect(signOutStyle.whiteSpace).toBe('nowrap');

    expect(syncNowStyle.width).toBe('auto');
    expect(syncNowStyle.flexShrink).toBe('0');
    expect(syncNowStyle.whiteSpace).toBe('nowrap');
  });
});

describe('PrimaryButtonsAndAccountLayout — TDD Slice 2 (Unified Primary Button System)', () => {
  afterEach(async () => {
    await flushPendingAppState();
    document.documentElement.classList.remove('dark');
    cleanup();
  });

  it('áp dụng đúng typography Be Vietnam Pro 600 14px cho .fm-btn-primary, 13.5px cho nút phụ và token WCAG Light/Dark', () => {
    const primaryBtn = document.createElement('button');
    primaryBtn.className = 'fm-btn-primary';
    primaryBtn.textContent = 'Lưu';
    const doneBtn = document.createElement('button');
    doneBtn.className = 'fm-btn-primary is-done';
    doneBtn.textContent = 'Đã ăn';
    const softBtn = document.createElement('button');
    softBtn.className = 'fm-btn-soft';
    softBtn.textContent = 'Phụ';
    const dangerBtn = document.createElement('button');
    dangerBtn.className = 'fm-btn-danger-soft';
    dangerBtn.textContent = 'Xóa';

    document.body.append(primaryBtn, doneBtn, softBtn, dangerBtn);
    try {
      const primaryStyle = window.getComputedStyle(primaryBtn);
      expect(primaryStyle.fontFamily).toContain('Be Vietnam Pro');
      expect(primaryStyle.fontWeight).toBe('600');
      expect(primaryStyle.fontSize).toBe('14px');

      const softStyle = window.getComputedStyle(softBtn);
      expect(softStyle.fontSize).toBe('13.5px');
      expect(softStyle.fontWeight).toBe('600');

      const dangerStyle = window.getComputedStyle(dangerBtn);
      expect(dangerStyle.fontSize).toBe('13.5px');
      expect(dangerStyle.fontWeight).toBe('600');

      // Light Mode tokens & is-done contrast
      const rootStyleLight = window.getComputedStyle(document.documentElement);
      expect(rootStyleLight.getPropertyValue('--fm-cta-bg').trim()).toBe('#111315');
      expect(rootStyleLight.getPropertyValue('--fm-cta-ink').trim()).toBe('#ffffff');
      expect(window.getComputedStyle(doneBtn).backgroundColor).toBe('rgb(6, 118, 71)');
      expect(window.getComputedStyle(doneBtn).color).toBe('rgb(255, 255, 255)');

      // Dark Mode tokens & is-done contrast
      document.documentElement.classList.add('dark');
      const rootStyleDark = window.getComputedStyle(document.documentElement);
      expect(rootStyleDark.getPropertyValue('--fm-cta-bg').trim()).toBe('#22c55e');
      expect(rootStyleDark.getPropertyValue('--fm-cta-ink').trim()).toBe('#051b0d');
      expect(window.getComputedStyle(doneBtn).backgroundColor).toBe('rgb(34, 197, 94)');
      expect(window.getComputedStyle(doneBtn).color).toBe('rgb(5, 27, 13)');
    } finally {
      primaryBtn.remove();
      doneBtn.remove();
      softBtn.remove();
      dangerBtn.remove();
    }
  });

  it('toàn bộ trang và sheet dùng .fm-btn-primary, không còn nút Framework7 .button-fill / .button-large / .button-outline', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-08T00:00:00.000Z'));
    fresh.onboardingCompleted = false;
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      toast: null,
      authConfigured: true,
      authInitialized: true,
      authUser: null,
    });

    const { container } = render(<App />);

    // Onboarding Step 1
    const onboardingPrimary = await screen.findByRole('button', { name: /Dùng ngay không cần đăng nhập/i });
    expect(onboardingPrimary).toHaveClass('fm-btn-primary');

    // Open AuthSheetModal from Onboarding
    fireEvent.click(screen.getByRole('button', { name: /Đăng nhập với Google \/ Email/i }));
    await screen.findByRole('button', { name: /Tiếp tục với Google/i });
    const authSubmit = container.querySelector('.fm-auth-sheet [data-auth-submit="true"]') as HTMLElement;
    expect(authSubmit).toBeInTheDocument();
    expect(authSubmit).toHaveClass('fm-btn-primary');
    fireEvent.click(screen.getByRole('button', { name: /Đóng đăng nhập/i }));

    // Complete onboarding to inspect main tabs & sheets
    fireEvent.click(onboardingPrimary);
    fireEvent.click(await screen.findByRole('button', { name: /^Tiếp tục$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Tạo thực đơn & Bắt đầu/i }));

    // Dashboard: BodyProfilePage & MetricSheetModal
    fireEvent.click(await screen.findByRole('button', { name: /Cài đặt hồ sơ sinh học/i }));
    const profileSaveBtn = await screen.findByRole('button', {
      name: /Lưu thay đổi Hồ sơ cơ thể|Lưu hồ sơ & Chốt Mốc khởi điểm/i,
    });
    expect(profileSaveBtn).toHaveClass('fm-btn-primary');
    const profileBackBtn = container.querySelector('.page[data-name="body-profile"] button.fm-back-btn') as HTMLElement;
    expect(profileBackBtn).not.toBeNull();
    fireEvent.click(profileBackBtn);

    fireEvent.click(screen.getByRole('button', { name: /Ghi cân/i }));
    const metricSaveBtn = await screen.findByRole('button', { name: /Lưu chỉ số cơ thể/i });
    expect(metricSaveBtn).toHaveClass('fm-btn-primary');
    fireEvent.click(screen.getByRole('button', { name: /Đóng ghi cân/i }));

    // Grocery: IngredientFormSheetModal
    fireEvent.click(container.querySelector('a[data-tab="#view-grocery"]')!);
    fireEvent.click(await screen.findByRole('button', { name: /Thêm nguyên liệu/i }));
    const addGroceryBtn = await screen.findByRole('button', {
      name: /Lưu nguyên liệu|Lưu & Thêm vào Cần mua/i,
    });
    expect(addGroceryBtn).toHaveClass('fm-btn-primary');
    fireEvent.click(screen.getByRole('button', { name: /Đóng thêm nguyên liệu/i }));

    // MealDetailPage
    fireEvent.click(container.querySelector('a[data-tab="#view-mealplan"]')!);
    const firstMealCard = container.querySelector('#view-mealplan .fm-meal-card') as HTMLElement;
    expect(firstMealCard).not.toBeNull();
    fireEvent.click(firstMealCard);
    const eatenBtn = await screen.findByRole(
      'button',
      { name: /Đánh dấu Đã ăn xong|Đã ăn xong bữa này/i },
      { timeout: 4000 },
    );
    expect(eatenBtn).toHaveClass('fm-btn-primary');

    // Wallet -> BackupRestorePage
    fireEvent.click(container.querySelector('a[data-tab="#view-wallet"]')!);
    fireEvent.click(container.querySelector('a.item-link[href="/backup-restore/"]')!);
    const exportBtn = await screen.findByRole(
      'button',
      { name: /Xuất bản sao lưu/i },
      { timeout: 4000 },
    );
    const restoreBtn = await screen.findByRole('button', { name: /Khôi phục từ bản sao lưu/i });
    expect(exportBtn).toHaveClass('fm-btn-primary');
    expect(restoreBtn).toHaveClass('fm-btn-soft');

    expect(container.querySelectorAll('.button-fill, .button-large, .button-outline')).toHaveLength(0);
  }, 15000);

  it('CustomFoodsPage dùng .fm-btn-primary cho nút Thêm món mới và Lưu món ăn', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-08T00:00:00.000Z'));
    fresh.onboardingCompleted = true;
    useAppStore.setState({ ...fresh, hydrated: true, toast: null });

    const { container } = render(<App />);
    fireEvent.click(container.querySelector('a[data-tab="#view-wallet"]')!);
    fireEvent.click(container.querySelector('a.item-link[href="/custom-foods/"]')!);

    const addFoodButtons = await screen.findAllByRole('button', { name: /Thêm món mới/i });
    const bottomAddFoodBtn = addFoodButtons[addFoodButtons.length - 1];
    expect(bottomAddFoodBtn).toHaveClass('fm-btn-primary');
    fireEvent.click(bottomAddFoodBtn);
    const saveFoodBtn = await screen.findByRole('button', { name: /Lưu món ăn/i });
    expect(saveFoodBtn).toHaveClass('fm-btn-primary');

    expect(container.querySelectorAll('.button-fill, .button-large, .button-outline')).toHaveLength(0);
  });

  it('PriceSheetModal và MealPlanPage empty pool dùng .fm-btn-primary', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-08T00:00:00.000Z'));
    fresh.onboardingCompleted = true;
    useAppStore.setState({ ...fresh, hydrated: true, toast: null });

    const { container } = render(<App />);

    // Grocery -> PriceSheetModal
    fireEvent.click(container.querySelector('a[data-tab="#view-grocery"]')!);
    const priceEditBtn = container.querySelector('.fm-price-edit-btn') as HTMLElement | null;
    expect(priceEditBtn).not.toBeNull();
    fireEvent.click(priceEditBtn!);
    const savePriceBtn = await screen.findByRole('button', { name: /Lưu giá/i });
    expect(savePriceBtn).toHaveClass('fm-btn-primary');
    fireEvent.click(screen.getByRole('button', { name: /Đóng sửa giá/i }));

    // MealPlanPage empty pool
    useAppStore.setState({
      emptyPoolMissingMeal: 'lunch',
    });
    fireEvent.click(container.querySelector('a[data-tab="#view-mealplan"]')!);
    const restorePoolBtn = await screen.findByRole('button', { name: /Khôi phục món ăn mặc định/i });
    expect(restorePoolBtn).toHaveClass('fm-btn-primary');

    expect(container.querySelectorAll('.button-fill, .button-large, .button-outline')).toHaveLength(0);
  });
});
