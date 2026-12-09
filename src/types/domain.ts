import type { ErrorCode } from '../config/constants';
import { ERROR_CODES } from '../config/constants';

export type GoalType = 'cut' | 'maintain' | 'bulk';

export type BiologicalSex = 'male' | 'female';

export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obese';

export interface MacroCalorieSplit {
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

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
  bmiCategory: BmiCategory;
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

export interface BaselineCheckpoint {
  weightKg: number;
  bodyFatPct: number;
  capturedAt: string;
  targetWeightKg: number;
}

export interface MetabolicAdjustment {
  deltaCalories: number;
  lastRecalibratedAt: string | null;
  referenceWeightKg: number | null;
  referenceBodyFatPct: number | null;
}

export interface RecalibrationMetricSample {
  date: string;
  weightKg: number;
  bodyFatPct?: number;
}

export type RecalibrationDirection = 'increase' | 'decrease' | 'on_track';

export interface RecalibrationEligibility {
  eligible: boolean;
  reason: 'NO_CHECKPOINT' | 'LOCKED' | 'READY';
  anchorDate: string | null;
  daysElapsed: number;
  daysRemaining: number;
  weighInsCount: number;
  weighInsRemaining: number;
  rollingAvgWeightKg: number | null;
  rollingAvgBodyFatPct: number | null;
  previousReferenceWeightKg: number | null;
  weeklyRatePct: number | null;
}

export interface RecalibrationComputationResult {
  direction: RecalibrationDirection;
  stepCalories: number;
  weeklyRatePct: number;
  rollingAvgWeightKg: number;
  rollingAvgBodyFatPct: number;
  hitCalorieFloor: boolean;
  nextAdjustment: MetabolicAdjustment;
  nextPlan: NutritionPlanResult;
}

export type IngredientUnitCategory =
  | 'protein_meat'
  | 'carb_rice'
  | 'egg'
  | 'fat_oil'
  | 'veggie'
  | 'other';

export type MealSlotType = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export type MealStructure = 2 | 3 | 4;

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
  scalable?: boolean;
  imageUrl?: string;
}

export interface CommunityForkAttribution {
  communityId: string;
  contributorName: string;
  contributorAvatarUrl?: string;
}

export interface FoodItem {
  id: string;
  name: string;
  mealTypes?: MealSlotType[];
  cookingStyles?: CookingStyle[];
  isDryForLunch?: boolean;
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
  prepNote: string;
  imageUrl?: string;
  videoUrl?: string;
  ingredients: FoodIngredient[];
  forkedFrom?: CommunityForkAttribution;
}

export interface ScaledIngredient extends FoodIngredient {
  scaledAmount: number;
  friendlyDisplay: string;
}

export interface PlannedMeal {
  slotType: MealSlotType;
  foodId: string;
  name: string;
  isDryForLunch?: boolean;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  prepNote: string;
  imageUrl?: string;
  ingredients: ScaledIngredient[];
  eaten: boolean;
  isEmpty?: boolean;
  isManualPortion?: boolean;
}

export interface DayMealPlan {
  dayIndex: number; // 0 = Thứ 2 ... 6 = Chủ Nhật
  dayLabel: string;
  batch: 1 | 2;
  meals: PlannedMeal[];
}

export interface GenerateWeeklyPlanOptions {
  targetCalories: number;
  mealStructure?: MealStructure;
  cookingStyle?: CookingStyleFilter;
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

export type DefaultFoodOverrides = Record<string, FoodItem>;

export interface CommunityFoodReference {
  communityId: string;
  pinnedVersion: number;
  contributorName: string;
  contributorAvatarUrl?: string;
  addedAt: string;
  forked?: boolean;
  forkedFoodId?: string;
  removed?: boolean;
}

export type FoodOrigin = 'default' | 'custom' | 'community';

export interface CatalogFoodEntry {
  item: FoodItem;
  origin: FoodOrigin;
  isOverridden: boolean;
  isDeleted: boolean;
  communityRef?: CommunityFoodReference;
}

export interface PendingMealFocus {
  dayIndex: number;
  slotType: MealSlotType;
  mealIndex?: number;
  foodId?: string;
}

export interface MealSlotGroup {
  slotType: MealSlotType;
  meals: Array<{ meal: PlannedMeal; mealIndex: number }>;
  isEmpty: boolean;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  slotBudget: number;
}

export type GroceryMode = 'weekly_1' | 'split_2' | 'custom_days';

export interface GrocerySource {
  dayIndex: number;
  dayLabel: string;
  slot: MealSlotType;
  mealIndex: number;
  foodId: string;
  foodName: string;
  amount: number;
  unit: IngredientUnit;
  friendlyDisplay: string;
}

export type GroceryPurchaseStatus = 'unpurchased' | 'partial' | 'purchased';

export type PurchasedGroceryAmounts = Record<string, number>;

export type IngredientOrigin = 'default' | 'custom' | 'community';

export interface CommunityIngredientReference {
  communityId: string;
  pinnedVersion: number;
  contributorName: string;
  contributorAvatarUrl?: string;
  addedAt: string;
  forked?: boolean;
  forkedIngredientId?: string;
  removed?: boolean;
}

export type IngredientReferenceAmount = 100 | 1;

export interface CatalogIngredient {
  id: string;
  name: string;
  unit: IngredientUnit;
  referenceAmount: IngredientReferenceAmount; // 100 cho g/ml, 1 cho piece
  caloriesPerRef: number;
  proteinPerRef: number;
  carbsPerRef: number;
  fatPerRef: number;
  unitCategory: IngredientUnitCategory;
  groceryCategory: GroceryCategory;
  pricePerUnitVnd: number;
  scalable: boolean;
  imageUrl?: string;
  origin: IngredientOrigin;
  forkedFrom?: CommunityForkAttribution;
}

export interface ExtraGroceryItem {
  id: string;
  ingredientId: string;
  amount: number;
  batch: 1 | 2;
  checked: boolean;
}

export interface BuildGroceryOptions {
  mode: GroceryMode;
  selectedDayIndices?: number[];
  customPrices?: Record<string, number>;
}

export interface BuildTrackedGroceryOptions extends BuildGroceryOptions {
  purchasedGroceryAmounts?: PurchasedGroceryAmounts;
  checkedGroceryKeys?: readonly string[];
  ingredientCatalog?: readonly CatalogIngredient[];
  extraGroceryItems?: readonly ExtraGroceryItem[];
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
  imageUrl?: string;
  purchaseStatus?: GroceryPurchaseStatus;
  purchasedAmount?: number;
  missingAmount?: number;
  sources?: GrocerySource[];
}

export interface TrackedGroceryItem extends GroceryItem {
  scopeKey: string;
  scopeDayIndices: number[];
  purchaseStatus: GroceryPurchaseStatus;
  purchasedAmount: number;
  missingAmount: number;
  missingFriendlyDisplay: string;
  completionRatio: number;
  isPartial: boolean;
  extraAmount?: number;
  extraItemIds?: string[];
  sources: GrocerySource[];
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


