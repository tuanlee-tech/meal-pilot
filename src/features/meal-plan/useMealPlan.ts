import { useMemo, useState } from 'react';
import { roundMacroToTenth } from '../../core/unit-converter';
import { useActiveAppStore } from '../../store/useAppStore';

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
  const emptyPoolMissingMeal = useActiveAppStore((s) => s.emptyPoolMissingMeal, isActive);

  const setActiveDayIndex = useActiveAppStore((s) => s.setActiveDayIndex, isActive);
  const setMealStructure = useActiveAppStore((s) => s.setMealStructure, isActive);
  const setCookingStyle = useActiveAppStore((s) => s.setCookingStyle, isActive);
  const regenerateMealPlan = useActiveAppStore((s) => s.regenerateMealPlan, isActive);
  const rerollMeal = useActiveAppStore((s) => s.rerollMeal, isActive);
  const swapMealsInDay = useActiveAppStore((s) => s.swapMealsInDay, isActive);
  const toggleMealEaten = useActiveAppStore((s) => s.toggleMealEaten, isActive);
  const excludeFoodItem = useActiveAppStore((s) => s.excludeFoodItem, isActive);
  const restoreDefaultFoodPool = useActiveAppStore((s) => s.restoreDefaultFoodPool, isActive);

  const [swapSourceIndex, setSwapSourceIndex] = useState<number | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const activeDay = days[activeDayIndex] ?? days[0];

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
      (acc, m) => ({
        calories: acc.calories + m.calories,
        protein: acc.protein + m.proteinGrams,
        carbs: acc.carbs + m.carbsGrams,
        fat: acc.fat + m.fatGrams,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );
    return {
      calories: raw.calories,
      protein: roundMacroToTenth(raw.protein),
      carbs: roundMacroToTenth(raw.carbs),
      fat: roundMacroToTenth(raw.fat),
    };
  }, [activeDay]);

  return {
    days,
    activeDay,
    activeDayIndex,
    filteredMeals,
    searchQuery,
    setSearchQuery,
    dayTotals,
    mealStructure,
    cookingStyle,
    excludedCount: excludedFoodIds.length,
    emptyPoolMissingMeal,
    swapSourceIndex,
    setSwapSourceIndex,
    draggedIndex,
    setDraggedIndex,
    setActiveDayIndex,
    setMealStructure,
    setCookingStyle,
    regenerateMealPlan,
    rerollMeal,
    swapMealsInDay,
    toggleMealEaten,
    excludeFoodItem,
    restoreDefaultFoodPool,
  };
}
