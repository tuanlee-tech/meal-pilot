import { useMemo, useState } from 'react';
import { calculateNutritionPlan } from '../../core/calculator';
import {
  buildEffectiveIngredientCatalog,
  resolveAddedCommunityFoodItems,
} from '../../core/community-catalog';
import { resolveEffectiveFoodPool } from '../../core/food-catalog';
import {
  filterFoodPoolForPicker,
  groupDayMealsBySlot,
  isEmptyMeal,
} from '../../core/meal-matcher';
import { roundMacroToTenth } from '../../core/unit-converter';
import defaultFoodDb from '../../data/food-database.json';
import { useActiveAppStore } from '../../store/useAppStore';
import type { FoodItem, MealSlotType } from '../../types/domain';

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase();
}

export function useMealPlan({ isActive = true }: { isActive?: boolean } = {}) {
  const days = useActiveAppStore((s) => s.days, isActive);
  const activeDayIndex = useActiveAppStore((s) => s.activeDayIndex, isActive);
  const mealStructure = useActiveAppStore((s) => s.mealStructure, isActive);
  const excludedFoodIds = useActiveAppStore((s) => s.excludedFoodIds, isActive);
  const customFoods = useActiveAppStore((s) => s.customFoods, isActive);
  const defaultFoodOverrides = useActiveAppStore((s) => s.defaultFoodOverrides, isActive);
  const deletedDefaultFoodIds = useActiveAppStore((s) => s.deletedDefaultFoodIds, isActive);
  const ingredientCatalog = useActiveAppStore((s) => s.ingredientCatalog, isActive);
  const communityIngredientRefs = useActiveAppStore((s) => s.communityIngredientRefs, isActive);
  const communityIngredientCache = useActiveAppStore((s) => s.communityIngredientCache, isActive);
  const effectiveIngredientCatalog = useMemo(
    () =>
      buildEffectiveIngredientCatalog(
        ingredientCatalog,
        communityIngredientRefs,
        communityIngredientCache,
      ),
    [ingredientCatalog, communityIngredientRefs, communityIngredientCache],
  );
  const communityFoodRefs = useActiveAppStore((s) => s.communityFoodRefs, isActive);
  const communityFoodCache = useActiveAppStore((s) => s.communityFoodCache, isActive);
  const pendingMealFocus = useActiveAppStore((s) => s.pendingMealFocus, isActive);
  const profile = useActiveAppStore((s) => s.profile, isActive);
  const metabolicAdjustment = useActiveAppStore((s) => s.metabolicAdjustment, isActive);
  const emptyPoolMissingMeal = useActiveAppStore((s) => s.emptyPoolMissingMeal, isActive);

  const setActiveDayIndex = useActiveAppStore((s) => s.setActiveDayIndex, isActive);
  const clearPendingMealFocus = useActiveAppStore((s) => s.clearPendingMealFocus, isActive);
  const setMealStructure = useActiveAppStore((s) => s.setMealStructure, isActive);
  const regenerateMealPlan = useActiveAppStore((s) => s.regenerateMealPlan, isActive);
  const rerollMeal = useActiveAppStore((s) => s.rerollMeal, isActive);
  const assignMealSlotFood = useActiveAppStore((s) => s.assignMealSlotFood, isActive);
  const addMealSlotFood = useActiveAppStore((s) => s.addMealSlotFood, isActive);
  const removeMealSlotDish = useActiveAppStore((s) => s.removeMealSlotDish, isActive);
  const clearMealSlot = useActiveAppStore((s) => s.clearMealSlot, isActive);
  const clearMealSlotByType = useActiveAppStore((s) => s.clearMealSlotByType, isActive);
  const swapMeals = useActiveAppStore((s) => s.swapMeals, isActive);
  const swapMealsInDay = useActiveAppStore((s) => s.swapMealsInDay, isActive);
  const toggleMealEaten = useActiveAppStore((s) => s.toggleMealEaten, isActive);
  const restoreDefaultFoodPool = useActiveAppStore((s) => s.restoreDefaultFoodPool, isActive);

  const [swapSource, setSwapSource] = useState<{ dayIndex: number; slotType: MealSlotType } | null>(null);
  const [swapTargetDayIndex, setSwapTargetDayIndex] = useState<number>(activeDayIndex);
  const [pickerTarget, setPickerTarget] = useState<
    | { mode: 'add'; dayIndex: number; slotType: MealSlotType }
    | { mode: 'replace'; dayIndex: number; mealIndex: number; slotType: MealSlotType }
    | null
  >(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const activeDay = days[activeDayIndex] ?? days[0];

  const targetCalories = useMemo(
    () => calculateNutritionPlan(profile, metabolicAdjustment).targetCalories,
    [profile, metabolicAdjustment],
  );

  const foodPool = useMemo(
    () =>
      resolveEffectiveFoodPool(
        defaultFoodDb as FoodItem[],
        customFoods,
        defaultFoodOverrides,
        deletedDefaultFoodIds,
        effectiveIngredientCatalog,
        resolveAddedCommunityFoodItems(communityFoodRefs, communityFoodCache),
      ),
    [
      customFoods,
      defaultFoodOverrides,
      deletedDefaultFoodIds,
      effectiveIngredientCatalog,
      communityFoodRefs,
      communityFoodCache,
    ],
  );

  const pickerFoods = useMemo(
    () =>
      filterFoodPoolForPicker(foodPool, {
        query: pickerQuery,
        excludedFoodIds,
      }),
    [foodPool, pickerQuery, excludedFoodIds],
  );

  const openAddPickerForSlot = (dayIndex: number, slotType: MealSlotType) => {
    setPickerQuery('');
    setPickerTarget({ mode: 'add', dayIndex, slotType });
  };

  const openReplacePickerForMeal = (dayIndex: number, mealIndex: number, slotType: MealSlotType) => {
    setPickerQuery('');
    setPickerTarget({ mode: 'replace', dayIndex, mealIndex, slotType });
  };

  const openSwapForSlot = (dayIndex: number, slotType: MealSlotType) => {
    setSwapTargetDayIndex(dayIndex);
    setSwapSource({ dayIndex, slotType });
  };

  const slotGroups = useMemo(() => {
    if (!activeDay) return [];
    return groupDayMealsBySlot(activeDay, { mealStructure, targetCalories });
  }, [activeDay, mealStructure, targetCalories]);

  const filteredSlotGroups = useMemo(() => {
    const q = normalizeSearchText(searchQuery.trim());
    if (!q) return slotGroups;
    return slotGroups
      .map((group) => {
        if (group.isEmpty) return null;
        const matchingMeals = group.meals.filter(({ meal }) => {
          if (normalizeSearchText(meal.name).includes(q)) return true;
          return meal.ingredients.some((ing) => normalizeSearchText(ing.name).includes(q));
        });
        if (matchingMeals.length === 0) return null;
        return { ...group, meals: matchingMeals };
      })
      .filter((g): g is NonNullable<typeof g> => g !== null);
  }, [slotGroups, searchQuery]);

  const dayTotals = useMemo(() => {
    const raw = slotGroups.reduce(
      (acc, g) => ({
        calories: acc.calories + g.totalCalories,
        protein: acc.protein + g.totalProtein,
        carbs: acc.carbs + g.totalCarbs,
        fat: acc.fat + g.totalFat,
        reservedEmptyCalories: acc.reservedEmptyCalories + (g.isEmpty ? g.slotBudget : 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, reservedEmptyCalories: 0 },
    );
    return {
      calories: raw.calories,
      protein: roundMacroToTenth(raw.protein),
      carbs: roundMacroToTenth(raw.carbs),
      fat: roundMacroToTenth(raw.fat),
      reservedEmptyCalories: raw.reservedEmptyCalories,
    };
  }, [slotGroups]);

  return {
    days,
    activeDay,
    activeDayIndex,
    pendingMealFocus,
    clearPendingMealFocus,
    slotGroups,
    filteredSlotGroups,
    searchQuery,
    setSearchQuery,
    dayTotals,
    targetCalories,
    mealStructure,
    ingredientCatalog,
    excludedCount: excludedFoodIds.length,
    emptyPoolMissingMeal,
    swapSource,
    setSwapSource,
    swapTargetDayIndex,
    setSwapTargetDayIndex,
    openSwapForSlot,
    pickerTarget,
    setPickerTarget,
    pickerQuery,
    setPickerQuery,
    pickerFoods,
    openAddPickerForSlot,
    openReplacePickerForMeal,
    setActiveDayIndex,
    setMealStructure,
    regenerateMealPlan,
    rerollMeal,
    assignMealSlotFood,
    addMealSlotFood,
    removeMealSlotDish,
    clearMealSlot,
    clearMealSlotByType,
    swapMeals,
    swapMealsInDay,
    toggleMealEaten,
    restoreDefaultFoodPool,
  };
}
