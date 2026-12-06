import { describe, expect, it } from 'vitest';
import { ERROR_CODES, NUTRITION_CONSTANTS } from '../../config/constants';
import rawFoodDatabase from '../../data/food-database.json';
import type { FoodItem } from '../../types/domain';
import { buildGroceryList, generateWeeklyPlan, swapMealSlots } from '../meal-matcher';

const FOOD_DATABASE = rawFoodDatabase as FoodItem[];

describe('meal-matcher (TC-10 .. TC-13)', () => {
  it('TC-10: sinh thực đơn 7 ngày lọc theo sở thích, loại bỏ món bị ẩn, ưu tiên món khô bữa trưa và không lặp 3 ngày liền', () => {
    const excludedId = 'food_ln_suon_cot_let';
    const result = generateWeeklyPlan({
      targetCalories: NUTRITION_CONSTANTS.REFERENCE_BASE_CALORIES,
      cookingStyle: 'quick_10m',
      excludedFoodIds: [excludedId],
      foodDatabase: FOOD_DATABASE,
      seed: 42,
    });

    expect(result.status).toBe('OK');
    if (result.status !== 'OK') return;

    expect(result.days).toHaveLength(7);
    for (const day of result.days) {
      expect(day.meals).toHaveLength(4);
      const lunch = day.meals.find((m) => m.slotType === 'lunch');
      expect(lunch).toBeDefined();
      expect(lunch?.isDryForLunch).toBe(true);
      for (const meal of day.meals) {
        expect(meal.foodId).not.toBe(excludedId);
        const srcFood = FOOD_DATABASE.find((f) => f.id === meal.foodId);
        expect(srcFood?.cookingStyles).toContain('quick_10m');
      }
    }

    // Kiểm tra không lặp món cùng buổi trong cửa sổ 3 ngày liên tiếp
    for (let i = 2; i < result.days.length; i += 1) {
      const lunchToday = result.days[i].meals.find((m) => m.slotType === 'lunch')?.foodId;
      const lunchPrev1 = result.days[i - 1].meals.find((m) => m.slotType === 'lunch')?.foodId;
      const lunchPrev2 = result.days[i - 2].meals.find((m) => m.slotType === 'lunch')?.foodId;
      expect(lunchToday).not.toBe(lunchPrev1);
      expect(lunchToday).not.toBe(lunchPrev2);
    }
  });

  it('TC-11: Empty Pool Guard trả về ERROR_CODES.EMPTY_FOOD_POOL khi một bữa bị ẩn hết món', () => {
    const allBreakfastIds = FOOD_DATABASE.filter((f) => f.mealTypes.includes('breakfast')).map(
      (f) => f.id,
    );

    const result = generateWeeklyPlan({
      targetCalories: NUTRITION_CONSTANTS.REFERENCE_BASE_CALORIES,
      cookingStyle: 'all',
      excludedFoodIds: allBreakfastIds,
      foodDatabase: FOOD_DATABASE,
      seed: 1,
    });

    expect(result).toEqual({
      status: ERROR_CODES.EMPTY_FOOD_POOL,
      missingMealType: 'breakfast',
    });
  });

  it('TC-12: Anti-Infinite-Loop Guard nới lỏng chống lặp an toàn khi kho bữa chỉ còn dưới 3 món', () => {
    const tinyDb: FoodItem[] = [
      FOOD_DATABASE.find((f) => f.mealTypes.includes('breakfast'))!,
      FOOD_DATABASE.find((f) => f.mealTypes.includes('lunch'))!,
      FOOD_DATABASE.find((f) => f.mealTypes.includes('snack'))!,
      FOOD_DATABASE.find((f) => f.mealTypes.includes('dinner'))!,
    ];

    const result = generateWeeklyPlan({
      targetCalories: NUTRITION_CONSTANTS.REFERENCE_BASE_CALORIES,
      cookingStyle: 'all',
      excludedFoodIds: [],
      foodDatabase: tinyDb,
      seed: 9,
    });

    expect(result.status).toBe('OK');
    if (result.status !== 'OK') return;
    expect(result.days).toHaveLength(7);
    expect(result.days[0].meals[0].foodId).toBe(tinyDb[0].id);
    expect(result.days[6].meals[0].foodId).toBe(tinyDb[0].id);
  });

  it('TC-13: swapMealSlots đổi buổi ăn bất biến & buildGroceryList hỗ trợ weekly_1, split_2, custom_days + sửa đơn giá', () => {
    const generated = generateWeeklyPlan({
      targetCalories: NUTRITION_CONSTANTS.REFERENCE_BASE_CALORIES,
      cookingStyle: 'all',
      excludedFoodIds: [],
      foodDatabase: FOOD_DATABASE,
      seed: 7,
    });
    expect(generated.status).toBe('OK');
    if (generated.status !== 'OK') return;

    const originalDay = generated.days[0];
    const swappedDay = swapMealSlots(originalDay, 1, 3);

    expect(swappedDay).not.toBe(originalDay);
    expect(swappedDay.meals[1].foodId).toBe(originalDay.meals[3].foodId);
    expect(swappedDay.meals[3].foodId).toBe(originalDay.meals[1].foodId);
    expect(originalDay.meals[1].foodId).not.toBe(originalDay.meals[3].foodId);

    const groceryWeekly = buildGroceryList(generated.days, { mode: 'weekly_1' });
    const grocerySplit2 = buildGroceryList(generated.days, { mode: 'split_2' });
    const groceryCustom = buildGroceryList(generated.days, {
      mode: 'custom_days',
      selectedDayIndices: [0, 1],
    });

    expect(groceryWeekly.every((g) => g.batch === 1)).toBe(true);
    expect(grocerySplit2.some((g) => g.batch === 2)).toBe(true);
    expect(groceryCustom.length).toBeGreaterThan(0);

    const firstIngId = groceryWeekly[0].ingredientId;
    const customUnitPrice = 999;
    const groceryWithCustomPrice = buildGroceryList(generated.days, {
      mode: 'weekly_1',
      customPrices: { [firstIngId]: customUnitPrice },
    });
    const updatedItem = groceryWithCustomPrice.find((g) => g.ingredientId === firstIngId);
    expect(updatedItem?.unitPriceVnd).toBe(customUnitPrice);
    expect(updatedItem?.estimatedCostVnd).toBe(Math.round(updatedItem!.totalAmount * customUnitPrice));
  });

  it('bộ dữ liệu chuẩn có đủ 24 món (21 món chính gắn Reel + 3 món xế) và mọi ingredientId thống nhất đơn vị', () => {
    expect(FOOD_DATABASE).toHaveLength(24);
    expect(FOOD_DATABASE.filter((f) => f.mealTypes.includes('breakfast'))).toHaveLength(7);
    expect(FOOD_DATABASE.filter((f) => f.mealTypes.includes('lunch'))).toHaveLength(7);
    expect(FOOD_DATABASE.filter((f) => f.mealTypes.includes('snack'))).toHaveLength(3);
    expect(FOOD_DATABASE.filter((f) => f.mealTypes.includes('dinner'))).toHaveLength(7);

    const withVideo = FOOD_DATABASE.filter((f) => Boolean(f.videoUrl));
    expect(withVideo).toHaveLength(21);
    for (const item of withVideo) {
      expect(item.videoUrl).toMatch(/^https:\/\/www\.facebook\.com\/reel\/\d+$/);
    }

    const snacks = FOOD_DATABASE.filter((f) => f.mealTypes.includes('snack'));
    for (const snack of snacks) {
      expect(snack.videoUrl).toBeUndefined();
    }

    const unitByIngredientId = new Map<string, string>();
    for (const dish of FOOD_DATABASE) {
      for (const ing of dish.ingredients) {
        const prev = unitByIngredientId.get(ing.ingredientId);
        if (prev) {
          expect(ing.unit).toBe(prev);
        } else {
          unitByIngredientId.set(ing.ingredientId, ing.unit);
        }
      }
    }
  });

  it('mọi CookingStyleFilter đều sinh được thực đơn 7 ngày × 4 bữa và có ít nhất 3 món trưa khô', () => {
    const filters = ['all', 'quick_10m', 'vietnamese_trad', 'convenience'] as const;
    for (const cookingStyle of filters) {
      const result = generateWeeklyPlan({
        targetCalories: NUTRITION_CONSTANTS.REFERENCE_BASE_CALORIES,
        cookingStyle,
        excludedFoodIds: [],
        foodDatabase: FOOD_DATABASE,
        seed: 12,
      });
      expect(result.status).toBe('OK');
      if (result.status !== 'OK') continue;
      expect(result.days).toHaveLength(7);
      for (const day of result.days) {
        expect(day.meals).toHaveLength(4);
      }

      if (cookingStyle !== 'all') {
        const dryLunchCount = FOOD_DATABASE.filter(
          (f) =>
            f.mealTypes.includes('lunch') &&
            f.isDryForLunch &&
            f.cookingStyles.includes(cookingStyle),
        ).length;
        expect(dryLunchCount).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('ADR 0005: giữ cố định 1 khẩu phần chuẩn và macro thập phân chính xác dù targetCalories là 1400 hay 2200', () => {
    const sampleDish = FOOD_DATABASE.find((f) => f.id === 'food_bf_vien_uc_ga_khoai_tay')!;
    expect(sampleDish).toBeDefined();

    for (const targetCalories of [1400, 2200]) {
      const plan = generateWeeklyPlan({
        targetCalories,
        cookingStyle: 'all',
        excludedFoodIds: [],
        foodDatabase: [
          sampleDish,
          FOOD_DATABASE.find((f) => f.id === 'food_ln_suon_cot_let')!,
          FOOD_DATABASE.find((f) => f.id === 'food_sn_khoai_sua_chua')!,
          FOOD_DATABASE.find((f) => f.id === 'food_dn_tom_tomyum')!,
        ],
        seed: 1,
      });
      expect(plan.status).toBe('OK');
      if (plan.status !== 'OK') continue;

      const breakfast = plan.days[0].meals[0];
      expect(breakfast.calories).toBe(400);
      expect(breakfast.proteinGrams).toBe(39.0);
      expect(breakfast.carbsGrams).toBe(47.2);
      expect(breakfast.fatGrams).toBe(4.9);
      breakfast.ingredients.forEach((ing, idx) => {
        expect(ing.scaledAmount).toBe(sampleDish.ingredients[idx].baseAmount);
        expect(ing.portionNote).toBe(sampleDish.ingredients[idx].portionNote);
        expect(ing.calories).toBe(sampleDish.ingredients[idx].calories);
      });

      const dinner = plan.days[0].meals[3];
      expect(dinner.calories).toBe(336);
      expect(dinner.proteinGrams).toBe(41.0);
      expect(dinner.carbsGrams).toBe(16.3);
      expect(dinner.fatGrams).toBe(12.2);
    }
  });
});
