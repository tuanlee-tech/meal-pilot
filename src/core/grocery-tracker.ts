import type {
  BuildTrackedGroceryOptions,
  DayMealPlan,
  GroceryCategory,
  GroceryMode,
  GroceryPurchaseStatus,
  GrocerySource,
  IngredientUnit,
  IngredientUnitCategory,
  PurchasedGroceryAmounts,
  TrackedGroceryItem,
} from '../types/domain';
import { formatFriendlyUnit, roundMacroToTenth } from './unit-converter';

const PURCHASE_EPSILON = 0.01;
const ALL_WEEK_DAYS = [0, 1, 2, 3, 4, 5, 6] as const;
const BATCH_1_DAYS = [0, 1, 2] as const;
const BATCH_2_DAYS = [3, 4, 5, 6] as const;

/**
 * Sinh khóa lưu trữ khối lượng đã mua ổn định theo nguyên liệu, chế độ đi chợ và đợt.
 */
export function getGroceryScopeKey(
  ingredientId: string,
  mode: GroceryMode,
  batch: 1 | 2,
): string {
  if (mode === 'weekly_1') {
    return `${ingredientId}__weekly_1`;
  }
  if (mode === 'split_2') {
    return `${ingredientId}__split_2__b${batch}`;
  }
  return `${ingredientId}__custom_days`;
}

function normalizeSelectedDays(selectedDayIndices?: readonly number[]): number[] {
  if (!selectedDayIndices || selectedDayIndices.length === 0) {
    return [];
  }
  const valid = selectedDayIndices.filter(
    (dayIdx) => Number.isInteger(dayIdx) && dayIdx >= 0 && dayIdx <= 6,
  );
  return Array.from(new Set(valid)).sort((a, b) => a - b);
}

function resolveScopeDayIndices(
  mode: GroceryMode,
  batch: 1 | 2,
  normalizedCustomDays: readonly number[],
): number[] {
  if (mode === 'weekly_1') {
    return [...ALL_WEEK_DAYS];
  }
  if (mode === 'split_2') {
    return batch === 1 ? [...BATCH_1_DAYS] : [...BATCH_2_DAYS];
  }
  return [...normalizedCustomDays];
}

function isLegacyIngredientCheckedForDay(
  checkedKeys: readonly string[],
  ingredientId: string,
  dayIndex: number,
): boolean {
  if (checkedKeys.length === 0) return false;
  if (checkedKeys.includes(`${ingredientId}@day${dayIndex}`)) return true;
  if (checkedKeys.includes(ingredientId)) return true;
  if (dayIndex < 3 && checkedKeys.includes(`${ingredientId}__1`)) return true;
  if (dayIndex >= 3 && checkedKeys.includes(`${ingredientId}__2`)) return true;
  return false;
}

function formatTrackedAmountDisplay(
  amount: number,
  unit: IngredientUnit,
  unitCategory: IngredientUnitCategory,
  ingredientId: string,
  name: string,
): string {
  const normalizedAmount = roundMacroToTenth(amount);
  if (normalizedAmount <= PURCHASE_EPSILON) {
    return '';
  }

  if (unit === 'piece') {
    const pieces = Math.max(1, Math.round(normalizedAmount));
    if (ingredientId === 'ing_quail_egg' || name.toLowerCase().includes('cút')) {
      return `${pieces} quả trứng cút`;
    }
    return `${pieces} quả`;
  }

  if (unit === 'ml') {
    if (unitCategory === 'fat_oil') {
      return formatFriendlyUnit(normalizedAmount, 'fat_oil');
    }
    if (normalizedAmount >= 1000) {
      const liters = (normalizedAmount / 1000).toFixed(2).replace(/\.?0+$/, '');
      return `${liters} lít (${normalizedAmount}ml)`;
    }
    return `${normalizedAmount}ml`;
  }

  if (
    normalizedAmount >= 1000 &&
    (unitCategory === 'veggie' || unitCategory === 'other')
  ) {
    const kg = (normalizedAmount / 1000).toFixed(2).replace(/\.?0+$/, '');
    return `${kg} kg (${normalizedAmount}g)`;
  }

  return formatFriendlyUnit(normalizedAmount, unitCategory);
}

