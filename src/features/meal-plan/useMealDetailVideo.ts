import { useMemo } from 'react';
import { resolveAddedCommunityFoodItems } from '../../core/community-catalog';
import { resolveMealRecipeBookmark } from '../../core/cooking-video';
import { resolveEffectiveFoodPool } from '../../core/food-catalog';
import defaultFoodDb from '../../data/food-database.json';
import { useAppStore } from '../../store/useAppStore';
import type { FoodItem } from '../../types/domain';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

/**
 * Hook thuần (không phụ thuộc DOM/Framework7) tra cứu động Liên kết công thức
 * theo `foodId` từ Kho món đã gộp (`customFoods` + mặc định đã áp bản ghi đè).
 */
export function useMealDetailVideo(foodId: string | undefined): string | null {
  const customFoods = useAppStore((s) => s.customFoods);
  const defaultFoodOverrides = useAppStore((s) => s.defaultFoodOverrides);
  const deletedDefaultFoodIds = useAppStore((s) => s.deletedDefaultFoodIds);
  const communityFoodRefs = useAppStore((s) => s.communityFoodRefs);
  const communityFoodCache = useAppStore((s) => s.communityFoodCache);

  return useMemo(() => {
    if (!foodId) {
      return null;
    }
    const mergedPool = resolveEffectiveFoodPool(
      DEFAULT_FOODS,
      customFoods,
      defaultFoodOverrides,
      deletedDefaultFoodIds,
      undefined,
      resolveAddedCommunityFoodItems(communityFoodRefs, communityFoodCache),
    );
    return resolveMealRecipeBookmark(foodId, mergedPool);
  }, [customFoods, defaultFoodOverrides, deletedDefaultFoodIds, communityFoodRefs, communityFoodCache, foodId]);
}
