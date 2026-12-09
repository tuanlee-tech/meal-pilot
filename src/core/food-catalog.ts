import type {
  CatalogFoodEntry,
  CatalogIngredient,
  CommunityFoodReference,
  DayMealPlan,
  DefaultFoodOverrides,
  FoodIngredient,
  FoodItem,
  FoodOrigin,
  MealSlotType,
  MealStructure,
  PlannedMeal,
  ScaledIngredient,
} from '../types/domain';
import {
  resolveCanonicalIngredientId,
  validateFoodOverrideInput,
  type CustomIngredientDraft,
} from './custom-food';
import {
  buildDefaultIngredientCatalog,
  projectFoodWithCatalog,
} from './ingredient-catalog';
import {
  createEmptyPlannedMeal,
  isEmptyMeal,
  isScalableIngredient,
  normalizeDayMealSlots,
  rebalanceDayMeals,
  scaleFoodToSlotBudget,
} from './meal-matcher';

export { validateFoodOverrideInput };

export type CatalogOriginFilter = 'all' | FoodOrigin;

export interface CatalogFilterOptions {
  query?: string;
  origin?: CatalogOriginFilter;
  includeDeleted?: boolean;
}

export interface SyncWeeklyPlanOptions {
  targetCalories: number;
  mealStructure?: MealStructure;
  foodDatabase: FoodItem[];
  previousFoodId?: string;
}

export function normalizeVietnameseSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Suy luận mặc định trạng thái `scalable` cho một nguyên liệu (hoặc bản nháp nguyên liệu)
 * thông qua `isScalableIngredient` từ `src/core/meal-matcher.ts`.
 */
export function inferIngredientScalable(
  ing: Pick<CustomIngredientDraft, 'name' | 'unit' | 'unitCategory' | 'groceryCategory'> &
    Partial<Pick<CustomIngredientDraft, 'ingredientId' | 'calories' | 'scalable'>>,
): boolean {
  if (typeof ing.scalable === 'boolean') {
    return ing.scalable;
  }
  const trimmedName = ing.name.trim();
  const explicitId = typeof ing.ingredientId === 'string' ? ing.ingredientId.trim() : '';
  const probe: FoodIngredient = {
    ingredientId: explicitId || resolveCanonicalIngredientId(trimmedName || 'item', ing.unit),
    name: trimmedName,
    baseAmount: 100,
    unit: ing.unit,
    unitCategory: ing.unitCategory,
    groceryCategory: ing.groceryCategory,
    pricePerUnitVnd: 0,
    calories: typeof ing.calories === 'number' ? ing.calories : 100,
  };
  return isScalableIngredient(probe);
}

function resolveDefaultFoodItem(
  baseFood: FoodItem,
  defaultFoodOverrides: DefaultFoodOverrides,
): { item: FoodItem; isOverridden: boolean } {
  const hasOverride =
    Object.prototype.hasOwnProperty.call(defaultFoodOverrides, baseFood.id) &&
    Boolean(defaultFoodOverrides[baseFood.id]);
  if (!hasOverride) {
    return { item: baseFood, isOverridden: false };
  }
  const override = defaultFoodOverrides[baseFood.id];
  return {
    item: {
      ...(baseFood.imageUrl ? { imageUrl: baseFood.imageUrl } : {}),
      ...override,
      id: baseFood.id,
    },
    isOverridden: true,
  };
}

/**
 * Hợp nhất Kho món hiệu lực đưa vào bộ sinh thực đơn / Đổi món / Chọn món:
 * - Gồm `customFoods` + các món mặc định (đã áp bản ghi đè cục bộ và loại bỏ món đã xóa cục bộ),
 *   kèm `addedCommunityFoods` (giữ nguyên dinh dưỡng phiên bản đã ghim).
 */
