import { useEffect, useState } from 'react';
import { isLocalMealMediaRef } from '../../core/meal-image';
import defaultFoodDb from '../../data/food-database.json';
import type { FoodItem } from '../../types/domain';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

export const DEFAULT_MEAL_IMAGE_BY_ID: ReadonlyMap<string, string> = new Map(
  DEFAULT_FOODS.filter((f) => Boolean(f.imageUrl)).map((f) => [f.id, f.imageUrl as string]),
);

export const DEFAULT_FOOD_ID_SET: ReadonlySet<string> = new Set(DEFAULT_FOODS.map((f) => f.id));

type MediaStorageModule = typeof import('../../storage/meal-media-storage');
let loadedMediaMod: MediaStorageModule | null = null;
let loadingMediaPromise: Promise<MediaStorageModule> | null = null;

function loadMediaMod(): Promise<MediaStorageModule> {
  if (loadedMediaMod) return Promise.resolve(loadedMediaMod);
  if (!loadingMediaPromise) {
    loadingMediaPromise = import('../../storage/meal-media-storage').then((mod) => {
      loadedMediaMod = mod;
      return mod;
    });
  }
  return loadingMediaPromise;
}

function resolveMediaUrl(imageUrl: string | undefined, fallback?: string): string | undefined {
  if (!isLocalMealMediaRef(imageUrl)) return imageUrl;
  const cached = loadedMediaMod?.getCachedLocalMealImageUrl(imageUrl);
  return typeof cached === 'string' ? cached : fallback;
}

/**
 * Giải mã `imageUrl` (hỗ trợ `media:<foodId>` từ IndexedDB và fallback về ảnh mặc định nếu thiếu).
 */
export function useResolvedMealImage(
  imageUrl: string | undefined,
  fallbackDefaultUrl?: string,
): string | undefined {
  const isLocalRef = isLocalMealMediaRef(imageUrl);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!isLocalRef || !imageUrl) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void loadMediaMod().then((mod) => {
      if (!active) return;
      unsubscribe = mod.subscribeLocalMealMedia(() => setTick((t) => t + 1));
      if (typeof mod.getCachedLocalMealImageUrl(imageUrl) === 'string') {
        setTick((t) => t + 1);
      } else {
        void mod.ensureLocalMealImageUrl(imageUrl);
      }
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [isLocalRef, imageUrl]);

  return resolveMediaUrl(imageUrl, fallbackDefaultUrl);
}

/**
 * Tạo hàm giải mã ảnh cho danh sách nhiều món ăn chỉ với 1 subscription duy nhất.
 */
export function useLocalMealImageResolver(
  entries: ReadonlyArray<{ id: string; imageUrl?: string }>,
): (foodId: string, imageUrl?: string) => string | undefined {
  const [, setTick] = useState(0);

  const localRefs = entries
    .map((e) => e.imageUrl)
    .filter((url): url is string => isLocalMealMediaRef(url))
    .join('|');

  useEffect(() => {
    if (!localRefs) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void loadMediaMod().then((mod) => {
      if (!active) return;
      unsubscribe = mod.subscribeLocalMealMedia(() => setTick((t) => t + 1));
      setTick((t) => t + 1);
      for (const ref of localRefs.split('|')) {
        void mod.ensureLocalMealImageUrl(ref);
      }
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [localRefs]);

  return (foodId, imageUrl) => resolveMediaUrl(imageUrl, DEFAULT_MEAL_IMAGE_BY_ID.get(foodId));
}
