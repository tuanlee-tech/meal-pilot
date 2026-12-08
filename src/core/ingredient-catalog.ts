import { CUSTOM_FOOD_CONSTANTS, INGREDIENT_CATALOG_CONSTANTS } from '../config/constants';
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
    origin,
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
    if (!byId.has(defItem.id)) {
      const overridePrice = isFirstCatalogSeed ? customPrices[defItem.id] : undefined;
      byId.set(
        defItem.id,
        overridePrice !== undefined ? { ...defItem, pricePerUnitVnd: overridePrice } : defItem,
      );
    }
  }

  const foodSources: FoodItem[] = [
    ...(params.customFoods ?? []),
    ...Object.values(params.defaultFoodOverrides ?? {}),
  ];
  for (const food of foodSources) {
    for (const ing of food.ingredients) {
      if (!byId.has(ing.ingredientId)) {
        byId.set(
          ing.ingredientId,
          foodIngredientToCatalogIngredient(ing, 'custom', customPrices[ing.ingredientId]),
        );
      }
    }
  }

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