interface GroupedTrackedEntry {
  scopeKey: string;
  ingredientId: string;
  name: string;
  batch: 1 | 2;
  totalAmount: number;
  unit: IngredientUnit;
  unitCategory: IngredientUnitCategory;
  groceryCategory: GroceryCategory;
  defaultPrice: number;
  sources: GrocerySource[];
}

/**
 * Gom danh sách Mục đi chợ kèm truy vết nguồn bữa ăn và đối chiếu khối lượng thực tế đã mua.
 */
export function buildTrackedGroceryList(
  days: DayMealPlan[],
  options: BuildTrackedGroceryOptions,
): TrackedGroceryItem[] {
  const normalizedCustomDays = normalizeSelectedDays(options.selectedDayIndices);
  const targetDays =
    options.mode === 'custom_days'
      ? days.filter((day) => normalizedCustomDays.includes(day.dayIndex))
      : days;

  const grouped = new Map<string, GroupedTrackedEntry>();

  for (const day of targetDays) {
    const batch: 1 | 2 = options.mode === 'split_2' ? (day.dayIndex < 3 ? 1 : 2) : 1;
    for (let mealIndex = 0; mealIndex < day.meals.length; mealIndex += 1) {
      const meal = day.meals[mealIndex];
      if (!meal || meal.isEmpty || meal.foodId === '') {
        continue;
      }

      for (const ing of meal.ingredients) {
        if (ing.scaledAmount <= 0) {
          continue;
        }
        const scopeKey = getGroceryScopeKey(ing.ingredientId, options.mode, batch);
        const source: GrocerySource = {
          dayIndex: day.dayIndex,
          dayLabel: day.dayLabel,
          slot: meal.slotType,
          mealIndex,
          foodId: meal.foodId,
          foodName: meal.name,
          amount: ing.scaledAmount,
          unit: ing.unit,
          friendlyDisplay: ing.friendlyDisplay,
        };

        const existing = grouped.get(scopeKey);
        if (existing) {
          existing.totalAmount = roundMacroToTenth(existing.totalAmount + ing.scaledAmount);
          existing.sources.push(source);
        } else {
          grouped.set(scopeKey, {
            scopeKey,
            ingredientId: ing.ingredientId,
            name: ing.name,
            batch,
            totalAmount: roundMacroToTenth(ing.scaledAmount),
            unit: ing.unit,
            unitCategory: ing.unitCategory,
            groceryCategory: ing.groceryCategory,
            defaultPrice: ing.pricePerUnitVnd,
            sources: [source],
          });
        }
      }
    }
  }

  const legacyKeys = options.checkedGroceryKeys ?? [];

  return Array.from(grouped.values()).map((entry) => {
    const scopeDayIndices = resolveScopeDayIndices(
      options.mode,
      entry.batch,
      normalizedCustomDays,
    );

    const hasExplicitPurchased =
      options.purchasedGroceryAmounts !== undefined &&
      Object.prototype.hasOwnProperty.call(options.purchasedGroceryAmounts, entry.scopeKey);

    const rawPurchased = hasExplicitPurchased
      ? (() => {
          const val = options.purchasedGroceryAmounts![entry.scopeKey];
          return Number.isFinite(val) && val > 0 ? val : 0;
        })()
      : entry.sources.reduce(
          (sum, src) =>
            isLegacyIngredientCheckedForDay(legacyKeys, entry.ingredientId, src.dayIndex)
              ? sum + src.amount
              : sum,
          0,
        );

    const purchasedAmount =
      rawPurchased <= PURCHASE_EPSILON ? 0 : roundMacroToTenth(rawPurchased);
    const rawDiff = entry.totalAmount - rawPurchased;
    const missingAmount =
      rawDiff <= PURCHASE_EPSILON ? 0 : Math.max(0, roundMacroToTenth(rawDiff));

    const purchaseStatus: GroceryPurchaseStatus =
      rawPurchased <= PURCHASE_EPSILON
        ? 'unpurchased'
        : missingAmount <= PURCHASE_EPSILON
          ? 'purchased'
          : 'partial';

    const checked = purchaseStatus === 'purchased';
    const isPartial = purchaseStatus === 'partial';
    const completionRatio =
      purchaseStatus === 'unpurchased'
        ? 0
        : purchaseStatus === 'purchased'
          ? 1
          : entry.totalAmount > 0
            ? Math.min(1, Math.max(0, purchasedAmount / entry.totalAmount))
            : 0;

    const unitPriceVnd = options.customPrices?.[entry.ingredientId] ?? entry.defaultPrice;
    const friendlyDisplay =
      entry.unit === 'ml' && entry.unitCategory === 'other'
        ? `${entry.totalAmount}ml`
        : entry.unit === 'piece' && entry.unitCategory !== 'egg'
          ? formatTrackedAmountDisplay(
              entry.totalAmount,
              entry.unit,
              entry.unitCategory,
              entry.ingredientId,
              entry.name,
            )
          : formatFriendlyUnit(entry.totalAmount, entry.unitCategory);

    const missingFriendlyDisplay =
      missingAmount <= PURCHASE_EPSILON
        ? ''
        : formatTrackedAmountDisplay(
            missingAmount,
            entry.unit,
            entry.unitCategory,
            entry.ingredientId,
            entry.name,
          );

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
      checked,
      scopeKey: entry.scopeKey,
      scopeDayIndices,
      purchaseStatus,
      purchasedAmount,
      missingAmount,
      missingFriendlyDisplay,
      completionRatio,
      isPartial,
      sources: entry.sources,
    };
  });
}

