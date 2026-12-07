import { clear as idbClear, createStore, del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval';
import { MEAL_IMAGE_CONSTANTS } from '../config/constants';
import { isFoodEqualToDefault, syncFoodImageToWeeklyPlan } from '../core/food-catalog';
import { buildLocalMealMediaKey, isLocalMealMediaRef } from '../core/meal-image';
import type { DayMealPlan, DefaultFoodOverrides, FoodItem } from '../types/domain';

export interface MealMediaIdbDriver {
  get: (key: string) => Promise<unknown>;
  set: (key: string, value: Blob) => Promise<void>;
  del: (key: string) => Promise<void>;
  clear: () => Promise<void>;
}

export interface ObjectUrlHost {
  createObjectURL: (blob: Blob) => string;
  revokeObjectURL: (url: string) => void;
}

export interface LocalMealMediaStore {
  saveMealImage: (foodId: string, blob: Blob) => Promise<string>;
  loadMealImageBlob: (foodId: string) => Promise<Blob | null>;
  ensureMealImageUrl: (mediaRef: string) => Promise<string | null>;
  getCachedUrl: (mediaRef: string) => string | null | undefined;
  deleteMealImage: (foodId: string) => Promise<void>;
  clearAll: () => Promise<void>;
  subscribe: (listener: () => void) => () => void;
  getVersion: () => number;
}

function getDefaultUrlHost(): ObjectUrlHost | null {
  const urlObj = (globalThis as { URL?: Partial<ObjectUrlHost> }).URL;
  if (
    urlObj &&
    typeof urlObj.createObjectURL === 'function' &&
    typeof urlObj.revokeObjectURL === 'function'
  ) {
    return {
      createObjectURL: (blob) => urlObj.createObjectURL!(blob),
      revokeObjectURL: (url) => urlObj.revokeObjectURL!(url),
    };
  }
  return null;
}

let lazyMediaIdbStore: ReturnType<typeof createStore> | null = null;
function getMediaIdbStore() {
  if (!lazyMediaIdbStore) {
    lazyMediaIdbStore = createStore(
      MEAL_IMAGE_CONSTANTS.LOCAL_MEDIA_DB_NAME,
      MEAL_IMAGE_CONSTANTS.LOCAL_MEDIA_STORE_NAME,
    );
  }
  return lazyMediaIdbStore;
}

function isBlobLike(value: unknown): value is Blob {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Blob).size === 'number' &&
    typeof (value as Blob).slice === 'function'
  );
}

/**
 * Tạo kho lưu trữ media cục bộ tách riêng khỏi state JSON chính trong IndexedDB (`media:<foodId>`).
 */
