import { beforeEach, describe, expect, it } from 'vitest';
import { buildGroceryList } from '../../core/meal-matcher';
import defaultFoodDb from '../../data/food-database.json';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../useAppStore';

describe('useAppStore customFoods edit & delete', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-04-01T00:00:00.000Z'));
    useAppStore.setState({ ...fresh, earlyBirdFreeMode: true, toast: null });
  });

  it('editing a custom food updates customFoods, syncs uneaten meals immediately while preserving eaten meals, and applies updated values on next rerollMeal / regenerateMealPlan', () => {
    const created = useAppStore.getState().addCustomFood({
      name: 'Ức gà luộc sơ',
      mealTypes: ['lunch'],
      cookingStyles: ['quick_10m'],
      isDryForLunch: true,
      baseCalories: 400,
      baseProtein: 40,
      baseCarbs: 10,
      baseFat: 15,
      prepNote: 'Luộc 10 phút',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // Loại bỏ tất cả món mặc định của bữa trưa để đảm bảo Kho món bữa trưa chỉ còn món vừa tạo
    const defaultLunchIds = (defaultFoodDb as Array<{ id: string; mealTypes: string[] }>)
      .filter((f) => f.mealTypes.includes('lunch'))
      .map((f) => f.id);
    useAppStore.setState({ excludedFoodIds: defaultLunchIds });
    useAppStore.getState().rerollMeal(0, 1);

    const snapshotBeforeEdit = useAppStore.getState().days[0].meals[1];
    expect(snapshotBeforeEdit.foodId).toBe(created.item.id);
    expect(snapshotBeforeEdit.name).toBe('Ức gà luộc sơ');
    expect(snapshotBeforeEdit.calories).toBe(400);

    // Đánh dấu 1 bữa ngày khác đã tích ăn để xác minh bữa đã ăn vẫn giữ nguyên bản chụp
    const daysWithEatenCopy = useAppStore.getState().days.map((day, idx) =>
      idx === 2
        ? {
            ...day,
            meals: day.meals.map((m, mIdx) =>
              mIdx === 1 ? { ...snapshotBeforeEdit, eaten: true } : m,
            ),
          }
        : day,
    );
    useAppStore.setState({ days: daysWithEatenCopy });

    // Sửa thông tin món ăn
    const updated = useAppStore.getState().updateCustomFood(created.item.id, {
      name: 'Ức gà áp chảo mật ong',
      mealTypes: ['lunch'],
      cookingStyles: ['quick_10m'],
      isDryForLunch: true,
      baseCalories: 520,
      baseProtein: 48.5,
      baseCarbs: 22.3,
      baseFat: 16.4,
      prepNote: 'Áp chảo 6 phút',
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;

    // customFoods đã cập nhật và bữa chưa ăn trong tuần được đồng bộ ngược tức thì
    expect(useAppStore.getState().customFoods[0].name).toBe('Ức gà áp chảo mật ong');
    expect(useAppStore.getState().customFoods[0].baseCalories).toBe(520);
    const syncedUneatenMeal = useAppStore.getState().days[0].meals[1];
    expect(syncedUneatenMeal.name).toBe('Ức gà áp chảo mật ong');
    expect(syncedUneatenMeal.calories).toBe(520);
    // Bữa đã tích ăn (day 2) giữ nguyên bản chụp cũ
    const preservedEatenMeal = useAppStore.getState().days[2].meals[1];
    expect(preservedEatenMeal.name).toBe('Ức gà luộc sơ');
    expect(preservedEatenMeal.calories).toBe(400);
    expect(preservedEatenMeal.eaten).toBe(true);

    // Đổi món (rerollMeal) ở ngày khác sẽ lấy giá trị mới từ Kho món
    useAppStore.getState().rerollMeal(1, 1);
    const rerolledMeal = useAppStore.getState().days[1].meals[1];
    expect(rerolledMeal.foodId).toBe(created.item.id);
    expect(rerolledMeal.name).toBe('Ức gà áp chảo mật ong');
    expect(rerolledMeal.calories).toBe(520);

    // Tạo lại Thực đơn tuần (regenerateMealPlan) cũng áp dụng giá trị mới
    useAppStore.getState().regenerateMealPlan();
    const regeneratedLunch = useAppStore.getState().days[0].meals[1];
    expect(regeneratedLunch.foodId).toBe(created.item.id);
    expect(regeneratedLunch.name).toBe('Ức gà áp chảo mật ong');
    expect(regeneratedLunch.calories).toBe(520);
  });

  it('deleting a custom food removes it from customFoods, cleans excludedFoodIds, clears uneaten meals to empty slot while preserving eaten snapshots, and prevents future selection', () => {
    const created = useAppStore.getState().addCustomFood({
      name: 'Bò xào bông cải',
      mealTypes: ['dinner'],
      cookingStyles: ['quick_10m'],
      isDryForLunch: false,
      baseCalories: 460,
      baseProtein: 38,
      baseCarbs: 20,
      baseFat: 22,
      prepNote: 'Xào lửa lớn',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // Gán món vào một bữa trong tuần hiện tại và đưa id vào excludedFoodIds
    const currentDays = useAppStore.getState().days;
    const defaultDinnerIds = (defaultFoodDb as Array<{ id: string; mealTypes: string[] }>)
      .filter((f) => f.mealTypes.includes('dinner'))
      .map((f) => f.id);
    useAppStore.setState({
      days: [
        {
          ...currentDays[0],
          meals: [
            ...currentDays[0].meals.slice(0, 3),
            {
              ...currentDays[0].meals[3],
              foodId: created.item.id,
              name: created.item.name,
              calories: 460,
              eaten: false,
            },
          ],
        },
        {
          ...currentDays[1],
          meals: [
            ...currentDays[1].meals.slice(0, 3),
            {
              ...currentDays[1].meals[3],
              foodId: created.item.id,
              name: created.item.name,
              calories: 460,
              eaten: true,
            },
          ],
        },
        ...currentDays.slice(2),
      ],
      excludedFoodIds: [...defaultDinnerIds, created.item.id],
    });

    // Xóa món ăn
    useAppStore.getState().deleteCustomFood(created.item.id);

    const afterDelete = useAppStore.getState();
    // 1. Đã xóa khỏi customFoods
    expect(afterDelete.customFoods).toHaveLength(0);
    // 2. Đã dọn khỏi excludedFoodIds
    expect(afterDelete.excludedFoodIds).not.toContain(created.item.id);
    expect(afterDelete.excludedFoodIds).toEqual(defaultDinnerIds);
    // 3. Bữa chưa ăn bị gỡ về khung bữa trống; bữa đã tích ăn (day 1) vẫn giữ nguyên bản chụp
    expect(afterDelete.days[0].meals[3].isEmpty).toBe(true);
    expect(afterDelete.days[0].meals[3].foodId).toBe('');
    expect(afterDelete.days[1].meals[3].foodId).toBe(created.item.id);
    expect(afterDelete.days[1].meals[3].name).toBe('Bò xào bông cải');
    expect(afterDelete.days[1].meals[3].eaten).toBe(true);
    // 4. Toast thông báo đúng
    expect(afterDelete.toast?.text).toContain('Đã xóa món ăn');
    expect(afterDelete.toast?.tone).toBe('info');

    // 5. Khi bỏ ẩn món mặc định và sinh lại thực đơn / đổi món, món đã xóa không bao giờ được chọn lại
    useAppStore.setState({ excludedFoodIds: [] });
    useAppStore.getState().rerollMeal(0, 3);
    expect(useAppStore.getState().days[0].meals[3].foodId).not.toBe(created.item.id);

    useAppStore.getState().regenerateMealPlan();
    for (const day of useAppStore.getState().days) {
      for (const meal of day.meals) {
        expect(meal.foodId).not.toBe(created.item.id);
      }
    }
  });

  it('updateCustomFood updates ingredients when provided and preserves existing ingredients when omitted', () => {
    const created = useAppStore.getState().addCustomFood({
      name: 'Salad ức gà',
      mealTypes: ['lunch'],
      baseCalories: 350,
      baseProtein: 35,
      baseCarbs: 15,
      baseFat: 12,
      ingredients: [
        {
          name: 'Ức gà tự chọn',
          baseAmount: 150,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 110,
        },
      ],
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.item.ingredients).toHaveLength(1);

    // Omitting ingredients preserves existing
    const preserveRes = useAppStore.getState().updateCustomFood(created.item.id, {
      name: 'Salad ức gà v2',
      mealTypes: ['lunch'],
      baseCalories: 360,
      baseProtein: 36,
      baseCarbs: 15,
      baseFat: 12,
    });
    expect(preserveRes.ok).toBe(true);
    if (!preserveRes.ok) return;
    expect(preserveRes.item.ingredients).toHaveLength(1);
    expect(preserveRes.item.ingredients[0].name).toBe('Ức gà tự chọn');

    // Providing ingredients replaces them
    const replaceRes = useAppStore.getState().updateCustomFood(created.item.id, {
      name: 'Salad ức gà v3',
      mealTypes: ['lunch'],
      baseCalories: 380,
      baseProtein: 38,
      baseCarbs: 15,
      baseFat: 12,
      ingredients: [
        {
          name: 'Ức gà tự chọn',
          baseAmount: 200,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 120,
        },
        {
          name: 'Xà lách',
          baseAmount: 100,
          unit: 'g',
          unitCategory: 'veggie',
          groceryCategory: 'veggies_mushrooms',
          pricePerUnitVnd: 35,
        },
      ],
    });
    expect(replaceRes.ok).toBe(true);
    if (!replaceRes.ok) return;
    expect(replaceRes.item.ingredients).toHaveLength(2);
    expect(replaceRes.item.ingredients[0].baseAmount).toBe(200);
    expect(replaceRes.item.ingredients[1].name).toBe('Xà lách');
  });

  it('aggregates custom food ingredients accurately across all 3 GroceryModes (weekly_1, split_2, custom_days)', () => {
    const customDishA = useAppStore.getState().addCustomFood({
      name: 'Ức gà áp chảo nhà làm',
      mealTypes: ['lunch'],
      cookingStyles: ['quick_10m'],
      isDryForLunch: true,
      baseCalories: 420,
      baseProtein: 42,
      baseCarbs: 10,
      baseFat: 15,
      ingredients: [
        {
          name: 'Ức gà tự chọn',
          baseAmount: 180,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 120,
        },
        {
          name: 'Trứng gà ta',
          baseAmount: 2,
          unit: 'piece',
          unitCategory: 'egg',
          groceryCategory: 'eggs_dairy_tofu',
          pricePerUnitVnd: 3500,
        },
      ],
    });
    expect(customDishA.ok).toBe(true);
    if (!customDishA.ok) return;

    const customDishB = useAppStore.getState().addCustomFood({
      name: 'Cơm gạo lứt ức gà',
      mealTypes: ['dinner'],
      cookingStyles: ['quick_10m'],
      baseCalories: 480,
      baseProtein: 40,
      baseCarbs: 50,
      baseFat: 10,
      ingredients: [
        {
          name: 'ức gà tự chọn',
          baseAmount: 120,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 120,
        },
      ],
    });
    expect(customDishB.ok).toBe(true);
    if (!customDishB.ok) return;

    // Exclude all default lunch & dinner foods so only customDishA (lunch) and customDishB (dinner) are selected
    const defaultLunchOrDinnerIds = (defaultFoodDb as Array<{ id: string; mealTypes: string[] }>)
      .filter((f) => f.mealTypes.includes('lunch') || f.mealTypes.includes('dinner'))
      .map((f) => f.id);
    useAppStore.setState({ excludedFoodIds: defaultLunchOrDinnerIds });
    useAppStore.getState().regenerateMealPlan();

    const days = useAppStore.getState().days;
    const chickenIngId = customDishA.item.ingredients[0].ingredientId;
    const eggIngId = customDishA.item.ingredients[1].ingredientId;

    // 1. weekly_1: 7 days * (180g + 120g) = 2100g chicken, 7 * 2 = 14 eggs
    const weekly = buildGroceryList(days, { mode: 'weekly_1' });
    const weeklyChicken = weekly.find((g) => g.ingredientId === chickenIngId);
    const weeklyEggs = weekly.find((g) => g.ingredientId === eggIngId);
    expect(weeklyChicken?.totalAmount).toBe(2100);
    expect(weeklyChicken?.estimatedCostVnd).toBe(2100 * 120);
    expect(weeklyEggs?.totalAmount).toBe(14);
    expect(weeklyEggs?.friendlyDisplay).toBe('14 quả trứng nguyên lòng đỏ');

    // 2. split_2: batch 1 (dayIndex 0..2 = 3 days -> 900g), batch 2 (dayIndex 3..6 = 4 days -> 1200g)
    const split = buildGroceryList(days, { mode: 'split_2' });
    const splitBatch1Chicken = split.find((g) => g.ingredientId === chickenIngId && g.batch === 1);
    const splitBatch2Chicken = split.find((g) => g.ingredientId === chickenIngId && g.batch === 2);
    expect(splitBatch1Chicken?.totalAmount).toBe(900);
    expect(splitBatch2Chicken?.totalAmount).toBe(1200);

    // 3. custom_days: selected [0, 4] (2 days -> 600g chicken, 4 eggs)
    const customDays = buildGroceryList(days, { mode: 'custom_days', selectedDayIndices: [0, 4] });
    const customChicken = customDays.find((g) => g.ingredientId === chickenIngId);
    const customEggs = customDays.find((g) => g.ingredientId === eggIngId);
    expect(customChicken?.totalAmount).toBe(600);
    expect(customEggs?.totalAmount).toBe(4);
  });
});
