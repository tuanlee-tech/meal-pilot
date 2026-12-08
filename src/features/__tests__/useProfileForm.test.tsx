// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NUTRITION_CONSTANTS } from '../../config/constants';
import { createDefaultMetabolicAdjustment } from '../../core/recalibration';
import type { BodyProfileInput, RecalibrationComputationResult } from '../../types/domain';
import { useProfileForm } from '../dashboard/useProfileForm';

const SAMPLE_PROFILE: BodyProfileInput = {
  sex: 'male',
  ageYears: 28,
  heightCm: 172,
  weightKg: 80,
  bodyFatPct: 25,
  dailySteps: 7000,
  workoutsPerWeek: 3,
  goal: 'cut',
  targetWeightKg: 70,
};

describe('useProfileForm headless hook', () => {
  it('kẹp biên an toàn tuổi/chiều cao, dùng hằng số mặc định và giữ nguyên cân nặng/% mỡ gốc khi đã chốt checkpoint', () => {
    const onSave = vi.fn();
    const { result } = renderHook(() =>
      useProfileForm({
        opened: true,
        profile: SAMPLE_PROFILE,
        baselineCheckpoint: {
          weightKg: 80,
          bodyFatPct: 25,
          capturedAt: '2026-12-01',
          targetWeightKg: 70,
        },
        metabolicAdjustment: {
          deltaCalories: -150,
          lastRecalibratedAt: '2026-12-08',
          referenceWeightKg: 79.2,
          referenceBodyFatPct: 24.5,
        },
        recalibrationPreview: null,
        onSave,
      }),
    );

    expect(result.current.isCheckpointLocked).toBe(true);
    expect(result.current.deltaBadge).toBe('-150 kcal hiệu chỉnh');

    act(() => {
      result.current.setAgeYears('5'); // dưới MIN_AGE_YEARS (14)
      result.current.setHeightCm('300'); // vượt MAX_HEIGHT_CM (230)
      result.current.setWeightKg('60'); // cố tình đổi nhưng đã khóa checkpoint
      result.current.setTargetWeightKg(''); // rỗng -> fallback DEFAULT_TARGET_WEIGHT_KG
      result.current.setDailySteps('9500');
    });

    act(() => {
      result.current.submitProfile();
    });

    expect(onSave).toHaveBeenCalledWith({
      sex: 'male',
      ageYears: NUTRITION_CONSTANTS.MIN_AGE_YEARS,
      heightCm: NUTRITION_CONSTANTS.MAX_HEIGHT_CM,
      weightKg: 80,
      bodyFatPct: 25,
      dailySteps: 9500,
      workoutsPerWeek: 3,
      goal: 'cut',
      targetWeightKg: NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG,
    });
  });

  it('định dạng đúng rateText và projectedStepText khi có recalibrationPreview', () => {
    const preview: RecalibrationComputationResult = {
      direction: 'increase',
      stepCalories: 200,
      weeklyRatePct: -1.1,
      rollingAvgWeightKg: 79.1,
      rollingAvgBodyFatPct: 24.5,
      hitCalorieFloor: false,
      nextAdjustment: {
        ...createDefaultMetabolicAdjustment(),
        deltaCalories: 200,
        lastRecalibratedAt: '2026-12-08',
        referenceWeightKg: 79.1,
        referenceBodyFatPct: 24.5,
      },
      nextPlan: {
        bmi: 26.7,
        bmiCategory: 'obese',
        bodyFatEstimated: false,
        clampedBodyFatPct: 24.5,
        lbmKg: 59.7,
        bmr: 1660,
        pal: 1.445,
        tdee: 2399,
        targetCalories: 2149,
        proteinGrams: 143,
        fatGrams: 62,
        carbsGrams: 255,
      },
    };

    const { result } = renderHook(() =>
      useProfileForm({
        opened: true,
        profile: SAMPLE_PROFILE,
        baselineCheckpoint: {
          weightKg: 80,
          bodyFatPct: 25,
          capturedAt: '2026-12-01',
          targetWeightKg: 70,
        },
        metabolicAdjustment: createDefaultMetabolicAdjustment(),
        recalibrationPreview: preview,
        onSave: vi.fn(),
      }),
    );

    expect(result.current.rateText).toBe('-1.1%/tuần');
    expect(result.current.projectedStepText).toBe('+200 kcal');
  });
});
