import { CUSTOM_FOOD_CONSTANTS } from '../config/constants';
import defaultFoodDb from '../data/food-database.json';
import type {
  CatalogIngredient,
  CookingStyle,
  FoodIngredient,
  FoodItem,
  GroceryCategory,
  IngredientUnit,
  IngredientUnitCategory,
  MealSlotType,
} from '../types/domain';
import { normalizeRecipeBookmarkUrl } from './cooking-video';
import { computeFoodNutritionTotals, resolveFoodIngredientFromCatalog } from './ingredient-catalog';
import { roundMacroToTenth } from './unit-converter';

export interface CustomIngredientDraft {
  ingredientId?: string;
  name: string;
  baseAmount: number;
  unit: IngredientUnit;
  unitCategory: IngredientUnitCategory;
  groceryCategory: GroceryCategory;
  pricePerUnitVnd: number;
  portionNote?: string;
  calories?: number;
  proteinGrams?: number;
  carbsGrams?: number;
  fatGrams?: number;
  scalable?: boolean;
}

export interface CustomFoodIngredientRef {
  ingredientId: string;
  baseAmount: number;
  scalable?: boolean;
  portionNote?: string;
}

export type CustomFoodIngredientInput = CustomFoodIngredientRef | CustomIngredientDraft;

export interface CustomFoodDraft {
  name: string;
  mealTypes?: MealSlotType[];
  cookingStyles?: CookingStyle[];
  isDryForLunch?: boolean;
  baseCalories?: number;
  baseProtein?: number;
  baseCarbs?: number;
  baseFat?: number;
  prepNote?: string;
  imageUrl?: string | null;
  videoUrl?: string;
  ingredients?: CustomFoodIngredientInput[];
  shareToCommunity?: boolean;
}

export interface ValidateCustomFoodOptions {
  ingredientCatalog?: readonly CatalogIngredient[];
  generateSuffix?: () => string;
}

export type ValidateCustomFoodResult =
  | { ok: true; item: FoodItem }
  | { ok: false; error: string };

const VALID_MEAL_SLOTS = new Set<MealSlotType>(['breakfast', 'lunch', 'snack', 'dinner']);
const VALID_COOKING_STYLES = new Set<CookingStyle>(['quick_10m', 'vietnamese_trad', 'convenience']);
const VALID_INGREDIENT_UNITS = new Set<IngredientUnit>(['g', 'ml', 'piece']);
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

function normalizeIngredientName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function toIngredientSlug(normalizedName: string): string {
  const ascii = normalizedName
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return ascii || 'item';
}

const DEFAULT_INGREDIENT_ID_MAP: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>();
  for (const food of defaultFoodDb as FoodItem[]) {
    for (const ing of food.ingredients) {
      const key = `${normalizeIngredientName(ing.name)}__${ing.unit}`;
      if (!map.has(key)) {
        map.set(key, ing.ingredientId);
      }
    }
  }
  return map;
})();

export function resolveCanonicalIngredientId(name: string, unit: IngredientUnit): string {
  const normalized = normalizeIngredientName(name);
  const defaultId = DEFAULT_INGREDIENT_ID_MAP.get(`${normalized}__${unit}`);
  if (defaultId) {
    return defaultId;
  }
  return `${CUSTOM_FOOD_CONSTANTS.INGREDIENT_ID_PREFIX}${toIngredientSlug(normalized)}_${unit}`;
}

export type ValidateCustomIngredientResult =
  | { ok: true; ingredient: FoodIngredient }
  | { ok: false; error: string };

/**
 * Kiểm tra hợp lệ một dòng nguyên liệu và chuẩn hóa thành `FoodIngredient`.
 */
