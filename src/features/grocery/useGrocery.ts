import { useCallback, useMemo, useState } from 'react';
import { buildTrackedGroceryList } from '../../core/grocery-tracker';
import { filterCatalogIngredients } from '../../core/ingredient-catalog';
import { useActiveAppStore } from '../../store/useAppStore';
import type {
  CatalogIngredient,
  GroceryCategory,
  GroceryItem,
  TrackedGroceryItem,
} from '../../types/domain';

export type GroceryViewItem = TrackedGroceryItem;
export type GroceryTabViewMode = 'shopping' | 'catalog';

export interface GroceryCategoryGroup {
  category: GroceryCategory;
  items: GroceryViewItem[];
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
  const ingredientCatalog = useActiveAppStore((s) => s.ingredientCatalog, isActive);
  const extraGroceryItems = useActiveAppStore((s) => s.extraGroceryItems, isActive);

  const setGroceryMode = useActiveAppStore((s) => s.setGroceryMode, isActive);
  const toggleCustomGroceryDay = useActiveAppStore((s) => s.toggleCustomGroceryDay, isActive);
  const toggleGroceryChecked = useActiveAppStore((s) => s.toggleGroceryChecked, isActive);
  const toggleTrackedGroceryItem = useActiveAppStore((s) => s.toggleTrackedGroceryItem, isActive);
  const resetGroceryChecked = useActiveAppStore((s) => s.resetGroceryChecked, isActive);
  const setCustomIngredientPrice = useActiveAppStore((s) => s.setCustomIngredientPrice, isActive);
  const addCatalogIngredient = useActiveAppStore((s) => s.addCatalogIngredient, isActive);
  const updateCatalogIngredient = useActiveAppStore((s) => s.updateCatalogIngredient, isActive);
  const deleteCatalogIngredient = useActiveAppStore((s) => s.deleteCatalogIngredient, isActive);
  const restoreDefaultIngredient = useActiveAppStore((s) => s.restoreDefaultIngredient, isActive);
  const setIngredientImage = useActiveAppStore((s) => s.setIngredientImage, isActive);
  const resetIngredientImage = useActiveAppStore((s) => s.resetIngredientImage, isActive);
  const addExtraGroceryItem = useActiveAppStore((s) => s.addExtraGroceryItem, isActive);
  const removeExtraGroceryByIngredient = useActiveAppStore(
    (s) => s.removeExtraGroceryByIngredient,
    isActive,
  );

  const [viewMode, setViewMode] = useState<GroceryTabViewMode>('shopping');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<GroceryCategory | 'all'>('all');
  const [editingItem, setEditingItem] = useState<GroceryItem | null>(null);
  const [editingCatalogIngredient, setEditingCatalogIngredient] =
    useState<CatalogIngredient | null>(null);
  const [quickBuyIngredient, setQuickBuyIngredient] = useState<CatalogIngredient | null>(null);
  const [batchFilter, setBatchFilter] = useState<'all' | '1' | '2'>('all');
  const [expandedScopeKeys, setExpandedScopeKeys] = useState<Record<string, boolean>>({});

  const items = useMemo<GroceryViewItem[]>(() => {
    const tracked = buildTrackedGroceryList(days, {
      mode: groceryMode,
      selectedDayIndices: selectedGroceryDays,
      customPrices,
      purchasedGroceryAmounts,
      checkedGroceryKeys,
      ingredientCatalog,
      extraGroceryItems,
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
    ingredientCatalog,
    extraGroceryItems,
    batchFilter,
  ]);

  const filteredCatalogIngredients = useMemo(
    () =>
      filterCatalogIngredients(ingredientCatalog, {
        query: catalogQuery,
        category: catalogCategoryFilter,
      }),
    [ingredientCatalog, catalogQuery, catalogCategoryFilter],
  );

  const stats = useMemo(() => {
    const totalCount = items.length;
    const checkedCount = items.filter((i) => i.checked).length;
    const partialCount = items.filter((i) => i.isPartial).length;
    const totalCostVnd = items.reduce((sum, i) => sum + i.estimatedCostVnd, 0);
    const completedWeight = items.reduce((sum, i) => sum + i.completionRatio, 0);
    const progress = totalCount > 0 ? completedWeight / totalCount : 0;

    return { totalCount, checkedCount, partialCount, totalCostVnd, progress };
  }, [items]);

  const groupedCategories = useMemo<GroceryCategoryGroup[]>(
    () =>
      GROCERY_CATEGORY_ORDER.map((category) => ({
        category,
        items: items.filter((i) => i.groceryCategory === category),
      })).filter((group) => group.items.length > 0),
    [items],
  );

  const toggleItemScopeChecked = useCallback(
    (item: GroceryViewItem) => {
      toggleTrackedGroceryItem(item);
    },
    [toggleTrackedGroceryItem],
  );

  const toggleItemExpanded = useCallback((scopeKey: string) => {
    setExpandedScopeKeys((prev) => ({
      ...prev,
      [scopeKey]: !prev[scopeKey],
    }));
  }, []);

  return {
    viewMode,
    setViewMode,
    catalogQuery,
    setCatalogQuery,
    catalogCategoryFilter,
    setCatalogCategoryFilter,
    ingredientCatalog,
    filteredCatalogIngredients,
    items,
    groupedCategories,
    stats,
    groceryMode,
    selectedGroceryDays,
    batchFilter,
    setBatchFilter,
    editingItem,
    setEditingItem,
    editingCatalogIngredient,
    setEditingCatalogIngredient,
    quickBuyIngredient,
    setQuickBuyIngredient,
    expandedScopeKeys,
    toggleItemExpanded,
    setGroceryMode,
    toggleCustomGroceryDay,
    toggleGroceryChecked,
    toggleItemScopeChecked,
    resetGroceryChecked,
    setCustomIngredientPrice,
    addCatalogIngredient,
    updateCatalogIngredient,
    deleteCatalogIngredient,
    restoreDefaultIngredient,
    setIngredientImage,
    resetIngredientImage,
    addExtraGroceryItem,
    removeExtraGroceryByIngredient,
  };
}
