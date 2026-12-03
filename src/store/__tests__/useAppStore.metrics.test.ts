import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../useAppStore';

describe('useAppStore past-date body metric logging', () => {
  beforeEach(() => {
    const base = createDefaultAppState(new Date('2026-12-02T08:00:00.000Z'));
    useAppStore.setState({
      ...base,
      toast: null,
    });
  });

  it('sắp xếp đúng thứ tự thời gian và không ghi đè cân nặng hiện tại khi ghi log ngày quá khứ', () => {
    useAppStore.getState().addBodyMetric({
      date: '2026-11-25',
      weightKg: 81.5,
      waistCm: 100,
      bodyFatPct: 30.5,
      sleepHours: 7,
      energyScore: 7,
      waterLiters: 2,
      note: 'Ghi bù tuần trước',
    });

    const state = useAppStore.getState();
    expect(state.metrics.map((m) => m.date)).toEqual(['2026-11-25', '2026-12-02']);
    expect(state.profile.weightKg).toBe(79);
    expect(state.startWeightKg).toBe(81.5);
  });

  it('cập nhật cân nặng hiện tại khi ghi log cho ngày mới nhất', () => {
    useAppStore.getState().addBodyMetric({
      date: '2026-12-03',
      weightKg: 78.2,
      waistCm: 97.8,
      bodyFatPct: 29.0,
      sleepHours: 7.5,
      energyScore: 8,
      waterLiters: 2.5,
      note: 'Sáng nay',
    });

    const state = useAppStore.getState();
    expect(state.metrics.map((m) => m.date)).toEqual(['2026-12-02', '2026-12-03']);
    expect(state.profile.weightKg).toBe(78.2);
  });
});