export function validateCustomIngredientDraft(
  raw: CustomIngredientDraft,
): ValidateCustomIngredientResult {
  const trimmedName = raw.name.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Vui lòng nhập tên nguyên liệu' };
  }
  if (trimmedName.length > CUSTOM_FOOD_CONSTANTS.MAX_INGREDIENT_NAME_LENGTH) {
    return {
      ok: false,
      error: `Tên nguyên liệu tối đa ${CUSTOM_FOOD_CONSTANTS.MAX_INGREDIENT_NAME_LENGTH} ký tự`,
    };
  }
  if (!Number.isFinite(raw.baseAmount) || raw.baseAmount <= CUSTOM_FOOD_CONSTANTS.MIN_INGREDIENT_AMOUNT) {
    return {
      ok: false,
      error: `Định lượng gốc của "${trimmedName}" phải lớn hơn ${CUSTOM_FOOD_CONSTANTS.MIN_INGREDIENT_AMOUNT}`,
    };
  }
  if (!VALID_INGREDIENT_UNITS.has(raw.unit)) {
    return { ok: false, error: `Đơn vị của "${trimmedName}" không hợp lệ` };
  }
  if (!VALID_UNIT_CATEGORIES.has(raw.unitCategory)) {
    return { ok: false, error: `Nhóm đơn vị hiển thị của "${trimmedName}" không hợp lệ` };
  }
  if (!VALID_GROCERY_CATEGORIES.has(raw.groceryCategory)) {
    return { ok: false, error: `Nhóm đi chợ của "${trimmedName}" không hợp lệ` };
  }
  if (
    !Number.isFinite(raw.pricePerUnitVnd) ||
    raw.pricePerUnitVnd < CUSTOM_FOOD_CONSTANTS.MIN_INGREDIENT_PRICE_VND
  ) {
    return {
      ok: false,
      error: `Đơn giá của "${trimmedName}" phải lớn hơn hoặc bằng ${CUSTOM_FOOD_CONSTANTS.MIN_INGREDIENT_PRICE_VND} VNĐ`,
    };
  }

  const optionalMacros = [raw.calories, raw.proteinGrams, raw.carbsGrams, raw.fatGrams];
  if (
    optionalMacros.some(
      (val) => val !== undefined && (!Number.isFinite(val) || val < CUSTOM_FOOD_CONSTANTS.MIN_MACRO_GRAMS),
    )
  ) {
    return {
      ok: false,
      error: `Chỉ số dinh dưỡng của "${trimmedName}" phải là số không âm`,
    };
  }

  const explicitId = typeof raw.ingredientId === 'string' ? raw.ingredientId.trim() : '';
  const ingredientId = explicitId || resolveCanonicalIngredientId(trimmedName, raw.unit);
  const trimmedPortionNote = typeof raw.portionNote === 'string' ? raw.portionNote.trim() : '';

  return {
    ok: true,
    ingredient: {
      ingredientId,
      name: trimmedName,
      baseAmount: roundMacroToTenth(raw.baseAmount),
      unit: raw.unit,
      unitCategory: raw.unitCategory,
      groceryCategory: raw.groceryCategory,
      pricePerUnitVnd: Math.round(raw.pricePerUnitVnd),
      ...(trimmedPortionNote ? { portionNote: trimmedPortionNote } : {}),
      ...(raw.calories !== undefined ? { calories: Math.round(raw.calories) } : {}),
      ...(raw.proteinGrams !== undefined
        ? { proteinGrams: roundMacroToTenth(raw.proteinGrams) }
        : {}),
      ...(raw.carbsGrams !== undefined ? { carbsGrams: roundMacroToTenth(raw.carbsGrams) } : {}),
      ...(raw.fatGrams !== undefined ? { fatGrams: roundMacroToTenth(raw.fatGrams) } : {}),
      ...(typeof raw.scalable === 'boolean' ? { scalable: raw.scalable } : {}),
    },
  };
}

function isIngredientDraftWithFields(
  input: CustomFoodIngredientInput,
): input is CustomIngredientDraft {
  return 'name' in input && typeof input.name === 'string';
}

function validateIngredients(
  drafts: readonly CustomFoodIngredientInput[] | undefined,
  ingredientCatalog?: readonly CatalogIngredient[],
): { ok: true; ingredients: FoodIngredient[] } | { ok: false; error: string } {
  if (!drafts || drafts.length === 0) {
    return { ok: false, error: 'Vui lòng chọn ít nhất 1 nguyên liệu cho món ăn' };
  }

  const catalogById = new Map<string, CatalogIngredient>();
  for (const cat of ingredientCatalog ?? []) {
    catalogById.set(cat.id, cat);
  }

  const ingredients: FoodIngredient[] = [];
  const seenIds = new Set<string>();
  for (const raw of drafts) {
    let resolved: FoodIngredient;

    if (!isIngredientDraftWithFields(raw)) {
      if (!Number.isFinite(raw.baseAmount) || raw.baseAmount <= CUSTOM_FOOD_CONSTANTS.MIN_INGREDIENT_AMOUNT) {
        return {
          ok: false,
          error: `Định lượng gốc phải lớn hơn ${CUSTOM_FOOD_CONSTANTS.MIN_INGREDIENT_AMOUNT}`,
        };
      }
      const catalogItem = catalogById.get(raw.ingredientId);
      if (!catalogItem) {
        return {
          ok: false,
          error: `Không tìm thấy nguyên liệu "${raw.ingredientId}" trong Kho nguyên liệu`,
        };
      }
      resolved = resolveFoodIngredientFromCatalog(raw, catalogItem);
    } else {
      const validated = validateCustomIngredientDraft(raw);
      if (!validated.ok) {
        return validated;
      }
      const catalogItem = catalogById.get(validated.ingredient.ingredientId);
      if (catalogItem && validated.ingredient.calories === undefined) {
        resolved = resolveFoodIngredientFromCatalog(
          {
            ingredientId: catalogItem.id,
            baseAmount: validated.ingredient.baseAmount,
            scalable: validated.ingredient.scalable,
            portionNote: validated.ingredient.portionNote,
          },
          catalogItem,
        );
      } else {
        resolved = validated.ingredient;
      }
    }

    if (seenIds.has(resolved.ingredientId)) {
      return {
        ok: false,
        error: `Nguyên liệu "${resolved.name}" bị trùng trong cùng món ăn`,
      };
    }
    seenIds.add(resolved.ingredientId);
    ingredients.push(resolved);
  }

  return { ok: true, ingredients };
}

