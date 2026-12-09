import {
  COMMUNITY_CATALOG_CONSTANTS,
  CUSTOM_FOOD_CONSTANTS,
  INGREDIENT_CATALOG_CONSTANTS,
} from '../config/constants';
import type {
  CatalogIngredient,
  DefaultFoodOverrides,
  ExtraGroceryItem,
  FoodIngredient,
  FoodItem,
  GroceryCategory,
  IngredientOrigin,
  IngredientReferenceAmount,
  IngredientUnit,
  IngredientUnitCategory,
} from '../types/domain';
import { resolveCanonicalIngredientId } from './custom-food';
import { inferIngredientScalable, normalizeVietnameseSearchText } from './food-catalog';
import { isScalableIngredient } from './meal-matcher';
import { roundMacroToTenth } from './unit-converter';

export interface CatalogIngredientDraft {
  id?: string;
  name: string;
  unit: IngredientUnit;
  caloriesPerRef: number;
  proteinPerRef: number;
  carbsPerRef: number;
  fatPerRef: number;
  unitCategory: IngredientUnitCategory;
  groceryCategory: GroceryCategory;
  pricePerUnitVnd: number;
  scalable?: boolean;
  imageUrl?: string | null;
  origin?: IngredientOrigin;
  shareToCommunity?: boolean;
}

export type ValidateCatalogIngredientResult =
  | { ok: true; ingredient: CatalogIngredient }
  | { ok: false; error: string };

export interface LegacyManualGroceryItemLike {
  id: string;
  name: string;
  category: GroceryCategory;
  costVnd: number;
  batch: 1 | 2;
  checked: boolean;
}

const VALID_UNITS = new Set<IngredientUnit>(['g', 'ml', 'piece']);
const VALID_UNIT_CATEGORIES = new Set<IngredientUnitCategory>([
  'protein_meat',
  'carb_rice',
  'egg',
  'fat_oil',
  'veggie',
  'other',
]);
const VALID_GROCERY_CATEGORIES = new Set<GroceryCategory>([
  'meat_seafood',
  'eggs_dairy_tofu',
  'veggies_mushrooms',
  'carbs_snacks',
  'sauces_spices',
]);

export function getIngredientReferenceAmount(unit: IngredientUnit): IngredientReferenceAmount {
  return unit === 'piece'
    ? INGREDIENT_CATALOG_CONSTANTS.REF_AMOUNT_PIECE
    : INGREDIENT_CATALOG_CONSTANTS.REF_AMOUNT_WEIGHT_OR_VOLUME;
}

export function formatIngredientRefLabel(unit: IngredientUnit): string {
  if (unit === 'g') return '100g';
  if (unit === 'ml') return '100ml';
  return '1 đơn vị';
}

export function getIngredientMarketUnitLabel(
  unit: IngredientUnit,
  unitCategory?: IngredientUnitCategory,
): string {
  if (unit === 'g') return 'kg';
  if (unit === 'ml') return 'lít';
  return unitCategory === 'egg' ? 'quả' : 'đơn vị';
}

export function normalizeNutritionToRef(params: {
  amount: number;
  unit: IngredientUnit;
  calories?: number;
  proteinGrams?: number;
  carbsGrams?: number;
  fatGrams?: number;
}): {
  referenceAmount: IngredientReferenceAmount;
  caloriesPerRef: number;
  proteinPerRef: number;
  carbsPerRef: number;
  fatPerRef: number;
} {
  const referenceAmount = getIngredientReferenceAmount(params.unit);
  const factor = params.amount > 0 ? referenceAmount / params.amount : 0;

  return {
    referenceAmount,
    caloriesPerRef: Math.max(0, Math.round((params.calories ?? 0) * factor)),
    proteinPerRef: Math.max(0, roundMacroToTenth((params.proteinGrams ?? 0) * factor)),
    carbsPerRef: Math.max(0, roundMacroToTenth((params.carbsGrams ?? 0) * factor)),
    fatPerRef: Math.max(0, roundMacroToTenth((params.fatGrams ?? 0) * factor)),
  };
}

