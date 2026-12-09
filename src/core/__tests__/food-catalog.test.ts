import { describe, expect, it } from 'vitest';
import defaultFoodDb from '../../data/food-database.json';
import type { DefaultFoodOverrides, FoodItem } from '../../types/domain';
import { validateCustomFoodInput, validateFoodOverrideInput } from '../custom-food';
import {
  buildCatalogEntries,
  cleanExcludedFoodIds,
  filterCatalogEntries,
  inferIngredientScalable,
  resolveEffectiveFoodPool,
  restoreAllDefaultFoodsState,
  restoreSingleDefaultFoodState,
  syncFoodDeletionToWeeklyPlan,
  syncFoodUpdateToWeeklyPlan,
} from '../food-catalog';
import {
  assignFoodToMealSlot,
  generateWeeklyPlan,
  getSlotCalorieBudget,
  isEmptyMeal,
} from '../meal-matcher';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

function makeSampleCustomFood(name = 'Ức gà nướng mật ong', idSuffix = 'test_1'): FoodItem {
  const res = validateCustomFoodInput(
    {
      name,
      mealTypes: ['lunch', 'dinner'],
      cookingStyles: ['quick_10m'],
      isDryForLunch: true,
      baseCalories: 450,
      baseProtein: 42,
      baseCarbs: 35,
      baseFat: 12,
      prepNote: 'Nướng NCKD 12 phút',
      ingredients: [
        {
          name: 'Ức gà tự chọn',
          baseAmount: 180,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 110,
          calories: 210,
          proteinGrams: 38,
          carbsGrams: 0,
          fatGrams: 3,
          scalable: true,
        },
        {
          name: 'Mật ong rừng',
          baseAmount: 15,
          unit: 'g',
          unitCategory: 'other',
          groceryCategory: 'sauces_spices',
          pricePerUnitVnd: 250,
          calories: 45,
          proteinGrams: 0,
          carbsGrams: 12,
          fatGrams: 0,
          scalable: false,
        },
        {
          name: 'Khoai lang mật',
          baseAmount: 150,
          unit: 'g',
          unitCategory: 'other',
          groceryCategory: 'carbs_snacks',
          pricePerUnitVnd: 35,
          calories: 195,
          proteinGrams: 4,
          carbsGrams: 23,
          fatGrams: 9,
          scalable: true,
        },
      ],
    },
    () => idSuffix,
  );
  if (!res.ok) throw new Error(res.error);
  return res.item;
}

