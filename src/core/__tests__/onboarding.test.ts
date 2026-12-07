import { describe, expect, it } from 'vitest';
import { NUTRITION_CONSTANTS } from '../../config/constants';
import { createDefaultAppState } from '../../storage/app-storage';
import { hasExistingUserData, shouldShowOnboarding } from '../onboarding';
import {
  nextOnboardingStep,
  prevOnboardingStep,
  validateOnboardingProfileStep,
} from '../onboarding-steps';

describe('onboarding core state machine', () => {
  it('chỉ hiển thị Onboarding cho người dùng mới tinh chưa có Mốc khởi điểm và chưa hoàn tất onboarding', () => {
    const fresh = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    expect(hasExistingUserData(fresh)).toBe(false);
    expect(shouldShowOnboarding(fresh)).toBe(true);

    // Đã hoàn tất onboarding -> bỏ qua ngay cả khi đặt lại Checkpoint (baselineCheckpoint = null)
    expect(shouldShowOnboarding({ ...fresh, onboardingCompleted: true })).toBe(false);

    // Đã có Mốc khởi điểm -> bỏ qua
    expect(
      shouldShowOnboarding({
        ...fresh,
        baselineCheckpoint: {
          weightKg: 79,
          bodyFatPct: 29.5,
          capturedAt: '2026-12-07',
          targetWeightKg: 65,
        },
      }),
    ).toBe(false);
  });

  it('tự động nhận diện người dùng cũ có dữ liệu/lịch sử và bỏ qua Onboarding', () => {
    const base = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));

    expect(
      hasExistingUserData({ ...base, profile: { ...base.profile, weightKg: 74 } }),
    ).toBe(true);
    expect(
      shouldShowOnboarding({ ...base, profile: { ...base.profile, weightKg: 74 } }),
    ).toBe(false);

    expect(
      hasExistingUserData({
        ...base,
        metrics: [{ ...base.metrics[0], id: 2, note: 'Cân sáng' }],
      }),
    ).toBe(true);

    expect(hasExistingUserData({ ...base, mealStructure: 3 })).toBe(true);
    expect(hasExistingUserData({ ...base, cookingStyle: 'quick_10m' })).toBe(true);
    expect(hasExistingUserData({ ...base, customPrices: { ing_rice: 25000 } })).toBe(true);
  });

  it('kiểm tra hợp lệ dữ liệu Hồ sơ cơ thể ở Bước 2', () => {
    expect(
      validateOnboardingProfileStep({
        sex: 'male',
        ageYears: 28,
        heightCm: 172,
        weightKg: 75,
        bodyFatPct: 20,
        dailySteps: 7000,
        workoutsPerWeek: 3,
        goal: 'cut',
        targetWeightKg: 68,
      }),
    ).toEqual({ ok: true });

    expect(
      validateOnboardingProfileStep({
        sex: 'male',
        ageYears: 28,
        heightCm: 172,
        weightKg: 0,
        bodyFatPct: 0,
        dailySteps: 7000,
        workoutsPerWeek: 3,
        goal: 'cut',
        targetWeightKg: 68,
      }).ok,
    ).toBe(false);

    expect(
      validateOnboardingProfileStep({
        sex: 'female',
        ageYears: NUTRITION_CONSTANTS.MIN_AGE_YEARS - 1,
        heightCm: 160,
        weightKg: 55,
        bodyFatPct: 0,
        dailySteps: 6000,
        workoutsPerWeek: 2,
        goal: 'maintain',
        targetWeightKg: 55,
      }).ok,
    ).toBe(false);
  });

  it('chuyển bước Onboarding trong phạm vi 1..3', () => {
    expect(nextOnboardingStep(1)).toBe(2);
    expect(nextOnboardingStep(2)).toBe(3);
    expect(nextOnboardingStep(3)).toBe(3);
    expect(prevOnboardingStep(3)).toBe(2);
    expect(prevOnboardingStep(2)).toBe(1);
    expect(prevOnboardingStep(1)).toBe(1);
  });
});