export function computeIngredientNutritionForAmount(
  ingredient: Pick<
    CatalogIngredient,
    'referenceAmount' | 'caloriesPerRef' | 'proteinPerRef' | 'carbsPerRef' | 'fatPerRef'
  >,
  amount: number,
): {
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
} {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const factor = ingredient.referenceAmount > 0 ? safeAmount / ingredient.referenceAmount : 0;
  return {
    calories: Math.round(ingredient.caloriesPerRef * factor),
    proteinGrams: roundMacroToTenth(ingredient.proteinPerRef * factor),
    carbsGrams: roundMacroToTenth(ingredient.carbsPerRef * factor),
    fatGrams: roundMacroToTenth(ingredient.fatPerRef * factor),
  };
}

function foodIngredientToCatalogIngredient(
  ing: FoodIngredient,
  origin: IngredientOrigin,
  overridePriceVnd?: number,
): CatalogIngredient {
  const normalized = normalizeNutritionToRef({
    amount: ing.baseAmount,
    unit: ing.unit,
    calories: ing.calories,
    proteinGrams: ing.proteinGrams,
    carbsGrams: ing.carbsGrams,
    fatGrams: ing.fatGrams,
  });

  return {
    id: ing.ingredientId,
    name: ing.name.trim(),
    unit: ing.unit,
    ...normalized,
    unitCategory: ing.unitCategory,
    groceryCategory: ing.groceryCategory,
    pricePerUnitVnd: Math.max(0, Math.round(overridePriceVnd ?? ing.pricePerUnitVnd)),
    scalable: isScalableIngredient(ing),
    ...(ing.imageUrl ? { imageUrl: ing.imageUrl } : {}),
    origin,
  };
}

export function resolveFoodIngredientFromCatalog(
  ref: {
    ingredientId: string;
    baseAmount: number;
    scalable?: boolean;
    portionNote?: string;
  },
  catalogItem: CatalogIngredient,
): FoodIngredient {
  const nutrition = computeIngredientNutritionForAmount(catalogItem, ref.baseAmount);
  return {
    ingredientId: catalogItem.id,
    name: catalogItem.name,
    baseAmount: roundMacroToTenth(ref.baseAmount),
    unit: catalogItem.unit,
    unitCategory: catalogItem.unitCategory,
    groceryCategory: catalogItem.groceryCategory,
    pricePerUnitVnd: catalogItem.pricePerUnitVnd,
    ...(ref.portionNote ? { portionNote: ref.portionNote } : {}),
    calories: nutrition.calories,
    proteinGrams: nutrition.proteinGrams,
    carbsGrams: nutrition.carbsGrams,
    fatGrams: nutrition.fatGrams,
    scalable: typeof ref.scalable === 'boolean' ? ref.scalable : catalogItem.scalable,
    ...(catalogItem.imageUrl ? { imageUrl: catalogItem.imageUrl } : {}),
  };
}

export function computeFoodNutritionTotals(ingredients: readonly FoodIngredient[]): {
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
} {
  return {
    baseCalories: Math.round(
      ingredients.reduce((sum, ing) => sum + (ing.calories ?? 0), 0),
    ),
    baseProtein: roundMacroToTenth(
      ingredients.reduce((sum, ing) => sum + (ing.proteinGrams ?? 0), 0),
    ),
    baseCarbs: roundMacroToTenth(
      ingredients.reduce((sum, ing) => sum + (ing.carbsGrams ?? 0), 0),
    ),
    baseFat: roundMacroToTenth(
      ingredients.reduce((sum, ing) => sum + (ing.fatGrams ?? 0), 0),
    ),
  };
}

function isCatalogIngredientEqual(a: CatalogIngredient, b: CatalogIngredient): boolean {
  return (
    a.name === b.name &&
    a.unit === b.unit &&
    a.referenceAmount === b.referenceAmount &&
    a.caloriesPerRef === b.caloriesPerRef &&
    a.proteinPerRef === b.proteinPerRef &&
    a.carbsPerRef === b.carbsPerRef &&
    a.fatPerRef === b.fatPerRef &&
    a.unitCategory === b.unitCategory &&
    a.groceryCategory === b.groceryCategory &&
    a.pricePerUnitVnd === b.pricePerUnitVnd &&
    a.scalable === b.scalable &&
    a.imageUrl === b.imageUrl
  );
}

