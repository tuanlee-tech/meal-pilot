import { useMemo } from 'react';
import { resolveMealRecipeBookmark } from '../../core/cooking-video';
import defaultFoodDb from '../../data/food-database.json';
import { useAppStore } from '../../store/useAppStore';
import type { FoodItem } from '../../types/domain';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

/**
 * Hook thuần (không phụ thuộc DOM/Framework7) tra cứu động Liên kết công thức
 * theo `foodId` từ Kho món đã gộp (`customFoods` + mặc định).
 */
export function useMealDetailVideo(foodId: string | undefined): string | null {
  const customFoods = useAppStore((s) => s.customFoods);

  return useMemo(() => {
    if (!foodId) {
      return null;
    }
    const mergedPool = customFoods?.length ? [...customFoods, ...DEFAULT_FOODS] : DEFAULT_FOODS;
    return resolveMealRecipeBookmark(foodId, mergedPool);
  }, [customFoods, foodId]);
}
