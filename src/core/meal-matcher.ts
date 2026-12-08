import {
  ERROR_CODES,
  MEAL_STRUCTURE_CONSTANTS,
  SELECTIVE_SCALING_CONSTANTS,
  UNIT_CONSTANTS,
} from '../config/constants';
import defaultFoodDb from '../data/food-database.json';
import type {
  BuildGroceryOptions,
  CookingStyleFilter,
  DayMealPlan,
  FoodIngredient,
  FoodItem,
  GenerateWeeklyPlanOptions,
  GroceryItem,
  MealSlotGroup,
  MealSlotType,
  MealStructure,
  PlannedMeal,
  ScaledIngredient,
  WeeklyPlanResult,
} from '../types/domain';
import { formatFriendlyUnit, formatIngredientAmount, roundMacroToTenth } from './unit-converter';

const DAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'] as const;
const SCALABLE_ID_SET = new Set<string>(SELECTIVE_SCALING_CONSTANTS.SCALABLE_INGREDIENT_IDS);

function normalizeVietnameseToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

export function isScalableIngredient(ing: FoodIngredient): boolean {
  if (typeof ing.scalable === 'boolean') {
    return ing.scalable;
  }
  if (typeof ing.calories !== 'number' || ing.calories <= 0) {
    return false;
  }
  if (
    ing.groceryCategory === 'sauces_spices' ||
    ing.unitCategory === 'fat_oil' ||
    ing.unitCategory === 'veggie'
  ) {
    return false;
  }
  if (
    (ing.unitCategory === 'protein_meat' || ing.unitCategory === 'carb_rice') &&
    ing.unit === 'g'
  ) {
    return true;
  }
  if (ing.unitCategory === 'egg' && ing.unit === 'piece') {
    return true;
  }
  if (SCALABLE_ID_SET.has(ing.ingredientId)) {
    return true;
  }
  if (ing.unit === 'g' && ing.groceryCategory === 'carbs_snacks') {
    const normalized = normalizeVietnameseToken(ing.name);
    if (SELECTIVE_SCALING_CONSTANTS.FIXED_NAME_KEYWORDS.some((kw) => normalized.includes(kw))) {
      return false;
    }
    return SELECTIVE_SCALING_CONSTANTS.SCALABLE_NAME_KEYWORDS.some((kw) =>
      normalized.includes(kw),
    );
  }
  return false;
}

function getMinScalableAmount(ing: FoodIngredient): number {
  if (ing.unit === 'piece') {
    return SELECTIVE_SCALING_CONSTANTS.MIN_EGG_PIECES;
  }
  if (ing.unitCategory === 'protein_meat' || ing.unitCategory === 'carb_rice') {
    return Math.min(ing.baseAmount, SELECTIVE_SCALING_CONSTANTS.MIN_MEAT_RICE_GRAMS);
  }
  return Math.min(ing.baseAmount, SELECTIVE_SCALING_CONSTANTS.MIN_FLEX_CARB_GRAMS);
}

function roundScalableAmount(raw: number, ing: FoodIngredient): number {
  const minVal = getMinScalableAmount(ing);
  if (ing.unit === 'piece') {
    return Math.max(minVal, Math.round(raw));
  }
  const step = SELECTIVE_SCALING_CONSTANTS.GRAM_STEP;
  return Math.max(minVal, Math.round(raw / step) * step);
}

function buildScaledIngredient(ing: FoodIngredient, scaledAmount: number): ScaledIngredient {
  const isUnscaled = scaledAmount === ing.baseAmount;
  const factor = ing.baseAmount > 0 ? scaledAmount / ing.baseAmount : 1;

  const calories =
    ing.calories !== undefined
      ? isUnscaled
        ? ing.calories
        : Math.round(ing.calories * factor)
      : undefined;
  const proteinGrams =
    ing.proteinGrams !== undefined
      ? isUnscaled
        ? ing.proteinGrams
        : roundMacroToTenth(ing.proteinGrams * factor)
      : undefined;
  const carbsGrams =
    ing.carbsGrams !== undefined
      ? isUnscaled
        ? ing.carbsGrams
        : roundMacroToTenth(ing.carbsGrams * factor)
      : undefined;
  const fatGrams =
    ing.fatGrams !== undefined
      ? isUnscaled
        ? ing.fatGrams
        : roundMacroToTenth(ing.fatGrams * factor)
      : undefined;

  let friendlyDisplay: string;
  if (isUnscaled && ing.portionNote) {
    friendlyDisplay = `${ing.portionNote} (${formatIngredientAmount(scaledAmount, ing.unit)})`;
  } else if (ing.unit === 'piece') {
    friendlyDisplay =
      ing.ingredientId === 'ing_quail_egg' || ing.name.toLowerCase().includes('cút')
        ? `${scaledAmount} quả trứng cút`
        : formatFriendlyUnit(scaledAmount, 'egg');
  } else if (ing.unit === 'ml' && ing.unitCategory === 'other') {
    friendlyDisplay = `${scaledAmount}ml`;
  } else {
    friendlyDisplay = formatFriendlyUnit(scaledAmount, ing.unitCategory);
  }

  const next: ScaledIngredient = {
    ...ing,
    scaledAmount,
    friendlyDisplay,
    ...(calories !== undefined ? { calories } : {}),
    ...(proteinGrams !== undefined ? { proteinGrams } : {}),
    ...(carbsGrams !== undefined ? { carbsGrams } : {}),
    ...(fatGrams !== undefined ? { fatGrams } : {}),
  };
  if (!isUnscaled) {
    delete next.portionNote;
  }
  return next;
}

