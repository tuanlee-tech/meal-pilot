import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../useAppStore';

describe('useAppStore isolated body metric logging (ADR-0007)', () => {
  beforeEach(() => {
    const base = createDefaultAppState(new Date('2026-12-02T08:00:00.000Z'));
    useAppStore.setState({
      ...base,
      baselineCheckpoint: {
        weightKg: 79,
        bodyFatPct: 29.5,
        capturedAt: '2026-12-02',
        targetWeightKg: 65,
      },
      metabolicAdjustment: {
        deltaCalories: -100,
        lastRecalibratedAt: null,
        referenceWeightKg: null,
        referenceBodyFatPct: null,
      },
      toast: null,
    });
  });

  it('sắp xếp đúng thứ tự thời gian khi ghi chỉ số quá khứ và không chạm profile, checkpoint, adjustment hay days', () => {
    const before = useAppStore.getState();
    const profileSnap = structuredClone(before.profile);
    const checkpointSnap = structuredClone(before.baselineCheckpoint);
    const adjustmentSnap = structuredClone(before.metabolicAdjustment);
    const daysSnap = structuredClone(before.days);
    const startWeightBefore = before.startWeightKg;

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

    const after = useAppStore.getState();
    expect(after.metrics.map((m) => m.date)).toEqual(['2026-11-25', '2026-12-02']);
    expect(after.startWeightKg).toBe(startWeightBefore);
    expect(after.profile).toEqual(profileSnap);
    expect(after.baselineCheckpoint).toEqual(checkpointSnap);
    expect(after.metabolicAdjustment).toEqual(adjustmentSnap);
    expect(after.days).toEqual(daysSnap);
  });

  it('ghi chỉ số ngày mới nhất chỉ cập nhật metrics, tuyệt đối không ghi đè profile, checkpoint, adjustment hay days', () => {
    const before = useAppStore.getState();
    const profileSnap = structuredClone(before.profile);
    const checkpointSnap = structuredClone(before.baselineCheckpoint);
    const adjustmentSnap = structuredClone(before.metabolicAdjustment);
    const daysSnap = structuredClone(before.days);

    useAppStore.getState().addBodyMetric({
      date: '2026-12-03',
      weightKg: 76.2,
      waistCm: 95.0,
      bodyFatPct: 27.0,
      sleepHours: 7.5,
      energyScore: 8,
      waterLiters: 2.5,
      note: 'Sáng nay',
    });

    const after = useAppStore.getState();
    expect(after.metrics.map((m) => m.date)).toEqual(['2026-12-02', '2026-12-03']);
    expect(after.profile).toEqual(profileSnap);
    expect(after.baselineCheckpoint).toEqual(checkpointSnap);
    expect(after.metabolicAdjustment).toEqual(adjustmentSnap);
    expect(after.days).toEqual(daysSnap);
  });

  it('xóa bất kỳ chỉ số cơ thể nào (kể cả dòng cuối) chỉ cập nhật metrics, không chạm profile, checkpoint, adjustment hay days', () => {
    const before = useAppStore.getState();
    const firstId = before.metrics[0].id;
    const profileSnap = structuredClone(before.profile);
    const checkpointSnap = structuredClone(before.baselineCheckpoint);
    const adjustmentSnap = structuredClone(before.metabolicAdjustment);
    const daysSnap = structuredClone(before.days);

    useAppStore.getState().deleteBodyMetric(firstId);

    const after = useAppStore.getState();
    expect(after.metrics).toHaveLength(0);
    expect(after.profile).toEqual(profileSnap);
    expect(after.baselineCheckpoint).toEqual(checkpointSnap);
    expect(after.metabolicAdjustment).toEqual(adjustmentSnap);
    expect(after.days).toEqual(daysSnap);
  });
});