export function projectFoodWithCatalog(
  food: FoodItem,
  ingredientCatalog: readonly CatalogIngredient[],
  options?: {
    defaultCatalogById?: ReadonlyMap<string, CatalogIngredient>;
    forceRecompute?: boolean;
  },
): FoodItem {
  if (ingredientCatalog.length === 0 || food.ingredients.length === 0) {
    return food;
  }

  const catalogById = new Map<string, CatalogIngredient>();
  for (const item of ingredientCatalog) {
    catalogById.set(item.id, item);
  }

  let anyProjected = false;
  const nextIngredients = food.ingredients.map((ing) => {
    const cat = catalogById.get(ing.ingredientId);
    if (!cat) return ing;
    const defaultCat = options?.defaultCatalogById?.get(ing.ingredientId);
    if (!options?.forceRecompute && defaultCat && isCatalogIngredientEqual(cat, defaultCat)) {
      if (ing.imageUrl === cat.imageUrl) {
        return ing;
      }
      anyProjected = true;
      const copy: FoodIngredient = { ...ing };
      if (cat.imageUrl) copy.imageUrl = cat.imageUrl;
      else delete copy.imageUrl;
      return copy;
    }
    anyProjected = true;
    return resolveFoodIngredientFromCatalog(
      {
        ingredientId: ing.ingredientId,
        baseAmount: ing.baseAmount,
        scalable: ing.scalable,
        portionNote: ing.portionNote,
      },
      cat,
    );
  });

  if (!anyProjected) {
    return food;
  }

  const totals = computeFoodNutritionTotals(nextIngredients);
  return {
    ...food,
    ...totals,
    ingredients: nextIngredients,
  };
}

export function syncCatalogIngredientChangeToFood(
  food: FoodItem,
  nextCatalogIng: CatalogIngredient,
  prevCatalogIng?: CatalogIngredient,
): { food: FoodItem; changed: boolean } {
  let changed = false;
  const nextIngredients = food.ingredients.map((ing) => {
    if (ing.ingredientId !== nextCatalogIng.id) {
      return ing;
    }
    changed = true;
    const shouldAdoptCatalogScalable =
      ing.scalable === undefined ||
      (prevCatalogIng !== undefined && prevCatalogIng.scalable !== nextCatalogIng.scalable);
    return resolveFoodIngredientFromCatalog(
      {
        ingredientId: ing.ingredientId,
        baseAmount: ing.baseAmount,
        scalable: shouldAdoptCatalogScalable ? nextCatalogIng.scalable : ing.scalable,
        portionNote: ing.portionNote,
      },
      nextCatalogIng,
    );
  });

  if (!changed) {
    return { food, changed: false };
  }

  const totals = computeFoodNutritionTotals(nextIngredients);
  return {
    food: {
      ...food,
      ...totals,
      ingredients: nextIngredients,
    },
    changed: true,
  };
}
export function buildDefaultIngredientCatalog(
  defaultFoods: readonly FoodItem[],
): CatalogIngredient[] {
  const seen = new Map<string, CatalogIngredient>();
  for (const food of defaultFoods) {
    for (const ing of food.ingredients) {
      if (!seen.has(ing.ingredientId)) {
        seen.set(ing.ingredientId, foodIngredientToCatalogIngredient(ing, 'default'));
      }
    }
  }
  return Array.from(seen.values());
}

function resolveUniqueIngredientId(
  baseId: string,
  existingIds?: ReadonlySet<string> | readonly string[],
): string {
  const taken = existingIds instanceof Set ? existingIds : new Set(existingIds ?? []);
  if (!taken.has(baseId)) {
    return baseId;
  }
  let suffix = 2;
  while (taken.has(`${baseId}_${suffix}`)) {
    suffix += 1;
  }
  return `${baseId}_${suffix}`;
}