function sumMealMacros(
  food: FoodItem,
  ingredients: ScaledIngredient[],
): { calories: number; proteinGrams: number; carbsGrams: number; fatGrams: number } {
  const hasIngredientMacros =
    ingredients.length > 0 && ingredients.every((ing) => typeof ing.calories === 'number');
  if (hasIngredientMacros) {
    return {
      calories: ingredients.reduce((sum, ing) => sum + (ing.calories ?? 0), 0),
      proteinGrams: roundMacroToTenth(
        ingredients.reduce((sum, ing) => sum + (ing.proteinGrams ?? 0), 0),
      ),
      carbsGrams: roundMacroToTenth(
        ingredients.reduce((sum, ing) => sum + (ing.carbsGrams ?? 0), 0),
      ),
      fatGrams: roundMacroToTenth(
        ingredients.reduce((sum, ing) => sum + (ing.fatGrams ?? 0), 0),
      ),
    };
  }
  return {
    calories: Math.round(food.baseCalories),
    proteinGrams: roundMacroToTenth(food.baseProtein),
    carbsGrams: roundMacroToTenth(food.baseCarbs),
    fatGrams: roundMacroToTenth(food.baseFat),
  };
}

function buildMealFromAmounts(
  food: FoodItem,
  slotType: MealSlotType,
  amounts: number[],
  eaten = false,
): PlannedMeal {
  const ingredients = food.ingredients.map((ing, idx) =>
    buildScaledIngredient(ing, amounts[idx] ?? ing.baseAmount),
  );
  const macros = sumMealMacros(food, ingredients);
  return {
    slotType,
    foodId: food.id,
    name: food.name,
    isDryForLunch: Boolean(food.isDryForLunch),
    ...macros,
    prepNote: food.prepNote,
    ...(food.imageUrl ? { imageUrl: food.imageUrl } : {}),
    ingredients,
    eaten,
  };
}

export function scaleFoodToSlotBudget(
  food: FoodItem,
  slotType: MealSlotType,
  targetMealCalories: number,
  eaten = false,
): PlannedMeal {
  const scalableFlags = food.ingredients.map((ing) => isScalableIngredient(ing));
  if (!scalableFlags.some(Boolean)) {
    return buildMealFromAmounts(
      food,
      slotType,
      food.ingredients.map((i) => i.baseAmount),
      eaten,
    );
  }

  let fixedCalories = 0;
  let baseScalableCalories = 0;
  food.ingredients.forEach((ing, idx) => {
    const cal = ing.calories ?? 0;
    if (scalableFlags[idx]) {
      baseScalableCalories += cal;
    } else {
      fixedCalories += cal;
    }
  });

  const desiredScalable = Math.max(0, targetMealCalories - fixedCalories);
  const ratio = baseScalableCalories > 0 ? desiredScalable / baseScalableCalories : 1;

  const amounts = food.ingredients.map((ing, idx) =>
    scalableFlags[idx] ? roundScalableAmount(ing.baseAmount * ratio, ing) : ing.baseAmount,
  );

  // Tinh chỉnh bước 10g trên nguyên liệu tinh bột/thịt có calo gốc lớn nhất để khớp mục tiêu sát nhất
  const gramCandidateIndices = food.ingredients
    .map((ing, idx) => ({ ing, idx }))
    .filter(({ ing, idx }) => scalableFlags[idx] && ing.unit === 'g')
    .sort((a, b) => (b.ing.calories ?? 0) - (a.ing.calories ?? 0))
    .map((x) => x.idx);

  if (gramCandidateIndices.length > 0) {
    const primaryIdx = gramCandidateIndices[0];
    const primaryIng = food.ingredients[primaryIdx];
    const minVal = getMinScalableAmount(primaryIng);
    let currentMeal = buildMealFromAmounts(food, slotType, amounts, eaten);
    for (let iter = 0; iter < 15; iter += 1) {
      const diff = targetMealCalories - currentMeal.calories;
      if (Math.abs(diff) <= 5) break;
      const step = diff > 0 ? SELECTIVE_SCALING_CONSTANTS.GRAM_STEP : -SELECTIVE_SCALING_CONSTANTS.GRAM_STEP;
      const candidateAmount = amounts[primaryIdx] + step;
      if (candidateAmount < minVal) break;
      const nextAmounts = [...amounts];
      nextAmounts[primaryIdx] = candidateAmount;
      const nextMeal = buildMealFromAmounts(food, slotType, nextAmounts, eaten);
      if (Math.abs(targetMealCalories - nextMeal.calories) < Math.abs(diff)) {
        amounts[primaryIdx] = candidateAmount;
        currentMeal = nextMeal;
      } else {
        break;
      }
    }
    return currentMeal;
  }

  return buildMealFromAmounts(food, slotType, amounts, eaten);
}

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

function filterUnifiedPool(
  database: readonly FoodItem[],
  excludedFoodIds: readonly string[],
): FoodItem[] {
  const excludedSet = new Set(excludedFoodIds);
  return database.filter((item) => !excludedSet.has(item.id));
}