function defaultIdSuffix(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Kiểm tra hợp lệ dữ liệu đầu vào khi tạo Món của tôi và chuẩn hóa thành `FoodItem`.
 */
export function validateCustomFoodInput(
  draft: CustomFoodDraft,
  optionsOrSuffix?: ValidateCustomFoodOptions | (() => string),
): ValidateCustomFoodResult {
  const options: ValidateCustomFoodOptions =
    typeof optionsOrSuffix === 'function'
      ? { generateSuffix: optionsOrSuffix }
      : (optionsOrSuffix ?? {});
  const generateSuffix = options.generateSuffix ?? defaultIdSuffix;

  const trimmedName = draft.name.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Vui lòng nhập tên món ăn' };
  }
  if (trimmedName.length > CUSTOM_FOOD_CONSTANTS.MAX_NAME_LENGTH) {
    return {
      ok: false,
      error: `Tên món ăn tối đa ${CUSTOM_FOOD_CONSTANTS.MAX_NAME_LENGTH} ký tự`,
    };
  }

  const rawVideoUrl = (draft.videoUrl ?? '').trim();
  let normalizedVideoUrl: string | undefined;
  if (rawVideoUrl !== '') {
    const parsedUrl = normalizeRecipeBookmarkUrl(rawVideoUrl);
    if (!parsedUrl) {
      return {
        ok: false,
        error: 'Liên kết công thức phải là URL hợp lệ bắt đầu bằng http:// hoặc https://',
      };
    }
    normalizedVideoUrl = parsedUrl;
  }

  const ingredientsResult = validateIngredients(draft.ingredients, options.ingredientCatalog);
  if (!ingredientsResult.ok) {
    return ingredientsResult;
  }

  const totals = computeFoodNutritionTotals(ingredientsResult.ingredients);
  const trimmedImageUrl = typeof draft.imageUrl === 'string' ? draft.imageUrl.trim() : '';

  const item: FoodItem = {
    id: `${CUSTOM_FOOD_CONSTANTS.ID_PREFIX}${generateSuffix()}`,
    name: trimmedName,
    mealTypes: [],
    cookingStyles: [],
    isDryForLunch: false,
    baseCalories: totals.baseCalories,
    baseProtein: totals.baseProtein,
    baseCarbs: totals.baseCarbs,
    baseFat: totals.baseFat,
    prepNote: (draft.prepNote ?? '').trim(),
    ...(trimmedImageUrl ? { imageUrl: trimmedImageUrl } : {}),
    ...(normalizedVideoUrl ? { videoUrl: normalizedVideoUrl } : {}),
    ingredients: ingredientsResult.ingredients,
  };

  return { ok: true, item };
}