export function resolveEffectiveFoodPool(
  defaultFoods: readonly FoodItem[],
  customFoods: readonly FoodItem[],
  defaultFoodOverrides: DefaultFoodOverrides = {},
  deletedDefaultFoodIds: readonly string[] = [],
  ingredientCatalog?: readonly CatalogIngredient[],
  addedCommunityFoods: readonly FoodItem[] = [],
): FoodItem[] {
  const deletedSet = new Set(deletedDefaultFoodIds);
  const effectiveDefaults: FoodItem[] = [];

  for (const baseFood of defaultFoods) {
    if (deletedSet.has(baseFood.id)) continue;
    const { item } = resolveDefaultFoodItem(baseFood, defaultFoodOverrides);
    effectiveDefaults.push(item);
  }

  const rawPersonalPool =
    customFoods.length > 0 ? [...customFoods, ...effectiveDefaults] : effectiveDefaults;
  const projectedPersonalPool =
    !ingredientCatalog || ingredientCatalog.length === 0
      ? rawPersonalPool
      : (() => {
          const defaultCatalogById = new Map(
            buildDefaultIngredientCatalog(defaultFoods).map((i) => [i.id, i]),
          );
          return rawPersonalPool.map((item) =>
            projectFoodWithCatalog(item, ingredientCatalog, { defaultCatalogById }),
          );
        })();

  if (addedCommunityFoods.length === 0) {
    return projectedPersonalPool;
  }
  return [...projectedPersonalPool, ...addedCommunityFoods];
}

/**
 * Xây dựng danh sách Kho món hợp nhất (Món của tôi + Món cộng đồng đã thêm + toàn bộ 24 món mặc định)
 * kèm siêu dữ liệu `origin`, `isOverridden`, `isDeleted`, `communityRef`.
 */
export function buildCatalogEntries(
  defaultFoods: readonly FoodItem[],
  customFoods: readonly FoodItem[],
  defaultFoodOverrides: DefaultFoodOverrides = {},
  deletedDefaultFoodIds: readonly string[] = [],
  ingredientCatalog?: readonly CatalogIngredient[],
  addedCommunityFoods: readonly { item: FoodItem; ref: CommunityFoodReference }[] = [],
): CatalogFoodEntry[] {
  const deletedSet = new Set(deletedDefaultFoodIds);
  const defaultCatalogById =
    ingredientCatalog && ingredientCatalog.length > 0
      ? new Map(buildDefaultIngredientCatalog(defaultFoods).map((i) => [i.id, i]))
      : undefined;

  const projectItem = (item: FoodItem): FoodItem =>
    ingredientCatalog && ingredientCatalog.length > 0
      ? projectFoodWithCatalog(item, ingredientCatalog, { defaultCatalogById })
      : item;

  const customEntries: CatalogFoodEntry[] = customFoods.map((item) => ({
    item: projectItem(item),
    origin: 'custom',
    isOverridden: false,
    isDeleted: false,
  }));

  const communityEntries: CatalogFoodEntry[] = addedCommunityFoods.map(({ item, ref }) => ({
    item,
    origin: 'community',
    isOverridden: false,
    isDeleted: false,
    communityRef: ref,
  }));

  const defaultEntries: CatalogFoodEntry[] = defaultFoods.map((baseFood) => {
    const { item, isOverridden } = resolveDefaultFoodItem(baseFood, defaultFoodOverrides);
    return {
      item: projectItem(item),
      origin: 'default',
      isOverridden,
      isDeleted: deletedSet.has(baseFood.id),
    };
  });

  return [...customEntries, ...communityEntries, ...defaultEntries];
}

/**
 * Tìm kiếm tiếng Việt không dấu (tên món & tên nguyên liệu) và lọc theo nguồn, bữa,
 * phong cách nấu, cùng tùy chọn hiển thị món mặc định đã xóa để khôi phục.
 */
export function filterCatalogEntries(
  entries: readonly CatalogFoodEntry[],
  filters: CatalogFilterOptions = {},
): CatalogFoodEntry[] {
  const normalizedQuery = normalizeVietnameseSearchText(filters.query ?? '');
  const includeDeleted = Boolean(filters.includeDeleted);
  const originFilter = filters.origin ?? 'all';

  return entries.filter((entry) => {
    if (!includeDeleted && entry.isDeleted) {
      return false;
    }
    if (originFilter !== 'all' && entry.origin !== originFilter) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    if (normalizeVietnameseSearchText(entry.item.name).includes(normalizedQuery)) {
      return true;
    }
    return entry.item.ingredients.some((ing) =>
      normalizeVietnameseSearchText(ing.name).includes(normalizedQuery),
    );
  });
}

function buildFreshBasePlannedMeal(food: FoodItem, slotType: MealSlotType): PlannedMeal {
  const baseScaled = scaleFoodToSlotBudget(food, slotType, food.baseCalories, false);
  return {
    ...baseScaled,
    name: food.name,
    prepNote: food.prepNote,
    isDryForLunch: food.isDryForLunch,
    ...(food.imageUrl ? { imageUrl: food.imageUrl } : {}),
    eaten: false,
    isEmpty: false,
    isManualPortion: false,
  };
}

