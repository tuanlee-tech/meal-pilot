// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

describe('Wallet & Plans Screen (/plans/) Integration', () => {
  afterEach(() => {
    cleanup();
  });

  it('hiển thị thẻ Tài khoản & Ví điểm tối giản khi đang ở Early Bird và mở được /plans/', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    fresh.onboardingCompleted = true;
    fresh.earlyBirdFreeMode = true;
    fresh.wallet.pointsBalance = 49;
    fresh.wallet.monthlyAdPoints = 19;

    useAppStore.setState({
      ...fresh,
      hydrated: true,
      toast: null,
      authUser: {
        id: 'usr-1',
        email: 'tuanlexor@gmail.com',
        provider: 'google',
      },
      authConfigured: true,
      authInitialized: true,
    });

    const { container } = render(<App />);

    const walletTabLink = container.querySelector('a[data-tab="#view-wallet"]')!;
    fireEvent.click(walletTabLink);

    expect(await screen.findByText('tuanlexor@gmail.com')).toBeInTheDocument();
    expect(screen.queryByText(/Dữ liệu tách biệt/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\(Google\)/i)).not.toBeInTheDocument();

    const passButton = screen.getByRole('button', { name: /Xem các gói dịch vụ/i });
    expect(passButton).toHaveTextContent('Early Bird');
    expect(passButton).toHaveTextContent('Điểm tích lũy');
    expect(passButton).toHaveTextContent('49');
    expect(passButton).not.toHaveTextContent('/ 300 điểm');
    expect(passButton).not.toHaveTextContent('Gói Tự Động Hóa MealPilot');
    expect(passButton).not.toHaveTextContent('Còn 30 ngày');
    expect(passButton).toHaveTextContent('19 / 300');
    expect(container.querySelector('.fm-wallet-progress-track')).toBeNull();

    expect(screen.queryByText(/Hiện có 49 điểm tích lũy/i)).not.toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(/[•·→↗✓]/);

    // Mở trang con /plans/
    fireEvent.click(passButton);

    expect(await screen.findByText('Cơ bản', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText('Các gói dịch vụ')).toBeInTheDocument();
    expect(screen.getByText('Pro')).toBeInTheDocument();
    expect(screen.getByText('Đang dùng')).toBeInTheDocument();
    expect(screen.getByText('Đã bao gồm trong Early Bird')).toBeInTheDocument();

    const plansPage = container.querySelector('.page[data-name="plans"]') as HTMLElement;
    expect(plansPage).not.toBeNull();
    expect(plansPage.textContent ?? '').not.toMatch(/[•·→↗✓]/);

    // Quay lại tab Tài khoản
    const backBtn = plansPage.querySelector('button.fm-back-btn') as HTMLElement;
    expect(backBtn).not.toBeNull();
    fireEvent.click(backBtn);
  });

  it('hiển thị gói Cơ bản và nút Đổi 300 điểm trên /plans/ khi hết dùng thử và tắt Early Bird', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    fresh.onboardingCompleted = true;
    fresh.earlyBirdFreeMode = false;
    fresh.wallet.trialStartedAt = '2026-11-01T00:00:00.000Z';
    fresh.wallet.proExpiresAt = null;
    fresh.wallet.pointsBalance = 320;

    useAppStore.setState({
      ...fresh,
      hydrated: true,
      toast: null,
      authUser: null,
      authConfigured: true,
      authInitialized: true,
    });

    const { container } = render(<App />);
    fireEvent.click(container.querySelector('a[data-tab="#view-wallet"]')!);

    expect(await screen.findByText('Đăng nhập để đồng bộ trên nhiều thiết bị')).toBeInTheDocument();

    const passButton = screen.getByRole('button', { name: /Xem các gói dịch vụ/i });
    expect(passButton).toHaveTextContent('Cơ bản');

    fireEvent.click(passButton);
    expect(await screen.findByText('Gia hạn linh hoạt bằng điểm tích lũy', {}, { timeout: 4000 })).toBeInTheDocument();
    const plansPage = container.querySelector('.page[data-name="plans"]') as HTMLElement;
    expect(plansPage).not.toBeNull();
    const redeemBtn = plansPage.querySelector('.fm-plan-action .fm-btn-primary') as HTMLElement;
    expect(redeemBtn).not.toBeNull();
    expect(redeemBtn).toHaveTextContent('Đổi 300 điểm');
  });

  it('bật/tắt Chế độ Tối (Dark Mode) chỉ với 1 click vào công tắc', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-01T08:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      themeMode: 'light',
      toast: null,
    });

    const { container } = render(<App />);
    fireEvent.click(container.querySelector('a[data-tab="#view-wallet"]')!);

    const darkSwitch = await screen.findByRole('switch', { name: 'Chế độ Tối (Dark Mode)' });
    expect(darkSwitch).not.toBeChecked();

    fireEvent.click(darkSwitch);
    expect(useAppStore.getState().themeMode).toBe('dark');
    expect(darkSwitch).toBeChecked();

    fireEvent.click(darkSwitch);
    expect(useAppStore.getState().themeMode).toBe('light');
    expect(darkSwitch).not.toBeChecked();
  });
});