function hydrateOverrideIngredients(
  baseFood: FoodItem,
  validatedItem: FoodItem,
  rawDraftIngredients: readonly CustomIngredientDraft[] | undefined,
): FoodIngredient[] {
  if (rawDraftIngredients === undefined) {
    return baseFood.ingredients.map((ing) => ({ ...ing }));
  }

  const baseById = new Map<string, FoodIngredient>();
  for (const ing of baseFood.ingredients) {
    baseById.set(ing.ingredientId, ing);
  }

  const enriched = validatedItem.ingredients.map((ing) => {
    const baseIng = baseById.get(ing.ingredientId);
    if (!baseIng || ing.calories !== undefined || baseIng.calories === undefined) {
      if (baseIng && !ing.imageUrl && baseIng.imageUrl) {
        return { ...ing, imageUrl: baseIng.imageUrl };
      }
      return ing;
    }
    const factor = baseIng.baseAmount > 0 ? ing.baseAmount / baseIng.baseAmount : 1;
    const isSameAmount = ing.baseAmount === baseIng.baseAmount;
    return {
      ...ing,
      ...(!ing.imageUrl && baseIng.imageUrl ? { imageUrl: baseIng.imageUrl } : {}),
      ...(!ing.portionNote && isSameAmount && baseIng.portionNote
        ? { portionNote: baseIng.portionNote }
        : {}),
      calories: isSameAmount ? baseIng.calories : Math.round(baseIng.calories * factor),
      ...(baseIng.proteinGrams !== undefined
        ? {
            proteinGrams: isSameAmount
              ? baseIng.proteinGrams
              : roundMacroToTenth(baseIng.proteinGrams * factor),
          }
        : {}),
      ...(baseIng.carbsGrams !== undefined
        ? {
            carbsGrams: isSameAmount
              ? baseIng.carbsGrams
              : roundMacroToTenth(baseIng.carbsGrams * factor),
          }
        : {}),
      ...(baseIng.fatGrams !== undefined
        ? {
            fatGrams: isSameAmount
              ? baseIng.fatGrams
              : roundMacroToTenth(baseIng.fatGrams * factor),
          }
        : {}),
    };
  });

  const hasAnyMacro = enriched.some((ing) => typeof ing.calories === 'number');
  const missingCount = enriched.filter((ing) => ing.calories === undefined).length;
  if (hasAnyMacro && missingCount > 0) {
    const knownCal = enriched.reduce((s, i) => s + (i.calories ?? 0), 0);
    const knownP = enriched.reduce((s, i) => s + (i.proteinGrams ?? 0), 0);
    const knownC = enriched.reduce((s, i) => s + (i.carbsGrams ?? 0), 0);
    const knownF = enriched.reduce((s, i) => s + (i.fatGrams ?? 0), 0);

    const shareCal = Math.round(Math.max(0, validatedItem.baseCalories - knownCal) / missingCount);
    const shareP = roundMacroToTenth(Math.max(0, validatedItem.baseProtein - knownP) / missingCount);
    const shareC = roundMacroToTenth(Math.max(0, validatedItem.baseCarbs - knownC) / missingCount);
    const shareF = roundMacroToTenth(Math.max(0, validatedItem.baseFat - knownF) / missingCount);

    return enriched.map((ing) =>
      ing.calories !== undefined
        ? ing
        : {
            ...ing,
            calories: shareCal,
            proteinGrams: shareP,
            carbsGrams: shareC,
            fatGrams: shareF,
          },
    );
  }

  return enriched;
}

/**
 * Kiểm tra hợp lệ bản ghi đè món mặc định (`defaultFoodOverrides`),
 * giữ nguyên `baseFood.id`, `baseFood.imageUrl` và macro thành phần của nguyên liệu gốc.
 */
export function validateFoodOverrideInput(
  baseFood: FoodItem,
  draft: CustomFoodDraft,
  options?: ValidateCustomFoodOptions,
): ValidateCustomFoodResult {
  const effectiveDraft: CustomFoodDraft = {
    ...draft,
    ingredients:
      draft.ingredients !== undefined
        ? draft.ingredients
        : baseFood.ingredients.map((ing) => ({ ...ing })),
  };
  const validated = validateCustomFoodInput(effectiveDraft, options);
  if (!validated.ok) {
    return validated;
  }

  const ingredients = hydrateOverrideIngredients(
    baseFood,
    validated.item,
    effectiveDraft.ingredients?.filter(isIngredientDraftWithFields),
  );
  const totals = computeFoodNutritionTotals(ingredients);
  const resolvedImageUrl =
    draft.imageUrl === undefined
      ? baseFood.imageUrl
      : draft.imageUrl
        ? draft.imageUrl.trim() || undefined
        : undefined;
  const item: FoodItem = {
    ...validated.item,
    id: baseFood.id,
    ...totals,
    ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
    ingredients,
  };

  return { ok: true, item };
}

/**
 * Gộp danh sách Món của tôi với kho món mặc định để đưa vào bộ sinh thực đơn và đổi món.
 */
export function mergeFoodPool(
  defaultFoods: readonly FoodItem[],
  customFoods: readonly FoodItem[],
): FoodItem[] {
  return customFoods.length > 0 ? [...customFoods, ...defaultFoods] : [...defaultFoods];
}