/**
 * Đồng bộ tức thì `imageUrl` của một món ăn sang MỌI `PlannedMeal` (cả chưa ăn lẫn đã ăn)
 * trong Thực đơn tuần mà không làm thay đổi calo, macro, nguyên liệu hay trạng thái `eaten`.
 */
export function syncFoodImageToWeeklyPlan(
  days: readonly DayMealPlan[],
  foodId: string,
  nextImageUrl: string | undefined,
): DayMealPlan[] {
  let changedAnyDay = false;
  const nextDays = days.map((day) => {
    let changedDay = false;
    const nextMeals = day.meals.map((meal) => {
      if (isEmptyMeal(meal) || meal.foodId !== foodId || meal.imageUrl === nextImageUrl) {
        return meal;
      }
      changedDay = true;
      if (nextImageUrl) {
        return { ...meal, imageUrl: nextImageUrl };
      }
      const rest = { ...meal };
      delete rest.imageUrl;
      return rest;
    });
    if (!changedDay) {
      return day;
    }
    changedAnyDay = true;
    return { ...day, meals: nextMeals };
  });
  return changedAnyDay ? nextDays : [...days];
}

function mapUneatenMealIngredients(
  days: readonly DayMealPlan[],
  ingredientId: string,
  transform: (ing: ScaledIngredient) => ScaledIngredient,
): DayMealPlan[] {
  let changedAnyDay = false;
  const nextDays = days.map((day) => {
    let changedDay = false;
    const nextMeals = day.meals.map((meal) => {
      if (isEmptyMeal(meal) || meal.eaten) {
        return meal;
      }
      let changedMeal = false;
      const nextIngredients = meal.ingredients.map((ing) => {
        if (ing.ingredientId !== ingredientId) {
          return ing;
        }
        const updated = transform(ing);
        if (updated === ing) {
          return ing;
        }
        changedMeal = true;
        return updated;
      });
      if (!changedMeal) {
        return meal;
      }
      changedDay = true;
      return { ...meal, ingredients: nextIngredients };
    });
    if (!changedDay) {
      return day;
    }
    changedAnyDay = true;
    return { ...day, meals: nextMeals };
  });
  return changedAnyDay ? nextDays : [...days];
}

export function syncIngredientImageToWeeklyPlan(
  days: readonly DayMealPlan[],
  ingredientId: string,
  nextImageUrl: string | undefined,
): DayMealPlan[] {
  return mapUneatenMealIngredients(days, ingredientId, (ing) => {
    if (ing.imageUrl === nextImageUrl) {
      return ing;
    }
    if (nextImageUrl) {
      return { ...ing, imageUrl: nextImageUrl };
    }
    const rest = { ...ing };
    delete rest.imageUrl;
    return rest;
  });
}

export function syncIngredientPriceToWeeklyPlan(
  days: readonly DayMealPlan[],
  ingredientId: string,
  nextPriceVnd: number,
): DayMealPlan[] {
  return mapUneatenMealIngredients(days, ingredientId, (ing) =>
    ing.pricePerUnitVnd === nextPriceVnd ? ing : { ...ing, pricePerUnitVnd: nextPriceVnd },
  );
}

export function syncIngredientUpdateToWeeklyPlan(params: {
  days: readonly DayMealPlan[];
  ingredientId: string;
  updatedFoods: readonly FoodItem[];
  targetCalories: number;
  mealStructure?: MealStructure;
  foodDatabase: FoodItem[];
}): DayMealPlan[] {
  const affectedFoodIds = new Set(params.updatedFoods.map((f) => f.id));
  if (affectedFoodIds.size === 0) {
    return [...params.days];
  }

  let nextDays = [...params.days];
  for (const food of params.updatedFoods) {
    nextDays = syncFoodUpdateToWeeklyPlan(nextDays, food, {
      targetCalories: params.targetCalories,
      mealStructure: params.mealStructure,
      foodDatabase: params.foodDatabase,
    });
  }
  return nextDays;
}

