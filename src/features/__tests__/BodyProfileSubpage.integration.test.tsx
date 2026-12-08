// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

describe('BodyProfilePage (/body-profile/) & Onboarding Step 2 Sync', () => {
  beforeEach(() => {
    const base = createDefaultAppState(new Date('2026-12-08T00:00:00.000Z'));
    useAppStore.setState({
      ...base,
      hydrated: true,
      onboardingCompleted: true,
      toast: null,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('mở được /body-profile/ từ Tab Hôm nay, hiển thị Hero Bento, chip bước chân, tiến độ 0/7 ngày & 0/3 lần cân và không rò rỉ chữ Châu Á', async () => {
    const { container } = render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Cài đặt hồ sơ sinh học/i }));
    await screen.findByText('Kế hoạch dinh dưỡng');

    expect(container.querySelector('.page[data-name="body-profile"]')).toBeInTheDocument();
    expect(screen.getByText('BMR')).toBeInTheDocument();
    expect(screen.getByText('TDEE')).toBeInTheDocument();
    expect(screen.getByText('LBM')).toBeInTheDocument();
    expect(screen.getByText('BMI')).toBeInTheDocument();
    expect(screen.getByLabelText('Tỷ lệ Đạm, Tinh bột và Chất béo')).toBeInTheDocument();
    expect(screen.getByText('0/7 ngày')).toBeInTheDocument();
    expect(screen.getByText('0/3 lần cân')).toBeInTheDocument();

    // Chọn chip bước chân 10.000 -> cập nhật ô nhập liệu và TDEE
    const stepsInput = container.querySelector('#profile-daily-steps') as HTMLInputElement;
    expect(stepsInput).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '10.000' }));
    expect(stepsInput.value).toBe('10000');

    // Chuyển Body Fat % từ 29.5 sang 0 (Ganpule) -> BMR tự cập nhật mà không có công tắc chọn công thức
    const bfInput = container.querySelector('#profile-body-fat') as HTMLInputElement;
    expect(bfInput).not.toBeNull();
    fireEvent.input(bfInput, { target: { value: '0' } });
    expect(screen.getByText(/Mỡ ước tính/i)).toBeInTheDocument();

    const pageText = container.querySelector('.page[data-name="body-profile"]')?.textContent ?? '';
    expect(pageText).not.toMatch(/Châu Á|Người Việt|Á Đông|WHO WPRO|Ganpule|Katch-McArdle/i);
    expect(pageText).not.toMatch(/[•·→↗✓]/);

    // Quay lại Tab Hôm nay
    const backBtn = container.querySelector('.page[data-name="body-profile"] button.fm-back-btn') as HTMLElement;
    expect(backBtn).not.toBeNull();
    fireEvent.click(backBtn);
  });

  it('mở được /body-profile/ từ Tab Tài khoản và quay lại đúng Tab Tài khoản', async () => {
    const { container } = render(<App />);

    const walletTab = container.querySelector('a[data-tab="#view-wallet"]') as HTMLElement;
    expect(walletTab).not.toBeNull();
    fireEvent.click(walletTab);

    const profileLink = container.querySelector('a.item-link[href="/body-profile/"]') as HTMLElement;
    expect(profileLink).not.toBeNull();
    fireEvent.click(profileLink);

    await screen.findByText('Kế hoạch dinh dưỡng');
    expect(container.querySelector('.page[data-name="body-profile"]')).toBeInTheDocument();

    const backBtn = container.querySelector('.page[data-name="body-profile"] button.fm-back-btn') as HTMLElement;
    fireEvent.click(backBtn);
    await waitFor(() => {
      expect(screen.getByText('Cài đặt & Đồng bộ')).toBeInTheDocument();
    });
  });

  it('Bước 2 Onboarding dùng chung Hero Bento, chip bước chân và không chứa chữ Châu Á hay ký tự nhiễu', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-08T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: false,
      toast: null,
    });

    const { container } = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Dùng ngay không cần đăng nhập/i }));

    await screen.findByText('Kế hoạch dinh dưỡng dự kiến');
    expect(screen.getByText('BMR')).toBeInTheDocument();
    expect(screen.getByText('TDEE')).toBeInTheDocument();
    expect(screen.getByText('LBM')).toBeInTheDocument();
    expect(screen.getByText('BMI')).toBeInTheDocument();
    expect(screen.getByLabelText('Tỷ lệ Đạm, Tinh bột và Chất béo')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '10.000' }));
    const stepsInput = container.querySelector('#onboarding-daily-steps') as HTMLInputElement;
    expect(stepsInput.value).toBe('10000');

    const text = container.textContent ?? '';
    expect(text).not.toMatch(/Châu Á|Người Việt|Á Đông|WHO WPRO|Ganpule|Katch-McArdle/i);
    expect(text).not.toMatch(/[•·→↗✓]/);
  });
});
