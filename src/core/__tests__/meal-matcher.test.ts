import { describe, expect, it } from 'vitest';
import { ERROR_CODES, NUTRITION_CONSTANTS } from '../../config/constants';
import rawFoodDatabase from '../../data/food-database.json';
import type { FoodItem } from '../../types/domain';
import {
  applyMealPortionMultiplier,
  applyMealStructureToWeeklyPlan,
  assignFoodToMealSlot,
  buildGroceryList,
  clearPlannedMealSlot,
  filterFoodPoolForPicker,
  generateWeeklyPlan,
  getSlotCalorieBudget,
  isScalableIngredient,
  rebalanceDayMeals,
  rescaleWeeklyPlan,
  resetMealPortionToAuto,
  swapMealSlots,
  swapMealsAcrossWeek,
  updateMealIngredientAmount,
} from '../meal-matcher';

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

  it('ADR 0006: Co giãn có chọn lọc không giới hạn trần cho thịt/cá, cơm, củ/sợi/chuối, trứng nguyên quả và cộng ngược macro từ nguyên liệu', () => {
    for (const dish of FOOD_DATABASE) {
      for (const ing of dish.ingredients) {
        expect(ing.calories).toBeDefined();
        expect(ing.proteinGrams).toBeDefined();
        expect(ing.carbsGrams).toBeDefined();
        expect(ing.fatGrams).toBeDefined();
      }
    }

    const manduDish = FOOD_DATABASE.find((f) => f.id === 'food_bf_mandu_kim_chi')!;
    const potatoDish = FOOD_DATABASE.find((f) => f.id === 'food_bf_vien_uc_ga_khoai_tay')!;
    const riceDish = FOOD_DATABASE.find((f) => f.id === 'food_ln_suon_cot_let')!;
    const noodleEggDish = FOOD_DATABASE.find((f) => f.id === 'food_ln_mi_tron_tom_trung')!;
    const snackBananaDish = FOOD_DATABASE.find((f) => f.id === 'food_sn_chuoi_trung_hat_bi')!;
    const crispyChickenDish = FOOD_DATABASE.find((f) => f.id === 'food_dn_uc_ga_gion_sot_kem')!;

    // Phân loại co giãn chọn lọc: giữ cố định đồ đóng gói, gia vị, rau, trứng nhúng áo
    expect(manduDish.ingredients.some((i) => isScalableIngredient(i))).toBe(false);
    expect(isScalableIngredient(potatoDish.ingredients.find((i) => i.ingredientId === 'ing_potato')!)).toBe(true);
    expect(isScalableIngredient(potatoDish.ingredients.find((i) => i.ingredientId === 'ing_cornstarch')!)).toBe(false);
    expect(isScalableIngredient(noodleEggDish.ingredients.find((i) => i.ingredientId === 'ing_dry_noodle')!)).toBe(true);
    expect(isScalableIngredient(noodleEggDish.ingredients.find((i) => i.ingredientId === 'ing_egg')!)).toBe(true);
    expect(isScalableIngredient(snackBananaDish.ingredients.find((i) => i.ingredientId === 'ing_banana')!)).toBe(true);
    expect(isScalableIngredient(snackBananaDish.ingredients.find((i) => i.ingredientId === 'ing_pumpkin_seed')!)).toBe(false);
    expect(isScalableIngredient(crispyChickenDish.ingredients.find((i) => i.ingredientId === 'ing_egg_wash')!)).toBe(false);
    expect(isScalableIngredient(crispyChickenDish.ingredients.find((i) => i.ingredientId === 'ing_yogurt')!)).toBe(false);

    // Không giới hạn trần ở 3200 kcal
    const bulkPlan = generateWeeklyPlan({
      targetCalories: 3200,
      mealStructure: 4,
      cookingStyle: 'all',
      excludedFoodIds: [],
      foodDatabase: [potatoDish, riceDish, snackBananaDish, crispyChickenDish],
      seed: 1,
    });
    expect(bulkPlan.status).toBe('OK');
    if (bulkPlan.status !== 'OK') return;

    const day0 = bulkPlan.days[0];
    const bulkDayCalories = day0.meals.reduce((sum, m) => sum + m.calories, 0);
    expect(Math.abs(bulkDayCalories - 3200)).toBeLessThanOrEqual(15);

    const bulkChicken = day0.meals[0].ingredients.find((i) => i.ingredientId === 'ing_chicken_breast')!;
    expect(bulkChicken.scaledAmount).toBeGreaterThan(250);
    expect(bulkChicken.scaledAmount % 10).toBe(0);

    // Cộng ngược macro trực tiếp từ nguyên liệu sau điều chỉnh
    for (const meal of day0.meals) {
      const sumCal = meal.ingredients.reduce((s, i) => s + (i.calories ?? 0), 0);
      expect(meal.calories).toBe(sumCal);
    }
  });

  it('Cấu trúc 2 / 3 / 4 bữa phân bổ ngân sách chính xác, chừa riêng bữa trống và bảo toàn món + dấu tích khi chuyển đổi', () => {
    const plan2 = generateWeeklyPlan({
      targetCalories: 1800,
      mealStructure: 2,
      cookingStyle: 'all',
      excludedFoodIds: [],
      foodDatabase: FOOD_DATABASE,
      seed: 10,
    });
    expect(plan2.status).toBe('OK');
    if (plan2.status !== 'OK') return;
    expect(plan2.days[0].meals.map((m) => m.slotType)).toEqual(['lunch', 'dinner']);
    const dayCal2 = plan2.days[0].meals.reduce((s, m) => s + m.calories, 0);
    expect(Math.abs(dayCal2 - 1800)).toBeLessThanOrEqual(15);

    // Khi tăng 2 -> 3 -> 4 bữa: bảo toàn món cũ và dấu tích đã ăn
    const daysWithEaten = plan2.days.map((d, idx) =>
      idx === 0
        ? {
            ...d,
            meals: d.meals.map((m, mIdx) => (mIdx === 0 ? { ...m, eaten: true } : m)),
          }
        : d,
    );
    const eatenLunchBefore = daysWithEaten[0].meals[0];

    const plan3 = applyMealStructureToWeeklyPlan(daysWithEaten, 3, {
      targetCalories: 1800,
      cookingStyle: 'all',
      excludedFoodIds: [],
      foodDatabase: FOOD_DATABASE,
      seed: 11,
    });
    expect(plan3.status).toBe('OK');
    if (plan3.status !== 'OK') return;
    expect(plan3.days[0].meals.map((m) => m.slotType)).toEqual(['breakfast', 'lunch', 'dinner']);
    expect(plan3.days[0].meals[1]).toEqual(eatenLunchBefore);

    const plan4 = applyMealStructureToWeeklyPlan(plan3.days, 4, {
      targetCalories: 1800,
      cookingStyle: 'all',
      excludedFoodIds: [],
      foodDatabase: FOOD_DATABASE,
      seed: 12,
    });
    expect(plan4.status).toBe('OK');
    if (plan4.status !== 'OK') return;
    expect(plan4.days[0].meals.map((m) => m.slotType)).toEqual([
      'breakfast',
      'lunch',
      'snack',
      'dinner',
    ]);
    expect(plan4.days[0].meals[1]).toEqual(eatenLunchBefore);

    // Chừa riêng ngân sách khi có bữa trống (isEmpty) và không dồn sang bữa khác
    const dayWithEmptySnack = {
      ...plan4.days[0],
      meals: plan4.days[0].meals.map((m) =>
        m.slotType === 'snack' ? { ...m, isEmpty: true, foodId: '', calories: 0 } : m,
      ),
    };
    const rebalancedEmpty = rebalanceDayMeals(dayWithEmptySnack, {
      targetCalories: 1800,
      mealStructure: 4,
      foodDatabase: FOOD_DATABASE,
    });
    const presentCal = rebalancedEmpty.meals
      .filter((m) => !m.isEmpty)
      .reduce((s, m) => s + m.calories, 0);
    // Bữa xế chiếm 10% (180 kcal) nên các bữa còn lại chỉ quanh 1620 kcal
    expect(Math.abs(presentCal - 1620)).toBeLessThanOrEqual(20);
  });

  it('rescaleWeeklyPlan chỉ co giãn các bữa chưa ăn khi targetCalories thay đổi', () => {
    const base = generateWeeklyPlan({
      targetCalories: 1600,
      mealStructure: 3,
      cookingStyle: 'all',
      excludedFoodIds: [],
      foodDatabase: FOOD_DATABASE,
      seed: 5,
    });
    expect(base.status).toBe('OK');
    if (base.status !== 'OK') return;

    const eatenBreakfast = { ...base.days[0].meals[0], eaten: true };
    const modifiedDays = [
      {
        ...base.days[0],
        meals: [eatenBreakfast, ...base.days[0].meals.slice(1)],
      },
      ...base.days.slice(1),
    ];

    const rescaled = rescaleWeeklyPlan(modifiedDays, {
      targetCalories: 2400,
      mealStructure: 3,
      foodDatabase: FOOD_DATABASE,
    });
    expect(rescaled[0].meals[0]).toEqual(eatenBreakfast);
    expect(rescaled[0].meals[1].foodId).toBe(base.days[0].meals[1].foodId);
    expect(rescaled[0].meals[1].calories).toBeGreaterThan(base.days[0].meals[1].calories);
  });

  it('Ticket 02: chọn đích danh món, xóa bữa ăn ngoài không dồn calo, sửa khẩu phần & đổi buổi xuyên ngày', () => {
    const plan = generateWeeklyPlan({
      targetCalories: 2000,
      mealStructure: 4,
      cookingStyle: 'all',
      excludedFoodIds: [],
      foodDatabase: FOOD_DATABASE,
      seed: 15,
    });
    expect(plan.status).toBe('OK');
    if (plan.status !== 'OK') return;

    // 1. filterFoodPoolForPicker tìm theo tên/nguyên liệu + lọc theo Bữa / Phong cách nấu
    const lunchQuick = filterFoodPoolForPicker(FOOD_DATABASE, {
      query: 'suon',
      slotFilter: 'lunch',
      cookingStyle: 'all',
    });
    expect(lunchQuick.some((f) => f.id === 'food_ln_suon_cot_let')).toBe(true);

    // 2. assignFoodToMealSlot gán đích danh món vào khung bữa đang có món
    const assignedDay = assignFoodToMealSlot(plan.days[0], 1, 'food_ln_suon_cot_let', {
      targetCalories: 2000,
      mealStructure: 4,
      foodDatabase: FOOD_DATABASE,
    });
    expect(assignedDay.meals[1].foodId).toBe('food_ln_suon_cot_let');
    expect(Boolean(assignedDay.meals[1].isEmpty)).toBe(false);

    // 3. clearPlannedMealSlot chuyển thành khung bữa trống, giữ ngân sách chừa riêng, KHÔNG dồn calo sang bữa khác
    const breakfastBeforeClear = assignedDay.meals[0].calories;
    const dinnerBeforeClear = assignedDay.meals[3].calories;
    const clearedDay = clearPlannedMealSlot(assignedDay, 1, {
      targetCalories: 2000,
      mealStructure: 4,
      foodDatabase: FOOD_DATABASE,
    });
    expect(clearedDay.meals[1].isEmpty).toBe(true);
    expect(clearedDay.meals[1].calories).toBe(0);
    expect(clearedDay.meals[1].ingredients).toHaveLength(0);
    expect(getSlotCalorieBudget(2000, 4, 'lunch')).toBe(700);
    expect(Math.abs(clearedDay.meals[0].calories - breakfastBeforeClear)).toBeLessThanOrEqual(15);
    expect(Math.abs(clearedDay.meals[3].calories - dinnerBeforeClear)).toBeLessThanOrEqual(15);

    // Chọn món lại vào khung bữa trống bất cứ lúc nào
    const reAssignedDay = assignFoodToMealSlot(clearedDay, 1, 'food_ln_mi_tron_tom_trung', {
      targetCalories: 2000,
      mealStructure: 4,
      foodDatabase: FOOD_DATABASE,
    });
    expect(Boolean(reAssignedDay.meals[1].isEmpty)).toBe(false);
    expect(reAssignedDay.meals[1].foodId).toBe('food_ln_mi_tron_tom_trung');

    // 4. applyMealPortionMultiplier & updateMealIngredientAmount (không đổi công thức gốc, san sẻ calo khi ngày đủ bữa)
    const originalDish = FOOD_DATABASE.find((f) => f.id === 'food_ln_mi_tron_tom_trung')!;
    const originalBaseAmount0 = originalDish.ingredients[0].baseAmount;

    const scaledManual = applyMealPortionMultiplier(reAssignedDay, 1, 1.5, {
      targetCalories: 2000,
      mealStructure: 4,
      foodDatabase: FOOD_DATABASE,
    });
    expect(scaledManual.meals[1].isManualPortion).toBe(true);
    expect(originalDish.ingredients[0].baseAmount).toBe(originalBaseAmount0);
    const totalAfterMultiplier = scaledManual.meals.reduce((s, m) => s + m.calories, 0);
    expect(Math.abs(totalAfterMultiplier - 2000)).toBeLessThanOrEqual(25);

    const ingEdited = updateMealIngredientAmount(scaledManual, 1, 0, 120, {
      targetCalories: 2000,
      mealStructure: 4,
      foodDatabase: FOOD_DATABASE,
    });
    expect(ingEdited.meals[1].isManualPortion).toBe(true);
    expect(ingEdited.meals[1].ingredients[0].scaledAmount).toBe(120);
    expect(originalDish.ingredients[0].baseAmount).toBe(originalBaseAmount0);
    const totalAfterIngEdit = ingEdited.meals.reduce((s, m) => s + m.calories, 0);
    expect(Math.abs(totalAfterIngEdit - 2000)).toBeLessThanOrEqual(25);

    const resetAuto = resetMealPortionToAuto(ingEdited, 1, {
      targetCalories: 2000,
      mealStructure: 4,
      foodDatabase: FOOD_DATABASE,
    });
    expect(Boolean(resetAuto.meals[1].isManualPortion)).toBe(false);

    // 5. swapMealsAcrossWeek: hoán đổi xuyên ngày (kể cả với khung bữa trống), co giãn lại & cập nhật đi chợ
    const daysWithEmpty = plan.days.map((d, idx) => (idx === 4 ? clearedDay : d));
    const sourceDishId = daysWithEmpty[0].meals[1].foodId;
    const swappedWeek = swapMealsAcrossWeek(
      daysWithEmpty,
      { dayIndex: 0, mealIndex: 1 },
      { dayIndex: 4, mealIndex: 1 },
      {
        targetCalories: 2000,
        mealStructure: 4,
        foodDatabase: FOOD_DATABASE,
      },
    );
    expect(swappedWeek[0].meals[1].isEmpty).toBe(true);
    expect(Boolean(swappedWeek[4].meals[1].isEmpty)).toBe(false);
    expect(swappedWeek[4].meals[1].foodId).toBe(sourceDishId);
    expect(swappedWeek[4].meals[1].calories).toBeGreaterThan(0);

    const groceryBefore = buildGroceryList(daysWithEmpty, { mode: 'split_2' });
    const groceryAfter = buildGroceryList(swappedWeek, { mode: 'split_2' });
    expect(groceryAfter).not.toEqual(groceryBefore);
  });
});
