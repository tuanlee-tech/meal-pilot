import { ERROR_CODES, NUTRITION_CONSTANTS } from '../config/constants';
import defaultFoodDb from '../data/food-database.json';
import type {
  BuildGroceryOptions,
  DayMealPlan,
  FoodItem,
  GenerateWeeklyPlanOptions,
  GroceryItem,
  MealSlotType,
  PlannedMeal,
  ScaledIngredient,
  WeeklyPlanResult,
} from '../types/domain';
import { formatFriendlyUnit, scalePortionByCalories } from './unit-converter';

const DAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'] as const;
const MEAL_SLOTS: readonly MealSlotType[] = ['breakfast', 'lunch', 'snack', 'dinner'];

function createRng(seed?: number): () => number {
  if (seed === undefined) {
    return () => Math.random();
  }
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildPlannedMeal(
  food: FoodItem,
  slotType: MealSlotType,
  targetCalories: number,
): PlannedMeal {
  const ratio = targetCalories / NUTRITION_CONSTANTS.REFERENCE_BASE_CALORIES;
  const ingredients: ScaledIngredient[] = food.ingredients.map((ing) => {
    const scaledAmount = scalePortionByCalories(ing.baseAmount, ing.unitCategory, targetCalories);
    const friendlyDisplay =
      ing.unit === 'ml' && ing.unitCategory === 'other'
        ? `${scaledAmount}ml`
        : formatFriendlyUnit(scaledAmount, ing.unitCategory);
    return {
      ...ing,
      scaledAmount,
      friendlyDisplay,
    };
  });

  return {
    slotType,
    foodId: food.id,
    name: food.name,
    isDryForLunch: food.isDryForLunch,
    calories: Math.round(food.baseCalories * ratio),
    proteinGrams: Math.round(food.baseProtein * ratio),
    carbsGrams: Math.round(food.baseCarbs * ratio),
    fatGrams: Math.round(food.baseFat * ratio),
    prepNote: food.prepNote,
    ...(food.imageUrl ? { imageUrl: food.imageUrl } : {}),
    ingredients,
    eaten: false,
  };
}

function filterPoolForSlot(
  database: FoodItem[],
  slotType: MealSlotType,
  options: GenerateWeeklyPlanOptions,
): FoodItem[] {
  const excludedSet = new Set(options.excludedFoodIds);
  const matching = database.filter(
    (item) =>
      item.mealTypes.includes(slotType) &&
      !excludedSet.has(item.id) &&
      (options.cookingStyle === 'all' || item.cookingStyles.includes(options.cookingStyle)),
  );

  if (slotType === 'lunch') {
    const dryLunchItems = matching.filter((item) => item.isDryForLunch);
    if (dryLunchItems.length > 0) {
      return dryLunchItems;
    }
  }
  return matching;
}

/**
 * Sinh thực đơn 7 ngày tự động từ kho món ăn:
 * - Lọc theo phong cách nấu & danh sách món ẩn
 * - Empty Pool Guard nếu thiếu món cho bất kỳ bữa nào
 * - Ưu tiên món gọn khô cho bữa trưa (logic ngầm)
 * - Chống trùng 3 ngày liên tiếp kèm cơ chế nới lỏng nếu kho < 3 món
 */
export function generateWeeklyPlan(options: GenerateWeeklyPlanOptions): WeeklyPlanResult {
  const database = options.foodDatabase ?? (defaultFoodDb as FoodItem[]);
  const rng = createRng(options.seed);

  const pools = {} as Record<MealSlotType, FoodItem[]>;
  for (const slotType of MEAL_SLOTS) {
    const slotPool = filterPoolForSlot(database, slotType, options);
    if (slotPool.length === 0) {
      return {
        status: ERROR_CODES.EMPTY_FOOD_POOL,
        missingMealType: slotType,
      };
    }
    pools[slotType] = slotPool;
  }

  const history: Record<MealSlotType, string[]> = {
    breakfast: [],
    lunch: [],
    snack: [],
    dinner: [],
  };

  const days: DayMealPlan[] = DAY_LABELS.map((dayLabel, dayIndex) => {
    const meals: PlannedMeal[] = MEAL_SLOTS.map((slotType) => {
      const slotPool = pools[slotType];
      const recentTwo = history[slotType].slice(-2);
      const nonRepeating = slotPool.filter((item) => !recentTwo.includes(item.id));
      const candidates = nonRepeating.length > 0 ? nonRepeating : slotPool;
      const picked = candidates[Math.floor(rng() * candidates.length)];

      history[slotType].push(picked.id);
      return buildPlannedMeal(picked, slotType, options.targetCalories);
    });

    return {
      dayIndex,
      dayLabel,
      batch: dayIndex < 3 ? 1 : 2,
      meals,
    };
  });

  return { status: 'OK', days };
}

/**
 * Đổi ngẫu nhiên 1 món ăn lẻ trong ngày (nút xúc xắc 1 chạm).
 */
export function rerollSingleMeal(
  dayPlan: DayMealPlan,
  mealIndex: number,
  options: GenerateWeeklyPlanOptions,
): DayMealPlan {
  const current = dayPlan.meals[mealIndex];
  if (!current) return dayPlan;

  const database = options.foodDatabase ?? (defaultFoodDb as FoodItem[]);
  const slotPool = filterPoolForSlot(database, current.slotType, options);
  if (slotPool.length === 0) return dayPlan;

  const alternatives = slotPool.filter((item) => item.id !== current.foodId);
  const candidates = alternatives.length > 0 ? alternatives : slotPool;
  const rng = createRng(options.seed);
  const picked = candidates[Math.floor(rng() * candidates.length)];

  const nextMeals = [...dayPlan.meals];
  nextMeals[mealIndex] = buildPlannedMeal(picked, current.slotType, options.targetCalories);
  return { ...dayPlan, meals: nextMeals };
}

/**
 * Hoán đổi hai buổi ăn trong cùng một ngày (bất biến, giữ nguyên slotType của vị trí).
 */
export function swapMealSlots(
  dayPlan: DayMealPlan,
  fromIndex: number,
  toIndex: number,
): DayMealPlan {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= dayPlan.meals.length ||
    toIndex >= dayPlan.meals.length
  ) {
    return dayPlan;
  }

  const nextMeals = [...dayPlan.meals];
  const fromMeal = nextMeals[fromIndex];
  const toMeal = nextMeals[toIndex];

  nextMeals[fromIndex] = { ...toMeal, slotType: fromMeal.slotType };
  nextMeals[toIndex] = { ...fromMeal, slotType: toMeal.slotType };

  return {
    ...dayPlan,
    meals: nextMeals,
  };
}

