import { useCallback, useMemo, useState } from 'react';
import { calculateNutritionPlan } from '../../core/calculator';
import {
  validateFoodOverrideInput,
  type CustomFoodDraft,
  type CustomIngredientDraft,
} from '../../core/custom-food';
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
  type CatalogOriginFilter,
  type CatalogSlotFilter,
} from '../../core/food-catalog';
import {
  formatFriendlyUnit,
  formatIngredientAmount,
  formatMacroGrams,
} from '../../core/unit-converter';
import defaultFoodDb from '../../data/food-database.json';
import { useAppStore } from '../../store/useAppStore';
import type {
  CatalogFoodEntry,
  CookingStyle,
  CookingStyleFilter,
  FoodItem,
  GroceryCategory,
  IngredientUnit,
  IngredientUnitCategory,
  MealSlotType,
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
}

export const CATALOG_SLOT_FILTER_OPTIONS: ReadonlyArray<{
  id: CatalogSlotFilter;
  label: string;
}> = [
  { id: 'all', label: 'Mọi bữa' },
  { id: 'breakfast', label: 'Sáng' },
  { id: 'lunch', label: 'Trưa' },
  { id: 'snack', label: 'Xế' },
  { id: 'dinner', label: 'Tối' },
];

export const CATALOG_STYLE_FILTER_OPTIONS: ReadonlyArray<{
  id: CookingStyleFilter;
  label: string;
}> = [
  { id: 'all', label: 'Mọi phong cách' },
  { id: 'quick_10m', label: 'Nhanh 10p' },
  { id: 'vietnamese_trad', label: 'Món Việt' },
  { id: 'convenience', label: 'Siêu thị' },
];

export const MEAL_SLOT_OPTIONS: ReadonlyArray<{ id: MealSlotType; label: string }> = [
  { id: 'breakfast', label: 'Bữa sáng' },
  { id: 'lunch', label: 'Bữa trưa' },
  { id: 'snack', label: 'Bữa phụ' },
  { id: 'dinner', label: 'Bữa tối' },
];

export const COOKING_STYLE_OPTIONS: ReadonlyArray<{ id: CookingStyle; label: string }> = [
  { id: 'quick_10m', label: 'Nhanh 10p' },
  { id: 'vietnamese_trad', label: 'Món Việt' },
  { id: 'convenience', label: 'Siêu thị' },
];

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

const MEAL_SLOT_LABEL_MAP: Record<MealSlotType, string> = {
  breakfast: 'Sáng',
  lunch: 'Trưa',
  snack: 'Xế',
  dinner: 'Tối',
};

export function getIngredientMarketUnitMeta(unit: IngredientUnit) {
  if (unit === 'g') {
    return {
      multiplier: 1000,
      inputLabel: 'Đơn giá mỗi 1 kg (VNĐ)',
      unitSuffix: 'kg',
    };
  }
  if (unit === 'ml') {
    return {
      multiplier: 1000,
      inputLabel: 'Đơn giá mỗi 1 lít (VNĐ)',
      unitSuffix: 'lít',
    };
  }
  return {
    multiplier: 1,
    inputLabel: 'Đơn giá mỗi 1 quả (VNĐ)',
    unitSuffix: 'quả',
  };
}

export function formatCustomFoodSubtitle(
  item: FoodItem,
  entryMeta?: Pick<CatalogFoodEntry, 'origin' | 'isOverridden' | 'isDeleted'>,
): string {
  const macroSummary = `P ${formatMacroGrams(item.baseProtein)}g / C ${formatMacroGrams(item.baseCarbs)}g / F ${formatMacroGrams(item.baseFat)}g`;
  const slots = item.mealTypes.map((slot) => MEAL_SLOT_LABEL_MAP[slot]).join(', ');
  if (!entryMeta) {
    return `${macroSummary} | ${slots}`;
  }
  const badge =
    entryMeta.origin === 'custom'
      ? 'Món của tôi'
      : entryMeta.isDeleted
        ? 'Mặc định (Đã xóa)'
        : entryMeta.isOverridden
          ? 'Mặc định (Đã sửa)'
          : 'Mặc định';
  return `${badge} | ${macroSummary} | ${slots}`;
}

