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
      prepNote: 'Luộc 10 phút',
      ingredients: [
        {
          name: 'Ức gà tự chọn',
          baseAmount: 200,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 110,
          calories: 400,
          proteinGrams: 40,
          carbsGrams: 10,
          fatGrams: 15,
        },
      ],
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // Loại bỏ tất cả món mặc định để đảm bảo Kho món chỉ còn món vừa tạo
    const defaultIds = (defaultFoodDb as Array<{ id: string }>).map((f) => f.id);
    useAppStore.setState({ excludedFoodIds: defaultIds });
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
      prepNote: 'Áp chảo 6 phút',
      ingredients: [
        {
          name: 'Ức gà tự chọn',
          baseAmount: 250,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 110,
          calories: 520,
          proteinGrams: 48.5,
          carbsGrams: 22.3,
          fatGrams: 16.4,
        },
      ],
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;

    // customFoods đã cập nhật và bữa chưa ăn trong tuần được đồng bộ ngược tức thì
    expect(useAppStore.getState().customFoods[0].name).toBe('Ức gà áp chảo mật ong');
    expect(useAppStore.getState().customFoods[0].baseCalories).toBe(520);
    const syncedUneatenMeal = useAppStore.getState().days[0].meals[1];
    expect(syncedUneatenMeal.name).toBe('Ức gà áp chảo mật ong');
    expect(syncedUneatenMeal.calories).toBeGreaterThan(0);
    // Bữa đã tích ăn (day 2) giữ nguyên bản chụp cũ
    const preservedEatenMeal = useAppStore.getState().days[2].meals[1];
    expect(preservedEatenMeal.name).toBe('Ức gà luộc sơ');
    expect(preservedEatenMeal.calories).toBe(snapshotBeforeEdit.calories);
    expect(preservedEatenMeal.eaten).toBe(true);

    // Đổi món (rerollMeal) ở ngày khác sẽ lấy giá trị mới từ Kho món
    useAppStore.getState().rerollMeal(1, 1);
    const rerolledMeal = useAppStore.getState().days[1].meals[1];
    expect(rerolledMeal.foodId).toBe(created.item.id);
    expect(rerolledMeal.name).toBe('Ức gà áp chảo mật ong');
    expect(rerolledMeal.calories).toBeGreaterThan(0);

    // Tạo lại Thực đơn tuần (regenerateMealPlan) cũng áp dụng giá trị mới
    useAppStore.getState().regenerateMealPlan();
    const regeneratedLunch = useAppStore.getState().days[0].meals[1];
    expect(regeneratedLunch.foodId).toBe(created.item.id);
    expect(regeneratedLunch.name).toBe('Ức gà áp chảo mật ong');
    expect(regeneratedLunch.calories).toBeGreaterThan(0);
  });

  it('deleting a custom food removes it from customFoods, cleans excludedFoodIds, clears uneaten meals to empty slot while preserving eaten snapshots, and prevents future selection', () => {
    const created = useAppStore.getState().addCustomFood({
      name: 'Bò xào bông cải',
      prepNote: 'Xào lửa lớn',
      ingredients: [
        {
          name: 'Thịt bò thăn',
          baseAmount: 200,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 250,
          calories: 460,
          proteinGrams: 38,
          carbsGrams: 20,
          fatGrams: 22,
        },
      ],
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

    // Omitting ingredients rejects with >= 1 ingredient error
    const preserveRes = useAppStore.getState().updateCustomFood(created.item.id, {
      name: 'Salad ức gà v2',
    });
    expect(preserveRes.ok).toBe(false);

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

    // Exclude all default foods so only customDishA & customDishB are selected
    const defaultIds = (defaultFoodDb as Array<{ id: string }>).map((f) => f.id);
    useAppStore.setState({ excludedFoodIds: defaultIds });
    useAppStore.getState().regenerateMealPlan();

    const days = useAppStore.getState().days;
    const chickenIngId = customDishA.item.ingredients[0].ingredientId;
    const eggIngId = customDishA.item.ingredients[1].ingredientId;

    // 1. weekly_1: 7 days, both dishes appear across the week
    const weekly = buildGroceryList(days, { mode: 'weekly_1' });
    const weeklyChicken = weekly.find((g) => g.ingredientId === chickenIngId);
    const weeklyEggs = weekly.find((g) => g.ingredientId === eggIngId);
    expect(weeklyChicken?.totalAmount).toBeGreaterThan(0);
    expect(weeklyChicken?.estimatedCostVnd).toBe(weeklyChicken!.totalAmount * 120);
    expect(weeklyEggs?.totalAmount).toBeGreaterThan(0);

    // 2. split_2 & custom_days both work
    const split = buildGroceryList(days, { mode: 'split_2' });
    expect(split.some((g) => g.ingredientId === chickenIngId && g.batch === 1)).toBe(true);
    expect(split.some((g) => g.ingredientId === chickenIngId && g.batch === 2)).toBe(true);

    const customDays = buildGroceryList(days, { mode: 'custom_days', selectedDayIndices: [0, 4] });
    expect(customDays.find((g) => g.ingredientId === chickenIngId)?.totalAmount).toBeGreaterThan(0);
  });
});
