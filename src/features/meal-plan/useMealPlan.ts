import { useMemo, useState } from 'react';
import { useAppStore } from '../../store/useAppStore';

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase();
}

export function useMealPlan() {
  const days = useAppStore((s) => s.days);
  const activeDayIndex = useAppStore((s) => s.activeDayIndex);
  const cookingStyle = useAppStore((s) => s.cookingStyle);
  const excludedFoodIds = useAppStore((s) => s.excludedFoodIds);
  const emptyPoolMissingMeal = useAppStore((s) => s.emptyPoolMissingMeal);

  const setActiveDayIndex = useAppStore((s) => s.setActiveDayIndex);
  const setCookingStyle = useAppStore((s) => s.setCookingStyle);
  const regenerateMealPlan = useAppStore((s) => s.regenerateMealPlan);
  const rerollMeal = useAppStore((s) => s.rerollMeal);
  const swapMealsInDay = useAppStore((s) => s.swapMealsInDay);
  const toggleMealEaten = useAppStore((s) => s.toggleMealEaten);
  const excludeFoodItem = useAppStore((s) => s.excludeFoodItem);
  const restoreDefaultFoodPool = useAppStore((s) => s.restoreDefaultFoodPool);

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
    return meals.reduce(
      (acc, m) => ({
        calories: acc.calories + m.calories,
        protein: acc.protein + m.proteinGrams,
        carbs: acc.carbs + m.carbsGrams,
        fat: acc.fat + m.fatGrams,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );
  }, [activeDay]);

  return {
    days,
    activeDay,
    activeDayIndex,
    filteredMeals,
    searchQuery,
    setSearchQuery,
    dayTotals,
    cookingStyle,
    excludedCount: excludedFoodIds.length,
    emptyPoolMissingMeal,
    swapSourceIndex,
    setSwapSourceIndex,
    draggedIndex,
    setDraggedIndex,
    setActiveDayIndex,
    setCookingStyle,
    regenerateMealPlan,
    rerollMeal,
    swapMealsInDay,
    toggleMealEaten,
    excludeFoodItem,
    restoreDefaultFoodPool,
  };
}