function splitLegacyKeysForIngredient(
  currentLegacyKeys: readonly string[],
  ingredientId: string,
): { existingDays: Set<number>; otherKeys: string[] } {
  const existingDays = new Set<number>();
  const otherKeys: string[] = [];

  for (const key of currentLegacyKeys) {
    if (key === ingredientId) {
      for (const d of ALL_WEEK_DAYS) existingDays.add(d);
    } else if (key === `${ingredientId}__1`) {
      for (const d of BATCH_1_DAYS) existingDays.add(d);
    } else if (key === `${ingredientId}__2`) {
      for (const d of BATCH_2_DAYS) existingDays.add(d);
    } else if (key.startsWith(`${ingredientId}@day`)) {
      const parsed = Number(key.slice(`${ingredientId}@day`.length));
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 6) {
        existingDays.add(parsed);
      }
    } else {
      otherKeys.push(key);
    }
  }

  return { existingDays, otherKeys };
}

/**
 * Chuyển đổi trạng thái mua sắm của một Mục đi chợ:
 * - `unpurchased` hoặc `partial` -> chốt mua đủ 100% `totalAmount` hiện tại.
 * - `purchased` -> bỏ tích về 0 (xóa khóa khối lượng phạm vi và gỡ các ngày trong phạm vi khỏi legacy keys).
 */
export function computeNextGroceryPurchaseState(
  item: TrackedGroceryItem,
  currentAmounts: PurchasedGroceryAmounts,
  currentLegacyKeys: readonly string[],
): {
  purchasedGroceryAmounts: PurchasedGroceryAmounts;
  checkedGroceryKeys: string[];
} {
  const { existingDays, otherKeys } = splitLegacyKeysForIngredient(
    currentLegacyKeys,
    item.ingredientId,
  );

  const targetDays =
    item.scopeDayIndices.length > 0
      ? item.scopeDayIndices
      : Array.from(new Set(item.sources.map((s) => s.dayIndex)));

  const nextAmounts: PurchasedGroceryAmounts = { ...currentAmounts };

  if (item.purchaseStatus === 'unpurchased' || item.purchaseStatus === 'partial') {
    nextAmounts[item.scopeKey] = roundMacroToTenth(item.totalAmount);
    for (const dayIdx of targetDays) {
      if (Number.isInteger(dayIdx) && dayIdx >= 0 && dayIdx <= 6) {
        existingDays.add(dayIdx);
      }
    }
  } else {
    delete nextAmounts[item.scopeKey];
    for (const dayIdx of targetDays) {
      existingDays.delete(dayIdx);
    }
  }

  const normalizedIngredientKeys = Array.from(existingDays)
    .sort((a, b) => a - b)
    .map((dayIdx) => `${item.ingredientId}@day${dayIdx}`);

  return {
    purchasedGroceryAmounts: nextAmounts,
    checkedGroceryKeys: [...otherKeys, ...normalizedIngredientKeys],
  };
}

/**
 * Đặt lại toàn bộ trạng thái đã mua của danh sách nguyên liệu thực đơn.
 */
export function resetAllGroceryPurchases(): {
  purchasedGroceryAmounts: PurchasedGroceryAmounts;
  checkedGroceryKeys: string[];
} {
  return {
    purchasedGroceryAmounts: {},
    checkedGroceryKeys: [],
  };
}