export function validateCatalogIngredientDraft(
  draft: CatalogIngredientDraft,
  options?: { existingIds?: ReadonlySet<string> | readonly string[] },
): ValidateCatalogIngredientResult {
  const trimmedName = draft.name.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Vui lòng nhập tên nguyên liệu' };
  }
  if (trimmedName.length > CUSTOM_FOOD_CONSTANTS.MAX_INGREDIENT_NAME_LENGTH) {
    return {
      ok: false,
      error: `Tên nguyên liệu tối đa ${CUSTOM_FOOD_CONSTANTS.MAX_INGREDIENT_NAME_LENGTH} ký tự`,
    };
  }
  if (!VALID_UNITS.has(draft.unit)) {
    return { ok: false, error: 'Đơn vị nguyên liệu không hợp lệ' };
  }
  if (!VALID_UNIT_CATEGORIES.has(draft.unitCategory)) {
    return { ok: false, error: 'Nhóm đơn vị hiển thị không hợp lệ' };
  }
  if (!VALID_GROCERY_CATEGORIES.has(draft.groceryCategory)) {
    return { ok: false, error: 'Nhóm đi chợ không hợp lệ' };
  }
  if (
    !Number.isFinite(draft.caloriesPerRef) ||
    draft.caloriesPerRef < 0 ||
    draft.caloriesPerRef > INGREDIENT_CATALOG_CONSTANTS.MAX_CALORIES_PER_REF
  ) {
    return {
      ok: false,
      error: `Calo phải từ 0 đến ${INGREDIENT_CATALOG_CONSTANTS.MAX_CALORIES_PER_REF} kcal`,
    };
  }
  if (
    [draft.proteinPerRef, draft.carbsPerRef, draft.fatPerRef].some(
      (v) => !Number.isFinite(v) || v < CUSTOM_FOOD_CONSTANTS.MIN_MACRO_GRAMS,
    )
  ) {
    return { ok: false, error: 'Đạm, tinh bột và chất béo phải là số không âm' };
  }
  if (
    !Number.isFinite(draft.pricePerUnitVnd) ||
    draft.pricePerUnitVnd < CUSTOM_FOOD_CONSTANTS.MIN_INGREDIENT_PRICE_VND
  ) {
    return { ok: false, error: 'Đơn giá phải lớn hơn hoặc bằng 0 VNĐ' };
  }

  const explicitId = typeof draft.id === 'string' ? draft.id.trim() : '';
  const baseId = explicitId || resolveCanonicalIngredientId(trimmedName, draft.unit);
  const id = explicitId ? baseId : resolveUniqueIngredientId(baseId, options?.existingIds);
  const referenceAmount = getIngredientReferenceAmount(draft.unit);
  const scalable =
    typeof draft.scalable === 'boolean'
      ? draft.scalable
      : inferIngredientScalable({
          ingredientId: id,
          name: trimmedName,
          unit: draft.unit,
          unitCategory: draft.unitCategory,
          groceryCategory: draft.groceryCategory,
          calories: draft.caloriesPerRef,
        });

  const trimmedImage = typeof draft.imageUrl === 'string' ? draft.imageUrl.trim() : '';

  return {
    ok: true,
    ingredient: {
      id,
      name: trimmedName,
      unit: draft.unit,
      referenceAmount,
      caloriesPerRef: Math.round(draft.caloriesPerRef),
      proteinPerRef: roundMacroToTenth(draft.proteinPerRef),
      carbsPerRef: roundMacroToTenth(draft.carbsPerRef),
      fatPerRef: roundMacroToTenth(draft.fatPerRef),
      unitCategory: draft.unitCategory,
      groceryCategory: draft.groceryCategory,
      pricePerUnitVnd: Math.max(0, Math.round(draft.pricePerUnitVnd)),
      scalable,
      ...(trimmedImage ? { imageUrl: trimmedImage } : {}),
      origin: draft.origin ?? 'custom',
    },
  };
}

