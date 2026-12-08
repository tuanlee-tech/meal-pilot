import { useCallback, useMemo, useState } from 'react';
import {
  type CustomFoodDraft,
  type CustomIngredientDraft,
} from '../../core/custom-food';
import {
  buildCatalogEntries,
  filterCatalogEntries,
  resolveEffectiveFoodPool,
  type CatalogOriginFilter,
} from '../../core/food-catalog';
import {
  formatIngredientRefLabel,
  getIngredientMarketUnitLabel,
  type CatalogIngredientDraft,
} from '../../core/ingredient-catalog';
import { formatMacroGrams } from '../../core/unit-converter';
import defaultFoodDb from '../../data/food-database.json';
import { useAppStore } from '../../store/useAppStore';
import type {
  CatalogFoodEntry,
  CatalogIngredient,
  FoodItem,
  GroceryCategory,
  IngredientUnit,
  IngredientUnitCategory,
} from '../../types/domain';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

export type FoodMutationResult =
  | { ok: true; item: FoodItem }
  | { ok: false; error: string };

export interface FoodCatalogStoreActions {
  addCustomFood: (draft: CustomFoodDraft) => FoodMutationResult;
  updateCustomFood: (foodId: string, draft: CustomFoodDraft) => FoodMutationResult;
  deleteCustomFood: (foodId: string) => void;
  updateDefaultFoodOverride: (foodId: string, draft: CustomFoodDraft) => FoodMutationResult;
  deleteDefaultFood: (foodId: string) => void;
  restoreDefaultFood: (foodId: string) => void;
  restoreAllDefaultFoods: () => void;
  setFoodCustomImage: (foodId: string, blob: Blob, options?: { silent?: boolean }) => Promise<void>;
  resetFoodImage: (foodId: string, options?: { silent?: boolean }) => Promise<void>;
  addCatalogIngredient: (
    draft: CatalogIngredientDraft,
    options?: { buyThisWeek?: boolean; buyAmount?: number; buyBatch?: 1 | 2 },
  ) => { ok: true; item: CatalogIngredient } | { ok: false; error: string };
  setIngredientImage: (
    ingredientId: string,
    blob: Blob,
    options?: { silent?: boolean },
  ) => Promise<void>;
}

export const INGREDIENT_UNIT_OPTIONS: ReadonlyArray<{ id: IngredientUnit; label: string }> = [
  { id: 'g', label: 'Gram (g)' },
  { id: 'ml', label: 'Mililít (ml)' },
  { id: 'piece', label: 'Quả / cái' },
];

export const UNIT_CATEGORY_OPTIONS: ReadonlyArray<{ id: IngredientUnitCategory; label: string }> = [
  { id: 'protein_meat', label: 'Thịt / cá (lòng bàn tay)' },
  { id: 'carb_rice', label: 'Cơm / tinh bột (chén)' },
  { id: 'egg', label: 'Trứng (quả)' },
  { id: 'fat_oil', label: 'Dầu / bơ (thìa)' },
  { id: 'veggie', label: 'Rau củ' },
  { id: 'other', label: 'Khác' },
];

export const GROCERY_CATEGORY_OPTIONS: ReadonlyArray<{ id: GroceryCategory; label: string }> = [
  { id: 'meat_seafood', label: 'Thịt & Hải sản' },
  { id: 'eggs_dairy_tofu', label: 'Trứng, Đậu & Sữa' },
  { id: 'veggies_mushrooms', label: 'Rau củ & Nấm' },
  { id: 'carbs_snacks', label: 'Tinh bột & Bữa xế' },
  { id: 'sauces_spices', label: 'Dầu & Gia vị' },
];

export function formatCatalogIngredientMeta(ing: CatalogIngredient): string {
  const refLabel = formatIngredientRefLabel(ing.unit);
  const marketUnit = getIngredientMarketUnitLabel(ing.unit, ing.unitCategory);
  const multiplier = ing.unit === 'piece' ? 1 : 1000;
  const marketPrice = Math.round(ing.pricePerUnitVnd * multiplier).toLocaleString('vi-VN');
  return `${ing.caloriesPerRef} kcal/${refLabel} | Đ ${formatMacroGrams(ing.proteinPerRef)}g / TB ${formatMacroGrams(ing.carbsPerRef)}g / B ${formatMacroGrams(ing.fatPerRef)}g | ${marketPrice}đ/${marketUnit}`;
}

