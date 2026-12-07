import { beforeEach, describe, expect, it } from 'vitest';
import { createBackupPayload, parseBackupPayload } from '../../core/backup';
import { calculateNutritionPlan } from '../../core/calculator';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../useAppStore';

describe('useAppStore — Day CRUD, Manual Portion, Cross-Day Swap & Backup', () => {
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

  it('toàn bộ CRUD lịch ngày, sửa khẩu phần và Đổi buổi xuyên ngày miễn phí 100% khi hết Quyền Pro', () => {
    const store = useAppStore.getState();
    const plan = calculateNutritionPlan(store.profile, store.metabolicAdjustment);

    // 1. Chọn đích danh món từ Kho món
    store.assignMealSlotFood(0, 1, 'food_ln_suon_cot_let');
    expect(useAppStore.getState().days[0].meals[1].foodId).toBe('food_ln_suon_cot_let');

    // 2. Xóa bữa ăn ngoài -> khung bữa trống, không dồn calo sang bữa khác
    const breakfastBefore = useAppStore.getState().days[0].meals[0].calories;
    useAppStore.getState().clearMealSlot(0, 1);
    const afterClear = useAppStore.getState();
    expect(afterClear.days[0].meals[1].isEmpty).toBe(true);
    expect(afterClear.days[0].meals[1].calories).toBe(0);
    expect(Math.abs(afterClear.days[0].meals[0].calories - breakfastBefore)).toBeLessThanOrEqual(15);

    // 3. Chọn lại món vào khung bữa trống
    useAppStore.getState().assignMealSlotFood(0, 1, 'food_ln_mi_tron_tom_trung');
    expect(Boolean(useAppStore.getState().days[0].meals[1].isEmpty)).toBe(false);
    expect(useAppStore.getState().days[0].meals[1].foodId).toBe('food_ln_mi_tron_tom_trung');

    // 4. Sửa khẩu phần bằng hệ số nhanh & chỉnh trực tiếp nguyên liệu -> san sẻ calo ngày đủ bữa
    useAppStore.getState().scaleMealPortion(0, 1, 1.25);
    expect(useAppStore.getState().days[0].meals[1].isManualPortion).toBe(true);
    const totalDay0 = useAppStore.getState().days[0].meals.reduce((s, m) => s + m.calories, 0);
    expect(Math.abs(totalDay0 - plan.targetCalories)).toBeLessThanOrEqual(25);

    useAppStore.getState().setMealIngredientAmount(0, 1, 0, 100);
    expect(useAppStore.getState().days[0].meals[1].ingredients[0].scaledAmount).toBe(100);

    // 5. Đổi buổi xuyên ngày (kể cả với khung bữa trống)
    useAppStore.getState().clearMealSlot(3, 2);
    const sourceFoodId = useAppStore.getState().days[0].meals[1].foodId;
    useAppStore.getState().swapMeals({ dayIndex: 0, mealIndex: 1 }, { dayIndex: 3, mealIndex: 2 });

    const afterSwap = useAppStore.getState();
    expect(afterSwap.days[0].meals[1].isEmpty).toBe(true);
    expect(Boolean(afterSwap.days[3].meals[2].isEmpty)).toBe(false);
    expect(afterSwap.days[3].meals[2].foodId).toBe(sourceFoodId);

    // 6. Tương thích Bản sao lưu JSON với isEmpty & isManualPortion
    useAppStore.getState().scaleMealPortion(3, 2, 1.5);
    const persisted = useAppStore.getState();
    const backup = createBackupPayload(persisted, '2026-12-07T00:00:00.000Z');
    const parsed = parseBackupPayload(backup.json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state.days[0].meals[1].isEmpty).toBe(true);
      expect(parsed.state.days[3].meals[2].isManualPortion).toBe(true);
    }
  });
});
