import { useMemo } from 'react';
import { resolveMealCookingVideo, type ResolvedMealCookingVideo } from '../../core/cooking-video';
import defaultFoodDb from '../../data/food-database.json';
import { useAppStore } from '../../store/useAppStore';
import type { FoodItem } from '../../types/domain';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

/**
 * Hook thuần (không phụ thuộc DOM/Framework7) tra cứu động Video hướng dẫn
 * theo `foodId` từ Kho món đã gộp (`customFoods` + mặc định).
 */
export function useMealDetailVideo(
  foodId: string | undefined,
  foodName: string | undefined,
): ResolvedMealCookingVideo | null {
  const customFoods = useAppStore((s) => s.customFoods);

  return useMemo(() => {
    if (!foodId || !foodName) {
      return null;
    }
    const mergedPool = customFoods?.length ? [...customFoods, ...DEFAULT_FOODS] : DEFAULT_FOODS;
    return resolveMealCookingVideo(foodId, foodName, mergedPool);
  }, [customFoods, foodId, foodName]);
}