export function createLocalMealMediaStore(options?: {
  idb?: MealMediaIdbDriver;
  hasIndexedDb?: boolean;
  urlHost?: ObjectUrlHost | null;
}): LocalMealMediaStore {
  const idbDriver: MealMediaIdbDriver = options?.idb ?? {
    get: (key) => idbGet(key, getMediaIdbStore()),
    set: (key, value) => idbSet(key, value, getMediaIdbStore()),
    del: (key) => idbDel(key, getMediaIdbStore()),
    clear: () => idbClear(getMediaIdbStore()),
  };
  const canUseIndexedDb =
    options?.hasIndexedDb ??
    (Boolean(options?.idb) || typeof (globalThis as { indexedDB?: unknown }).indexedDB !== 'undefined');
  const urlHost = options?.urlHost !== undefined ? options.urlHost : getDefaultUrlHost();

  const memoryBlobs = new Map<string, Blob>();
  const urlCache = new Map<string, string>();
  const missingKeys = new Set<string>();
  const inflightReads = new Map<string, Promise<string | null>>();
  const listeners = new Set<() => void>();
  let version = 0;

  const notify = () => {
    version += 1;
    for (const listener of listeners) {
      listener();
    }
  };

  const revokeUrlForKey = (key: string) => {
    const existingUrl = urlCache.get(key);
    if (existingUrl) {
      urlCache.delete(key);
      try {
        urlHost?.revokeObjectURL(existingUrl);
      } catch {
        // Bỏ qua lỗi revoke trong môi trường test
      }
    }
  };

  const cacheObjectUrl = (key: string, blob: Blob): string | null => {
    revokeUrlForKey(key);
    missingKeys.delete(key);
    if (!urlHost) {
      return null;
    }
    const nextUrl = urlHost.createObjectURL(blob);
    urlCache.set(key, nextUrl);
    return nextUrl;
  };

  const readBlobByKey = async (key: string): Promise<Blob | null> => {
    const mem = memoryBlobs.get(key);
    if (mem) {
      return mem;
    }
    if (!canUseIndexedDb) {
      return null;
    }
    try {
      const value = await idbDriver.get(key);
      return isBlobLike(value) ? value : null;
    } catch {
      return null;
    }
  };

  return {
    async saveMealImage(foodId: string, blob: Blob): Promise<string> {
      const key = buildLocalMealMediaKey(foodId);
      memoryBlobs.set(key, blob);
      cacheObjectUrl(key, blob);
      if (canUseIndexedDb) {
        try {
          await idbDriver.set(key, blob);
        } catch {
          // Giữ bản RAM fallback khi IndexedDB lỗi
        }
      }
      notify();
      return key;
    },

    async loadMealImageBlob(foodId: string): Promise<Blob | null> {
      return readBlobByKey(buildLocalMealMediaKey(foodId));
    },

    async ensureMealImageUrl(mediaRef: string): Promise<string | null> {
      if (!isLocalMealMediaRef(mediaRef)) {
        return null;
      }
      const cached = urlCache.get(mediaRef);
      if (cached) {
        return cached;
      }
      if (missingKeys.has(mediaRef)) {
        return null;
      }
      const pending = inflightReads.get(mediaRef);
      if (pending) {
        return pending;
      }

      const task = (async () => {
        const blob = await readBlobByKey(mediaRef);
        if (!blob) {
          missingKeys.add(mediaRef);
          notify();
          return null;
        }
        const url = cacheObjectUrl(mediaRef, blob);
        notify();
        return url;
      })().finally(() => {
        inflightReads.delete(mediaRef);
      });

      inflightReads.set(mediaRef, task);
      return task;
    },

    getCachedUrl(mediaRef: string): string | null | undefined {
      const cached = urlCache.get(mediaRef);
      if (cached !== undefined) {
        return cached;
      }
      if (missingKeys.has(mediaRef)) {
        return null;
      }
      return undefined;
    },

    async deleteMealImage(foodId: string): Promise<void> {
      const key = buildLocalMealMediaKey(foodId);
      memoryBlobs.delete(key);
      missingKeys.delete(key);
      revokeUrlForKey(key);
      notify();
      if (canUseIndexedDb) {
        try {
          await idbDriver.del(key);
        } catch {
          // Bỏ qua lỗi xóa IDB
        }
      }
    },

    async clearAll(): Promise<void> {
      memoryBlobs.clear();
      missingKeys.clear();
      for (const key of Array.from(urlCache.keys())) {
        revokeUrlForKey(key);
      }
      notify();
      if (canUseIndexedDb) {
        try {
          await idbDriver.clear();
        } catch {
          // Bỏ qua lỗi dọn IDB
        }
      }
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    getVersion(): number {
      return version;
    },
  };
}

const defaultLocalMealMediaStore = createLocalMealMediaStore();
let activeLocalMealMediaStore: LocalMealMediaStore = defaultLocalMealMediaStore;

export function setActiveLocalMealMediaStore(store?: LocalMealMediaStore): void {
  activeLocalMealMediaStore = store ?? defaultLocalMealMediaStore;
}

export function getActiveLocalMealMediaStore(): LocalMealMediaStore {
  return activeLocalMealMediaStore;
}

export function saveLocalMealImage(foodId: string, blob: Blob): Promise<string> {
  return activeLocalMealMediaStore.saveMealImage(foodId, blob);
}

export function loadLocalMealImageBlob(foodId: string): Promise<Blob | null> {
  return activeLocalMealMediaStore.loadMealImageBlob(foodId);
}

export function ensureLocalMealImageUrl(mediaRef: string): Promise<string | null> {
  return activeLocalMealMediaStore.ensureMealImageUrl(mediaRef);
}

export function getCachedLocalMealImageUrl(mediaRef: string): string | null | undefined {
  return activeLocalMealMediaStore.getCachedUrl(mediaRef);
}

export function deleteLocalMealImage(foodId: string): Promise<void> {
  return activeLocalMealMediaStore.deleteMealImage(foodId);
}

export function clearAllLocalMealImages(): Promise<void> {
  return activeLocalMealMediaStore.clearAll();
}

export function subscribeLocalMealMedia(listener: () => void): () => void {
  return activeLocalMealMediaStore.subscribe(listener);
}

export function getLocalMealMediaVersion(): number {
  return activeLocalMealMediaStore.getVersion();
}

export interface FoodImageMutationContext {
  customFoods: FoodItem[];
  defaultFoodOverrides: DefaultFoodOverrides;
  days: DayMealPlan[];
}

export async function applyFoodCustomImageMutation(params: {
  foodId: string;
  blob: Blob;
  defaultFoods: readonly FoodItem[];
  getState: () => FoodImageMutationContext;
  commit: (patch: Partial<FoodImageMutationContext>) => void;
  showToast?: (text: string, tone?: 'success' | 'info' | 'error') => void;
  silent?: boolean;
}): Promise<void> {
  const initialState = params.getState();
  const existsInCustom = initialState.customFoods.some((f) => f.id === params.foodId);
  const existsInDefault = params.defaultFoods.some((f) => f.id === params.foodId);
  if (!existsInCustom && !existsInDefault) {
    return;
  }

  const mediaRef = await saveLocalMealImage(params.foodId, params.blob);
  const state = params.getState();
  const customIndex = state.customFoods.findIndex((f) => f.id === params.foodId);

  if (customIndex !== -1) {
    const nextCustomFoods = state.customFoods.map((f) =>
      f.id === params.foodId ? { ...f, imageUrl: mediaRef } : f,
    );
    const nextDays = syncFoodImageToWeeklyPlan(state.days, params.foodId, mediaRef);
    params.commit({ customFoods: nextCustomFoods, days: nextDays });
    if (!params.silent) {
      params.showToast?.(`Đã cập nhật ảnh cho "${state.customFoods[customIndex].name}"!`);
    }
    return;
  }

  const baseFood = params.defaultFoods.find((f) => f.id === params.foodId);
  if (!baseFood) return;
  const existing = state.defaultFoodOverrides[params.foodId] ?? baseFood;
  const updatedOverride: FoodItem = { ...existing, imageUrl: mediaRef };
  const nextOverrides = {
    ...state.defaultFoodOverrides,
    [params.foodId]: updatedOverride,
  };
  const nextDays = syncFoodImageToWeeklyPlan(state.days, params.foodId, mediaRef);
  params.commit({ defaultFoodOverrides: nextOverrides, days: nextDays });
  if (!params.silent) {
    params.showToast?.(`Đã cập nhật ảnh cho "${updatedOverride.name}"!`);
  }
}

export async function applyFoodResetImageMutation(params: {
  foodId: string;
  defaultFoods: readonly FoodItem[];
  getState: () => FoodImageMutationContext;
  commit: (patch: Partial<FoodImageMutationContext>) => void;
  showToast?: (text: string, tone?: 'success' | 'info' | 'error') => void;
  silent?: boolean;
}): Promise<void> {
  await deleteLocalMealImage(params.foodId);
  const state = params.getState();
  const customIndex = state.customFoods.findIndex((f) => f.id === params.foodId);

  if (customIndex !== -1) {
    const nextCustomFoods = state.customFoods.map((f) => {
      if (f.id !== params.foodId) return f;
      const copy = { ...f };
      delete copy.imageUrl;
      return copy;
    });
    const nextDays = syncFoodImageToWeeklyPlan(state.days, params.foodId, undefined);
    params.commit({ customFoods: nextCustomFoods, days: nextDays });
    if (!params.silent) {
      params.showToast?.('Đã xóa ảnh món ăn', 'info');
    }
    return;
  }

  const baseFood = params.defaultFoods.find((f) => f.id === params.foodId);
  if (!baseFood) return;
  const nextOverrides = { ...state.defaultFoodOverrides };
  const existingOverride = nextOverrides[params.foodId];
  if (existingOverride) {
    const candidate: FoodItem = {
      ...existingOverride,
      ...(baseFood.imageUrl ? { imageUrl: baseFood.imageUrl } : {}),
    };
    if (!baseFood.imageUrl) {
      delete candidate.imageUrl;
    }
    if (isFoodEqualToDefault(candidate, baseFood)) {
      delete nextOverrides[params.foodId];
    } else {
      nextOverrides[params.foodId] = candidate;
    }
  }
  const nextDays = syncFoodImageToWeeklyPlan(state.days, params.foodId, baseFood.imageUrl);
  params.commit({ defaultFoodOverrides: nextOverrides, days: nextDays });
  if (!params.silent) {
    params.showToast?.(`Đã khôi phục ảnh mặc định cho "${baseFood.name}"!`);
  }
}
