import { useCallback, useMemo, useState } from 'react';
import { buildTrackedGroceryList } from '../../core/grocery-tracker';
import type { ManualGroceryItem } from '../../storage/app-storage';
import { useActiveAppStore } from '../../store/useAppStore';
import type { GroceryCategory, GroceryItem, TrackedGroceryItem } from '../../types/domain';

export type GroceryViewItem = TrackedGroceryItem;

export type ToggleTrackedGroceryItemAction = (item: TrackedGroceryItem) => void;

export interface GroceryStorePhase3Contract {
  toggleTrackedGroceryItem?: ToggleTrackedGroceryItemAction;
}

export interface GroceryCategoryGroup {
  category: GroceryCategory;
  items: GroceryViewItem[];
  manualItems: ManualGroceryItem[];
}

const GROCERY_CATEGORY_ORDER: ReadonlyArray<GroceryCategory> = [
  'meat_seafood',
  'eggs_dairy_tofu',
  'veggies_mushrooms',
  'carbs_snacks',
  'sauces_spices',
];

export function useGrocery({ isActive = true }: { isActive?: boolean } = {}) {
  const days = useActiveAppStore((s) => s.days, isActive);
  const groceryMode = useActiveAppStore((s) => s.groceryMode, isActive);
  const selectedGroceryDays = useActiveAppStore((s) => s.selectedGroceryDays, isActive);
  const purchasedGroceryAmounts = useActiveAppStore((s) => s.purchasedGroceryAmounts, isActive);
  const checkedGroceryKeys = useActiveAppStore((s) => s.checkedGroceryKeys, isActive);
  const customPrices = useActiveAppStore((s) => s.customPrices, isActive);
  const manualGroceryItems = useActiveAppStore((s) => s.manualGroceryItems, isActive);

  const setGroceryMode = useActiveAppStore((s) => s.setGroceryMode, isActive);
  const toggleCustomGroceryDay = useActiveAppStore((s) => s.toggleCustomGroceryDay, isActive);
  const toggleGroceryChecked = useActiveAppStore((s) => s.toggleGroceryChecked, isActive);
  const toggleTrackedGroceryItem = useActiveAppStore(
    (s) => (s as typeof s & GroceryStorePhase3Contract).toggleTrackedGroceryItem,
    isActive,
  );
  const resetGroceryChecked = useActiveAppStore((s) => s.resetGroceryChecked, isActive);
  const setCustomIngredientPrice = useActiveAppStore((s) => s.setCustomIngredientPrice, isActive);
  const addManualGroceryItem = useActiveAppStore((s) => s.addManualGroceryItem, isActive);
  const toggleManualGroceryChecked = useActiveAppStore((s) => s.toggleManualGroceryChecked, isActive);

  const [editingItem, setEditingItem] = useState<GroceryItem | null>(null);
  const [batchFilter, setBatchFilter] = useState<'all' | '1' | '2'>('all');
  const [expandedScopeKeys, setExpandedScopeKeys] = useState<Record<string, boolean>>({});

  const items = useMemo<GroceryViewItem[]>(() => {
    const tracked = buildTrackedGroceryList(days, {
      mode: groceryMode,
      selectedDayIndices: selectedGroceryDays,
      customPrices,
      purchasedGroceryAmounts,
      checkedGroceryKeys,
    });
    if (groceryMode !== 'split_2' || batchFilter === 'all') {
      return tracked;
    }
    return tracked.filter((item) => String(item.batch) === batchFilter);
  }, [
    days,
    groceryMode,
    selectedGroceryDays,
    customPrices,
    purchasedGroceryAmounts,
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

  const groupedCategories = useMemo<GroceryCategoryGroup[]>(
    () =>
      GROCERY_CATEGORY_ORDER.map((category) => ({
        category,
        items: items.filter((i) => i.groceryCategory === category),
        manualItems: manualGroceryItems.filter((m) => m.category === category),
      })).filter((group) => group.items.length > 0 || group.manualItems.length > 0),
    [items, manualGroceryItems],
  );

  const toggleItemScopeChecked = useCallback(
    (item: GroceryViewItem) => {
      if (typeof toggleTrackedGroceryItem === 'function') {
        toggleTrackedGroceryItem(item);
        return;
      }
      toggleGroceryChecked(item.ingredientId, item.scopeDayIndices);
    },
    [toggleTrackedGroceryItem, toggleGroceryChecked],
  );

  const toggleItemExpanded = useCallback((scopeKey: string) => {
    setExpandedScopeKeys((prev) => ({
      ...prev,
      [scopeKey]: !prev[scopeKey],
    }));
  }, []);

  return {
    items,
    manualGroceryItems,
    groupedCategories,
    stats,
    groceryMode,
    selectedGroceryDays,
    batchFilter,
    setBatchFilter,
    editingItem,
    setEditingItem,
    expandedScopeKeys,
    toggleItemExpanded,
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
