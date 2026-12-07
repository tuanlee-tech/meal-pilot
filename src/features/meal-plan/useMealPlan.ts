import { useMemo, useState } from 'react';
import { calculateNutritionPlan } from '../../core/calculator';
import { resolveEffectiveFoodPool } from '../../core/food-catalog';
import {
  filterFoodPoolForPicker,
  getSlotCalorieBudget,
  isEmptyMeal,
} from '../../core/meal-matcher';
import { roundMacroToTenth } from '../../core/unit-converter';
import defaultFoodDb from '../../data/food-database.json';
import { useActiveAppStore } from '../../store/useAppStore';
import type { CookingStyleFilter, FoodItem, MealSlotType } from '../../types/domain';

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
  const cookingStyle = useActiveAppStore((s) => s.cookingStyle, isActive);
  const excludedFoodIds = useActiveAppStore((s) => s.excludedFoodIds, isActive);
  const customFoods = useActiveAppStore((s) => s.customFoods, isActive);
  const defaultFoodOverrides = useActiveAppStore((s) => s.defaultFoodOverrides, isActive);
  const deletedDefaultFoodIds = useActiveAppStore((s) => s.deletedDefaultFoodIds, isActive);
  const pendingMealFocus = useActiveAppStore((s) => s.pendingMealFocus, isActive);
  const profile = useActiveAppStore((s) => s.profile, isActive);
  const metabolicAdjustment = useActiveAppStore((s) => s.metabolicAdjustment, isActive);
  const emptyPoolMissingMeal = useActiveAppStore((s) => s.emptyPoolMissingMeal, isActive);

  const setActiveDayIndex = useActiveAppStore((s) => s.setActiveDayIndex, isActive);
  const clearPendingMealFocus = useActiveAppStore((s) => s.clearPendingMealFocus, isActive);
  const setMealStructure = useActiveAppStore((s) => s.setMealStructure, isActive);
  const setCookingStyle = useActiveAppStore((s) => s.setCookingStyle, isActive);
  const regenerateMealPlan = useActiveAppStore((s) => s.regenerateMealPlan, isActive);
  const rerollMeal = useActiveAppStore((s) => s.rerollMeal, isActive);
  const assignMealSlotFood = useActiveAppStore((s) => s.assignMealSlotFood, isActive);
  const clearMealSlot = useActiveAppStore((s) => s.clearMealSlot, isActive);
  const swapMeals = useActiveAppStore((s) => s.swapMeals, isActive);
  const swapMealsInDay = useActiveAppStore((s) => s.swapMealsInDay, isActive);
  const toggleMealEaten = useActiveAppStore((s) => s.toggleMealEaten, isActive);
  const restoreDefaultFoodPool = useActiveAppStore((s) => s.restoreDefaultFoodPool, isActive);

  const [swapSource, setSwapSource] = useState<{ dayIndex: number; mealIndex: number } | null>(null);
  const [swapTargetDayIndex, setSwapTargetDayIndex] = useState<number>(activeDayIndex);
  const [pickerTarget, setPickerTarget] = useState<{ dayIndex: number; mealIndex: number } | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerSlotFilter, setPickerSlotFilter] = useState<MealSlotType | 'all'>('all');
  const [pickerStyleFilter, setPickerStyleFilter] = useState<CookingStyleFilter>('all');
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
      ),
    [customFoods, defaultFoodOverrides, deletedDefaultFoodIds],
  );

  const pickerFoods = useMemo(
    () =>
      filterFoodPoolForPicker(foodPool, {
        query: pickerQuery,
        slotFilter: pickerSlotFilter,
        cookingStyle: pickerStyleFilter,
        excludedFoodIds,
      }),
    [foodPool, pickerQuery, pickerSlotFilter, pickerStyleFilter, excludedFoodIds],
  );

  const openPickerForSlot = (dayIndex: number, mealIndex: number, slotType: MealSlotType) => {
    setPickerQuery('');
    setPickerSlotFilter(slotType);
    setPickerStyleFilter('all');
    setPickerTarget({ dayIndex, mealIndex });
  };

  const openSwapForSlot = (dayIndex: number, mealIndex: number) => {
    setSwapTargetDayIndex(dayIndex);
    setSwapSource({ dayIndex, mealIndex });
  };

  const filteredMeals = useMemo(() => {
    const meals = activeDay?.meals ?? [];
    const q = normalizeSearchText(searchQuery.trim());
    return meals
      .map((meal, originalIndex) => ({ meal, originalIndex }))
      .filter(({ meal }) => {
        if (!q) return true;
        if (normalizeSearchText(meal.name).includes(q)) return true;
        return meal.ingredients.some((ing) => normalizeSearchText(ing.name).includes(q));
      });
  }, [activeDay, searchQuery]);

  const dayTotals = useMemo(() => {
    const meals = activeDay?.meals ?? [];
    const raw = meals.reduce(
      (acc, m) => {
        if (isEmptyMeal(m)) {
          return {
            ...acc,
            reservedEmptyCalories:
              acc.reservedEmptyCalories + getSlotCalorieBudget(targetCalories, mealStructure, m.slotType),
          };
        }
        return {
          calories: acc.calories + m.calories,
          protein: acc.protein + m.proteinGrams,
          carbs: acc.carbs + m.carbsGrams,
          fat: acc.fat + m.fatGrams,
          reservedEmptyCalories: acc.reservedEmptyCalories,
        };
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0, reservedEmptyCalories: 0 },
    );
    return {
      calories: raw.calories,
      protein: roundMacroToTenth(raw.protein),
      carbs: roundMacroToTenth(raw.carbs),
      fat: roundMacroToTenth(raw.fat),
      reservedEmptyCalories: raw.reservedEmptyCalories,
    };
  }, [activeDay, targetCalories, mealStructure]);

  return {
    days,
    activeDay,
    activeDayIndex,
    pendingMealFocus,
    clearPendingMealFocus,
    filteredMeals,
    searchQuery,
    setSearchQuery,
    dayTotals,
    targetCalories,
    mealStructure,
    cookingStyle,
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
    pickerSlotFilter,
    setPickerSlotFilter,
    pickerStyleFilter,
    setPickerStyleFilter,
    pickerFoods,
    openPickerForSlot,
    setActiveDayIndex,
    setMealStructure,
    setCookingStyle,
    regenerateMealPlan,
    rerollMeal,
    assignMealSlotFood,
    clearMealSlot,
    swapMeals,
    swapMealsInDay,
    toggleMealEaten,
    restoreDefaultFoodPool,
  };
}