describe('food-catalog pure core module', () => {
  describe('resolveEffectiveFoodPool & buildCatalogEntries', () => {
    it('merges customFoods with all 24 defaultFoods when no overrides or deletions exist', () => {
      const custom = makeSampleCustomFood();
      const pool = resolveEffectiveFoodPool(DEFAULT_FOODS, [custom], {}, []);
      expect(pool).toHaveLength(DEFAULT_FOODS.length + 1);
      expect(pool[0].id).toBe(custom.id);

      const entries = buildCatalogEntries(DEFAULT_FOODS, [custom], {}, []);
      expect(entries).toHaveLength(25);
      expect(entries[0]).toEqual({
        item: custom,
        origin: 'custom',
        isOverridden: false,
        isDeleted: false,
      });
      expect(entries.filter((e) => e.origin === 'default')).toHaveLength(24);
      expect(entries.every((e) => !e.isOverridden && !e.isDeleted)).toBe(true);
    });

    it('applies defaultFoodOverrides and filters deletedDefaultFoodIds out of effective food pool while keeping deleted metadata in buildCatalogEntries', () => {
      const targetBase = DEFAULT_FOODS[0];
      const deletedBase = DEFAULT_FOODS[1];

      const overrideRes = validateFoodOverrideInput(targetBase, {
        name: 'Viên Ức Gà Khoai Tây (Cay)',
        mealTypes: targetBase.mealTypes,
        cookingStyles: targetBase.cookingStyles,
        isDryForLunch: targetBase.isDryForLunch,
        baseCalories: targetBase.baseCalories,
        baseProtein: targetBase.baseProtein,
        baseCarbs: targetBase.baseCarbs,
        baseFat: targetBase.baseFat,
        prepNote: 'Thêm ớt bột Hàn Quốc',
      });
      expect(overrideRes.ok).toBe(true);
      if (!overrideRes.ok) return;

      const overrides: DefaultFoodOverrides = {
        [targetBase.id]: overrideRes.item,
      };
      const deletedIds = [deletedBase.id];

      const pool = resolveEffectiveFoodPool(DEFAULT_FOODS, [], overrides, deletedIds);
      expect(pool).toHaveLength(DEFAULT_FOODS.length - 1);
      expect(pool.find((f) => f.id === targetBase.id)?.name).toBe('Viên Ức Gà Khoai Tây (Cay)');
      expect(pool.find((f) => f.id === deletedBase.id)).toBeUndefined();

      const entries = buildCatalogEntries(DEFAULT_FOODS, [], overrides, deletedIds);
      expect(entries).toHaveLength(24);

      const overriddenEntry = entries.find((e) => e.item.id === targetBase.id);
      expect(overriddenEntry?.origin).toBe('default');
      expect(overriddenEntry?.isOverridden).toBe(true);
      expect(overriddenEntry?.isDeleted).toBe(false);
      expect(overriddenEntry?.item.name).toBe('Viên Ức Gà Khoai Tây (Cay)');

      const deletedEntry = entries.find((e) => e.item.id === deletedBase.id);
      expect(deletedEntry?.origin).toBe('default');
      expect(deletedEntry?.isDeleted).toBe(true);
    });
  });

  describe('filterCatalogEntries', () => {
    it('supports accent-insensitive Vietnamese search by food name and ingredient name, plus origin/slot/style/includeDeleted filters', () => {
      const custom = makeSampleCustomFood('Bò lúc lắc áp chảo', 'bo_1');
      const deletedId = DEFAULT_FOODS[1].id; // Mandu Kim Chi
      const entries = buildCatalogEntries(DEFAULT_FOODS, [custom], {}, [deletedId]);

      // Default hides deleted items
      const defaultVisible = filterCatalogEntries(entries);
      expect(defaultVisible).toHaveLength(24); // 23 active defaults + 1 custom
      expect(defaultVisible.some((e) => e.item.id === deletedId)).toBe(false);

      // includeDeleted: true exposes deleted default items for restoration
      const withDeleted = filterCatalogEntries(entries, { includeDeleted: true });
      expect(withDeleted).toHaveLength(25);
      expect(withDeleted.some((e) => e.item.id === deletedId)).toBe(true);

      // Accent-insensitive Vietnamese search by dish name
      const byDishName = filterCatalogEntries(entries, { query: 'bo luc lac' });
      expect(byDishName).toHaveLength(1);
      expect(byDishName[0].item.id).toBe(custom.id);

      // Accent-insensitive Vietnamese search by ingredient name ("mat ong rung")
      const byIngredient = filterCatalogEntries(entries, { query: 'mat ong rung' });
      expect(byIngredient).toHaveLength(1);
      expect(byIngredient[0].item.id).toBe(custom.id);

      // Search default food by ingredient without accents ("hat bi xanh")
      const byDefaultIng = filterCatalogEntries(entries, { query: 'hat bi xanh' });
      expect(byDefaultIng.length).toBeGreaterThanOrEqual(2);

      // Origin filter
      expect(filterCatalogEntries(entries, { origin: 'custom' })).toHaveLength(1);
      expect(filterCatalogEntries(entries, { origin: 'default' })).toHaveLength(23);
    });
  });

  describe('inferIngredientScalable', () => {
    it('infers scalable defaults consistently with isScalableIngredient and respects explicit boolean overrides', () => {
      // Meat in grams -> true
      expect(
        inferIngredientScalable({
          name: 'Ức gà phi lê',
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
        }),
      ).toBe(true);

      // Explicit override false on meat -> false
      expect(
        inferIngredientScalable({
          name: 'Ức gà phi lê',
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          scalable: false,
        }),
      ).toBe(false);

      // Whole egg in piece -> true, liquid egg in grams -> false
      expect(
        inferIngredientScalable({
          name: 'Trứng gà',
          unit: 'piece',
          unitCategory: 'egg',
          groceryCategory: 'eggs_dairy_tofu',
        }),
      ).toBe(true);
      expect(
        inferIngredientScalable({
          name: 'Trứng gà nhúng áo',
          unit: 'g',
          unitCategory: 'egg',
          groceryCategory: 'eggs_dairy_tofu',
        }),
      ).toBe(false);

      // Packaged Mandu -> false, Sweet potato -> true
      expect(
        inferIngredientScalable({
          name: 'Mandu đông lạnh',
          unit: 'g',
          unitCategory: 'other',
          groceryCategory: 'carbs_snacks',
        }),
      ).toBe(false);
      expect(
        inferIngredientScalable({
          name: 'Khoai lang luộc',
          unit: 'g',
          unitCategory: 'other',
          groceryCategory: 'carbs_snacks',
        }),
      ).toBe(true);
    });
  });

  describe('syncFoodUpdateToWeeklyPlan', () => {
    it('immediately updates all uneaten PlannedMeals across 7 days, rebalances day calories, and preserves 100% of eaten meals', () => {
      const targetCalories = 2000;
      const planRes = generateWeeklyPlan({
        targetCalories,
        mealStructure: 4,
        cookingStyle: 'all',
        excludedFoodIds: [],
        foodDatabase: DEFAULT_FOODS,
        seed: 42,
      });
      expect(planRes.status).toBe('OK');
      if (planRes.status !== 'OK') return;

      const targetFood = DEFAULT_FOODS[0]; // food_bf_vien_uc_ga_khoai_tay
      // Assign targetFood to Day 0 Breakfast (uneaten) and Day 1 Breakfast (marked eaten!)
      const day0 = assignFoodToMealSlot(planRes.days[0], 0, targetFood.id, {
        targetCalories,
        mealStructure: 4,
        foodDatabase: DEFAULT_FOODS,
      });
      const day1Assigned = assignFoodToMealSlot(planRes.days[1], 0, targetFood.id, {
        targetCalories,
        mealStructure: 4,
        foodDatabase: DEFAULT_FOODS,
      });
      const eatenSnapshot = { ...day1Assigned.meals[0], eaten: true };
      const day1 = {
        ...day1Assigned,
        meals: [eatenSnapshot, ...day1Assigned.meals.slice(1)],
      };

      const daysBefore = [day0, day1, ...planRes.days.slice(2)];

      // Edit targetFood: rename, change prepNote, and lock ALL ingredients to scalable: false (fixed 400 kcal)
      const overrideRes = validateFoodOverrideInput(targetFood, {
        name: 'Viên Ức Gà Khoai Tây (Khẩu phần khóa cứng)',
        mealTypes: targetFood.mealTypes,
        cookingStyles: targetFood.cookingStyles,
        isDryForLunch: true,
        baseCalories: targetFood.baseCalories,
        baseProtein: targetFood.baseProtein,
        baseCarbs: targetFood.baseCarbs,
        baseFat: targetFood.baseFat,
        prepNote: 'Công thức mới đã chỉnh',
        ingredients: targetFood.ingredients.map((ing) => ({
          ...ing,
          scalable: false,
        })),
      });
      expect(overrideRes.ok).toBe(true);
      if (!overrideRes.ok) return;

      const updatedPool = resolveEffectiveFoodPool(
        DEFAULT_FOODS,
        [],
        { [targetFood.id]: overrideRes.item },
        [],
      );

      const syncedDays = syncFoodUpdateToWeeklyPlan(daysBefore, overrideRes.item, {
        targetCalories,
        mealStructure: 4,
        foodDatabase: updatedPool,
      });

      // Day 0 Breakfast (uneaten) MUST reflect new name, prepNote, isDryForLunch, unscaled 400 kcal, and Day 0 total still hits ~2000 kcal
      const syncedDay0Meal0 = syncedDays[0].meals[0];
      expect(syncedDay0Meal0.name).toBe('Viên Ức Gà Khoai Tây (Khẩu phần khóa cứng)');
      expect(syncedDay0Meal0.prepNote).toBe('Công thức mới đã chỉnh');
      expect(syncedDay0Meal0.isDryForLunch).toBe(false);
      expect(syncedDay0Meal0.calories).toBe(400);
      expect(syncedDay0Meal0.ingredients[0].scaledAmount).toBe(
        targetFood.ingredients[0].baseAmount,
      );

      const day0Total = syncedDays[0].meals.reduce((s, m) => s + m.calories, 0);
      expect(Math.abs(day0Total - targetCalories)).toBeLessThanOrEqual(15);

      // Day 1 Breakfast (eaten === true) MUST remain 100% identical to eatenSnapshot!
      expect(syncedDays[1].meals[0]).toEqual(eatenSnapshot);
      expect(syncedDays[1].meals[0].name).toBe(targetFood.name);
    });
  });

  describe('syncFoodDeletionToWeeklyPlan & cleanExcludedFoodIds', () => {
    it('clears deleted food from all uneaten meals into empty slots (reserving slot budget without dumping calories) while preserving eaten snapshots', () => {
      const targetCalories = 2000;
      const planRes = generateWeeklyPlan({
        targetCalories,
        mealStructure: 4,
        cookingStyle: 'all',
        excludedFoodIds: [],
        foodDatabase: DEFAULT_FOODS,
        seed: 7,
      });
      expect(planRes.status).toBe('OK');
      if (planRes.status !== 'OK') return;

      const targetFood = DEFAULT_FOODS[0]; // breakfast (25% of 2000 = 500 kcal budget)
      const day0 = assignFoodToMealSlot(planRes.days[0], 0, targetFood.id, {
        targetCalories,
        mealStructure: 4,
        foodDatabase: DEFAULT_FOODS,
      });
      const day1Assigned = assignFoodToMealSlot(planRes.days[1], 0, targetFood.id, {
        targetCalories,
        mealStructure: 4,
        foodDatabase: DEFAULT_FOODS,
      });
      const eatenSnapshot = { ...day1Assigned.meals[0], eaten: true };
      const day1 = {
        ...day1Assigned,
        meals: [eatenSnapshot, ...day1Assigned.meals.slice(1)],
      };

      const nextPool = resolveEffectiveFoodPool(DEFAULT_FOODS, [], {}, [targetFood.id]);
      const syncedDays = syncFoodDeletionToWeeklyPlan(
        [day0, day1, ...planRes.days.slice(2)],
        targetFood.id,
        {
          targetCalories,
          mealStructure: 4,
          foodDatabase: nextPool,
        },
      );

      // Day 0 Breakfast (uneaten) -> turned into empty meal slot!
      const emptiedSlot = syncedDays[0].meals[0];
      expect(isEmptyMeal(emptiedSlot)).toBe(true);
      expect(emptiedSlot.foodId).toBe('');
      expect(emptiedSlot.slotType).toBe('breakfast');
      expect(emptiedSlot.calories).toBe(0);

      // Remaining 3 meals in Day 0 must target 2000 - 500 = 1500 kcal (NOT 2000 kcal!)
      const reservedBreakfast = getSlotCalorieBudget(targetCalories, 4, 'breakfast');
      expect(reservedBreakfast).toBe(500);
      const day0PresentCalories = syncedDays[0].meals.reduce(
        (sum, m) => (isEmptyMeal(m) ? sum : sum + m.calories),
        0,
      );
      expect(Math.abs(day0PresentCalories - (targetCalories - reservedBreakfast))).toBeLessThanOrEqual(
        15,
      );

      // Day 1 Breakfast (eaten) -> untouched snapshot!
      expect(syncedDays[1].meals[0]).toEqual(eatenSnapshot);
      expect(syncedDays[1].meals[0].foodId).toBe(targetFood.id);

      // cleanExcludedFoodIds cleans deleted foodId while keeping others
      expect(cleanExcludedFoodIds(['other_1', targetFood.id, 'other_2'], targetFood.id)).toEqual([
        'other_1',
        'other_2',
      ]);
    });
  });

  describe('restoreSingleDefaultFoodState & restoreAllDefaultFoodsState', () => {
    it('restores a single overridden or deleted default food and syncs uneaten meals back to original formula', () => {
      const targetCalories = 1800;
      const baseFood = DEFAULT_FOODS[0];
      const overrideRes = validateFoodOverrideInput(baseFood, {
        name: 'Tên Đã Sửa Tạm',
        mealTypes: baseFood.mealTypes,
        baseCalories: baseFood.baseCalories,
        baseProtein: baseFood.baseProtein,
        baseCarbs: baseFood.baseCarbs,
        baseFat: baseFood.baseFat,
      });
      if (!overrideRes.ok) throw new Error(overrideRes.error);

      const overrides: DefaultFoodOverrides = { [baseFood.id]: overrideRes.item };
      const poolWithOverride = resolveEffectiveFoodPool(DEFAULT_FOODS, [], overrides, []);
      const planRes = generateWeeklyPlan({
        targetCalories,
        mealStructure: 4,
        cookingStyle: 'all',
        excludedFoodIds: [],
        foodDatabase: poolWithOverride,
        seed: 11,
      });
      if (planRes.status !== 'OK') throw new Error('Expected OK');

      const day0 = assignFoodToMealSlot(planRes.days[0], 0, baseFood.id, {
        targetCalories,
        mealStructure: 4,
        foodDatabase: poolWithOverride,
      });
      expect(day0.meals[0].name).toBe('Tên Đã Sửa Tạm');

      const restored = restoreSingleDefaultFoodState({
        foodId: baseFood.id,
        defaultFoods: DEFAULT_FOODS,
        customFoods: [],
        defaultFoodOverrides: overrides,
        deletedDefaultFoodIds: [baseFood.id],
        days: [day0, ...planRes.days.slice(1)],
        targetCalories,
        mealStructure: 4,
      });

      expect(restored.defaultFoodOverrides).toEqual({});
      expect(restored.deletedDefaultFoodIds).toEqual([]);
      expect(restored.days[0].meals[0].name).toBe(baseFood.name);

      // Restore all default foods clears all overrides & deletions while preserving customFoods
      const custom = makeSampleCustomFood();
      const restoredAll = restoreAllDefaultFoodsState({
        defaultFoods: DEFAULT_FOODS,
        customFoods: [custom],
        defaultFoodOverrides: { [baseFood.id]: overrideRes.item },
        deletedDefaultFoodIds: [DEFAULT_FOODS[1].id],
        days: [day0, ...planRes.days.slice(1)],
        targetCalories,
        mealStructure: 4,
      });
      expect(restoredAll.defaultFoodOverrides).toEqual({});
      expect(restoredAll.deletedDefaultFoodIds).toEqual([]);
      expect(restoredAll.days[0].meals[0].name).toBe(baseFood.name);
    });
  });

  describe('syncFoodImageToWeeklyPlan & isFoodEqualToDefault', () => {
    it('đồng bộ imageUrl sang cả bữa chưa ăn lẫn bữa đã ăn mà không làm đổi calo/macro/trạng thái eaten', async () => {
      const { syncFoodImageToWeeklyPlan, isFoodEqualToDefault } = await import('../food-catalog');
      const targetCalories = 2000;
      const planRes = generateWeeklyPlan({
        targetCalories,
        mealStructure: 4,
        cookingStyle: 'all',
        excludedFoodIds: [],
        foodDatabase: DEFAULT_FOODS,
        seed: 5,
      });
      if (planRes.status !== 'OK') throw new Error('Expected OK');

      const baseFood = DEFAULT_FOODS[0];
      const day0 = assignFoodToMealSlot(planRes.days[0], 0, baseFood.id, {
        targetCalories,
        mealStructure: 4,
        foodDatabase: DEFAULT_FOODS,
      });
      const day1Assigned = assignFoodToMealSlot(planRes.days[1], 0, baseFood.id, {
        targetCalories,
        mealStructure: 4,
        foodDatabase: DEFAULT_FOODS,
      });
      const eatenSnapshot = { ...day1Assigned.meals[0], eaten: true };
      const day1 = { ...day1Assigned, meals: [eatenSnapshot, ...day1Assigned.meals.slice(1)] };

      const nextDays = syncFoodImageToWeeklyPlan([day0, day1], baseFood.id, `media:${baseFood.id}`);
      expect(nextDays[0].meals[0].imageUrl).toBe(`media:${baseFood.id}`);
      expect(nextDays[1].meals[0].imageUrl).toBe(`media:${baseFood.id}`);
      expect(nextDays[1].meals[0].eaten).toBe(true);
      expect(nextDays[1].meals[0].calories).toBe(eatenSnapshot.calories);

      // Xóa ảnh (undefined)
      const clearedDays = syncFoodImageToWeeklyPlan(nextDays, baseFood.id, undefined);
      expect(clearedDays[0].meals[0].imageUrl).toBeUndefined();
      expect(clearedDays[1].meals[0].imageUrl).toBeUndefined();

      expect(isFoodEqualToDefault({ ...baseFood }, baseFood)).toBe(true);
      expect(isFoodEqualToDefault({ ...baseFood, imageUrl: `media:${baseFood.id}` }, baseFood)).toBe(false);
    });
    it('merges addedCommunityFoods into resolveEffectiveFoodPool without overriding pinned nutrition and allows same name as default', () => {
      const defaultFirst = DEFAULT_FOODS[0];
      const communitySameName: FoodItem = {
        id: 'comm_same-name-1',
        name: defaultFirst.name,
        baseCalories: 555,
        baseProtein: 44,
        baseCarbs: 33,
        baseFat: 22,
        prepNote: 'Công thức cộng đồng',
        ingredients: [
          {
            ingredientId: 'ing_chicken_breast',
            name: 'Ức gà phi lê',
            baseAmount: 250,
            unit: 'g',
            unitCategory: 'protein_meat',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 120,
            calories: 555,
            proteinGrams: 44,
            carbsGrams: 33,
            fatGrams: 22,
            scalable: true,
          },
        ],
      };

      const pool = resolveEffectiveFoodPool(DEFAULT_FOODS, [], {}, [], undefined, [communitySameName]);
      const matchingByName = pool.filter((f) => f.name === defaultFirst.name);
      expect(matchingByName).toHaveLength(2);
      const added = pool.find((f) => f.id === 'comm_same-name-1');
      expect(added?.baseCalories).toBe(555);

      const entries = buildCatalogEntries(DEFAULT_FOODS, [], {}, [], undefined, [
        {
          item: communitySameName,
          ref: {
            communityId: 'same-name-1',
            pinnedVersion: 1,
            contributorName: 'Minh Anh',
            addedAt: '2026-12-09T10:00:00.000Z',
          },
        },
      ]);
      const communityEntries = filterCatalogEntries(entries, {
        origin: 'community',
        query: 'vien uc ga',
      });
      expect(communityEntries).toHaveLength(1);
      expect(communityEntries[0].communityRef?.contributorName).toBe('Minh Anh');
    });

    it('syncFoodUpdateToWeeklyPlan với previousFoodId chuyển bữa chưa ăn sang món tách nhánh và giữ nguyên bữa đã ăn', () => {
      const commFood: FoodItem = {
        ...DEFAULT_FOODS[0],
        id: 'comm_abc',
        name: 'Món cộng đồng gốc',
      };
      const forkedFood: FoodItem = {
        ...DEFAULT_FOODS[0],
        id: 'custom_fork_abc',
        name: 'Món đã tách nhánh',
      };

      const days = [
        {
          dayIndex: 0,
          dayLabel: 'Thứ 2',
          batch: 1 as const,
          meals: [
            {
              slotType: 'lunch' as const,
              foodId: 'comm_abc',
              name: 'Món cộng đồng gốc',
              calories: 400,
              proteinGrams: 35,
              carbsGrams: 40,
              fatGrams: 10,
              prepNote: '',
              ingredients: [],
              eaten: true,
            },
          ],
        },
        {
          dayIndex: 1,
          dayLabel: 'Thứ 3',
          batch: 1 as const,
          meals: [
            {
              slotType: 'lunch' as const,
              foodId: 'comm_abc',
              name: 'Món cộng đồng gốc',
              calories: 400,
              proteinGrams: 35,
              carbsGrams: 40,
              fatGrams: 10,
              prepNote: '',
              ingredients: [],
              eaten: false,
            },
          ],
        },
      ];

      const synced = syncFoodUpdateToWeeklyPlan(days, forkedFood, {
        targetCalories: 1800,
        mealStructure: 4,
        foodDatabase: [forkedFood, ...DEFAULT_FOODS],
        previousFoodId: commFood.id,
      });

      // Bữa đã ăn giữ nguyên comm_abc và tên/calo cũ
      expect(synced[0].meals[0].foodId).toBe('comm_abc');
      expect(synced[0].meals[0].name).toBe('Món cộng đồng gốc');
      expect(synced[0].meals[0].calories).toBe(400);

      // Bữa chưa ăn chuyển sang custom_fork_abc
      const day1Lunch = synced[1].meals.find((m) => m.slotType === 'lunch');
      expect(day1Lunch?.foodId).toBe('custom_fork_abc');
      expect(day1Lunch?.name).toBe('Món đã tách nhánh');
    });
  });
});
