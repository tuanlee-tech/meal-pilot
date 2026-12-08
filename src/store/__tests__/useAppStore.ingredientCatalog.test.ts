import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultAppState } from '../../storage/app-storage';
import {
  clearAllLocalMealImages,
  createLocalMealMediaStore,
  loadLocalIngredientImageBlob,
  setActiveLocalMealMediaStore,
} from '../../storage/meal-media-storage';
import { extractPersistedState, useAppStore } from '../useAppStore';

describe('useAppStore — Kho nguyên liệu & Ảnh thumbnail', () => {
  beforeEach(() => {
    const mediaStore = createLocalMealMediaStore({
      hasIndexedDb: false,
      urlHost: {
        createObjectURL: () => 'blob:mock-ing',
        revokeObjectURL: vi.fn(),
      },
    });
    setActiveLocalMealMediaStore(mediaStore);
    const fresh = createDefaultAppState(new Date('2026-12-08T00:00:00.000Z'));
    useAppStore.setState({ ...fresh, hydrated: true, toast: null });
  });

  afterEach(async () => {
    await clearAllLocalMealImages();
    setActiveLocalMealMediaStore(undefined);
  });

  it('thêm nguyên liệu mới kèm tùy chọn Cần mua ngay tuần này và lưu ảnh media:ing:<id>', async () => {
    const res = useAppStore.getState().addCatalogIngredient(
      {
        name: 'Cá hồi phi lê',
        unit: 'g',
        caloriesPerRef: 208,
        proteinPerRef: 20.4,
        carbsPerRef: 0,
        fatPerRef: 13.4,
        unitCategory: 'protein_meat',
        groceryCategory: 'meat_seafood',
        pricePerUnitVnd: 450,
      },
      { buyThisWeek: true, buyAmount: 400, buyBatch: 1 },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' });
    await useAppStore.getState().setIngredientImage(res.item.id, blob);

    const state = useAppStore.getState();
    const saved = state.ingredientCatalog.find((i) => i.id === res.item.id)!;
    expect(saved).toBeDefined();
    expect(saved.imageUrl).toBe(`media:ing:${res.item.id}`);
    expect(state.extraGroceryItems).toHaveLength(1);
    expect(state.extraGroceryItems[0]).toMatchObject({
      ingredientId: res.item.id,
      amount: 400,
      batch: 1,
      checked: false,
    });

    const loadedBlob = await loadLocalIngredientImageBlob(res.item.id);
    expect(loadedBlob).not.toBeNull();

    // extractPersistedState bao gồm đầy đủ ingredientCatalog và extraGroceryItems
    const persisted = extractPersistedState(state);
    expect(persisted.ingredientCatalog.some((i) => i.id === res.item.id)).toBe(true);
    expect(persisted.extraGroceryItems).toHaveLength(1);

    // Xóa nguyên liệu -> dọn rác ảnh trong IndexedDB và gỡ khỏi extraGroceryItems
    useAppStore.getState().deleteCatalogIngredient(res.item.id);
    await new Promise((r) => setTimeout(r, 20));
    expect(
      useAppStore.getState().ingredientCatalog.some((i) => i.id === res.item.id),
    ).toBe(false);
    expect(useAppStore.getState().extraGroceryItems).toHaveLength(0);
    expect(await loadLocalIngredientImageBlob(res.item.id)).toBeNull();
  });

  it('setCustomIngredientPrice cập nhật đồng thời customPrices và pricePerUnitVnd trong ingredientCatalog', () => {
    useAppStore.getState().setCustomIngredientPrice('ing_chicken_breast', 155);
    const state = useAppStore.getState();
    expect(state.customPrices.ing_chicken_breast).toBe(155);
    const chicken = state.ingredientCatalog.find((i) => i.id === 'ing_chicken_breast')!;
    expect(chicken.pricePerUnitVnd).toBe(155);
  });

  it('sửa dinh dưỡng, đơn giá hoặc ảnh của Nguyên liệu trong Kho nguyên liệu tự động đồng bộ sang Món ăn và bữa chưa ăn (giữ nguyên bữa đã ăn)', async () => {
    const customRes = useAppStore.getState().addCustomFood({
      name: 'Ức gà áp chảo',
      ingredients: [{ ingredientId: 'ing_chicken_breast', baseAmount: 200 }],
    });
    expect(customRes.ok).toBe(true);
    if (!customRes.ok) return;

    // 200g ức gà * (115 kcal / 100g) = 230 kcal
    expect(customRes.item.baseCalories).toBe(230);

    // Gán vào ngày 0 (chưa ăn) và ngày 1 (đã ăn)
    useAppStore.getState().assignMealSlotFood(0, 0, customRes.item.id);
    useAppStore.getState().assignMealSlotFood(1, 0, customRes.item.id);
    useAppStore.getState().toggleMealEaten(1, 0);
    const eatenSnapshot = useAppStore.getState().days[1].meals[0];

    // Sửa dinh dưỡng & giá của ing_chicken_breast trong Kho nguyên liệu -> 200 kcal / 100g
    const chicken = useAppStore
      .getState()
      .ingredientCatalog.find((i) => i.id === 'ing_chicken_breast')!;
    const updRes = useAppStore.getState().updateCatalogIngredient('ing_chicken_breast', {
      name: chicken.name,
      unit: chicken.unit,
      caloriesPerRef: 200,
      proteinPerRef: 30,
      carbsPerRef: 0,
      fatPerRef: 8,
      unitCategory: chicken.unitCategory,
      groceryCategory: chicken.groceryCategory,
      pricePerUnitVnd: 180,
      scalable: chicken.scalable,
    });
    expect(updRes.ok).toBe(true);

    // Món ăn trong Kho món tự cộng lại: 200g * 200 kcal/100g = 400 kcal
    const syncedCustom = useAppStore
      .getState()
      .customFoods.find((f) => f.id === customRes.item.id)!;
    expect(syncedCustom.baseCalories).toBe(400);
    expect(syncedCustom.baseProtein).toBe(60);
    expect(syncedCustom.ingredients[0].pricePerUnitVnd).toBe(180);

    // Cập nhật ảnh nguyên liệu -> đồng bộ sang Món ăn và bữa chưa ăn
    const blob = new Blob([new Uint8Array([4, 5, 6])], { type: 'image/webp' });
    await useAppStore.getState().setIngredientImage('ing_chicken_breast', blob);

    const afterImgCustom = useAppStore
      .getState()
      .customFoods.find((f) => f.id === customRes.item.id)!;
    expect(afterImgCustom.ingredients[0].imageUrl).toBe('media:ing:ing_chicken_breast');
    expect(useAppStore.getState().days[0].meals[0].ingredients[0].imageUrl).toBe(
      'media:ing:ing_chicken_breast',
    );
    // Bữa đã ăn giữ nguyên bản chụp cũ
    expect(useAppStore.getState().days[1].meals[0]).toEqual(eatenSnapshot);

    // Khôi phục mặc định nguyên liệu -> đồng bộ ngược lại về Món ăn và bữa chưa ăn
    useAppStore.getState().restoreDefaultIngredient('ing_chicken_breast');
    const restoredCustom = useAppStore
      .getState()
      .customFoods.find((f) => f.id === customRes.item.id)!;
    expect(restoredCustom.baseCalories).toBe(230);
    expect(restoredCustom.ingredients[0].pricePerUnitVnd).toBe(110);
    expect(useAppStore.getState().days[1].meals[0]).toEqual(eatenSnapshot);
  });

  it('chặn xóa nguyên liệu tùy chỉnh nếu đang được dùng trong một Món ăn ở Kho món', () => {
    const ingRes = useAppStore.getState().addCatalogIngredient({
      name: 'Bơ sáp Đắk Lắk',
      unit: 'g',
      caloriesPerRef: 160,
      proteinPerRef: 2,
      carbsPerRef: 8.5,
      fatPerRef: 14.7,
      unitCategory: 'veggie',
      groceryCategory: 'veggies_mushrooms',
      pricePerUnitVnd: 65,
    });
    expect(ingRes.ok).toBe(true);
    if (!ingRes.ok) return;

    const foodRes = useAppStore.getState().addCustomFood({
      name: 'Salad bơ sáp',
      ingredients: [{ ingredientId: ingRes.item.id, baseAmount: 100 }],
    });
    expect(foodRes.ok).toBe(true);

    useAppStore.getState().deleteCatalogIngredient(ingRes.item.id);
    expect(
      useAppStore.getState().ingredientCatalog.some((i) => i.id === ingRes.item.id),
    ).toBe(true);
    expect(useAppStore.getState().toast?.tone).toBe('error');
    expect(useAppStore.getState().toast?.text).toContain('Salad bơ sáp');
  });
});