function pickAntiRepeatFood(
  pool: readonly FoodItem[],
  sameDayIds: ReadonlySet<string>,
  prev1DayIds: ReadonlySet<string>,
  prev2DayIds: ReadonlySet<string>,
  rng: () => number,
): FoodItem {
  const tier1 = pool.filter(
    (item) => !sameDayIds.has(item.id) && !prev1DayIds.has(item.id) && !prev2DayIds.has(item.id),
  );
  if (tier1.length > 0) {
    return tier1[Math.floor(rng() * tier1.length)];
  }
  const tier2 = pool.filter((item) => !sameDayIds.has(item.id) && !prev1DayIds.has(item.id));
  if (tier2.length > 0) {
    return tier2[Math.floor(rng() * tier2.length)];
  }
  const tier3 = pool.filter((item) => !sameDayIds.has(item.id));
  if (tier3.length > 0) {
    return tier3[Math.floor(rng() * tier3.length)];
  }
  return pool[Math.floor(rng() * pool.length)];
}

function getSlotsForStructure(structure: MealStructure = MEAL_STRUCTURE_CONSTANTS.DEFAULT_STRUCTURE): readonly MealSlotType[] {
  return MEAL_STRUCTURE_CONSTANTS.SLOTS_BY_STRUCTURE[structure];
}

function getSlotRatio(structure: MealStructure, slotType: MealSlotType): number {
  return MEAL_STRUCTURE_CONSTANTS.BUDGET_RATIOS_BY_STRUCTURE[structure][slotType] ?? 0;
}

export function normalizeDayMealSlots(
  dayPlan: DayMealPlan,
  mealStructure: MealStructure = MEAL_STRUCTURE_CONSTANTS.DEFAULT_STRUCTURE,
): DayMealPlan {
  const activeSlots = getSlotsForStructure(mealStructure);
  const nextMeals: PlannedMeal[] = [];

  for (const slotType of activeSlots) {
    const slotMeals = dayPlan.meals.filter((m) => m.slotType === slotType);
    const nonEmpty = slotMeals.filter((m) => !isEmptyMeal(m));
    if (nonEmpty.length > 0) {
      nextMeals.push(...nonEmpty);
    } else {
      const existingEmpty = slotMeals.find((m) => isEmptyMeal(m));
      nextMeals.push(existingEmpty ?? createEmptyPlannedMeal(slotType));
    }
  }

  const unchanged =
    nextMeals.length === dayPlan.meals.length &&
    nextMeals.every((m, idx) => m === dayPlan.meals[idx]);
  return unchanged ? dayPlan : { ...dayPlan, meals: nextMeals };
}

export function groupDayMealsBySlot(
  dayPlan: DayMealPlan,
  options: {
    mealStructure?: MealStructure;
    targetCalories: number;
  },
): MealSlotGroup[] {
  const structure = options.mealStructure ?? MEAL_STRUCTURE_CONSTANTS.DEFAULT_STRUCTURE;
  const activeSlots = getSlotsForStructure(structure);

  return activeSlots.map((slotType) => {
    const indexedMeals = dayPlan.meals
      .map((meal, mealIndex) => ({ meal, mealIndex }))
      .filter(({ meal }) => meal.slotType === slotType);
    const nonEmpty = indexedMeals.filter(({ meal }) => !isEmptyMeal(meal));
    const isEmpty = nonEmpty.length === 0;
    const totalCalories = nonEmpty.reduce((s, { meal }) => s + meal.calories, 0);
    const totalProtein = roundMacroToTenth(
      nonEmpty.reduce((s, { meal }) => s + meal.proteinGrams, 0),
    );
    const totalCarbs = roundMacroToTenth(
      nonEmpty.reduce((s, { meal }) => s + meal.carbsGrams, 0),
    );
    const totalFat = roundMacroToTenth(
      nonEmpty.reduce((s, { meal }) => s + meal.fatGrams, 0),
    );

    return {
      slotType,
      meals: isEmpty ? indexedMeals.slice(0, 1) : nonEmpty,
      isEmpty,
      totalCalories,
      totalProtein,
      totalCarbs,
      totalFat,
      slotBudget: getSlotCalorieBudget(options.targetCalories, structure, slotType),
    };
  });
}

function resolveFoodForMeal(
  meal: PlannedMeal,
  database: FoodItem[],
): FoodItem | undefined {
  return database.find((f) => f.id === meal.foodId);
}

/**
 * Cân bằng lại calo các bữa chưa ăn trong 1 ngày theo Cấu trúc bữa ăn:
 * - Bữa trống (`isEmpty`) chừa riêng ngân sách, không dồn sang bữa khác.
 * - Bữa đã ăn (`eaten`) hoặc chỉnh tay (`isManualPortion`) giữ nguyên bản chụp.
 * - Phần chênh lệch từ món cố định hoặc bữa chỉnh tay được san sẻ sang các bữa tự động chưa ăn còn lại.
 */