export function formatCustomIngredientSubtitle(ing: CustomIngredientDraft): string {
  const friendly =
    (ing.unit === 'ml' || ing.unit === 'piece') &&
    (ing.unitCategory === 'other' || ing.unitCategory === 'veggie')
      ? formatIngredientAmount(ing.baseAmount, ing.unit)
      : formatFriendlyUnit(ing.baseAmount, ing.unitCategory);
  const meta = getIngredientMarketUnitMeta(ing.unit);
  const marketPrice = Math.round(ing.pricePerUnitVnd * meta.multiplier).toLocaleString('vi-VN');
  const scalingLabel = inferIngredientScalable(ing) ? 'Co giãn' : 'Cố định';
  return `${formatIngredientAmount(ing.baseAmount, ing.unit)} (${friendly}) | ${marketPrice}đ/${meta.unitSuffix} | ${scalingLabel}`;
}

export function useCustomFoods(actionsOverride?: Partial<FoodCatalogStoreActions>) {
  const customFoods = useAppStore((s) => s.customFoods);
  const defaultFoodOverrides = useAppStore((s) => s.defaultFoodOverrides);
  const deletedDefaultFoodIds = useAppStore((s) => s.deletedDefaultFoodIds);
  const addCustomFoodStore = useAppStore((s) => s.addCustomFood);
  const updateCustomFoodStore = useAppStore((s) => s.updateCustomFood);
  const deleteCustomFoodStore = useAppStore((s) => s.deleteCustomFood);

  const [query, setQuery] = useState('');
  const [originFilter, setOriginFilter] = useState<CatalogOriginFilter>('all');
  const [slotFilter, setSlotFilter] = useState<CatalogSlotFilter>('all');
  const [styleFilter, setStyleFilter] = useState<CookingStyleFilter>('all');
  const [showDeleted, setShowDeleted] = useState(false);

  const allCatalogEntries = useMemo(
    () =>
      buildCatalogEntries(
        DEFAULT_FOODS,
        customFoods,
        defaultFoodOverrides,
        deletedDefaultFoodIds,
      ),
    [customFoods, defaultFoodOverrides, deletedDefaultFoodIds],
  );

  const filteredEntries = useMemo(
    () =>
      filterCatalogEntries(allCatalogEntries, {
        query,
        origin: originFilter,
        slot: slotFilter,
        cookingStyle: styleFilter,
        includeDeleted: showDeleted,
      }),
    [allCatalogEntries, query, originFilter, slotFilter, styleFilter, showDeleted],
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
      const storeActions = useAppStore.getState() as unknown as Partial<FoodCatalogStoreActions>;
      if (typeof storeActions.updateDefaultFoodOverride === 'function') {
        return storeActions.updateDefaultFoodOverride(foodId, draft);
      }

      const state = useAppStore.getState();
      const baseFood = DEFAULT_FOODS.find((f) => f.id === foodId);
      if (!baseFood) {
        return { ok: false, error: 'Không tìm thấy món mặc định cần cập nhật' };
      }
      const existing = state.defaultFoodOverrides[foodId] ?? baseFood;
      const validated = validateFoodOverrideInput(existing, draft);
      if (!validated.ok) {
        return validated;
      }
      const updatedItem: FoodItem = {
        ...validated.item,
        id: baseFood.id,
        ...(baseFood.imageUrl ? { imageUrl: baseFood.imageUrl } : {}),
      };
      const nextOverrides = {
        ...state.defaultFoodOverrides,
        [foodId]: updatedItem,
      };
      const nextDeleted = state.deletedDefaultFoodIds.filter((id) => id !== foodId);
      const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
      const nextPool = resolveEffectiveFoodPool(
        DEFAULT_FOODS,
        state.customFoods,
        nextOverrides,
        nextDeleted,
      );
      const nextDays = syncFoodUpdateToWeeklyPlan(state.days, updatedItem, {
        targetCalories: plan.targetCalories,
        mealStructure: state.mealStructure,
        foodDatabase: nextPool,
      });
      useAppStore.setState({
        defaultFoodOverrides: nextOverrides,
        deletedDefaultFoodIds: nextDeleted,
        days: nextDays,
      });
      state.showToast(`Đã lưu tùy chỉnh "${updatedItem.name}" vào Kho món!`);
      return { ok: true, item: updatedItem };
    },
    [actionsOverride],
  );

  const deleteDefaultFood = useCallback(
    (foodId: string): void => {
      if (actionsOverride?.deleteDefaultFood) {
        actionsOverride.deleteDefaultFood(foodId);
        return;
      }
      const storeActions = useAppStore.getState() as unknown as Partial<FoodCatalogStoreActions>;
      if (typeof storeActions.deleteDefaultFood === 'function') {
        storeActions.deleteDefaultFood(foodId);
        return;
      }

      const state = useAppStore.getState();
      if (!DEFAULT_FOODS.some((f) => f.id === foodId)) return;
      const nextDeleted = state.deletedDefaultFoodIds.includes(foodId)
        ? state.deletedDefaultFoodIds
        : [...state.deletedDefaultFoodIds, foodId];
      const nextExcluded = cleanExcludedFoodIds(state.excludedFoodIds, foodId);
      const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
      const nextPool = resolveEffectiveFoodPool(
        DEFAULT_FOODS,
        state.customFoods,
        state.defaultFoodOverrides,
        nextDeleted,
      );
      const nextDays = syncFoodDeletionToWeeklyPlan(state.days, foodId, {
        targetCalories: plan.targetCalories,
        mealStructure: state.mealStructure,
        foodDatabase: nextPool,
      });
      useAppStore.setState({
        deletedDefaultFoodIds: nextDeleted,
        excludedFoodIds: nextExcluded,
        days: nextDays,
      });
      state.showToast('Đã xóa món mặc định khỏi Kho món (có thể khôi phục bất cứ lúc nào)', 'info');
    },
    [actionsOverride],
  );

  const restoreDefaultFood = useCallback(
    (foodId: string): void => {
      if (actionsOverride?.restoreDefaultFood) {
        actionsOverride.restoreDefaultFood(foodId);
        return;
      }
      const storeActions = useAppStore.getState() as unknown as Partial<FoodCatalogStoreActions>;
      if (typeof storeActions.restoreDefaultFood === 'function') {
        storeActions.restoreDefaultFood(foodId);
        return;
      }

      const state = useAppStore.getState();
      const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
      const restored = restoreSingleDefaultFoodState({
        foodId,
        defaultFoods: DEFAULT_FOODS,
        customFoods: state.customFoods,
        defaultFoodOverrides: state.defaultFoodOverrides,
        deletedDefaultFoodIds: state.deletedDefaultFoodIds,
        days: state.days,
        targetCalories: plan.targetCalories,
        mealStructure: state.mealStructure,
      });
      useAppStore.setState({
        defaultFoodOverrides: restored.defaultFoodOverrides,
        deletedDefaultFoodIds: restored.deletedDefaultFoodIds,
        days: restored.days,
      });
      if (restored.restoredFood) {
        state.showToast(`Đã khôi phục mặc định cho "${restored.restoredFood.name}"!`);
      }
    },
    [actionsOverride],
  );

  const restoreAllDefaultFoods = useCallback((): void => {
    if (actionsOverride?.restoreAllDefaultFoods) {
      actionsOverride.restoreAllDefaultFoods();
      return;
    }
    const storeActions = useAppStore.getState() as unknown as Partial<FoodCatalogStoreActions>;
    if (typeof storeActions.restoreAllDefaultFoods === 'function') {
      storeActions.restoreAllDefaultFoods();
      return;
    }

    const state = useAppStore.getState();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const restoredAll = restoreAllDefaultFoodsState({
      defaultFoods: DEFAULT_FOODS,
      customFoods: state.customFoods,
      defaultFoodOverrides: state.defaultFoodOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      days: state.days,
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
    });
    useAppStore.setState({
      defaultFoodOverrides: restoredAll.defaultFoodOverrides,
      deletedDefaultFoodIds: restoredAll.deletedDefaultFoodIds,
      days: restoredAll.days,
    });
    state.showToast('Đã khôi phục toàn bộ 24 món mặc định gốc!');
  }, [actionsOverride]);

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

  return {
    customFoods,
    defaultFoodOverrides,
    deletedDefaultFoodIds,
    allCatalogEntries,
    filteredEntries,
    counts,
    query,
    setQuery,
    originFilter,
    setOriginFilter,
    slotFilter,
    setSlotFilter,
    styleFilter,
    setStyleFilter,
    showDeleted,
    setShowDeleted,
    addCustomFood,
    updateCustomFood,
    deleteCustomFood,
    updateDefaultFoodOverride,
    deleteDefaultFood,
    restoreDefaultFood,
    restoreAllDefaultFoods,
    saveFoodEdit,
    deleteFoodEntry,
  };
}
