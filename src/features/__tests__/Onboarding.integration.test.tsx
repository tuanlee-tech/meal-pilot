// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

describe('OnboardingFlow 3 bước (Luồng khởi tạo ban đầu)', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    useAppStore.setState({ ...fresh, hydrated: true, toast: null });
  });

  afterEach(() => {
    cleanup();
  });

  it('hiển thị đủ 3 bước cho người dùng mới, chốt Mốc khởi điểm, sinh thực đơn và vào thẳng tab Hôm nay', async () => {
    const onRequestAuthSpy = vi.fn();
    const { container } = render(<App onRequestAuth={onRequestAuthSpy} />);

    // Bước 1: Chào mừng + Chế độ Khách + lối vào Đăng nhập, không hiện BottomDock
    expect(await screen.findByText(/Chào mừng đến với MealPilot/i)).toBeInTheDocument();
    expect(container.querySelector('.fm-dock')).toBeNull();

    const authBtn = screen.getByRole('button', { name: /Đăng nhập với Google \/ Email/i });
    fireEvent.click(authBtn);
    expect(onRequestAuthSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Dùng ngay không cần đăng nhập/i }));

    // Bước 2: Hồ sơ cơ thể + xem trước Kế hoạch dinh dưỡng + validate
    expect(await screen.findByRole('heading', { name: /Hồ sơ cơ thể/i })).toBeInTheDocument();
    expect(screen.getByText(/Kế hoạch dinh dưỡng dự kiến/i)).toBeInTheDocument();

    const weightInput = container.querySelector('#onboarding-weight-kg') as HTMLInputElement;
    expect(weightInput).not.toBeNull();

    // Nhập cân nặng không hợp lệ -> báo lỗi, không cho qua Bước 3
    fireEvent.input(weightInput, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: /Tiếp tục/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/30 đến 250 kg/i);

    // Nhập cân nặng hợp lệ -> qua Bước 3
    fireEvent.input(weightInput, { target: { value: '75' } });
    fireEvent.click(screen.getByRole('button', { name: /Tiếp tục/i }));

    // Bước 3: Chọn Cấu trúc 3 bữa (không còn Phong cách nấu) -> Tạo thực đơn & Bắt đầu
    expect(await screen.findByRole('heading', { name: /^Cấu trúc bữa ăn$/i })).toBeInTheDocument();
    expect(screen.queryByText(/Phong cách nấu/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /3 bữa/i }));

    fireEvent.click(screen.getByRole('button', { name: /Tạo thực đơn & Bắt đầu/i }));

    // Vào thẳng tab Hôm nay với Mốc khởi điểm đã chốt (không hiện banner thông số mẫu)
    await waitFor(() => {
      expect(screen.getByText(/3 Cột mốc cân nặng/i)).toBeInTheDocument();
    });
    expect(screen.queryByText('Thông số mẫu tham khảo')).not.toBeInTheDocument();
    expect(useAppStore.getState().onboardingCompleted).toBe(true);
    expect(useAppStore.getState().baselineCheckpoint?.weightKg).toBe(75);
    expect(useAppStore.getState().mealStructure).toBe(3);
    expect(useAppStore.getState().cookingStyle).toBe('all');

    // Không có ký tự nhiễu bị cấm
    expect(container.textContent ?? '').not.toMatch(/[•·→↗✓]/);
  });

  it('tự động bỏ qua Onboarding cho người dùng cũ đã có Mốc khởi điểm hoặc dữ liệu lịch sử', () => {
    const existing = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    existing.profile.weightKg = 73;
    useAppStore.setState({ ...existing, hydrated: true, toast: null });

    const { container } = render(<App />);
    expect(screen.queryByText(/Chào mừng đến với MealPilot/i)).not.toBeInTheDocument();
    expect(screen.getByText(/3 Cột mốc cân nặng/i)).toBeInTheDocument();
    expect(container.querySelector('.fm-dock')).not.toBeNull();
  });
});
