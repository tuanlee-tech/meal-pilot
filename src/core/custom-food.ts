import { CUSTOM_FOOD_CONSTANTS } from '../config/constants';
import type { CookingStyle, FoodItem, MealSlotType } from '../types/domain';
import { normalizeRecipeBookmarkUrl } from './cooking-video';
import { roundMacroToTenth } from './unit-converter';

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
}

export type ValidateCustomFoodResult =
  | { ok: true; item: FoodItem }
  | { ok: false; error: string };

const VALID_MEAL_SLOTS = new Set<MealSlotType>(['breakfast', 'lunch', 'snack', 'dinner']);
const VALID_COOKING_STYLES = new Set<CookingStyle>(['quick_10m', 'vietnamese_trad', 'convenience']);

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
    ingredients: [],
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