function canonicalJson(val: unknown): string {
  if (val === null || typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return `[${val.map(canonicalJson).join(',')}]`;
  const entries = Object.entries(val as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}

/**
 * Kiểm tra bản ghi đè có giống hệt món mặc định gốc hay không (dùng để dọn `defaultFoodOverrides` khi khôi phục ảnh).
 */
export function isFoodEqualToDefault(candidate: FoodItem, baseFood: FoodItem): boolean {
  return canonicalJson(candidate) === canonicalJson(baseFood);
}

/**
 * Đồng bộ ngược tức thì khi sửa hoặc khôi phục một món trong Kho món vào Thực đơn tuần:
 * - Cập nhật mọi `PlannedMeal` CHƯA ĂN (`!meal.eaten && !isEmptyMeal(meal) && meal.foodId === updatedFood.id`)
 *   với tên, prepNote, imageUrl, isDryForLunch, nguyên liệu mới và gọi `rebalanceDayMeals`.
 * - Bảo toàn 100% dinh dưỡng/nguyên liệu các bữa ĐÃ TÍCH ĂN (`meal.eaten === true`), chỉ đồng bộ `imageUrl` nếu khác.
 */
export function syncFoodUpdateToWeeklyPlan(
  days: readonly DayMealPlan[],
  updatedFood: FoodItem,
  options: SyncWeeklyPlanOptions,
): DayMealPlan[] {
  const matchFoodId = options.previousFoodId ?? updatedFood.id;
  const isForkTransition = Boolean(
    options.previousFoodId && options.previousFoodId !== updatedFood.id,
  );
  const effectiveDb = options.foodDatabase.some((f) => f.id === updatedFood.id)
    ? options.foodDatabase.map((f) => (f.id === updatedFood.id ? updatedFood : f))
    : [updatedFood, ...options.foodDatabase];

  return days.map((day) => {
    const hasMatchingUneaten = day.meals.some(
      (meal) => !meal.eaten && !isEmptyMeal(meal) && meal.foodId === matchFoodId,
    );
    const hasMatchingEatenImageDiff =
      !isForkTransition &&
      day.meals.some(
        (meal) =>
          meal.eaten &&
          !isEmptyMeal(meal) &&
          meal.foodId === matchFoodId &&
          meal.imageUrl !== updatedFood.imageUrl,
      );
    if (!hasMatchingUneaten && !hasMatchingEatenImageDiff) {
      return day;
    }

    const refreshedMeals = day.meals.map((meal) => {
      if (isEmptyMeal(meal) || meal.foodId !== matchFoodId) {
        return meal;
      }
      if (meal.eaten) {
        if (isForkTransition || meal.imageUrl === updatedFood.imageUrl) {
          return meal;
        }
        if (updatedFood.imageUrl) {
          return { ...meal, imageUrl: updatedFood.imageUrl };
        }
        const rest = { ...meal };
        delete rest.imageUrl;
        return rest;
      }
      const rebuilt = buildFreshBasePlannedMeal(updatedFood, meal.slotType);
      if (!updatedFood.imageUrl) {
        delete rebuilt.imageUrl;
      }
      return rebuilt;
    });

    if (!hasMatchingUneaten) {
      return { ...day, meals: refreshedMeals };
    }

    return rebalanceDayMeals(
      { ...day, meals: refreshedMeals },
      {
        targetCalories: options.targetCalories,
        mealStructure: options.mealStructure,
        foodDatabase: effectiveDb,
      },
    );
  });
}

/**
 * Đồng bộ ngược tức thì khi xóa một món khỏi Kho món:
 * - Gỡ món khỏi mọi bữa CHƯA ĂN về khung bữa trống (`createEmptyPlannedMeal(meal.slotType)`)
 *   và gọi `rebalanceDayMeals` (chừa riêng ngân sách bữa trống, không dồn calo sang bữa khác).
 * - Giữ nguyên bản chụp các bữa ĐÃ TÍCH ĂN (`meal.eaten === true`).
 */
export function syncFoodDeletionToWeeklyPlan(
  days: readonly DayMealPlan[],
  deletedFoodId: string,
  options: SyncWeeklyPlanOptions,
): DayMealPlan[] {
  const effectiveDb = options.foodDatabase.filter((f) => f.id !== deletedFoodId);

  return days.map((day) => {
    const hasMatchingUneaten = day.meals.some(
      (meal) => !meal.eaten && !isEmptyMeal(meal) && meal.foodId === deletedFoodId,
    );
    if (!hasMatchingUneaten) {
      return day;
    }

    const filteredMeals = day.meals.filter(
      (meal) => !(!meal.eaten && !isEmptyMeal(meal) && meal.foodId === deletedFoodId),
    );
    const normalizedDay = normalizeDayMealSlots(
      { ...day, meals: filteredMeals },
      options.mealStructure,
    );

    return rebalanceDayMeals(
      normalizedDay,
      {
        targetCalories: options.targetCalories,
        mealStructure: options.mealStructure,
        foodDatabase: effectiveDb,
      },
    );
  });
}

/**
 * Dọn `foodId` đã xóa khỏi danh sách ẩn `excludedFoodIds`.
 */
export function cleanExcludedFoodIds(
  excludedFoodIds: readonly string[],
  foodId: string,
): string[] {
  return excludedFoodIds.filter((id) => id !== foodId);
}

/**
 * Hoàn nguyên 1 món mặc định (xóa khỏi `defaultFoodOverrides` & `deletedDefaultFoodIds`)
 * và đồng bộ công thức gốc về các bữa chưa ăn trong tuần.
 */
export function restoreSingleDefaultFoodState(params: {
  foodId: string;
  defaultFoods: readonly FoodItem[];
  customFoods: readonly FoodItem[];
  defaultFoodOverrides: DefaultFoodOverrides;
  deletedDefaultFoodIds: readonly string[];
  ingredientCatalog?: readonly CatalogIngredient[];
  addedCommunityFoods?: readonly FoodItem[];
  days: readonly DayMealPlan[];
  targetCalories: number;
  mealStructure?: MealStructure;
}): {
  defaultFoodOverrides: DefaultFoodOverrides;
  deletedDefaultFoodIds: string[];
  days: DayMealPlan[];
  restoredFood: FoodItem | undefined;
} {
  const nextOverrides: DefaultFoodOverrides = { ...params.defaultFoodOverrides };
  delete nextOverrides[params.foodId];
  const nextDeleted = params.deletedDefaultFoodIds.filter((id) => id !== params.foodId);
  const baseFood = params.defaultFoods.find((f) => f.id === params.foodId);

  if (!baseFood) {
    return {
      defaultFoodOverrides: nextOverrides,
      deletedDefaultFoodIds: nextDeleted,
      days: [...params.days],
      restoredFood: undefined,
    };
  }

  const nextPool = resolveEffectiveFoodPool(
    params.defaultFoods,
    params.customFoods,
    nextOverrides,
    nextDeleted,
    params.ingredientCatalog,
    params.addedCommunityFoods,
  );
  const projectedFood = nextPool.find((f) => f.id === params.foodId) ?? baseFood;
  const nextDays = syncFoodUpdateToWeeklyPlan(params.days, projectedFood, {
    targetCalories: params.targetCalories,
    mealStructure: params.mealStructure,
    foodDatabase: nextPool,
  });

  return {
    defaultFoodOverrides: nextOverrides,
    deletedDefaultFoodIds: nextDeleted,
    days: nextDays,
    restoredFood: projectedFood,
  };
}

/**
 * Hoàn nguyên toàn bộ 24 món mặc định về gốc (giữ nguyên `customFoods`)
 * và đồng bộ lại các bữa chưa ăn đang dùng các món mặc định từng bị ghi đè.
 */
export function restoreAllDefaultFoodsState(params: {
  defaultFoods: readonly FoodItem[];
  customFoods: readonly FoodItem[];
  defaultFoodOverrides: DefaultFoodOverrides;
  deletedDefaultFoodIds: readonly string[];
  ingredientCatalog?: readonly CatalogIngredient[];
  addedCommunityFoods?: readonly FoodItem[];
  days: readonly DayMealPlan[];
  targetCalories: number;
  mealStructure?: MealStructure;
}): {
  defaultFoodOverrides: DefaultFoodOverrides;
  deletedDefaultFoodIds: string[];
  days: DayMealPlan[];
} {
  const overriddenIds = Object.keys(params.defaultFoodOverrides);
  const nextPool = resolveEffectiveFoodPool(
    params.defaultFoods,
    params.customFoods,
    {},
    [],
    params.ingredientCatalog,
    params.addedCommunityFoods,
  );

  let nextDays = [...params.days];
  for (const foodId of overriddenIds) {
    const projectedFood = nextPool.find((f) => f.id === foodId);
    if (projectedFood) {
      nextDays = syncFoodUpdateToWeeklyPlan(nextDays, projectedFood, {
        targetCalories: params.targetCalories,
        mealStructure: params.mealStructure,
        foodDatabase: nextPool,
      });
    }
  }

  return {
    defaultFoodOverrides: {},
    deletedDefaultFoodIds: [],
    days: nextDays,
  };
}
