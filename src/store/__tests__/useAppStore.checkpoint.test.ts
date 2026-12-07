import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../useAppStore';

describe('useAppStore baselineCheckpoint & weekly metabolic recalibration', () => {
  beforeEach(() => {
    const base = createDefaultAppState(new Date('2026-12-01T08:00:00.000Z'));
    useAppStore.setState({
      ...base,
      toast: null,
    });
  });

  it('chốt cứng Mốc khởi điểm ngay lần đầu lưu hồ sơ thực và bảo vệ bất biến ở các lần sửa tiếp theo', () => {
    expect(useAppStore.getState().baselineCheckpoint).toBeNull();

    const initialMeals = useAppStore
      .getState()
      .days.map((d) => d.meals.map((m) => m.foodId));

    useAppStore.getState().updateProfileAndRecalculate(
      {
        sex: 'male',
        ageYears: 29,
        heightCm: 175,
        weightKg: 82,
        bodyFatPct: 26,
        dailySteps: 8000,
        workoutsPerWeek: 4,
        goal: 'cut',
        targetWeightKg: 72,
      },
      '2026-12-01',
    );

    const afterFirstSave = useAppStore.getState();
    expect(afterFirstSave.baselineCheckpoint).toEqual({
      weightKg: 82,
      bodyFatPct: 26,
      capturedAt: '2026-12-01',
      targetWeightKg: 72,
    });
    expect(afterFirstSave.startWeightKg).toBe(82);
    // Dọn chỉ số mẫu 79kg ban đầu để không làm sai lệch cân nặng hiện tại và độ lệch từ mốc 82kg
    expect(afterFirstSave.metrics).toHaveLength(0);

    // Lần lưu thứ 2: cố tình truyền weightKg/bodyFatPct khác nhưng phải giữ nguyên checkpoint gốc
    useAppStore.getState().updateProfileAndRecalculate(
      {
        sex: 'male',
        ageYears: 29,
        heightCm: 175,
        weightKg: 75,
        bodyFatPct: 20,
        dailySteps: 10000,
        workoutsPerWeek: 5,
        goal: 'cut',
        targetWeightKg: 70,
      },
      '2026-12-05',
    );

    const afterSecondSave = useAppStore.getState();
    expect(afterSecondSave.baselineCheckpoint).toEqual({
      weightKg: 82,
      bodyFatPct: 26,
      capturedAt: '2026-12-01',
      targetWeightKg: 72,
    });
    expect(afterSecondSave.profile.weightKg).toBe(82);
    expect(afterSecondSave.profile.bodyFatPct).toBe(26);
    expect(afterSecondSave.profile.dailySteps).toBe(10000);
    expect(afterSecondSave.profile.workoutsPerWeek).toBe(5);
    expect(afterSecondSave.profile.targetWeightKg).toBe(70);
    // Bảo toàn các món đã xếp trong tuần
    expect(afterSecondSave.days.map((d) => d.meals.map((m) => m.foodId))).toEqual(initialMeals);
  });

  it('runMetabolicRecalibration khóa khi chưa đủ điều kiện, mở khóa khi đủ >= 7 ngày & >= 3 lần cân rồi khóa chu kỳ tiếp', () => {
    useAppStore.getState().updateProfileAndRecalculate(
      {
        sex: 'male',
        ageYears: 28,
        heightCm: 172,
        weightKg: 80,
        bodyFatPct: 25,
        dailySteps: 7000,
        workoutsPerWeek: 3,
        goal: 'cut',
        targetWeightKg: 70,
      },
      '2026-12-01',
    );

    const store = useAppStore.getState();
    store.addBodyMetric({
      date: '2026-12-05',
      weightKg: 80.2,
      waistCm: 95,
      bodyFatPct: 25,
      sleepHours: 7.5,
      energyScore: 8,
      waterLiters: 2.5,
      note: '',
    });
    store.addBodyMetric({
      date: '2026-12-07',
      weightKg: 80.3,
      waistCm: 95,
      bodyFatPct: 25,
      sleepHours: 7.5,
      energyScore: 8,
      waterLiters: 2.5,
      note: '',
    });

    // Ngày 07 mới 6 ngày và chỉ 2 lần cân -> khóa
    const earlyCheck = useAppStore.getState().runMetabolicRecalibration('2026-12-07');
    expect(earlyCheck.ok).toBe(false);

    // Thêm lần cân thứ 3 vào ngày 08 (đủ 7 ngày & 3 lần cân)
    useAppStore.getState().addBodyMetric({
      date: '2026-12-08',
      weightKg: 80.4,
      waistCm: 95,
      bodyFatPct: 25,
      sleepHours: 7.5,
      energyScore: 8,
      waterLiters: 2.5,
      note: '',
    });

    const daysBefore = structuredClone(useAppStore.getState().days);
    const successCheck = useAppStore.getState().runMetabolicRecalibration('2026-12-08');
    expect(successCheck.ok).toBe(true);
    if (successCheck.ok) {
      expect(successCheck.result.stepCalories).toBeLessThanOrEqual(-100);
      expect(successCheck.result.stepCalories).toBeGreaterThanOrEqual(-300);
      expect(useAppStore.getState().metabolicAdjustment.lastRecalibratedAt).toBe('2026-12-08');
      expect(useAppStore.getState().days.map((d) => d.meals.map((m) => m.foodId))).toEqual(
        daysBefore.map((d) => d.meals.map((m) => m.foodId)),
      );
    }

    // Bấm lại ngay sau đó phải bị khóa chờ chu kỳ 7 ngày mới
    const immediateRetry = useAppStore.getState().runMetabolicRecalibration('2026-12-08');
    expect(immediateRetry.ok).toBe(false);
  });

  it('resetBaselineCheckpoint mở khóa nhập mốc mới và xóa sạch bộ bù trừ cũ nhưng giữ nguyên metrics', () => {
    useAppStore.getState().updateProfileAndRecalculate(
      {
        sex: 'male',
        ageYears: 28,
        heightCm: 172,
        weightKg: 80,
        bodyFatPct: 25,
        dailySteps: 7000,
        workoutsPerWeek: 3,
        goal: 'cut',
        targetWeightKg: 70,
      },
      '2026-12-01',
    );
    useAppStore.setState({
      metabolicAdjustment: {
        deltaCalories: -200,
        lastRecalibratedAt: '2026-12-08',
        referenceWeightKg: 79.5,
        referenceBodyFatPct: 24.5,
      },
    });
    useAppStore.getState().addBodyMetric({
      date: '2026-12-03',
      weightKg: 79.8,
      waistCm: 95,
      bodyFatPct: 24.8,
      sleepHours: 7.5,
      energyScore: 8,
      waterLiters: 2.5,
      note: 'Cân thật',
    });
    const metricCountBefore = useAppStore.getState().metrics.length;

    useAppStore.getState().resetBaselineCheckpoint();

    const afterReset = useAppStore.getState();
    expect(afterReset.baselineCheckpoint).toBeNull();
    expect(afterReset.metabolicAdjustment).toEqual({
      deltaCalories: 0,
      lastRecalibratedAt: null,
      referenceWeightKg: null,
      referenceBodyFatPct: null,
    });
    expect(afterReset.metrics).toHaveLength(metricCountBefore);
  });
});
