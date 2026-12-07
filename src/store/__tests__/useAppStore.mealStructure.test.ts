import { beforeEach, describe, expect, it } from 'vitest';
import { calculateNutritionPlan } from '../../core/calculator';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../useAppStore';

describe('useAppStore mealStructure & selective rescaling', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-12-01T08:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      earlyBirdFreeMode: false,
      wallet: {
        ...fresh.wallet,
        trialStartedAt: '2020-01-01T00:00:00.000Z',
        proExpiresAt: null,
      },
      toast: null,
    });
  });

  it('setMealStructure (2/3/4) miễn phí 100% kể cả khi hết Quyền Pro, bảo toàn món & dấu tích đã ăn và co giãn lại bữa chưa ăn', () => {
    // Đánh dấu bữa trưa ngày 0 đã ăn
    useAppStore.getState().toggleMealEaten(0, 1);
    const eatenLunchBefore = useAppStore.getState().days[0].meals[1];
    expect(eatenLunchBefore.eaten).toBe(true);

    // Chuyển 4 -> 3 bữa (gỡ bữa xế)
    useAppStore.getState().setMealStructure(3);
    const state3 = useAppStore.getState();
    expect(state3.mealStructure).toBe(3);
    expect(state3.days[0].meals.map((m) => m.slotType)).toEqual(['breakfast', 'lunch', 'dinner']);
    expect(state3.days[0].meals[1]).toEqual(eatenLunchBefore);

    // Chuyển 3 -> 2 bữa (gỡ bữa sáng)
    useAppStore.getState().setMealStructure(2);
    const state2 = useAppStore.getState();
    expect(state2.mealStructure).toBe(2);
    expect(state2.days[0].meals.map((m) => m.slotType)).toEqual(['lunch', 'dinner']);
    expect(state2.days[0].meals[0]).toEqual(eatenLunchBefore);

    // Chuyển 2 -> 4 bữa (thêm lại sáng & xế)
    useAppStore.getState().setMealStructure(4);
    const state4 = useAppStore.getState();
    expect(state4.mealStructure).toBe(4);
    expect(state4.days[0].meals.map((m) => m.slotType)).toEqual([
      'breakfast',
      'lunch',
      'snack',
      'dinner',
    ]);
    expect(state4.days[0].meals[1]).toEqual(eatenLunchBefore);

    // Đổi mới 7 ngày và Xúc xắc vẫn khóa sau Quyền Pro
    const daysSnapshot = state4.days;
    useAppStore.getState().regenerateMealPlan();
    expect(useAppStore.getState().days).toEqual(daysSnapshot);
    useAppStore.getState().rerollMeal(0, 0);
    expect(useAppStore.getState().days).toEqual(daysSnapshot);
  });

  it('updateProfileAndRecalculate chỉ co giãn lại các bữa chưa ăn và giữ nguyên món + dấu tích đã ăn', () => {
    useAppStore.getState().toggleMealEaten(0, 0);
    const eatenBreakfastBefore = useAppStore.getState().days[0].meals[0];
    const foodIdsBefore = useAppStore.getState().days.map((d) => d.meals.map((m) => m.foodId));

    useAppStore.getState().updateProfileAndRecalculate(
      {
        sex: 'male',
        ageYears: 28,
        heightCm: 178,
        weightKg: 85,
        bodyFatPct: 16,
        dailySteps: 12000,
        workoutsPerWeek: 5,
        goal: 'bulk',
        targetWeightKg: 90,
      },
      '2026-12-01',
    );

    const after = useAppStore.getState();
    const plan = calculateNutritionPlan(after.profile, after.metabolicAdjustment);
    expect(after.days.map((d) => d.meals.map((m) => m.foodId))).toEqual(foodIdsBefore);
    expect(after.days[0].meals[0]).toEqual(eatenBreakfastBefore);
    expect(after.days[0].meals[1].calories).toBeGreaterThan(
      eatenBreakfastBefore.calories,
    );
    const day1Calories = after.days[1].meals.reduce((s, m) => s + m.calories, 0);
    expect(Math.abs(day1Calories - plan.targetCalories)).toBeLessThanOrEqual(20);
  });
});
