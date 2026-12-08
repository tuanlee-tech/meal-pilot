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
});
