import { useMemo, useState } from 'react';
import { buildGroceryList } from '../../core/meal-matcher';
import { useAppStore } from '../../store/useAppStore';
import type { GroceryItem } from '../../types/domain';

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

  const items = useMemo(() => {
    const raw = buildGroceryList(days, {
      mode: groceryMode,
      selectedDayIndices: selectedGroceryDays,
      customPrices,
    });
    return raw
      .map((item) => ({
        ...item,
        checked: checkedGroceryKeys.some(
          (k) => k === item.ingredientId || k.startsWith(`${item.ingredientId}__`),
        ),
      }))
      .filter(
        (item) =>
          groceryMode !== 'split_2' ||
          batchFilter === 'all' ||
          String(item.batch) === batchFilter,
      );
  }, [days, groceryMode, selectedGroceryDays, customPrices, checkedGroceryKeys, batchFilter]);

  const stats = useMemo(() => {
    const totalCount = items.length + manualGroceryItems.length;
    const checkedCount =
      items.filter((i) => i.checked).length +
      manualGroceryItems.filter((m) => m.checked).length;
    const totalCostVnd =
      items.reduce((sum, i) => sum + i.estimatedCostVnd, 0) +
      manualGroceryItems.reduce((sum, m) => sum + m.costVnd, 0);
    const progress = totalCount > 0 ? checkedCount / totalCount : 0;

    return { totalCount, checkedCount, totalCostVnd, progress };
  }, [items, manualGroceryItems]);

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
    resetGroceryChecked,
    setCustomIngredientPrice,
    addManualGroceryItem,
    toggleManualGroceryChecked,
  };
}
