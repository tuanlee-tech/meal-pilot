import { useCallback, useMemo, useState } from 'react';
import {
  buildCommunityIngredientLocalId,
  buildEffectiveIngredientCatalog,
  filterAndSortCommunityIngredients,
  getCheckableCommunityIngredientRefs,
  resolveCommunityIngredientLifecycleStatus,
  type CommunityFoodLifecycleStatus,
} from '../../core/community-catalog';
import { buildTrackedGroceryList } from '../../core/grocery-tracker';
import { filterCatalogIngredients } from '../../core/ingredient-catalog';
import { useActiveAppStore } from '../../store/useAppStore';
import type {
  CatalogIngredient,
  CommunityIngredientReference,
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
  const authUser = useActiveAppStore((s) => s.authUser, isActive);
  const authScope = useActiveAppStore((s) => s.authScope, isActive);
  const publicProfile = useActiveAppStore((s) => s.publicProfile, isActive);
  const publishedCommunityIngredients = useActiveAppStore(
    (s) => s.publishedCommunityIngredients,
    isActive,
  );
  const communityIngredients = useActiveAppStore((s) => s.communityIngredients, isActive);
  const communityIngredientsLoading = useActiveAppStore(
    (s) => s.communityIngredientsLoading,
    isActive,
  );
  const communityIngredientsStatus = useActiveAppStore(
    (s) => s.communityIngredientsStatus,
    isActive,
  );
  const communityIngredientRefs = useActiveAppStore((s) => s.communityIngredientRefs, isActive);
  const communityIngredientCache = useActiveAppStore((s) => s.communityIngredientCache, isActive);
  const communityIngredientStatuses = useActiveAppStore(
    (s) => s.communityIngredientStatuses,
    isActive,
  );
  const reportedCommunityIngredientIds = useActiveAppStore(
    (s) => s.reportedCommunityIngredientIds,
    isActive,
  );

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
  const savePublicProfile = useActiveAppStore((s) => s.savePublicProfile, isActive);
  const requestAuthPrompt = useActiveAppStore((s) => s.requestAuthPrompt, isActive);
  const showToast = useActiveAppStore((s) => s.showToast, isActive);
  const refreshCommunityIngredients = useActiveAppStore(
    (s) => s.refreshCommunityIngredients,
    isActive,
  );
  const checkCommunityIngredientUpdates = useActiveAppStore(
    (s) => s.checkCommunityIngredientUpdates,
    isActive,
  );
  const fetchCommunityIngredientVersion = useActiveAppStore(
    (s) => s.fetchCommunityIngredientVersion,
    isActive,
  );
  const applyCommunityIngredientUpdate = useActiveAppStore(
    (s) => s.applyCommunityIngredientUpdate,
    isActive,
  );
  const forkCommunityIngredient = useActiveAppStore((s) => s.forkCommunityIngredient, isActive);
  const addCommunityIngredientToCatalog = useActiveAppStore(
    (s) => s.addCommunityIngredientToCatalog,
    isActive,
  );
  const removeCommunityIngredientFromCatalog = useActiveAppStore(
    (s) => s.removeCommunityIngredientFromCatalog,
    isActive,
  );
  const reportCommunityItem = useActiveAppStore((s) => s.reportCommunityItem, isActive);

  const [viewMode, setViewMode] = useState<GroceryTabViewMode>('shopping');
  const [catalogSection, setCatalogSection] = useState<'personal' | 'community'>('personal');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [communityQuery, setCommunityQuery] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<GroceryCategory | 'all'>('all');
  const [editingItem, setEditingItem] = useState<GroceryItem | null>(null);
  const [editingCatalogIngredient, setEditingCatalogIngredient] =
    useState<CatalogIngredient | null>(null);
  const [quickBuyIngredient, setQuickBuyIngredient] = useState<CatalogIngredient | null>(null);
  const [batchFilter, setBatchFilter] = useState<'all' | '1' | '2'>('all');
  const [expandedScopeKeys, setExpandedScopeKeys] = useState<Record<string, boolean>>({});

  const effectiveIngredientCatalog = useMemo(
    () =>
      buildEffectiveIngredientCatalog(
        ingredientCatalog,
        communityIngredientRefs,
        communityIngredientCache,
      ),
    [ingredientCatalog, communityIngredientRefs, communityIngredientCache],
  );

  const communityIngredientRefById = useMemo(() => {
    const map = new Map<string, CommunityIngredientReference>();
    for (const ref of communityIngredientRefs) {
      map.set(buildCommunityIngredientLocalId(ref.communityId), ref);
    }
    return map;
  }, [communityIngredientRefs]);

  const addedCommunityIngredientIdSet = useMemo(
    () => new Set(communityIngredientRefs.map((r) => r.communityId)),
    [communityIngredientRefs],
  );

  const reportedCommunityIngredientIdSet = useMemo(
    () => new Set(reportedCommunityIngredientIds),
    [reportedCommunityIngredientIds],
  );

  const hasCheckableCommunityIngredientRefs = useMemo(
    () => getCheckableCommunityIngredientRefs(communityIngredientRefs).length > 0,
    [communityIngredientRefs],
  );

  const getCommunityIngredientLifecycleStatus = useCallback(
    (ref: CommunityIngredientReference): CommunityFoodLifecycleStatus =>
      resolveCommunityIngredientLifecycleStatus(ref, communityIngredientStatuses[ref.communityId]),
    [communityIngredientStatuses],
  );

  const getCommunityIngredientLatestVersion = useCallback(
    (communityId: string): number | null =>
      communityIngredientStatuses[communityId]?.latestVersion ?? null,
    [communityIngredientStatuses],
  );

  const filteredCommunityIngredients = useMemo(
    () => filterAndSortCommunityIngredients(communityIngredients, communityQuery),
    [communityIngredients, communityQuery],
  );

  const items = useMemo<GroceryViewItem[]>(() => {
    const tracked = buildTrackedGroceryList(days, {
      mode: groceryMode,
      selectedDayIndices: selectedGroceryDays,
      customPrices,
      purchasedGroceryAmounts,
      checkedGroceryKeys,
      ingredientCatalog: effectiveIngredientCatalog,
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
    effectiveIngredientCatalog,
    extraGroceryItems,
    batchFilter,
  ]);

  const filteredCatalogIngredients = useMemo(
    () =>
      filterCatalogIngredients(effectiveIngredientCatalog, {
        query: catalogQuery,
        category: catalogCategoryFilter,
      }),
    [effectiveIngredientCatalog, catalogQuery, catalogCategoryFilter],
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
    catalogSection,
    setCatalogSection,
    catalogQuery,
    setCatalogQuery,
    communityQuery,
    setCommunityQuery,
    catalogCategoryFilter,
    setCatalogCategoryFilter,
    ingredientCatalog: effectiveIngredientCatalog,
    filteredCatalogIngredients,
    authUser,
    authScope,
    publicProfile,
    publishedCommunityIngredients,
    communityIngredients,
    filteredCommunityIngredients,
    communityIngredientsLoading,
    communityIngredientsStatus,
    communityIngredientRefById,
    addedCommunityIngredientIdSet,
    reportedCommunityIngredientIdSet,
    hasCheckableCommunityIngredientRefs,
    getCommunityIngredientLifecycleStatus,
    getCommunityIngredientLatestVersion,
    savePublicProfile,
    requestAuthPrompt,
    showToast,
    refreshCommunityIngredients,
    checkCommunityIngredientUpdates,
    fetchCommunityIngredientVersion,
    applyCommunityIngredientUpdate,
    forkCommunityIngredient,
    addCommunityIngredientToCatalog,
    removeCommunityIngredientFromCatalog,
    reportCommunityItem,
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
