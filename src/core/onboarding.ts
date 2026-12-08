import { MEAL_STRUCTURE_CONSTANTS, NUTRITION_CONSTANTS } from '../config/constants';
import type {
  BaselineCheckpoint,
  BodyProfileInput,
  CatalogIngredient,
  CookingStyleFilter,
  DayMealPlan,
  DefaultFoodOverrides,
  FoodItem,
  MealStructure,
} from '../types/domain';

export interface OnboardingStateProbe {
  onboardingCompleted?: boolean;
  baselineCheckpoint: BaselineCheckpoint | null;
  startWeightKg: number;
  profile: BodyProfileInput;
  metrics: ReadonlyArray<{ id: number; note: string }>;
  cookingStyle: CookingStyleFilter;
  mealStructure: MealStructure;
  excludedFoodIds: readonly string[];
  customFoods: readonly FoodItem[];
  defaultFoodOverrides: DefaultFoodOverrides;
  deletedDefaultFoodIds: readonly string[];
  days: readonly DayMealPlan[];
  customPrices: Readonly<Record<string, number>>;
  manualGroceryItems: readonly unknown[];
  ingredientCatalog?: readonly CatalogIngredient[];
  extraGroceryItems?: readonly unknown[];
}

export interface OnboardingCompletionInput {
  profile: BodyProfileInput;
  mealStructure: MealStructure;
  cookingStyle?: CookingStyleFilter;
  nowIso?: string;
}

/**
 * Kiểm tra mảng chỉ số cơ thể chỉ chứa duy nhất dòng dữ liệu mẫu khởi tạo ngày 1.
 */
export function isUntouchedDefaultSampleMetric(
  metrics: ReadonlyArray<{ id: number; note: string }>,
): boolean {
  return (
    metrics.length === 1 &&
    metrics[0].id === NUTRITION_CONSTANTS.SAMPLE_METRIC_ID &&
    metrics[0].note.startsWith(NUTRITION_CONSTANTS.SAMPLE_METRIC_NOTE_PREFIX)
  );
}

/**
 * Kiểm tra hồ sơ và lịch sử cân nặng vẫn đang ở trạng thái mẫu mặc định ban đầu.
 */
export function isUntouchedDefaultProfileAndMetrics(
  state: Pick<OnboardingStateProbe, 'profile' | 'startWeightKg' | 'metrics'>,
): boolean {
  const { profile: p, startWeightKg, metrics } = state;
  const N = NUTRITION_CONSTANTS;
  return (
    startWeightKg === N.DEFAULT_START_WEIGHT_KG &&
    (p.sex ?? N.DEFAULT_SEX) === N.DEFAULT_SEX &&
    (p.ageYears ?? N.DEFAULT_AGE_YEARS) === N.DEFAULT_AGE_YEARS &&
    (p.heightCm ?? N.DEFAULT_HEIGHT_CM) === N.DEFAULT_HEIGHT_CM &&
    p.weightKg === N.DEFAULT_START_WEIGHT_KG &&
    p.bodyFatPct === N.DEFAULT_BODY_FAT_PCT &&
    p.dailySteps === N.DEFAULT_DAILY_STEPS &&
    p.workoutsPerWeek === N.DEFAULT_WORKOUTS_PER_WEEK &&
    p.goal === 'cut' &&
    (p.targetWeightKg ?? N.DEFAULT_TARGET_WEIGHT_KG) === N.DEFAULT_TARGET_WEIGHT_KG &&
    isUntouchedDefaultSampleMetric(metrics)
  );
}

/**
 * Xác định người dùng đã có dữ liệu/lịch sử sử dụng thực tế (người dùng cũ) hay chưa.
 */
export function hasExistingUserData(state: OnboardingStateProbe): boolean {
  if (state.baselineCheckpoint !== null) return true;
  if (!isUntouchedDefaultProfileAndMetrics(state)) return true;
  if (state.customFoods.length > 0) return true;
  if (Object.keys(state.defaultFoodOverrides).length > 0) return true;
  if (state.deletedDefaultFoodIds.length > 0) return true;
  if (state.excludedFoodIds.length > 0) return true;
  if (state.cookingStyle !== 'all') return true;
  if (state.mealStructure !== MEAL_STRUCTURE_CONSTANTS.DEFAULT_STRUCTURE) return true;
  if (Object.keys(state.customPrices).length > 0) return true;
  if (state.manualGroceryItems.length > 0) return true;
  if (state.ingredientCatalog?.some((i) => i.origin === 'custom')) return true;
  if ((state.extraGroceryItems?.length ?? 0) > 0) return true;
  return state.days.some((day) => day.meals.some((meal) => meal.eaten || meal.isManualPortion));
}

/**
 * Chỉ hiển thị Luồng khởi tạo ban đầu khi người dùng chưa hoàn tất onboarding,
 * chưa có Mốc khởi điểm và chưa có dữ liệu lịch sử cũ trên thiết bị.
 */
export function shouldShowOnboarding(state: OnboardingStateProbe): boolean {
  if (state.onboardingCompleted) return false;
  if (state.baselineCheckpoint !== null) return false;
  return !hasExistingUserData(state);
}
