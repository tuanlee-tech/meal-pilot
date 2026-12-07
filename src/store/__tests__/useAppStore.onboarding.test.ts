import { beforeEach, describe, expect, it } from 'vitest';
import { calculateNutritionPlan } from '../../core/calculator';
import { shouldShowOnboarding } from '../../core/onboarding';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../useAppStore';

describe('useAppStore completeOnboarding', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    useAppStore.setState({ ...fresh, toast: null });
  });

  it('chốt Mốc khởi điểm bất biến, xóa dòng chỉ số mẫu, sinh Thực đơn tuần theo Cấu trúc bữa & Phong cách nấu và đánh dấu hoàn tất', () => {
    expect(shouldShowOnboarding(useAppStore.getState())).toBe(true);

    const inputProfile = {
      sex: 'male' as const,
      ageYears: 30,
      heightCm: 175,
      weightKg: 76,
      bodyFatPct: 18,
      dailySteps: 8500,
      workoutsPerWeek: 4,
      goal: 'cut' as const,
      targetWeightKg: 70,
    };

    useAppStore.getState().completeOnboarding({
      profile: inputProfile,
      mealStructure: 3,
      cookingStyle: 'quick_10m',
      nowIso: '2026-12-07T08:00:00.000Z',
    });

    const state = useAppStore.getState();
    expect(state.onboardingCompleted).toBe(true);
    expect(shouldShowOnboarding(state)).toBe(false);
    expect(state.baselineCheckpoint).toEqual({
      weightKg: 76,
      bodyFatPct: 18,
      capturedAt: '2026-12-07',
      targetWeightKg: 70,
    });
    expect(state.metrics).toEqual([]);
    expect(state.mealStructure).toBe(3);
    expect(state.cookingStyle).toBe('quick_10m');
    expect(state.activeDayIndex).toBe(0);
    expect(state.days).toHaveLength(7);
    expect(state.days[0].meals).toHaveLength(3);

    const expectedPlan = calculateNutritionPlan(inputProfile);
    const day0Calories = state.days[0].meals.reduce((s, m) => s + m.calories, 0);
    expect(Math.abs(day0Calories - expectedPlan.targetCalories)).toBeLessThanOrEqual(30);

    // Đặt lại Checkpoint mới vẫn giữ onboardingCompleted = true (không ép quay lại Onboarding)
    useAppStore.getState().resetBaselineCheckpoint();
    expect(useAppStore.getState().baselineCheckpoint).toBeNull();
    expect(useAppStore.getState().onboardingCompleted).toBe(true);
    expect(shouldShowOnboarding(useAppStore.getState())).toBe(false);
  });
});