function migrateFoodListWithCatalog(
  foods: readonly FoodItem[],
  byId: Map<string, CatalogIngredient>,
  customPrices: Readonly<Record<string, number>>,
): FoodItem[] {
  return foods.map((food) => {
    if (food.ingredients.length === 0) {
      const legacyIngId = `ing_legacy_${food.id}`;
      if (!byId.has(legacyIngId)) {
        byId.set(legacyIngId, {
          id: legacyIngId,
          name: food.name.trim() || 'Nguyên liệu tổng hợp',
          unit: 'piece',
          referenceAmount: 1,
          caloriesPerRef: Math.max(0, Math.round(food.baseCalories)),
          proteinPerRef: Math.max(0, roundMacroToTenth(food.baseProtein)),
          carbsPerRef: Math.max(0, roundMacroToTenth(food.baseCarbs)),
          fatPerRef: Math.max(0, roundMacroToTenth(food.baseFat)),
          unitCategory: 'other',
          groceryCategory: 'carbs_snacks',
          pricePerUnitVnd: Math.max(0, Math.round(customPrices[legacyIngId] ?? 0)),
          scalable: false,
          origin: 'custom',
        });
      }
      const syntheticCat = byId.get(legacyIngId)!;
      const syntheticFoodIng = resolveFoodIngredientFromCatalog(
        { ingredientId: legacyIngId, baseAmount: 1, scalable: false },
        syntheticCat,
      );
      return {
        ...food,
        ingredients: [syntheticFoodIng],
      };
    }

    const missingMacroIndices: number[] = [];
    const hydratedIngredients = food.ingredients.map((ing, idx) => {
      const existingCat = byId.get(ing.ingredientId);
      if (ing.calories !== undefined) {
        if (
          !existingCat &&
          !ing.ingredientId.startsWith(COMMUNITY_CATALOG_CONSTANTS.INGREDIENT_ID_PREFIX)
        ) {
          byId.set(
            ing.ingredientId,
            foodIngredientToCatalogIngredient(ing, 'custom', customPrices[ing.ingredientId]),
          );
        }
        return ing;
      }
      if (existingCat && existingCat.caloriesPerRef > 0) {
        return resolveFoodIngredientFromCatalog(
          {
            ingredientId: ing.ingredientId,
            baseAmount: ing.baseAmount,
            scalable: ing.scalable,
            portionNote: ing.portionNote,
          },
          existingCat,
        );
      }
      missingMacroIndices.push(idx);
      return ing;
    });

    if (missingMacroIndices.length > 0) {
      const knownCal = hydratedIngredients.reduce((s, i) => s + (i.calories ?? 0), 0);
      const knownP = hydratedIngredients.reduce((s, i) => s + (i.proteinGrams ?? 0), 0);
      const knownC = hydratedIngredients.reduce((s, i) => s + (i.carbsGrams ?? 0), 0);
      const knownF = hydratedIngredients.reduce((s, i) => s + (i.fatGrams ?? 0), 0);
      const count = missingMacroIndices.length;
      const shareCal = Math.round(Math.max(0, food.baseCalories - knownCal) / count);
      const shareP = roundMacroToTenth(Math.max(0, food.baseProtein - knownP) / count);
      const shareC = roundMacroToTenth(Math.max(0, food.baseCarbs - knownC) / count);
      const shareF = roundMacroToTenth(Math.max(0, food.baseFat - knownF) / count);

      for (const idx of missingMacroIndices) {
        const ing = hydratedIngredients[idx];
        const enriched: FoodIngredient = {
          ...ing,
          calories: shareCal,
          proteinGrams: shareP,
          carbsGrams: shareC,
          fatGrams: shareF,
        };
        hydratedIngredients[idx] = enriched;
        if (!byId.has(ing.ingredientId)) {
          byId.set(
            ing.ingredientId,
            foodIngredientToCatalogIngredient(enriched, 'custom', customPrices[ing.ingredientId]),
          );
        }
      }
    }

    return {
      ...food,
      ...computeFoodNutritionTotals(hydratedIngredients),
      ingredients: hydratedIngredients,
    };
  });
}