export function rebalanceDayMeals(
  dayPlan: DayMealPlan,
  options: {
    targetCalories: number;
    mealStructure?: MealStructure;
    foodDatabase?: FoodItem[];
  },
): DayMealPlan {
  const structure = options.mealStructure ?? MEAL_STRUCTURE_CONSTANTS.DEFAULT_STRUCTURE;
  const database = options.foodDatabase ?? (defaultFoodDb as FoodItem[]);
  const ratios = MEAL_STRUCTURE_CONSTANTS.BUDGET_RATIOS_BY_STRUCTURE[structure];
  const normalizedDay = normalizeDayMealSlots(dayPlan, structure);

  let reservedEmptyBudget = 0;
  let lockedCalories = 0;
  const adjustableIndices: number[] = [];
  const countedEmptySlots = new Set<MealSlotType>();

  const nextMeals = normalizedDay.meals.map((meal, idx) => {
    if (isEmptyMeal(meal)) {
      if (!countedEmptySlots.has(meal.slotType)) {
        countedEmptySlots.add(meal.slotType);
        reservedEmptyBudget += Math.round(options.targetCalories * (ratios[meal.slotType] ?? 0));
      }
      return meal;
    }
    if (meal.eaten || meal.isManualPortion) {
      lockedCalories += meal.calories;
      return meal;
    }
    const food = resolveFoodForMeal(meal, database);
    if (!food || !food.ingredients.some((ing) => isScalableIngredient(ing))) {
      const baseMeal = food
        ? buildMealFromAmounts(
            food,
            meal.slotType,
            food.ingredients.map((i) => i.baseAmount),
            false,
          )
        : meal;
      lockedCalories += baseMeal.calories;
      return baseMeal;
    }
    adjustableIndices.push(idx);
    return meal;
  });

  if (adjustableIndices.length === 0) {
    return { ...normalizedDay, meals: nextMeals };
  }

  const presentTargetCalories = Math.max(0, options.targetCalories - reservedEmptyBudget);
  let remainingBudget = Math.max(0, presentTargetCalories - lockedCalories);

  const activeSlots = getSlotsForStructure(structure);
  const adjustableSlots = activeSlots
    .map((slotType) => {
      const slotAdjIndices = adjustableIndices.filter((idx) => nextMeals[idx].slotType === slotType);
      if (slotAdjIndices.length === 0) return null;
      const slotTarget = Math.round(options.targetCalories * getSlotRatio(structure, slotType));
      const slotLocked = nextMeals.reduce(
        (sum, m, idx) =>
          m.slotType === slotType && !isEmptyMeal(m) && !adjustableIndices.includes(idx)
            ? sum + m.calories
            : sum,
        0,
      );
      const slotNeed = Math.max(0, slotTarget - slotLocked);
      return {
        slotType,
        slotAdjIndices,
        slotNeed,
        slotRatio: getSlotRatio(structure, slotType),
      };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);

  const totalSlotNeed = adjustableSlots.reduce((s, slot) => s + slot.slotNeed, 0);
  let remainingSlotWeight =
    totalSlotNeed > 0
      ? totalSlotNeed
      : adjustableSlots.reduce((s, slot) => s + slot.slotRatio, 0);

  for (const slot of adjustableSlots) {
    const slotWeight = totalSlotNeed > 0 ? slot.slotNeed : slot.slotRatio;
    const slotAdjBudget =
      remainingSlotWeight > 0
        ? Math.round((remainingBudget * slotWeight) / remainingSlotWeight)
        : Math.round(remainingBudget / adjustableSlots.length);

    let slotRemBudget = Math.max(0, slotAdjBudget);
    let slotRemDishWeight = slot.slotAdjIndices.reduce((sum, idx) => {
      const food = resolveFoodForMeal(nextMeals[idx], database)!;
      return sum + Math.max(1, food.baseCalories);
    }, 0);

    for (const idx of slot.slotAdjIndices) {
      const meal = nextMeals[idx];
      const food = resolveFoodForMeal(meal, database)!;
      const dishWeight = Math.max(1, food.baseCalories);
      const mealBudget =
        slotRemDishWeight > 0
          ? Math.round((slotRemBudget * dishWeight) / slotRemDishWeight)
          : Math.round(slotRemBudget / slot.slotAdjIndices.length);

      const scaledMeal = scaleFoodToSlotBudget(food, meal.slotType, mealBudget, false);
      nextMeals[idx] = scaledMeal;
      slotRemBudget = Math.max(0, slotRemBudget - scaledMeal.calories);
      slotRemDishWeight = Math.max(0, slotRemDishWeight - dishWeight);
      remainingBudget = Math.max(0, remainingBudget - scaledMeal.calories);
    }

    remainingSlotWeight = Math.max(0, remainingSlotWeight - slotWeight);
  }

  // Tinh chỉnh bước 10g cấp ngày để tổng các bữa có món khớp sát 100% presentTargetCalories
  const getPresentCalories = (meals: PlannedMeal[]) =>
    meals.reduce((sum, m) => (m.isEmpty || m.foodId === '' ? sum : sum + m.calories), 0);

  for (let pass = 0; pass < 12; pass += 1) {
    const currentTotal = getPresentCalories(nextMeals);
    const diff = presentTargetCalories - currentTotal;
    if (Math.abs(diff) <= 5) break;

    let improved = false;
    for (let i = adjustableIndices.length - 1; i >= 0; i -= 1) {
      const idx = adjustableIndices[i];
      const meal = nextMeals[idx];
      const food = resolveFoodForMeal(meal, database);
      if (!food) continue;

      const gramIdx = food.ingredients
        .map((ing, ingIdx) => ({ ing, ingIdx }))
        .filter(({ ing }) => isScalableIngredient(ing) && ing.unit === 'g')
        .sort((a, b) => (b.ing.calories ?? 0) - (a.ing.calories ?? 0))[0]?.ingIdx;

      if (gramIdx === undefined) continue;
      const currentAmount = meal.ingredients[gramIdx]?.scaledAmount ?? food.ingredients[gramIdx].baseAmount;
      const minVal = getMinScalableAmount(food.ingredients[gramIdx]);
      const step = diff > 0 ? SELECTIVE_SCALING_CONSTANTS.GRAM_STEP : -SELECTIVE_SCALING_CONSTANTS.GRAM_STEP;
      const candidateAmount = currentAmount + step;
      if (candidateAmount < minVal) continue;

      const candidateAmounts = meal.ingredients.map((ing, ingIdx) =>
        ingIdx === gramIdx ? candidateAmount : ing.scaledAmount,
      );
      const candidateMeal = buildMealFromAmounts(food, meal.slotType, candidateAmounts, false);
      const nextTotal = currentTotal - meal.calories + candidateMeal.calories;
      if (Math.abs(presentTargetCalories - nextTotal) < Math.abs(diff)) {
        nextMeals[idx] = candidateMeal;
        improved = true;
        break;
      }
    }
    if (!improved) break;
  }

  return { ...normalizedDay, meals: nextMeals };
}

/**
 * Sinh thực đơn 7 ngày tự động từ kho món ăn:
 * - Lọc theo phong cách nấu & danh sách món ẩn
 * - Hỗ trợ Cấu trúc bữa ăn 2 / 3 / 4 bữa
 * - Empty Pool Guard nếu thiếu món cho bất kỳ bữa nào đang bật
 * - Ưu tiên món gọn khô cho bữa trưa (logic ngầm)
 * - Chống trùng 3 ngày liên tiếp kèm cơ chế nới lỏng nếu kho < 3 món
 * - Áp dụng Co giãn có chọn lọc & cân bằng calo từng ngày
 */
export function generateWeeklyPlan(options: GenerateWeeklyPlanOptions): WeeklyPlanResult {
  const database = options.foodDatabase ?? (defaultFoodDb as FoodItem[]);
  const structure = options.mealStructure ?? MEAL_STRUCTURE_CONSTANTS.DEFAULT_STRUCTURE;
  const activeSlots = getSlotsForStructure(structure);
  const rng = createRng(options.seed);

  const pool = filterUnifiedPool(database, options.excludedFoodIds);
  if (pool.length === 0) {
    return {
      status: ERROR_CODES.EMPTY_FOOD_POOL,
      missingMealType: activeSlots[0],
    };
  }

  const dayHistory: Set<string>[] = [];

  const days: DayMealPlan[] = DAY_LABELS.map((dayLabel, dayIndex) => {
    const sameDayIds = new Set<string>();
    const prev1DayIds = dayHistory[dayIndex - 1] ?? new Set<string>();
    const prev2DayIds = dayHistory[dayIndex - 2] ?? new Set<string>();

    const rawMeals: PlannedMeal[] = activeSlots.map((slotType) => {
      const picked = pickAntiRepeatFood(pool, sameDayIds, prev1DayIds, prev2DayIds, rng);
      sameDayIds.add(picked.id);
      return buildMealFromAmounts(
        picked,
        slotType,
        picked.ingredients.map((i) => i.baseAmount),
        false,
      );
    });

    dayHistory.push(sameDayIds);

    return rebalanceDayMeals(
      {
        dayIndex,
        dayLabel,
        batch: dayIndex < 3 ? 1 : 2,
        meals: rawMeals,
      },
      {
        targetCalories: options.targetCalories,
        mealStructure: structure,
        foodDatabase: database,
      },
    );
  });

  return { status: 'OK', days };
}

/**
 * Chuyển đổi Cấu trúc bữa ăn (2 / 3 / 4 bữa) mà vẫn bảo toàn các món đang có và dấu tích đã ăn:
 * - Giảm số bữa: chỉ gỡ khung bữa bị tắt, giữ nguyên món & dấu tích đã ăn của các bữa còn lại, co giãn lại các bữa chưa ăn.
 * - Tăng số bữa: giữ nguyên các bữa cũ & dấu tích đã ăn, chỉ bốc món cho khung bữa mới mở và co giãn lại các bữa chưa ăn.
 */
export function applyMealStructureToWeeklyPlan(
  days: DayMealPlan[],
  nextStructure: MealStructure,
  options: Omit<GenerateWeeklyPlanOptions, 'mealStructure'>,
): WeeklyPlanResult {
  const database = options.foodDatabase ?? (defaultFoodDb as FoodItem[]);
  const targetSlots = getSlotsForStructure(nextStructure);
  const rng = createRng(options.seed);

  const hasMissingSlot = targetSlots.some((slotType) =>
    days.some((d) => !d.meals.some((m) => m.slotType === slotType)),
  );
  const pool = filterUnifiedPool(database, options.excludedFoodIds);
  if (hasMissingSlot && pool.length === 0) {
    const missingSlot = targetSlots.find((slotType) =>
      days.some((d) => !d.meals.some((m) => m.slotType === slotType)),
    );
    return {
      status: ERROR_CODES.EMPTY_FOOD_POOL,
      missingMealType: missingSlot ?? targetSlots[0],
    };
  }

  const dayHistory: Set<string>[] = [];

  const nextDays = days.map((day, dayIndex) => {
    const sameDayIds = new Set<string>(
      day.meals.filter((m) => !isEmptyMeal(m)).map((m) => m.foodId),
    );
    const prev1DayIds = dayHistory[dayIndex - 1] ?? new Set<string>();
    const prev2DayIds = dayHistory[dayIndex - 2] ?? new Set<string>();

    const meals: PlannedMeal[] = targetSlots.flatMap((slotType) => {
      const existingList = day.meals.filter((m) => m.slotType === slotType);
      const nonEmpty = existingList.filter((m) => !isEmptyMeal(m));
      if (nonEmpty.length > 0) {
        return nonEmpty;
      }
      if (existingList.length > 0) {
        return [existingList[0]];
      }
      const picked = pickAntiRepeatFood(pool, sameDayIds, prev1DayIds, prev2DayIds, rng);
      sameDayIds.add(picked.id);
      return [
        buildMealFromAmounts(
          picked,
          slotType,
          picked.ingredients.map((i) => i.baseAmount),
          false,
        ),
      ];
    });

    dayHistory.push(sameDayIds);

    return rebalanceDayMeals(
      { ...day, meals },
      {
        targetCalories: options.targetCalories,
        mealStructure: nextStructure,
        foodDatabase: database,
      },
    );
  });

  return { status: 'OK', days: nextDays };
}

/**
 * Co giãn lại định lượng các bữa chưa ăn trong tuần khi targetCalories thay đổi,
 * bảo toàn 100% các món đang có và bản chụp các bữa đã tích ăn.
 */
export function rescaleWeeklyPlan(
  days: DayMealPlan[],
  options: {
    targetCalories: number;
    mealStructure?: MealStructure;
    foodDatabase?: FoodItem[];
  },
): DayMealPlan[] {
  return days.map((day) => rebalanceDayMeals(day, options));
}

/**
 * Đổi ngẫu nhiên 1 món ăn lẻ trong ngày (nút xúc xắc 1 chạm).
 */
export function rerollSingleMeal(
  dayPlan: DayMealPlan,
  mealIndex: number,
  options: GenerateWeeklyPlanOptions & { adjacentDayFoodIds?: readonly string[] },
): DayMealPlan {
  const current = dayPlan.meals[mealIndex];
  if (!current) return dayPlan;

  const database = options.foodDatabase ?? (defaultFoodDb as FoodItem[]);
  const pool = filterUnifiedPool(database, options.excludedFoodIds);
  if (pool.length === 0) return dayPlan;

  const otherDayIds = new Set(
    dayPlan.meals
      .filter((m, idx) => idx !== mealIndex && !isEmptyMeal(m))
      .map((m) => m.foodId),
  );
  const adjacentSet = new Set(options.adjacentDayFoodIds ?? []);
  const tier1 = pool.filter(
    (item) => item.id !== current.foodId && !otherDayIds.has(item.id) && !adjacentSet.has(item.id),
  );
  const tier2 = pool.filter((item) => item.id !== current.foodId && !otherDayIds.has(item.id));
  const tier3 = pool.filter((item) => item.id !== current.foodId);
  const candidates =
    tier1.length > 0 ? tier1 : tier2.length > 0 ? tier2 : tier3.length > 0 ? tier3 : pool;
  const rng = createRng(options.seed);
  const picked = candidates[Math.floor(rng() * candidates.length)];

  const nextMeals = [...dayPlan.meals];
  nextMeals[mealIndex] = buildMealFromAmounts(
    picked,
    current.slotType,
    picked.ingredients.map((i) => i.baseAmount),
    false,
  );
  return rebalanceDayMeals(
    { ...dayPlan, meals: nextMeals },
    {
      targetCalories: options.targetCalories,
      mealStructure: options.mealStructure,
      foodDatabase: database,
    },
  );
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

export function isEmptyMeal(meal: PlannedMeal): boolean {
  return Boolean(meal.isEmpty || meal.foodId === '');
}

export function getSlotCalorieBudget(
  targetCalories: number,
  mealStructure: MealStructure | undefined,
  slotType: MealSlotType,
): number {
  const structure = mealStructure ?? MEAL_STRUCTURE_CONSTANTS.DEFAULT_STRUCTURE;
  return Math.round(targetCalories * getSlotRatio(structure, slotType));
}

export function createEmptyPlannedMeal(slotType: MealSlotType): PlannedMeal {
  return {
    slotType,
    foodId: '',
    name: MEAL_STRUCTURE_CONSTANTS.EMPTY_MEAL_SLOT_NAME,
    isDryForLunch: false,
    calories: 0,
    proteinGrams: 0,
    carbsGrams: 0,
    fatGrams: 0,
    prepNote: '',
    ingredients: [],
    eaten: false,
    isEmpty: true,
    isManualPortion: false,
  };
}

export function filterFoodPoolForPicker(
  database: readonly FoodItem[],
  filters: {
    query?: string;
    excludedFoodIds?: readonly string[];
  },
): FoodItem[] {
  const excludedSet = new Set(filters.excludedFoodIds ?? []);
  const q = normalizeVietnameseToken(filters.query ?? '');
  return database.filter((item) => {
    if (excludedSet.has(item.id)) return false;
    if (!q) return true;
    if (normalizeVietnameseToken(item.name).includes(q)) return true;
    return item.ingredients.some((ing) => normalizeVietnameseToken(ing.name).includes(q));
  });
}

export function assignFoodToMealSlot(
  dayPlan: DayMealPlan,
  mealIndex: number,
  foodId: string,
  options: {
    targetCalories: number;
    mealStructure?: MealStructure;
    foodDatabase?: FoodItem[];
  },
): DayMealPlan {
  const current = dayPlan.meals[mealIndex];
  if (!current) return dayPlan;
  const database = options.foodDatabase ?? (defaultFoodDb as FoodItem[]);
  const food = database.find((f) => f.id === foodId);
  if (!food) return dayPlan;

  const nextMeals = [...dayPlan.meals];
  nextMeals[mealIndex] = {
    ...buildMealFromAmounts(
      food,
      current.slotType,
      food.ingredients.map((i) => i.baseAmount),
      false,
    ),
    isEmpty: false,
    isManualPortion: false,
  };
  return rebalanceDayMeals({ ...dayPlan, meals: nextMeals }, options);
}

export function addFoodToMealSlot(
  dayPlan: DayMealPlan,
  slotType: MealSlotType,
  foodId: string,
  options: {
    targetCalories: number;
    mealStructure?: MealStructure;
    foodDatabase?: FoodItem[];
  },
): DayMealPlan {
  const database = options.foodDatabase ?? (defaultFoodDb as FoodItem[]);
  const food = database.find((f) => f.id === foodId);
  if (!food) return dayPlan;

  const newMeal: PlannedMeal = {
    ...buildMealFromAmounts(
      food,
      slotType,
      food.ingredients.map((i) => i.baseAmount),
      false,
    ),
    isEmpty: false,
    isManualPortion: false,
  };

  const withoutEmptyInSlot = dayPlan.meals.filter(
    (m) => !(m.slotType === slotType && isEmptyMeal(m)),
  );
  const lastSlotIdx = withoutEmptyInSlot.reduce(
    (last, m, idx) => (m.slotType === slotType ? idx : last),
    -1,
  );
  const nextMeals = [...withoutEmptyInSlot];
  if (lastSlotIdx >= 0) {
    nextMeals.splice(lastSlotIdx + 1, 0, newMeal);
  } else {
    nextMeals.push(newMeal);
  }

  return rebalanceDayMeals({ ...dayPlan, meals: nextMeals }, options);
}

export function removeDishFromMealSlot(
  dayPlan: DayMealPlan,
  mealIndex: number,
  options: {
    targetCalories: number;
    mealStructure?: MealStructure;
    foodDatabase?: FoodItem[];
  },
): DayMealPlan {
  const current = dayPlan.meals[mealIndex];
  if (!current) return dayPlan;

  const nextMeals = dayPlan.meals.filter((_, idx) => idx !== mealIndex);
  const normalized = normalizeDayMealSlots(
    { ...dayPlan, meals: nextMeals },
    options.mealStructure,
  );
  return rebalanceDayMeals(normalized, options);
}

export function clearEntireMealSlot(
  dayPlan: DayMealPlan,
  slotType: MealSlotType,
  options: {
    targetCalories: number;
    mealStructure?: MealStructure;
    foodDatabase?: FoodItem[];
  },
): DayMealPlan {
  const withoutSlot = dayPlan.meals.filter((m) => m.slotType !== slotType);
  const normalized = normalizeDayMealSlots(
    { ...dayPlan, meals: [...withoutSlot, createEmptyPlannedMeal(slotType)] },
    options.mealStructure,
  );
  return rebalanceDayMeals(normalized, options);
}

export function clearPlannedMealSlot(
  dayPlan: DayMealPlan,
  mealIndex: number,
  options: {
    targetCalories: number;
    mealStructure?: MealStructure;
    foodDatabase?: FoodItem[];
  },
): DayMealPlan {
  const current = dayPlan.meals[mealIndex];
  if (!current) return dayPlan;
  return clearEntireMealSlot(dayPlan, current.slotType, options);
}

export function updateMealIngredientAmount(
  dayPlan: DayMealPlan,
  mealIndex: number,
  ingredientIndex: number,
  nextAmount: number,
  options: {
    targetCalories: number;
    mealStructure?: MealStructure;
    foodDatabase?: FoodItem[];
  },
): DayMealPlan {
  const current = dayPlan.meals[mealIndex];
  const currentIng = current?.ingredients[ingredientIndex];
  if (!current || !currentIng || isEmptyMeal(current) || !Number.isFinite(nextAmount)) {
    return dayPlan;
  }

  const clampedAmount =
    currentIng.unit === 'piece'
      ? Math.max(1, Math.round(nextAmount))
      : Math.max(MEAL_STRUCTURE_CONSTANTS.MIN_MANUAL_INGREDIENT_GRAMS, Math.round(nextAmount));

  const database = options.foodDatabase ?? (defaultFoodDb as FoodItem[]);
  const food = resolveFoodForMeal(current, database);

  let updatedMeal: PlannedMeal;
  if (food && food.ingredients[ingredientIndex]?.ingredientId === currentIng.ingredientId) {
    const amounts = food.ingredients.map((ing, idx) =>
      idx === ingredientIndex ? clampedAmount : current.ingredients[idx]?.scaledAmount ?? ing.baseAmount,
    );
    updatedMeal = {
      ...buildMealFromAmounts(food, current.slotType, amounts, current.eaten),
      isManualPortion: true,
    };
  } else {
    const factor = currentIng.scaledAmount > 0 ? clampedAmount / currentIng.scaledAmount : 1;
    const nextIngredients = current.ingredients.map((ing, idx) => {
      if (idx !== ingredientIndex) return ing;
      return {
        ...ing,
        scaledAmount: clampedAmount,
        friendlyDisplay: formatFriendlyUnit(clampedAmount, ing.unitCategory),
        ...(ing.calories !== undefined ? { calories: Math.round(ing.calories * factor) } : {}),
        ...(ing.proteinGrams !== undefined ? { proteinGrams: roundMacroToTenth(ing.proteinGrams * factor) } : {}),
        ...(ing.carbsGrams !== undefined ? { carbsGrams: roundMacroToTenth(ing.carbsGrams * factor) } : {}),
        ...(ing.fatGrams !== undefined ? { fatGrams: roundMacroToTenth(ing.fatGrams * factor) } : {}),
      };
    });
    updatedMeal = {
      ...current,
      ingredients: nextIngredients,
      calories: nextIngredients.reduce((s, i) => s + (i.calories ?? 0), 0),
      proteinGrams: roundMacroToTenth(nextIngredients.reduce((s, i) => s + (i.proteinGrams ?? 0), 0)),
      carbsGrams: roundMacroToTenth(nextIngredients.reduce((s, i) => s + (i.carbsGrams ?? 0), 0)),
      fatGrams: roundMacroToTenth(nextIngredients.reduce((s, i) => s + (i.fatGrams ?? 0), 0)),
      isManualPortion: true,
    };
  }

  const nextMeals = [...dayPlan.meals];
  nextMeals[mealIndex] = updatedMeal;
  return rebalanceDayMeals({ ...dayPlan, meals: nextMeals }, options);
}

export function resetMealPortionToAuto(
  dayPlan: DayMealPlan,
  mealIndex: number,
  options: {
    targetCalories: number;
    mealStructure?: MealStructure;
    foodDatabase?: FoodItem[];
  },
): DayMealPlan {
  const current = dayPlan.meals[mealIndex];
  if (!current || isEmptyMeal(current)) return dayPlan;
  const nextMeals = [...dayPlan.meals];
  nextMeals[mealIndex] = { ...current, isManualPortion: false };
  return rebalanceDayMeals({ ...dayPlan, meals: nextMeals }, options);
}

export function swapMealsAcrossWeek(
  days: DayMealPlan[],
  source: { dayIndex: number; mealIndex?: number; slotType?: MealSlotType },
  target: { dayIndex: number; mealIndex?: number; slotType?: MealSlotType },
  options: {
    targetCalories: number;
    mealStructure?: MealStructure;
    foodDatabase?: FoodItem[];
  },
): DayMealPlan[] {
  const sourceDay = days[source.dayIndex];
  const targetDay = days[target.dayIndex];
  if (!sourceDay || !targetDay) return days;

  const sourceSlot =
    source.slotType ??
    (source.mealIndex !== undefined ? sourceDay.meals[source.mealIndex]?.slotType : undefined);
  const targetSlot =
    target.slotType ??
    (target.mealIndex !== undefined ? targetDay.meals[target.mealIndex]?.slotType : undefined);
  if (!sourceSlot || !targetSlot) return days;
  if (source.dayIndex === target.dayIndex && sourceSlot === targetSlot) {
    return days;
  }

  const prepareMovedMeals = (
    meals: PlannedMeal[],
    nextSlotType: MealSlotType,
  ): PlannedMeal[] => {
    const nonEmpty = meals.filter((m) => !isEmptyMeal(m));
    if (nonEmpty.length === 0) {
      return [createEmptyPlannedMeal(nextSlotType)];
    }
    return nonEmpty.map((meal) => ({
      ...meal,
      slotType: nextSlotType,
      isManualPortion: meal.eaten ? meal.isManualPortion : false,
    }));
  };

  const sourceMeals = sourceDay.meals.filter((m) => m.slotType === sourceSlot);
  const targetMeals = targetDay.meals.filter((m) => m.slotType === targetSlot);

  const nextAtSource = prepareMovedMeals(targetMeals, sourceSlot);
  const nextAtTarget = prepareMovedMeals(sourceMeals, targetSlot);

  return days.map((day, idx) => {
    if (idx !== source.dayIndex && idx !== target.dayIndex) return day;
    let nextMeals = day.meals;
    if (idx === source.dayIndex) {
      nextMeals = [...nextMeals.filter((m) => m.slotType !== sourceSlot), ...nextAtSource];
    }
    if (idx === target.dayIndex) {
      nextMeals = [...nextMeals.filter((m) => m.slotType !== targetSlot), ...nextAtTarget];
    }
    const normalized = normalizeDayMealSlots({ ...day, meals: nextMeals }, options.mealStructure);
    return rebalanceDayMeals(normalized, options);
  });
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
      if (isEmptyMeal(meal)) continue;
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
