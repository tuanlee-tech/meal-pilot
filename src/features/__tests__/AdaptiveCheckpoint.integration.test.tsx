// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { getLocalIsoDate } from '../../core/recalibration';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

function isoDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getLocalIsoDate(d);
}

beforeAll(() => {
  installF7JsdomStubs();
});

describe('Adaptive Profile Checkpoint & Weekly Recalibration UI Integration', () => {
  beforeEach(() => {
    const base = createDefaultAppState();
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

  it('luồng đầy đủ: thông số mẫu -> chốt Mốc khởi điểm -> ghi cân độc lập -> mở khóa Hiệu chỉnh sinh học -> Đặt lại Checkpoint mới', async () => {
    const { container } = render(<App />);

    // 1. Banner thông số mẫu hiển thị ban đầu
    expect(screen.getByText('Thông số mẫu tham khảo')).toBeInTheDocument();

    // 2. Mở sheet Hồ sơ cơ thể từ nút Thiết lập trên banner và lưu lần đầu để chốt Mốc khởi điểm
    fireEvent.click(screen.getByRole('button', { name: 'Thiết lập' }));
    await waitFor(() => expect(screen.getByText('Hồ sơ cơ thể')).toBeInTheDocument());
    expect(await screen.findByText('Đang ở chế độ thông số mẫu')).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Lưu hồ sơ & Chốt Mốc khởi điểm/i));
    await waitFor(() => {
      expect(screen.queryByText('Thông số mẫu tham khảo')).not.toBeInTheDocument();
    });

    // 3. Mở lại sheet Hồ sơ cơ thể -> thấy Checkpoint gốc chỉ đọc & Hiệu chỉnh sinh học đang khóa
    fireEvent.click(screen.getByRole('button', { name: /Cài đặt hồ sơ sinh học/i }));
    await waitFor(() => expect(screen.getByLabelText('Checkpoint gốc')).toBeInTheDocument());
    expect(screen.queryByLabelText('Cân nặng gốc (kg)')).not.toBeInTheDocument();
    expect(screen.getByText(/Còn thiếu 7 ngày để đủ chu kỳ 7 ngày/i)).toBeInTheDocument();
    expect(screen.getByText(/Còn thiếu 3 lần cân/i)).toBeInTheDocument();
    expect(screen.getByText('0/7 ngày')).toBeInTheDocument();
    expect(screen.getByText('0/3 lần cân')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hiệu chỉnh sinh học' })).toBeDisabled();

    const backBtn = container.querySelector('.page[data-name="body-profile"] button.fm-back-btn') as HTMLElement;
    expect(backBtn).not.toBeNull();
    fireEvent.click(backBtn);

    // 4. Ghi cân buổi sáng -> cập nhật thẻ cân trên Hôm nay mà giữ nguyên calo mục tiêu
    const initialHeroFoot = container.querySelector('.fm-hero-foot-minimal')?.textContent;
    const metricBtn = container.querySelector('button.fm-mini-tile.is-weight');
    expect(metricBtn).not.toBeNull();
    fireEvent.click(metricBtn!);

    await waitFor(() => expect(screen.getByText('Ghi chỉ số cơ thể')).toBeInTheDocument());
    const weightInput = document.querySelector('.fm-metric-sheet input[type="number"]') as HTMLInputElement;
    expect(weightInput).not.toBeNull();
    fireEvent.input(weightInput, { target: { value: '77.5' } });
    fireEvent.click(screen.getByText(/Lưu chỉ số cơ thể/i));

    await waitFor(() => {
      expect(container.querySelector('button.fm-mini-tile.is-weight')?.textContent).toContain('77.5 kg');
    });
    expect(container.querySelector('.fm-hero-foot-minimal')?.textContent).toBe(initialHeroFoot);

    // 5. Mô phỏng đã qua 7 ngày kể từ checkpoint và có >= 3 lần cân trong 7 ngày gần nhất -> mở khóa Hiệu chỉnh sinh học
    const startDate = isoDaysAgo(7);
    useAppStore.setState((prev) => ({
      baselineCheckpoint: prev.baselineCheckpoint
        ? { ...prev.baselineCheckpoint, weightKg: 80, bodyFatPct: 25, capturedAt: startDate }
        : { weightKg: 80, bodyFatPct: 25, capturedAt: startDate, targetWeightKg: 70 },
      profile: {
        ...prev.profile,
        weightKg: 80,
        bodyFatPct: 25,
        goal: 'cut',
        targetWeightKg: 70,
      },
      metrics: [
        {
          id: 101,
          date: isoDaysAgo(4),
          weightKg: 80.3,
          waistCm: 95,
          bodyFatPct: 25,
          sleepHours: 7.5,
          energyScore: 8,
          waterLiters: 2.5,
          note: '',
        },
        {
          id: 102,
          date: isoDaysAgo(2),
          weightKg: 80.2,
          waistCm: 95,
          bodyFatPct: 25,
          sleepHours: 7.5,
          energyScore: 8,
          waterLiters: 2.5,
          note: '',
        },
        {
          id: 103,
          date: isoDaysAgo(0),
          weightKg: 80.1,
          waistCm: 95,
          bodyFatPct: 25,
          sleepHours: 7.5,
          energyScore: 8,
          waterLiters: 2.5,
          note: '',
        },
      ],
    }));

    fireEvent.click(screen.getByRole('button', { name: /Cài đặt hồ sơ sinh học/i }));
    await waitFor(() => expect(screen.getByText('Sẵn sàng')).toBeInTheDocument());
    expect(screen.getByText('7/7 ngày')).toBeInTheDocument();
    expect(screen.getByText('3/3 lần cân')).toBeInTheDocument();
    expect(screen.getByText('80.2 kg')).toBeInTheDocument();

    const recalBtn = screen.getByRole('button', { name: 'Hiệu chỉnh sinh học' });
    expect(recalBtn).toBeEnabled();
    fireEvent.click(recalBtn);

    await waitFor(() => {
      expect(screen.getByText('Đang khóa')).toBeInTheDocument();
      expect(screen.getByText(/Đang áp dụng: -300 kcal hiệu chỉnh/i)).toBeInTheDocument();
      expect(useAppStore.getState().metabolicAdjustment.deltaCalories).toBe(-300);
    });

    // 6. Bấm Đặt lại Checkpoint mới -> xác nhận dialog -> mở khóa nhập mốc mới & xóa deltaCalories
    fireEvent.click(screen.getByRole('button', { name: 'Đặt lại Checkpoint mới' }));
    await waitFor(() => {
      const buttons = Array.from(document.querySelectorAll('.dialog-button'));
      expect(buttons.some((b) => b.textContent?.trim() === 'Đặt lại')).toBe(true);
    });
    const confirmBtn = Array.from(document.querySelectorAll('.dialog-button')).find(
      (b) => b.textContent?.trim() === 'Đặt lại',
    ) as HTMLElement;
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(screen.getByText('Đang ở chế độ thông số mẫu')).toBeInTheDocument();
      expect(useAppStore.getState().baselineCheckpoint).toBeNull();
      expect(useAppStore.getState().metabolicAdjustment.deltaCalories).toBe(0);
    });
  });
});
