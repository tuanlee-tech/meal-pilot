import { CUSTOM_FOOD_CONSTANTS } from '../config/constants';
import defaultFoodDb from '../data/food-database.json';
import type {
  CookingStyle,
  FoodIngredient,
  FoodItem,
  GroceryCategory,
  IngredientUnit,
  IngredientUnitCategory,
  MealSlotType,
} from '../types/domain';
import { normalizeRecipeBookmarkUrl } from './cooking-video';
import { roundMacroToTenth } from './unit-converter';

export interface CustomIngredientDraft {
  name: string;
  baseAmount: number;
  unit: IngredientUnit;
  unitCategory: IngredientUnitCategory;
  groceryCategory: GroceryCategory;
  pricePerUnitVnd: number;
}

export interface CustomFoodDraft {
  name: string;
  mealTypes: MealSlotType[];
  cookingStyles?: CookingStyle[];
  isDryForLunch?: boolean;
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
  prepNote?: string;
  videoUrl?: string;
  ingredients?: CustomIngredientDraft[];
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

function resolveCanonicalIngredientId(name: string, unit: IngredientUnit): string {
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

  return {
    ok: true,
    ingredient: {
      ingredientId: resolveCanonicalIngredientId(trimmedName, raw.unit),
      name: trimmedName,
      baseAmount: roundMacroToTenth(raw.baseAmount),
      unit: raw.unit,
      unitCategory: raw.unitCategory,
      groceryCategory: raw.groceryCategory,
      pricePerUnitVnd: Math.round(raw.pricePerUnitVnd),
    },
  };
}

function validateIngredients(
  drafts: readonly CustomIngredientDraft[] | undefined,
): { ok: true; ingredients: FoodIngredient[] } | { ok: false; error: string } {
  if (!drafts || drafts.length === 0) {
    return { ok: true, ingredients: [] };
  }

  const ingredients: FoodIngredient[] = [];
  const seenIds = new Set<string>();
  for (const raw of drafts) {
    const validated = validateCustomIngredientDraft(raw);
    if (!validated.ok) {
      return validated;
    }
    if (seenIds.has(validated.ingredient.ingredientId)) {
      return {
        ok: false,
        error: `Nguyên liệu "${validated.ingredient.name}" bị trùng trong cùng món ăn`,
      };
    }
    seenIds.add(validated.ingredient.ingredientId);
    ingredients.push(validated.ingredient);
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
  generateSuffix: () => string = defaultIdSuffix,
): ValidateCustomFoodResult {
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

  const mealTypes = Array.from(new Set(draft.mealTypes.filter((slot) => VALID_MEAL_SLOTS.has(slot))));
  if (mealTypes.length === 0) {
    return { ok: false, error: 'Vui lòng chọn ít nhất một bữa ăn phù hợp' };
  }

  if (
    !Number.isFinite(draft.baseCalories) ||
    draft.baseCalories < CUSTOM_FOOD_CONSTANTS.MIN_CALORIES ||
    draft.baseCalories > CUSTOM_FOOD_CONSTANTS.MAX_CALORIES
  ) {
    return {
      ok: false,
      error: `Lượng calo phải từ ${CUSTOM_FOOD_CONSTANTS.MIN_CALORIES} đến ${CUSTOM_FOOD_CONSTANTS.MAX_CALORIES} kcal`,
    };
  }

  const macros = [draft.baseProtein, draft.baseCarbs, draft.baseFat];
  if (macros.some((val) => !Number.isFinite(val) || val < CUSTOM_FOOD_CONSTANTS.MIN_MACRO_GRAMS)) {
    return {
      ok: false,
      error: `Đạm, tinh bột và chất béo phải lớn hơn hoặc bằng ${CUSTOM_FOOD_CONSTANTS.MIN_MACRO_GRAMS}g`,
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

  const cookingStyles = Array.from(
    new Set((draft.cookingStyles ?? []).filter((style) => VALID_COOKING_STYLES.has(style))),
  );

  const ingredientsResult = validateIngredients(draft.ingredients);
  if (!ingredientsResult.ok) {
    return ingredientsResult;
  }

  const item: FoodItem = {
    id: `${CUSTOM_FOOD_CONSTANTS.ID_PREFIX}${generateSuffix()}`,
    name: trimmedName,
    mealTypes,
    cookingStyles,
    isDryForLunch: Boolean(draft.isDryForLunch),
    baseCalories: Math.round(draft.baseCalories),
    baseProtein: roundMacroToTenth(draft.baseProtein),
    baseCarbs: roundMacroToTenth(draft.baseCarbs),
    baseFat: roundMacroToTenth(draft.baseFat),
    prepNote: (draft.prepNote ?? '').trim(),
    ...(normalizedVideoUrl ? { videoUrl: normalizedVideoUrl } : {}),
    ingredients: ingredientsResult.ingredients,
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
