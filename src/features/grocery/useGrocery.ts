import { useMemo, useState } from 'react';
import { buildGroceryList } from '../../core/meal-matcher';
import { useAppStore } from '../../store/useAppStore';
import type { GroceryItem } from '../../types/domain';

export interface GroceryViewItem extends GroceryItem {
  scopeDayIndices: number[];
  purchasedAmount: number;
  completionRatio: number;
  isPartial: boolean;
}

function isIngredientPurchasedForDay(
  checkedKeys: string[],
  ingredientId: string,
  dayIndex: number,
): boolean {
  if (checkedKeys.includes(`${ingredientId}@day${dayIndex}`)) return true;
  if (checkedKeys.includes(ingredientId)) return true;
  if (dayIndex < 3 && checkedKeys.includes(`${ingredientId}__1`)) return true;
  if (dayIndex >= 3 && checkedKeys.includes(`${ingredientId}__2`)) return true;
  return false;
}

export function useGrocery() {
  const days = useAppStore((s) => s.days);
  const groceryMode = useAppStore((s) => s.groceryMode);
  const selectedGroceryDays = useAppStore((s) => s.selectedGroceryDays);
  const checkedGroceryKeys = useAppStore((s) => s.checkedGroceryKeys);
  const customPrices = useAppStore((s) => s.customPrices);
  const manualGroceryItems = useAppStore((s) => s.manualGroceryItems);

  const setGroceryMode = useAppStore((s) => s.setGroceryMode);
  const toggleCustomGroceryDay = useAppStore((s) => s.toggleCustomGroceryDay);
  const toggleGroceryChecked = useAppStore((s) => s.toggleGroceryChecked);
  const resetGroceryChecked = useAppStore((s) => s.resetGroceryChecked);
  const setCustomIngredientPrice = useAppStore((s) => s.setCustomIngredientPrice);
  const addManualGroceryItem = useAppStore((s) => s.addManualGroceryItem);
  const toggleManualGroceryChecked = useAppStore((s) => s.toggleManualGroceryChecked);

  const [editingItem, setEditingItem] = useState<GroceryItem | null>(null);
  const [batchFilter, setBatchFilter] = useState<'all' | '1' | '2'>('all');

  const dayAmountsByIngredient = useMemo(() => {
    const map = new Map<string, number[]>();
    for (const day of days) {
      for (const meal of day.meals) {
        for (const ing of meal.ingredients) {
          let arr = map.get(ing.ingredientId);
          if (!arr) {
            arr = [0, 0, 0, 0, 0, 0, 0];
            map.set(ing.ingredientId, arr);
          }
          arr[day.dayIndex] = (arr[day.dayIndex] ?? 0) + ing.scaledAmount;
        }
      }
    }
    return map;
  }, [days]);

  const items = useMemo<GroceryViewItem[]>(() => {
    const raw = buildGroceryList(days, {
      mode: groceryMode,
      selectedDayIndices: selectedGroceryDays,
      customPrices,
    });
    return raw
      .filter(
        (item) =>
          groceryMode !== 'split_2' ||
          batchFilter === 'all' ||
          String(item.batch) === batchFilter,
      )
      .map((item) => {
        const allScopeDays =
          groceryMode === 'weekly_1'
            ? [0, 1, 2, 3, 4, 5, 6]
            : groceryMode === 'split_2'
              ? item.batch === 1
                ? [0, 1, 2]
                : [3, 4, 5, 6]
              : selectedGroceryDays;

        const dayAmounts = dayAmountsByIngredient.get(item.ingredientId) ?? [0, 0, 0, 0, 0, 0, 0];
        const activeDaysForItem = allScopeDays.filter((d) => (dayAmounts[d] ?? 0) > 0);
        const scopeDayIndices = activeDaysForItem.length > 0 ? activeDaysForItem : allScopeDays;

        const purchasedAmount = scopeDayIndices.reduce(
          (sum, d) =>
            isIngredientPurchasedForDay(checkedGroceryKeys, item.ingredientId, d)
              ? sum + (dayAmounts[d] ?? 0)
              : sum,
          0,
        );

        const completionRatio =
          item.totalAmount > 0 ? Math.min(1, purchasedAmount / item.totalAmount) : 0;
        const checked = completionRatio >= 0.999;
        const isPartial = !checked && completionRatio > 0.001;

        return {
          ...item,
          scopeDayIndices,
          purchasedAmount,
          completionRatio,
          checked,
          isPartial,
        };
      });
  }, [
    days,
    dayAmountsByIngredient,
    groceryMode,
    selectedGroceryDays,
    customPrices,
    checkedGroceryKeys,
    batchFilter,
  ]);

  const stats = useMemo(() => {
    const totalCount = items.length + manualGroceryItems.length;
    const checkedCount =
      items.filter((i) => i.checked).length +
      manualGroceryItems.filter((m) => m.checked).length;
    const partialCount = items.filter((i) => i.isPartial).length;
    const totalCostVnd =
      items.reduce((sum, i) => sum + i.estimatedCostVnd, 0) +
      manualGroceryItems.reduce((sum, m) => sum + m.costVnd, 0);
    const completedWeight =
      items.reduce((sum, i) => sum + i.completionRatio, 0) +
      manualGroceryItems.filter((m) => m.checked).length;
    const progress = totalCount > 0 ? completedWeight / totalCount : 0;

    return { totalCount, checkedCount, partialCount, totalCostVnd, progress };
  }, [items, manualGroceryItems]);

  const toggleItemScopeChecked = (item: GroceryViewItem) => {
    toggleGroceryChecked(item.ingredientId, item.scopeDayIndices);
  };

  return {
    items,
    manualGroceryItems,
    stats,
    groceryMode,
    selectedGroceryDays,
    batchFilter,
    setBatchFilter,
    editingItem,
    setEditingItem,
    setGroceryMode,
    toggleCustomGroceryDay,
    toggleGroceryChecked,
    toggleItemScopeChecked,
    resetGroceryChecked,
    setCustomIngredientPrice,
    addManualGroceryItem,
    toggleManualGroceryChecked,
  };
}
