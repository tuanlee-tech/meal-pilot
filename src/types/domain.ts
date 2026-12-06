import type { ErrorCode } from '../config/constants';
import { ERROR_CODES } from '../config/constants';

export type GoalType = 'cut' | 'maintain' | 'bulk';

export type BiologicalSex = 'male' | 'female';

export interface BodyProfileInput {
  /** Giới tính sinh học — dùng để ước tính body fat khi chưa đo. */
  sex?: BiologicalSex;
  ageYears?: number;
  heightCm?: number;
  weightKg: number;
  /** 0 = chưa đo, hệ thống tự ước tính từ BMI + tuổi + giới tính. */
  bodyFatPct: number;
  dailySteps: number;
  workoutsPerWeek: number;
  goal: GoalType;
  targetWeightKg?: number;
}

export interface NutritionPlanResult {
  bmi: number;
  bodyFatEstimated: boolean;
  clampedBodyFatPct: number;
  lbmKg: number;
  bmr: number;
  pal: number;
  tdee: number;
  targetCalories: number;
  proteinGrams: number;
  fatGrams: number;
  carbsGrams: number;
}

export interface WeightMilestone {
  stage: 1 | 2 | 3;
  targetKg: number;
  reached: boolean;
}

export interface MilestoneCheckResult {
  milestoneReached: WeightMilestone | null;
  updatedPlan: NutritionPlanResult;
}

export type IngredientUnitCategory =
  | 'protein_meat'
  | 'carb_rice'
  | 'egg'
  | 'fat_oil'
  | 'veggie'
  | 'other';

export type MealSlotType = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export type CookingStyle = 'quick_10m' | 'vietnamese_trad' | 'convenience';

export type CookingStyleFilter = CookingStyle | 'all';

export type GroceryCategory =
  | 'meat_seafood'
  | 'eggs_dairy_tofu'
  | 'veggies_mushrooms'
  | 'carbs_snacks'
  | 'sauces_spices';

export type IngredientUnit = 'g' | 'ml' | 'piece';

export interface FoodIngredient {
  ingredientId: string;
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
}

export interface FoodItem {
  id: string;
  name: string;
  mealTypes: MealSlotType[];
  cookingStyles: CookingStyle[];
  isDryForLunch: boolean;
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
  prepNote: string;
  imageUrl?: string;
  videoUrl?: string;
  ingredients: FoodIngredient[];
}

export interface ScaledIngredient extends FoodIngredient {
  scaledAmount: number;
  friendlyDisplay: string;
}

export interface PlannedMeal {
  slotType: MealSlotType;
  foodId: string;
  name: string;
  isDryForLunch: boolean;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  prepNote: string;
  imageUrl?: string;
  ingredients: ScaledIngredient[];
  eaten: boolean;
}

export interface DayMealPlan {
  dayIndex: number; // 0 = Thứ 2 ... 6 = Chủ Nhật
  dayLabel: string;
  batch: 1 | 2;
  meals: PlannedMeal[];
}

export interface GenerateWeeklyPlanOptions {
  targetCalories: number;
  cookingStyle: CookingStyleFilter;
  excludedFoodIds: string[];
  foodDatabase?: FoodItem[];
  seed?: number;
}

export type WeeklyPlanResult =
  | {
      status: 'OK';
      days: DayMealPlan[];
    }
  | {
      status: typeof ERROR_CODES.EMPTY_FOOD_POOL;
      missingMealType: MealSlotType;
    };

export type GroceryMode = 'weekly_1' | 'split_2' | 'custom_days';

export interface BuildGroceryOptions {
  mode: GroceryMode;
  selectedDayIndices?: number[];
  customPrices?: Record<string, number>;
}

export interface GroceryItem {
  ingredientId: string;
  name: string;
  batch: 1 | 2;
  totalAmount: number;
  unit: IngredientUnit;
  friendlyDisplay: string;
  groceryCategory: GroceryCategory;
  unitPriceVnd: number;
  estimatedCostVnd: number;
  checked: boolean;
}

export interface WalletState {
  pointsBalance: number;
  trialStartedAt: string;
  proExpiresAt: string | null;
  monthlyAdPoints: number;
  adMonthKey: string;
  dailyAdCount: number;
  lastAdDateKey: string | null;
}

export interface ProAccessStatus {
  hasProAccess: boolean;
  source: 'early_bird' | 'pro_points' | 'reverse_trial' | 'expired';
  daysRemaining: number;
  errorCode?: ErrorCode;
}

export type WalletMutationResult =
  | {
      ok: true;
      pointsAdded?: number;
      pointsSpent?: number;
      wallet: WalletState;
    }
  | {
      ok: false;
      errorCode: ErrorCode;
      wallet?: WalletState;
    };