export function useCustomFoods(actionsOverride?: Partial<FoodCatalogStoreActions>) {
  const customFoods = useAppStore((s) => s.customFoods);
  const defaultFoodOverrides = useAppStore((s) => s.defaultFoodOverrides);
  const deletedDefaultFoodIds = useAppStore((s) => s.deletedDefaultFoodIds);
  const ingredientCatalog = useAppStore((s) => s.ingredientCatalog);
  const addCustomFoodStore = useAppStore((s) => s.addCustomFood);
  const updateCustomFoodStore = useAppStore((s) => s.updateCustomFood);
  const deleteCustomFoodStore = useAppStore((s) => s.deleteCustomFood);
  const updateDefaultFoodOverrideStore = useAppStore((s) => s.updateDefaultFoodOverride);
  const deleteDefaultFoodStore = useAppStore((s) => s.deleteDefaultFood);
  const restoreDefaultFoodStore = useAppStore((s) => s.restoreDefaultFood);
  const restoreAllDefaultFoodsStore = useAppStore((s) => s.restoreAllDefaultFoods);
  const setFoodCustomImageStore = useAppStore((s) => s.setFoodCustomImage);
  const resetFoodImageStore = useAppStore((s) => s.resetFoodImage);
  const addCatalogIngredientStore = useAppStore((s) => s.addCatalogIngredient);
  const setIngredientImageStore = useAppStore((s) => s.setIngredientImage);

  const [query, setQuery] = useState('');
  const [originFilter, setOriginFilter] = useState<CatalogOriginFilter>('all');
  const [showDeleted, setShowDeleted] = useState(false);

  const allCatalogEntries = useMemo(
    () =>
      buildCatalogEntries(
        DEFAULT_FOODS,
        customFoods,
        defaultFoodOverrides,
        deletedDefaultFoodIds,
        ingredientCatalog,
      ),
    [customFoods, defaultFoodOverrides, deletedDefaultFoodIds, ingredientCatalog],
  );

  const filteredEntries = useMemo(
    () =>
      filterCatalogEntries(allCatalogEntries, {
        query,
        origin: originFilter,
        includeDeleted: showDeleted,
      }),
    [allCatalogEntries, query, originFilter, showDeleted],
  );

  const counts = useMemo(() => {
    let totalActive = 0;
    let defaultActive = 0;
    let overriddenCount = 0;
    let deletedDefaultCount = 0;

    for (const entry of allCatalogEntries) {
      if (entry.isDeleted) {
        deletedDefaultCount += 1;
      } else {
        totalActive += 1;
        if (entry.origin === 'default') {
          defaultActive += 1;
        }
      }
      if (entry.origin === 'default' && entry.isOverridden) {
        overriddenCount += 1;
      }
    }

    return {
      totalActive,
      defaultActive,
      customCount: customFoods.length,
      overriddenCount,
      deletedDefaultCount,
      hasDefaultModifications: overriddenCount > 0 || deletedDefaultCount > 0,
    };
  }, [allCatalogEntries, customFoods.length]);

  const addCustomFood = useCallback(
    (draft: CustomFoodDraft): FoodMutationResult => {
      if (actionsOverride?.addCustomFood) {
        return actionsOverride.addCustomFood(draft);
      }
      return addCustomFoodStore(draft);
    },
    [actionsOverride, addCustomFoodStore],
  );

  const updateCustomFood = useCallback(
    (foodId: string, draft: CustomFoodDraft): FoodMutationResult => {
      if (actionsOverride?.updateCustomFood) {
        return actionsOverride.updateCustomFood(foodId, draft);
      }
      return updateCustomFoodStore(foodId, draft);
    },
    [actionsOverride, updateCustomFoodStore],
  );

  const deleteCustomFood = useCallback(
    (foodId: string): void => {
      if (actionsOverride?.deleteCustomFood) {
        actionsOverride.deleteCustomFood(foodId);
        return;
      }
      deleteCustomFoodStore(foodId);
    },
    [actionsOverride, deleteCustomFoodStore],
  );

  const updateDefaultFoodOverride = useCallback(
    (foodId: string, draft: CustomFoodDraft): FoodMutationResult => {
      if (actionsOverride?.updateDefaultFoodOverride) {
        return actionsOverride.updateDefaultFoodOverride(foodId, draft);
      }
      return updateDefaultFoodOverrideStore(foodId, draft);
    },
    [actionsOverride, updateDefaultFoodOverrideStore],
  );

  const deleteDefaultFood = useCallback(
    (foodId: string): void => {
      if (actionsOverride?.deleteDefaultFood) {
        actionsOverride.deleteDefaultFood(foodId);
        return;
      }
      deleteDefaultFoodStore(foodId);
    },
    [actionsOverride, deleteDefaultFoodStore],
  );

  const restoreDefaultFood = useCallback(
    (foodId: string): void => {
      if (actionsOverride?.restoreDefaultFood) {
        actionsOverride.restoreDefaultFood(foodId);
        return;
      }
      restoreDefaultFoodStore(foodId);
    },
    [actionsOverride, restoreDefaultFoodStore],
  );

  const restoreAllDefaultFoods = useCallback((): void => {
    if (actionsOverride?.restoreAllDefaultFoods) {
      actionsOverride.restoreAllDefaultFoods();
      return;
    }
    restoreAllDefaultFoodsStore();
  }, [actionsOverride, restoreAllDefaultFoodsStore]);

  const setFoodCustomImage = useCallback(
    async (foodId: string, blob: Blob, options?: { silent?: boolean }): Promise<void> => {
      if (actionsOverride?.setFoodCustomImage) {
        await actionsOverride.setFoodCustomImage(foodId, blob, options);
        return;
      }
      await setFoodCustomImageStore(foodId, blob, options);
    },
    [actionsOverride, setFoodCustomImageStore],
  );

  const resetFoodImage = useCallback(
    async (foodId: string, options?: { silent?: boolean }): Promise<void> => {
      if (actionsOverride?.resetFoodImage) {
        await actionsOverride.resetFoodImage(foodId, options);
        return;
      }
      await resetFoodImageStore(foodId, options);
    },
    [actionsOverride, resetFoodImageStore],
  );

  const saveFoodEdit = useCallback(
    (entry: CatalogFoodEntry, draft: CustomFoodDraft): FoodMutationResult => {
      if (entry.origin === 'default') {
        return updateDefaultFoodOverride(entry.item.id, draft);
      }
      return updateCustomFood(entry.item.id, draft);
    },
    [updateCustomFood, updateDefaultFoodOverride],
  );

  const deleteFoodEntry = useCallback(
    (entry: CatalogFoodEntry): void => {
      if (entry.origin === 'default') {
        deleteDefaultFood(entry.item.id);
        return;
      }
      deleteCustomFood(entry.item.id);
    },
    [deleteCustomFood, deleteDefaultFood],
  );

  const addCatalogIngredient = useCallback(
    (
      draft: CatalogIngredientDraft,
      options?: { buyThisWeek?: boolean; buyAmount?: number; buyBatch?: 1 | 2 },
    ) => {
      if (actionsOverride?.addCatalogIngredient) {
        return actionsOverride.addCatalogIngredient(draft, options);
      }
      return addCatalogIngredientStore(draft, options);
    },
    [actionsOverride, addCatalogIngredientStore],
  );

  const setIngredientImage = useCallback(
    async (ingredientId: string, blob: Blob, options?: { silent?: boolean }): Promise<void> => {
      if (actionsOverride?.setIngredientImage) {
        await actionsOverride.setIngredientImage(ingredientId, blob, options);
        return;
      }
      await setIngredientImageStore(ingredientId, blob, options);
    },
    [actionsOverride, setIngredientImageStore],
  );

  return {
    customFoods,
    defaultFoodOverrides,
    deletedDefaultFoodIds,
    ingredientCatalog,
    allCatalogEntries,
    filteredEntries,
    counts,
    query,
    setQuery,
    originFilter,
    setOriginFilter,
    showDeleted,
    setShowDeleted,
    addCustomFood,
    updateCustomFood,
    deleteCustomFood,
    updateDefaultFoodOverride,
    deleteDefaultFood,
    restoreDefaultFood,
    restoreAllDefaultFoods,
    setFoodCustomImage,
    resetFoodImage,
    addCatalogIngredient,
    setIngredientImage,
    saveFoodEdit,
    deleteFoodEntry,
  };
}
