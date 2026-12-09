import { useCallback, useMemo, useState } from 'react';
import {
  buildEffectiveIngredientCatalog,
  filterAndSortCommunityFoods,
  getCheckableCommunityFoodRefs,
  materializeCommunityFoodItem,
  resolveCommunityFoodLifecycleStatus,
  type CommunityFoodLifecycleStatus,
} from '../../core/community-catalog';
import {
  type CustomFoodDraft,
} from '../../core/custom-food';
import {
  buildCatalogEntries,
  filterCatalogEntries,
  type CatalogOriginFilter,
} from '../../core/food-catalog';
import {
  computeFoodNutritionTotals,
  computeIngredientNutritionForAmount,
  filterCatalogIngredients,
  formatIngredientRefLabel,
  getIngredientMarketUnitLabel,
  normalizeNutritionToRef,
  resolveFoodIngredientFromCatalog,
  type CatalogIngredientDraft,
} from '../../core/ingredient-catalog';
import { formatMacroGrams } from '../../core/unit-converter';
import defaultFoodDb from '../../data/food-database.json';
import { useAppStore } from '../../store/useAppStore';
import type {
  CatalogFoodEntry,
  CatalogIngredient,
  CommunityFoodReference,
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
  addCustomFood: (
    draft: CustomFoodDraft,
    options?: { deferCommunitySync?: boolean },
  ) => FoodMutationResult;
  updateCustomFood: (
    foodId: string,
    draft: CustomFoodDraft,
    options?: { deferCommunitySync?: boolean },
  ) => FoodMutationResult;
  deleteCustomFood: (foodId: string) => void;
  updateDefaultFoodOverride: (foodId: string, draft: CustomFoodDraft) => FoodMutationResult;
  deleteDefaultFood: (foodId: string) => void;
  restoreDefaultFood: (foodId: string) => void;
  restoreAllDefaultFoods: () => void;
  setFoodCustomImage: (
    foodId: string,
    blob: Blob,
    options?: { silent?: boolean; communitySync?: 'publish' | 'flush' | 'none' },
  ) => Promise<void>;
  resetFoodImage: (
    foodId: string,
    options?: { silent?: boolean; communitySync?: 'publish' | 'flush' | 'none' },
  ) => Promise<void>;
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

export function computeSelectedIngredientsPreview(
  selectedIngredients: ReadonlyArray<{
    ingredientId: string;
    amountInput: string;
    scalable?: boolean;
    portionNote?: string;
  }>,
  catalogById: ReadonlyMap<string, CatalogIngredient>,
) {
  const rows: Array<{
    ingredient: CatalogIngredient;
    amount: number;
    nutrition: ReturnType<typeof computeIngredientNutritionForAmount>;
    scalable?: boolean;
    unitLabel: string;
  }> = [];
  const resolved = [];
  for (const sel of selectedIngredients) {
    const cat = catalogById.get(sel.ingredientId);
    if (!cat) continue;
    const normalized = sel.amountInput.trim().replace(',', '.');
    const parsed = normalized ? Number(normalized) : 0;
    const amount = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    const nutrition = computeIngredientNutritionForAmount(cat, amount);
    const unitLabel = cat.unit === 'piece' ? getIngredientMarketUnitLabel(cat.unit, cat.unitCategory) : cat.unit;
    rows.push({ ingredient: cat, amount, nutrition, scalable: sel.scalable, unitLabel });
    resolved.push(
      resolveFoodIngredientFromCatalog(
        {
          ingredientId: cat.id,
          baseAmount: amount,
          scalable: sel.scalable,
          portionNote: sel.portionNote,
        },
        cat,
      ),
    );
  }
  return {
    rows,
    totals: computeFoodNutritionTotals(resolved),
  };
}

export function buildQuickIngredientDraft(params: {
  name: string;
  unit: IngredientUnit;
  caloriesInput: string;
  proteinInput: string;
  carbsInput: string;
  fatInput: string;
  priceDigits: string;
  unitCategory: IngredientUnitCategory;
  groceryCategory: GroceryCategory;
  scalable?: boolean;
}): CatalogIngredientDraft {
  const parseNum = (raw: string) => {
    const n = Number(raw.trim().replace(',', '.'));
    return Number.isFinite(n) ? n : 0;
  };
  const multiplier = params.unit === 'piece' ? 1 : 1000;
  const marketPrice = Number(params.priceDigits || '0');
  return {
    name: params.name,
    unit: params.unit,
    caloriesPerRef: parseNum(params.caloriesInput),
    proteinPerRef: parseNum(params.proteinInput),
    carbsPerRef: parseNum(params.carbsInput),
    fatPerRef: parseNum(params.fatInput),
    unitCategory: params.unitCategory,
    groceryCategory: params.groceryCategory,
    pricePerUnitVnd: marketPrice / multiplier,
    scalable: params.scalable,
  };
}

export function buildEditingCatalogMap(
  catalogById: ReadonlyMap<string, CatalogIngredient>,
  editingEntry: CatalogFoodEntry | null,
): Map<string, CatalogIngredient> {
  if (!editingEntry || editingEntry.origin !== 'community') {
    return new Map(catalogById);
  }
  const map = new Map(catalogById);
  for (const ing of editingEntry.item.ingredients) {
    if (map.has(ing.ingredientId)) continue;
    const normalized = normalizeNutritionToRef({
      amount: ing.baseAmount,
      unit: ing.unit,
      calories: ing.calories,
      proteinGrams: ing.proteinGrams,
      carbsGrams: ing.carbsGrams,
      fatGrams: ing.fatGrams,
    });
    map.set(ing.ingredientId, {
      id: ing.ingredientId,
      name: ing.name,
      unit: ing.unit,
      ...normalized,
      unitCategory: ing.unitCategory,
      groceryCategory: ing.groceryCategory,
      pricePerUnitVnd: ing.pricePerUnitVnd,
      scalable: Boolean(ing.scalable),
      ...(ing.imageUrl ? { imageUrl: ing.imageUrl } : {}),
      origin: 'custom',
    });
  }
  return map;
}

export function useCustomFoods(actionsOverride?: Partial<FoodCatalogStoreActions>) {
  const customFoods = useAppStore((s) => s.customFoods);
  const defaultFoodOverrides = useAppStore((s) => s.defaultFoodOverrides);
  const deletedDefaultFoodIds = useAppStore((s) => s.deletedDefaultFoodIds);
  const ingredientCatalog = useAppStore((s) => s.ingredientCatalog);
  const communityIngredientRefs = useAppStore((s) => s.communityIngredientRefs);
  const communityIngredientCache = useAppStore((s) => s.communityIngredientCache);
  const authUser = useAppStore((s) => s.authUser);
  const authScope = useAppStore((s) => s.authScope);
  const publicProfile = useAppStore((s) => s.publicProfile);
  const publishedCommunityFoods = useAppStore((s) => s.publishedCommunityFoods);
  const communityFoods = useAppStore((s) => s.communityFoods);
  const communityLoading = useAppStore((s) => s.communityLoading);
  const communityStatus = useAppStore((s) => s.communityStatus);
  const communityFoodRefs = useAppStore((s) => s.communityFoodRefs);
  const communityFoodCache = useAppStore((s) => s.communityFoodCache);
  const communityFoodStatuses = useAppStore((s) => s.communityFoodStatuses);
  const reportedCommunityFoodIds = useAppStore((s) => s.reportedCommunityFoodIds);
  const savePublicProfile = useAppStore((s) => s.savePublicProfile);
  const refreshCommunityFoods = useAppStore((s) => s.refreshCommunityFoods);
  const checkCommunityFoodUpdates = useAppStore((s) => s.checkCommunityFoodUpdates);
  const fetchCommunityFoodVersion = useAppStore((s) => s.fetchCommunityFoodVersion);
  const applyCommunityFoodUpdate = useAppStore((s) => s.applyCommunityFoodUpdate);
  const forkCommunityFood = useAppStore((s) => s.forkCommunityFood);
  const addCommunityFoodToPool = useAppStore((s) => s.addCommunityFoodToPool);
  const removeCommunityFoodFromPool = useAppStore((s) => s.removeCommunityFoodFromPool);
  const reportCommunityItem = useAppStore((s) => s.reportCommunityItem);
  const showToast = useAppStore((s) => s.showToast);
  const requestAuthPrompt = useAppStore((s) => s.requestAuthPrompt);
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
  const [communityQuery, setCommunityQuery] = useState('');
  const [ingSearchQuery, setIngSearchQuery] = useState('');
  const [originFilter, setOriginFilter] = useState<CatalogOriginFilter>('all');
  const [showDeleted, setShowDeleted] = useState(false);

  const effectiveIngredientCatalog = useMemo(
    () =>
      buildEffectiveIngredientCatalog(
        ingredientCatalog,
        communityIngredientRefs,
        communityIngredientCache,
      ),
    [ingredientCatalog, communityIngredientRefs, communityIngredientCache],
  );

  const catalogById = useMemo(() => {
    const map = new Map<string, CatalogIngredient>();
    for (const ing of effectiveIngredientCatalog) {
      map.set(ing.id, ing);
    }
    return map;
  }, [effectiveIngredientCatalog]);

  const filteredCatalogIngredients = useMemo(
    () => filterCatalogIngredients(effectiveIngredientCatalog, { query: ingSearchQuery }),
    [effectiveIngredientCatalog, ingSearchQuery],
  );

  const addedCommunityFoodsWithRef = useMemo(() => {
    const result: Array<{
      item: FoodItem;
      ref: (typeof communityFoodRefs)[number];
    }> = [];
    for (const ref of communityFoodRefs) {
      if (ref.forked) continue;
      const cached = communityFoodCache[ref.communityId];
      if (!cached || cached.pinnedVersion !== ref.pinnedVersion) continue;
      result.push({
        item: materializeCommunityFoodItem(ref, cached),
        ref,
      });
    }
    return result;
  }, [communityFoodRefs, communityFoodCache]);

  const addedCommunityIdSet = useMemo(
    () => new Set(communityFoodRefs.map((r) => r.communityId)),
    [communityFoodRefs],
  );

  const reportedCommunityFoodIdSet = useMemo(
    () => new Set(reportedCommunityFoodIds),
    [reportedCommunityFoodIds],
  );

  const filteredCommunityFoods = useMemo(
    () => filterAndSortCommunityFoods(communityFoods, communityQuery),
    [communityFoods, communityQuery],
  );

  const allCatalogEntries = useMemo(
    () =>
      buildCatalogEntries(
        DEFAULT_FOODS,
        customFoods,
        defaultFoodOverrides,
        deletedDefaultFoodIds,
        effectiveIngredientCatalog,
        addedCommunityFoodsWithRef,
      ),
    [
      customFoods,
      defaultFoodOverrides,
      deletedDefaultFoodIds,
      effectiveIngredientCatalog,
      addedCommunityFoodsWithRef,
    ],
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
      communityCount: addedCommunityFoodsWithRef.length,
      overriddenCount,
      deletedDefaultCount,
      hasDefaultModifications: overriddenCount > 0 || deletedDefaultCount > 0,
    };
  }, [allCatalogEntries, customFoods.length, addedCommunityFoodsWithRef.length]);

  const addCustomFood = useCallback(
    (draft: CustomFoodDraft, options?: { deferCommunitySync?: boolean }): FoodMutationResult => {
      if (actionsOverride?.addCustomFood) {
        return actionsOverride.addCustomFood(draft, options);
      }
      return addCustomFoodStore(draft, options);
    },
    [actionsOverride, addCustomFoodStore],
  );

  const updateCustomFood = useCallback(
    (
      foodId: string,
      draft: CustomFoodDraft,
      options?: { deferCommunitySync?: boolean },
    ): FoodMutationResult => {
      if (actionsOverride?.updateCustomFood) {
        return actionsOverride.updateCustomFood(foodId, draft, options);
      }
      return updateCustomFoodStore(foodId, draft, options);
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
    async (
      foodId: string,
      blob: Blob,
      options?: { silent?: boolean; communitySync?: 'publish' | 'flush' | 'none' },
    ): Promise<void> => {
      if (actionsOverride?.setFoodCustomImage) {
        await actionsOverride.setFoodCustomImage(foodId, blob, options);
        return;
      }
      await setFoodCustomImageStore(foodId, blob, options);
    },
    [actionsOverride, setFoodCustomImageStore],
  );

  const resetFoodImage = useCallback(
    async (
      foodId: string,
      options?: { silent?: boolean; communitySync?: 'publish' | 'flush' | 'none' },
    ): Promise<void> => {
      if (actionsOverride?.resetFoodImage) {
        await actionsOverride.resetFoodImage(foodId, options);
        return;
      }
      await resetFoodImageStore(foodId, options);
    },
    [actionsOverride, resetFoodImageStore],
  );

  const hasCheckableCommunityRefs = useMemo(
    () => getCheckableCommunityFoodRefs(communityFoodRefs).length > 0,
    [communityFoodRefs],
  );

  const getCommunityLifecycleStatus = useCallback(
    (ref: CommunityFoodReference): CommunityFoodLifecycleStatus =>
      resolveCommunityFoodLifecycleStatus(ref, communityFoodStatuses[ref.communityId]),
    [communityFoodStatuses],
  );

  const getCommunityLatestVersion = useCallback(
    (communityId: string): number | null =>
      communityFoodStatuses[communityId]?.latestVersion ?? null,
    [communityFoodStatuses],
  );

  const saveFoodEdit = useCallback(
    (
      entry: CatalogFoodEntry,
      draft: CustomFoodDraft,
      options?: { deferCommunitySync?: boolean },
    ): FoodMutationResult => {
      if (entry.origin === 'community' && entry.communityRef) {
        return forkCommunityFood(entry.communityRef.communityId, draft);
      }
      if (entry.origin === 'default') {
        return updateDefaultFoodOverride(entry.item.id, draft);
      }
      return updateCustomFood(entry.item.id, draft, options);
    },
    [forkCommunityFood, updateCustomFood, updateDefaultFoodOverride],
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
    authUser,
    authScope,
    publicProfile,
    publishedCommunityFoods,
    communityFoods,
    filteredCommunityFoods,
    communityLoading,
    communityStatus,
    communityQuery,
    setCommunityQuery,
    addedCommunityIdSet,
    reportedCommunityFoodIdSet,
    hasCheckableCommunityRefs,
    getCommunityLifecycleStatus,
    getCommunityLatestVersion,
    savePublicProfile,
    refreshCommunityFoods,
    checkCommunityFoodUpdates,
    fetchCommunityFoodVersion,
    applyCommunityFoodUpdate,
    forkCommunityFood,
    addCommunityFoodToPool,
    removeCommunityFoodFromPool,
    reportCommunityItem,
    showToast,
    requestAuthPrompt,
    catalogById,
    filteredCatalogIngredients,
    ingSearchQuery,
    setIngSearchQuery,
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