/**
 * Gộp nguyên liệu từ thực đơn 7 ngày thành danh sách đi chợ theo chế độ và đơn giá tùy chỉnh.
 */
export function buildGroceryList(
  days: DayMealPlan[],
  options: BuildGroceryOptions,
): GroceryItem[] {
  const targetDays =
    options.mode === 'custom_days'
      ? days.filter((d) => (options.selectedDayIndices ?? []).includes(d.dayIndex))
      : days;

  const grouped = new Map<
    string,
    {
      ingredientId: string;
      name: string;
      batch: 1 | 2;
      totalAmount: number;
      unit: 'g' | 'ml' | 'piece';
      unitCategory: ScaledIngredient['unitCategory'];
      groceryCategory: ScaledIngredient['groceryCategory'];
      defaultPrice: number;
    }
  >();

  for (const day of targetDays) {
    const batch: 1 | 2 = options.mode === 'split_2' ? (day.dayIndex < 3 ? 1 : 2) : 1;
    for (const meal of day.meals) {
      for (const ing of meal.ingredients) {
        const key = `${ing.ingredientId}__${batch}`;
        const existing = grouped.get(key);
        if (existing) {
          existing.totalAmount += ing.scaledAmount;
        } else {
          grouped.set(key, {
            ingredientId: ing.ingredientId,
            name: ing.name,
            batch,
            totalAmount: ing.scaledAmount,
            unit: ing.unit,
            unitCategory: ing.unitCategory,
            groceryCategory: ing.groceryCategory,
            defaultPrice: ing.pricePerUnitVnd,
          });
        }
      }
    }
  }

  return Array.from(grouped.values()).map((entry) => {
    const unitPriceVnd = options.customPrices?.[entry.ingredientId] ?? entry.defaultPrice;
    const friendlyDisplay =
      entry.unit === 'ml' && entry.unitCategory === 'other'
        ? `${entry.totalAmount}ml`
        : formatFriendlyUnit(entry.totalAmount, entry.unitCategory);

    return {
      ingredientId: entry.ingredientId,
      name: entry.name,
      batch: entry.batch,
      totalAmount: entry.totalAmount,
      unit: entry.unit,
      friendlyDisplay,
      groceryCategory: entry.groceryCategory,
      unitPriceVnd,
      estimatedCostVnd: Math.round(entry.totalAmount * unitPriceVnd),
      checked: false,
    };
  });
}
