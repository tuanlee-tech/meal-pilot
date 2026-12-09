import { useMemo } from 'react';
import { calculateNutritionPlan } from '../../core/calculator';
import { resolveAddedCommunityFoodItems } from '../../core/community-catalog';
import { resolveEffectiveFoodPool } from '../../core/food-catalog';
import { checkProAccess } from '../../core/quota-engine';
import defaultFoodDb from '../../data/food-database.json';
import { useActiveAppStore } from '../../store/useAppStore';
import type { FoodItem } from '../../types/domain';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

export function useWalletSync({ isActive = true }: { isActive?: boolean } = {}) {
  const wallet = useActiveAppStore((s) => s.wallet, isActive);
  const earlyBirdFreeMode = useActiveAppStore((s) => s.earlyBirdFreeMode, isActive);
  const themeMode = useActiveAppStore((s) => s.themeMode, isActive);
  const osTheme = useActiveAppStore((s) => s.osTheme, isActive);
  const customFoods = useActiveAppStore((s) => s.customFoods, isActive);
  const defaultFoodOverrides = useActiveAppStore((s) => s.defaultFoodOverrides, isActive);
  const deletedDefaultFoodIds = useActiveAppStore((s) => s.deletedDefaultFoodIds, isActive);
  const communityFoodRefs = useActiveAppStore((s) => s.communityFoodRefs, isActive);
  const communityFoodCache = useActiveAppStore((s) => s.communityFoodCache, isActive);
  const profile = useActiveAppStore((s) => s.profile, isActive);
  const metabolicAdjustment = useActiveAppStore((s) => s.metabolicAdjustment, isActive);
  const targetCalories = useMemo(
    () => calculateNutritionPlan(profile, metabolicAdjustment).targetCalories,
    [profile, metabolicAdjustment],
  );
  const customFoodsCount = customFoods.length;
  const catalogFoodsCount = useMemo(
    () =>
      resolveEffectiveFoodPool(
        DEFAULT_FOODS,
        customFoods,
        defaultFoodOverrides,
        deletedDefaultFoodIds,
        undefined,
        resolveAddedCommunityFoodItems(communityFoodRefs, communityFoodCache),
      ).length,
    [customFoods, defaultFoodOverrides, deletedDefaultFoodIds, communityFoodRefs, communityFoodCache],
  );

  const watchAdForPoints = useActiveAppStore((s) => s.watchAdForPoints, isActive);
  const claimReferralBonus = useActiveAppStore((s) => s.claimReferralBonus, isActive);
  const unlockProWithPoints = useActiveAppStore((s) => s.unlockProWithPoints, isActive);
  const toggleEarlyBirdPreview = useActiveAppStore((s) => s.toggleEarlyBirdPreview, isActive);
  const setThemeMode = useActiveAppStore((s) => s.setThemeMode, isActive);
  const setOsTheme = useActiveAppStore((s) => s.setOsTheme, isActive);
  const authUser = useActiveAppStore((s) => s.authUser, isActive);
  const authScope = useActiveAppStore((s) => s.authScope, isActive);
  const authConfigured = useActiveAppStore((s) => s.authConfigured, isActive);
  const authBusy = useActiveAppStore((s) => s.authBusy, isActive);
  const signOut = useActiveAppStore((s) => s.signOut, isActive);

  const accessStatus = useMemo(
    () =>
      checkProAccess(wallet, new Date().toISOString(), {
        earlyBirdFreeMode,
      }),
    [wallet, earlyBirdFreeMode],
  );

  return {
    wallet,
    accessStatus,
    earlyBirdFreeMode,
    themeMode,
    osTheme,
    customFoodsCount,
    catalogFoodsCount,
    targetCalories,
    watchAdForPoints,
    claimReferralBonus,
    unlockProWithPoints,
    toggleEarlyBirdPreview,
    setThemeMode,
    setOsTheme,
    authUser,
    authScope,
    authConfigured,
    authBusy,
    signOut,
  };
}