export function migrateLegacyIngredientData(params: {
  defaultFoods: readonly FoodItem[];
  existingCatalog?: readonly CatalogIngredient[];
  customPrices?: Readonly<Record<string, number>>;
  customFoods?: readonly FoodItem[];
  defaultFoodOverrides?: DefaultFoodOverrides;
  manualGroceryItems?: readonly LegacyManualGroceryItemLike[];
  existingExtraItems?: readonly ExtraGroceryItem[];
}): {
  ingredientCatalog: CatalogIngredient[];
  extraGroceryItems: ExtraGroceryItem[];
  manualGroceryItems: LegacyManualGroceryItemLike[];
  customFoods: FoodItem[];
  defaultFoodOverrides: DefaultFoodOverrides;
} {
  const customPrices = params.customPrices ?? {};
  const isFirstCatalogSeed = !params.existingCatalog || params.existingCatalog.length === 0;
  const byId = new Map<string, CatalogIngredient>();

  if (params.existingCatalog) {
    for (const item of params.existingCatalog) {
      byId.set(item.id, item);
    }
  }

  const defaults = buildDefaultIngredientCatalog(params.defaultFoods);
  for (const defItem of defaults) {
    const existing = byId.get(defItem.id);
    if (!existing) {
      const overridePrice = isFirstCatalogSeed ? customPrices[defItem.id] : undefined;
      byId.set(
        defItem.id,
        overridePrice !== undefined ? { ...defItem, pricePerUnitVnd: overridePrice } : defItem,
      );
    } else if (!existing.imageUrl && defItem.imageUrl) {
      byId.set(defItem.id, { ...existing, imageUrl: defItem.imageUrl });
    }
  }

  const migratedCustomFoods = migrateFoodListWithCatalog(
    params.customFoods ?? [],
    byId,
    customPrices,
  );

  const overrideEntries = Object.entries(params.defaultFoodOverrides ?? {});
  const migratedOverrideList = migrateFoodListWithCatalog(
    overrideEntries.map(([, food]) => food),
    byId,
    customPrices,
  );
  const migratedOverrides: DefaultFoodOverrides = {};
  overrideEntries.forEach(([foodId], idx) => {
    migratedOverrides[foodId] = migratedOverrideList[idx];
  });

  const extraById = new Map<string, ExtraGroceryItem>();
  for (const extra of params.existingExtraItems ?? []) {
    extraById.set(extra.id, extra);
  }

  for (const manual of params.manualGroceryItems ?? []) {
    const trimmedName = manual.name.trim();
    if (!trimmedName) continue;
    const candidateId = resolveUniqueIngredientId(
      resolveCanonicalIngredientId(trimmedName, 'piece'),
      byId.has(resolveCanonicalIngredientId(trimmedName, 'piece')) ? undefined : undefined,
    );
    if (!byId.has(candidateId)) {
      byId.set(candidateId, {
        id: candidateId,
        name: trimmedName,
        unit: 'piece',
        referenceAmount: 1,
        caloriesPerRef: 0,
        proteinPerRef: 0,
        carbsPerRef: 0,
        fatPerRef: 0,
        unitCategory: 'other',
        groceryCategory: manual.category,
        pricePerUnitVnd: Math.max(0, Math.round(manual.costVnd)),
        scalable: false,
        origin: 'custom',
      });
    }
    if (!extraById.has(manual.id)) {
      extraById.set(manual.id, {
        id: manual.id,
        ingredientId: candidateId,
        amount: 1,
        batch: manual.batch,
        checked: manual.checked,
      });
    }
  }

  return {
    ingredientCatalog: Array.from(byId.values()),
    extraGroceryItems: Array.from(extraById.values()),
    manualGroceryItems: [],
    customFoods: migratedCustomFoods,
    defaultFoodOverrides: migratedOverrides,
  };
}

export function filterCatalogIngredients(
  catalog: readonly CatalogIngredient[],
  filters: {
    query?: string;
    category?: GroceryCategory | 'all';
    origin?: IngredientOrigin | 'all';
  } = {},
): CatalogIngredient[] {
  const normalizedQuery = normalizeVietnameseSearchText(filters.query ?? '');
  const category = filters.category ?? 'all';
  const origin = filters.origin ?? 'all';

  return catalog.filter((item) => {
    if (category !== 'all' && item.groceryCategory !== category) {
      return false;
    }
    if (origin !== 'all' && item.origin !== origin) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    return normalizeVietnameseSearchText(item.name).includes(normalizedQuery);
  });
}
