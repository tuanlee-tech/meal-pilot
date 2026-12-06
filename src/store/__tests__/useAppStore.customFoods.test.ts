import { beforeEach, describe, expect, it } from 'vitest';
import defaultFoodDb from '../../data/food-database.json';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../useAppStore';

describe('useAppStore customFoods edit & delete', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-04-01T00:00:00.000Z'));
    useAppStore.setState({ ...fresh, earlyBirdFreeMode: true, toast: null });
  });

  it('editing a custom food updates customFoods, preserves existing days snapshots, and applies updated values on next rerollMeal / regenerateMealPlan', () => {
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

    // customFoods đã cập nhật nhưng snapshot hiện tại trong days KHÔNG bị ghi đè
    expect(useAppStore.getState().customFoods[0].name).toBe('Ức gà áp chảo mật ong');
    expect(useAppStore.getState().customFoods[0].baseCalories).toBe(520);
    const snapshotAfterEdit = useAppStore.getState().days[0].meals[1];
    expect(snapshotAfterEdit.name).toBe('Ức gà luộc sơ');
    expect(snapshotAfterEdit.calories).toBe(400);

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

  it('deleting a custom food removes it from customFoods, cleans excludedFoodIds, keeps existing days snapshots intact, and prevents future selection', () => {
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
            },
          ],
        },
        ...currentDays.slice(1),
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
    // 3. Bản chụp bữa ăn trong tuần hiện tại vẫn giữ nguyên
    expect(afterDelete.days[0].meals[3].foodId).toBe(created.item.id);
    expect(afterDelete.days[0].meals[3].name).toBe('Bò xào bông cải');
    // 4. Toast thông báo đúng
    expect(afterDelete.toast?.text).toBe('Đã xóa món ăn khỏi danh sách Món của tôi');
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
});
