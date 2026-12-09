import { clear as idbClear, createStore, del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval';
import { AUTH_CONSTANTS, MEAL_IMAGE_CONSTANTS } from '../config/constants';
import { isSupabaseConfigured } from '../config/env';
import type { AuthScope, AuthUser } from '../core/auth-scope';
import {
  buildCloudIngredientMediaRef,
  buildCloudMealMediaRef,
  buildIngredientImageStoragePath,
  buildMealImageStoragePath,
  collectLocalOnlyIngredientMediaIds,
  collectLocalOnlyMealMediaFoodIds,
  dequeueMediaDelete,
  dequeueMediaUpload,
  enqueueMediaDelete,
  enqueueMediaUpload,
  parseCloudIngredientMediaRef,
  parseCloudMealMediaRef,
  readPendingMealMediaQueue,
  rewriteStateIngredientMediaRefs,
  rewriteStateMealMediaRefs,
  writePendingMealMediaQueue,
  type CloudMealMediaAdapter,
} from '../core/cloud-meal-media';
import defaultFoodDb from '../data/food-database.json';
import {
  isFoodEqualToDefault,
  syncFoodImageToWeeklyPlan,
  syncIngredientImageToWeeklyPlan,
} from '../core/food-catalog';
import {
  buildLocalIngredientMediaKey,
  buildLocalMealMediaKey,
  isLocalIngredientMediaRef,
  isLocalMealMediaRef,
} from '../core/meal-image';
import { getActiveAsyncStorageAdapter, type PersistedAppState } from './app-storage';
import type { CatalogIngredient, DayMealPlan, DefaultFoodOverrides, FoodItem } from '../types/domain';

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
  saveMealImageByRef: (mediaRef: string, blob: Blob) => Promise<string>;
  loadMealImageBlob: (foodId: string) => Promise<Blob | null>;
  loadMealImageBlobByRef: (mediaRef: string) => Promise<Blob | null>;
  ensureMealImageUrl: (mediaRef: string) => Promise<string | null>;
  getCachedUrl: (mediaRef: string) => string | null | undefined;
  deleteMealImage: (foodId: string) => Promise<void>;
  deleteMealImageByRef: (mediaRef: string) => Promise<void>;
  resetTransientRemoteFailures: () => void;
  retryTransientRemoteFailures: () => void;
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
  const transientFailedRefs = new Set<string>();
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

  const writeBlobByKey = async (key: string, blob: Blob): Promise<string> => {
    memoryBlobs.set(key, blob);
    transientFailedRefs.delete(key);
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
  };

  const removeBlobByKey = async (key: string): Promise<void> => {
    memoryBlobs.delete(key);
    missingKeys.delete(key);
    transientFailedRefs.delete(key);
    revokeUrlForKey(key);
    notify();
    if (canUseIndexedDb) {
      try {
        await idbDriver.del(key);
      } catch {
        // Bỏ qua lỗi xóa IDB
      }
    }
  };

  const storeApi: LocalMealMediaStore = {
    async saveMealImage(foodId: string, blob: Blob): Promise<string> {
      return writeBlobByKey(buildLocalMealMediaKey(foodId), blob);
    },

    async saveMealImageByRef(mediaRef: string, blob: Blob): Promise<string> {
      return writeBlobByKey(mediaRef, blob);
    },

    async loadMealImageBlob(foodId: string): Promise<Blob | null> {
      return readBlobByKey(buildLocalMealMediaKey(foodId));
    },

    async loadMealImageBlobByRef(mediaRef: string): Promise<Blob | null> {
      return readBlobByKey(mediaRef);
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
        if (blob) {
          const url = cacheObjectUrl(mediaRef, blob);
          notify();
          return url;
        }

        const parsedRemote = parseCloudMealMediaRef(mediaRef) ?? parseCloudIngredientMediaRef(mediaRef);
        if (parsedRemote && isCloudMealMediaSyncEnabled()) {
          const adapter = await resolveCloudMealMediaAdapter();
          if (adapter.isConfigured()) {
            const downloaded = await adapter.downloadMealImage(parsedRemote.storagePath);
            if (downloaded.ok) {
              await writeBlobByKey(mediaRef, downloaded.blob);
              return urlCache.get(mediaRef) ?? null;
            }
            if (downloaded.reason === 'not_found') {
              missingKeys.add(mediaRef);
            } else {
              transientFailedRefs.add(mediaRef);
            }
            notify();
            return null;
          }
        }

        missingKeys.add(mediaRef);
        notify();
        return null;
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
      await removeBlobByKey(buildLocalMealMediaKey(foodId));
    },

    async deleteMealImageByRef(mediaRef: string): Promise<void> {
      await removeBlobByKey(mediaRef);
    },

    resetTransientRemoteFailures(): void {
      transientFailedRefs.clear();
    },

    retryTransientRemoteFailures(): void {
      if (transientFailedRefs.size === 0) return;
      const refs = Array.from(transientFailedRefs);
      transientFailedRefs.clear();
      for (const ref of refs) {
        void storeApi.ensureMealImageUrl(ref);
      }
    },

    async clearAll(): Promise<void> {
      memoryBlobs.clear();
      missingKeys.clear();
      transientFailedRefs.clear();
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

  return storeApi;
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

export function saveLocalIngredientImage(ingredientId: string, blob: Blob): Promise<string> {
  return activeLocalMealMediaStore.saveMealImageByRef(
    buildLocalIngredientMediaKey(ingredientId),
    blob,
  );
}

export function loadLocalIngredientImageBlob(ingredientId: string): Promise<Blob | null> {
  return activeLocalMealMediaStore.loadMealImageBlobByRef(
    buildLocalIngredientMediaKey(ingredientId),
  );
}

export function deleteLocalIngredientImage(ingredientId: string): Promise<void> {
  return activeLocalMealMediaStore.deleteMealImageByRef(
    buildLocalIngredientMediaKey(ingredientId),
  );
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

let customCloudMealMediaAdapter: CloudMealMediaAdapter | undefined;
const inflightUploads = new Set<string>();

export function setActiveCloudMealMediaAdapter(adapter?: CloudMealMediaAdapter): void {
  customCloudMealMediaAdapter = adapter;
  activeLocalMealMediaStore.resetTransientRemoteFailures();
}

export function isCloudMealMediaSyncEnabled(): boolean {
  if (customCloudMealMediaAdapter) {
    return customCloudMealMediaAdapter.isConfigured();
  }
  return isSupabaseConfigured();
}

export async function resolveCloudMealMediaAdapter(): Promise<CloudMealMediaAdapter> {
  if (customCloudMealMediaAdapter) {
    return customCloudMealMediaAdapter;
  }
  const mod = await import('../adapters/supabase-meal-media');
  return mod.getDefaultSupabaseMealMediaAdapter();
}

function defaultMediaIsOnline(): boolean {
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

export async function syncUploadedMealImageToCloud(params: {
  userId: string;
  scope: AuthScope;
  foodId: string;
  blob: Blob;
  isOnline?: () => boolean;
}): Promise<boolean> {
  if (!isCloudMealMediaSyncEnabled()) {
    return false;
  }
  const storageAdapter = getActiveAsyncStorageAdapter();
  const currentQueue = await readPendingMealMediaQueue(storageAdapter, params.scope);
  await writePendingMealMediaQueue(
    storageAdapter,
    params.scope,
    enqueueMediaUpload(currentQueue, params.foodId, params.userId),
  );

  const online = params.isOnline ? params.isOnline() : defaultMediaIsOnline();
  if (!online) {
    return false;
  }

  const adapter = await resolveCloudMealMediaAdapter();
  if (!adapter.isConfigured()) {
    return false;
  }

  const uploadKey = `${params.userId}/${params.foodId}`;
  inflightUploads.add(uploadKey);
  try {
    const result = await adapter.uploadMealImage(params.userId, params.foodId, params.blob);
    if (result.ok) {
      const latestQueue = await readPendingMealMediaQueue(storageAdapter, params.scope);
      await writePendingMealMediaQueue(
        storageAdapter,
        params.scope,
        dequeueMediaUpload(latestQueue, params.foodId),
      );
      return true;
    }
    return false;
  } finally {
    inflightUploads.delete(uploadKey);
  }
}

export async function syncDeletedMealImageToCloud(params: {
  userId: string;
  scope: AuthScope;
  foodId: string;
  isOnline?: () => boolean;
}): Promise<boolean> {
  if (!isCloudMealMediaSyncEnabled()) {
    return false;
  }
  const storagePath = buildMealImageStoragePath(params.userId, params.foodId);
  const storageAdapter = getActiveAsyncStorageAdapter();
  const currentQueue = await readPendingMealMediaQueue(storageAdapter, params.scope);
  await writePendingMealMediaQueue(
    storageAdapter,
    params.scope,
    enqueueMediaDelete(currentQueue, storagePath, params.foodId),
  );

  const online = params.isOnline ? params.isOnline() : defaultMediaIsOnline();
  if (!online) {
    return false;
  }

  const adapter = await resolveCloudMealMediaAdapter();
  if (!adapter.isConfigured()) {
    return false;
  }

  const result = await adapter.deleteMealImage(storagePath);
  if (result.ok) {
    const latestQueue = await readPendingMealMediaQueue(storageAdapter, params.scope);
    await writePendingMealMediaQueue(
      storageAdapter,
      params.scope,
      dequeueMediaDelete(latestQueue, storagePath),
    );
    return true;
  }
  return false;
}

export async function drainPendingMealMediaQueue(params: {
  userId: string;
  scope: AuthScope;
  isOnline?: () => boolean;
}): Promise<void> {
  if (!isCloudMealMediaSyncEnabled()) {
    return;
  }
  const online = params.isOnline ? params.isOnline() : defaultMediaIsOnline();
  if (!online) {
    return;
  }
  const adapter = await resolveCloudMealMediaAdapter();
  if (!adapter.isConfigured()) {
    return;
  }

  const storageAdapter = getActiveAsyncStorageAdapter();
  let queue = await readPendingMealMediaQueue(storageAdapter, params.scope);
  if (queue.deletes.length === 0 && queue.uploads.length === 0) {
    return;
  }

  for (const storagePath of [...queue.deletes]) {
    const res = await adapter.deleteMealImage(storagePath);
    if (res.ok) {
      queue = dequeueMediaDelete(queue, storagePath);
      await writePendingMealMediaQueue(storageAdapter, params.scope, queue);
    }
  }

  for (const mediaId of [...queue.uploads]) {
    if (inflightUploads.has(`${params.userId}/${mediaId}`)) {
      continue;
    }
    const isIngredientMedia = mediaId.startsWith(MEAL_IMAGE_CONSTANTS.INGREDIENT_STORAGE_KEY_PREFIX);
    const blob = isIngredientMedia
      ? await (async () => {
          const ingredientId = mediaId.slice(MEAL_IMAGE_CONSTANTS.INGREDIENT_STORAGE_KEY_PREFIX.length);
          const cloudRef = buildCloudIngredientMediaRef(params.userId, ingredientId);
          return (
            (await activeLocalMealMediaStore.loadMealImageBlobByRef(cloudRef)) ??
            (await loadLocalIngredientImageBlob(ingredientId))
          );
        })()
      : await (async () => {
          const cloudRef = buildCloudMealMediaRef(params.userId, mediaId);
          return (
            (await activeLocalMealMediaStore.loadMealImageBlobByRef(cloudRef)) ??
            (await activeLocalMealMediaStore.loadMealImageBlob(mediaId))
          );
        })();
    if (!blob) {
      queue = dequeueMediaUpload(queue, mediaId);
      await writePendingMealMediaQueue(storageAdapter, params.scope, queue);
      continue;
    }
    const res = await adapter.uploadMealImage(params.userId, mediaId, blob);
    if (res.ok) {
      queue = dequeueMediaUpload(queue, mediaId);
      await writePendingMealMediaQueue(storageAdapter, params.scope, queue);
    }
  }
}

export async function handleMealMediaOnlineRecovery(params: {
  userId: string;
  scope: AuthScope;
  isOnline?: () => boolean;
}): Promise<void> {
  activeLocalMealMediaStore.retryTransientRemoteFailures();
  await drainPendingMealMediaQueue(params);
}

export async function migrateStateLocalMealImagesToCloud(params: {
  state: PersistedAppState;
  userId: string;
  scope: AuthScope;
  isOnline?: () => boolean;
}): Promise<PersistedAppState> {
  if (!isCloudMealMediaSyncEnabled()) {
    return params.state;
  }
  const localFoodIds = collectLocalOnlyMealMediaFoodIds(params.state);
  const localIngredientIds = collectLocalOnlyIngredientMediaIds(params.state);
  if (localFoodIds.length === 0 && localIngredientIds.length === 0) {
    return params.state;
  }

  const foodReplacements: Record<string, string> = {};
  for (const foodId of localFoodIds) {
    const blob = await activeLocalMealMediaStore.loadMealImageBlob(foodId);
    if (blob) {
      const cloudRef = buildCloudMealMediaRef(params.userId, foodId);
      foodReplacements[buildLocalMealMediaKey(foodId)] = cloudRef;
      await activeLocalMealMediaStore.saveMealImageByRef(cloudRef, blob);
      void syncUploadedMealImageToCloud({
        userId: params.userId,
        scope: params.scope,
        foodId,
        blob,
        isOnline: params.isOnline,
      });
    }
  }

  const ingredientReplacements: Record<string, string> = {};
  for (const ingredientId of localIngredientIds) {
    const blob = await loadLocalIngredientImageBlob(ingredientId);
    if (blob) {
      const cloudRef = buildCloudIngredientMediaRef(params.userId, ingredientId);
      ingredientReplacements[buildLocalIngredientMediaKey(ingredientId)] = cloudRef;
      await activeLocalMealMediaStore.saveMealImageByRef(cloudRef, blob);
      void syncUploadedMealImageToCloud({
        userId: params.userId,
        scope: params.scope,
        foodId: `${MEAL_IMAGE_CONSTANTS.INGREDIENT_STORAGE_KEY_PREFIX}${ingredientId}`,
        blob,
        isOnline: params.isOnline,
      });
    }
  }

  const withFoods = rewriteStateMealMediaRefs(params.state, foodReplacements);
  return rewriteStateIngredientMediaRefs(withFoods, ingredientReplacements);
}

export async function cleanupRemovedFoodImages(params: {
  foodIds: readonly string[];
  previousImageUrls?: readonly (string | undefined)[];
  authUser?: AuthUser | null;
  authScope?: AuthScope;
  isOnline?: () => boolean;
}): Promise<void> {
  const { foodIds, previousImageUrls, authUser, authScope, isOnline } = params;
  const shouldSyncRemote = Boolean(
    authUser &&
      authScope &&
      authScope !== AUTH_CONSTANTS.GUEST_SCOPE &&
      isCloudMealMediaSyncEnabled(),
  );

  for (let i = 0; i < foodIds.length; i += 1) {
    const foodId = foodIds[i];
    const prevUrl = previousImageUrls?.[i];
    await activeLocalMealMediaStore.deleteMealImage(foodId);

    if (authUser) {
      const cloudRef = buildCloudMealMediaRef(authUser.id, foodId);
      await activeLocalMealMediaStore.deleteMealImageByRef(cloudRef);
    }

    if (shouldSyncRemote && authUser && authScope) {
      const hadPrevCheck = previousImageUrls !== undefined;
      const shouldDeleteRemote = !hadPrevCheck || isLocalMealMediaRef(prevUrl);
      if (shouldDeleteRemote) {
        void syncDeletedMealImageToCloud({
          userId: authUser.id,
          scope: authScope,
          foodId,
          isOnline,
        });
      }
    }
  }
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
  authUser?: AuthUser | null;
  authScope?: AuthScope;
  isOnline?: () => boolean;
}): Promise<void> {
  const initialState = params.getState();
  const existsInCustom = initialState.customFoods.some((f) => f.id === params.foodId);
  const existsInDefault = params.defaultFoods.some((f) => f.id === params.foodId);
  if (!existsInCustom && !existsInDefault) {
    return;
  }

  const useCloudMedia = Boolean(
    params.authUser &&
      params.authScope &&
      params.authScope !== AUTH_CONSTANTS.GUEST_SCOPE &&
      isCloudMealMediaSyncEnabled(),
  );
  const mediaRef =
    useCloudMedia && params.authUser
      ? await activeLocalMealMediaStore.saveMealImageByRef(
          buildCloudMealMediaRef(params.authUser.id, params.foodId),
          params.blob,
        )
      : await saveLocalMealImage(params.foodId, params.blob);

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
    if (useCloudMedia && params.authUser && params.authScope) {
      void syncUploadedMealImageToCloud({
        userId: params.authUser.id,
        scope: params.authScope,
        foodId: params.foodId,
        blob: params.blob,
        isOnline: params.isOnline,
      });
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
  if (useCloudMedia && params.authUser && params.authScope) {
    void syncUploadedMealImageToCloud({
      userId: params.authUser.id,
      scope: params.authScope,
      foodId: params.foodId,
      blob: params.blob,
      isOnline: params.isOnline,
    });
  }
}

export async function applyFoodResetImageMutation(params: {
  foodId: string;
  defaultFoods: readonly FoodItem[];
  getState: () => FoodImageMutationContext;
  commit: (patch: Partial<FoodImageMutationContext>) => void;
  showToast?: (text: string, tone?: 'success' | 'info' | 'error') => void;
  silent?: boolean;
  authUser?: AuthUser | null;
  authScope?: AuthScope;
  isOnline?: () => boolean;
}): Promise<void> {
  await cleanupRemovedFoodImages({
    foodIds: [params.foodId],
    authUser: params.authUser,
    authScope: params.authScope,
    isOnline: params.isOnline,
  });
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

export async function cleanupRemovedIngredientImages(params: {
  ingredientIds: readonly string[];
  previousImageUrls?: readonly (string | undefined)[];
  authUser?: AuthUser | null;
  authScope?: AuthScope;
  isOnline?: () => boolean;
}): Promise<void> {
  const { ingredientIds, previousImageUrls, authUser, authScope, isOnline } = params;
  const shouldSyncRemote = Boolean(
    authUser &&
      authScope &&
      authScope !== AUTH_CONSTANTS.GUEST_SCOPE &&
      isCloudMealMediaSyncEnabled(),
  );

  for (let i = 0; i < ingredientIds.length; i += 1) {
    const ingredientId = ingredientIds[i];
    const prevUrl = previousImageUrls?.[i];
    await deleteLocalIngredientImage(ingredientId);

    if (authUser) {
      const cloudRef = buildCloudIngredientMediaRef(authUser.id, ingredientId);
      await activeLocalMealMediaStore.deleteMealImageByRef(cloudRef);
    }

    if (shouldSyncRemote && authUser && authScope) {
      const hadPrevCheck = previousImageUrls !== undefined;
      const shouldDeleteRemote = !hadPrevCheck || isLocalIngredientMediaRef(prevUrl);
      if (shouldDeleteRemote) {
        const storagePath = buildIngredientImageStoragePath(authUser.id, ingredientId);
        const mediaId = `${MEAL_IMAGE_CONSTANTS.INGREDIENT_STORAGE_KEY_PREFIX}${ingredientId}`;
        const storageAdapter = getActiveAsyncStorageAdapter();
        const currentQueue = await readPendingMealMediaQueue(storageAdapter, authScope);
        await writePendingMealMediaQueue(
          storageAdapter,
          authScope,
          enqueueMediaDelete(currentQueue, storagePath, mediaId),
        );
        const online = isOnline ? isOnline() : defaultMediaIsOnline();
        if (online) {
          const adapter = await resolveCloudMealMediaAdapter();
          if (adapter.isConfigured()) {
            const res = await adapter.deleteMealImage(storagePath);
            if (res.ok) {
              const latestQueue = await readPendingMealMediaQueue(storageAdapter, authScope);
              await writePendingMealMediaQueue(
                storageAdapter,
                authScope,
                dequeueMediaDelete(latestQueue, storagePath),
              );
            }
          }
        }
      }
    }
  }
}

export interface IngredientImageMutationContext {
  ingredientCatalog: CatalogIngredient[];
  customFoods?: FoodItem[];
  defaultFoodOverrides?: DefaultFoodOverrides;
  days?: DayMealPlan[];
}

function syncIngredientImageToFoodList(
  foods: readonly FoodItem[],
  ingredientId: string,
  nextImageUrl: string | undefined,
): FoodItem[] {
  return foods.map((food) => {
    if (!food.ingredients.some((i) => i.ingredientId === ingredientId)) {
      return food;
    }
    return {
      ...food,
      ingredients: food.ingredients.map((ing) => {
        if (ing.ingredientId !== ingredientId) return ing;
        if (nextImageUrl) return { ...ing, imageUrl: nextImageUrl };
        const copy = { ...ing };
        delete copy.imageUrl;
        return copy;
      }),
    };
  });
}

function buildIngredientImageSyncPatch(
  state: IngredientImageMutationContext,
  ingredientId: string,
  nextCatalog: CatalogIngredient[],
  nextImageUrl: string | undefined,
): Partial<IngredientImageMutationContext> {
  const patch: Partial<IngredientImageMutationContext> = { ingredientCatalog: nextCatalog };
  if (state.customFoods) {
    patch.customFoods = syncIngredientImageToFoodList(state.customFoods, ingredientId, nextImageUrl);
  }
  if (state.defaultFoodOverrides) {
    const nextOverrides: DefaultFoodOverrides = {};
    for (const [fId, fItem] of Object.entries(state.defaultFoodOverrides)) {
      nextOverrides[fId] = syncIngredientImageToFoodList([fItem], ingredientId, nextImageUrl)[0];
    }
    patch.defaultFoodOverrides = nextOverrides;
  }
  if (state.days) {
    patch.days = syncIngredientImageToWeeklyPlan(state.days, ingredientId, nextImageUrl);
  }
  return patch;
}

export async function applyIngredientImageMutation(params: {
  ingredientId: string;
  blob: Blob;
  getState: () => IngredientImageMutationContext;
  commit: (patch: Partial<IngredientImageMutationContext>) => void;
  showToast?: (text: string, tone?: 'success' | 'info' | 'error') => void;
  silent?: boolean;
  authUser?: AuthUser | null;
  authScope?: AuthScope;
  isOnline?: () => boolean;
}): Promise<void> {
  const initialState = params.getState();
  const target = initialState.ingredientCatalog.find((i) => i.id === params.ingredientId);
  if (!target) {
    return;
  }

  const useCloudMedia = Boolean(
    params.authUser &&
      params.authScope &&
      params.authScope !== AUTH_CONSTANTS.GUEST_SCOPE &&
      isCloudMealMediaSyncEnabled(),
  );
  const mediaRef =
    useCloudMedia && params.authUser
      ? await activeLocalMealMediaStore.saveMealImageByRef(
          buildCloudIngredientMediaRef(params.authUser.id, params.ingredientId),
          params.blob,
        )
      : await saveLocalIngredientImage(params.ingredientId, params.blob);

  const state = params.getState();
  const nextCatalog = state.ingredientCatalog.map((item) =>
    item.id === params.ingredientId ? { ...item, imageUrl: mediaRef } : item,
  );
  params.commit(buildIngredientImageSyncPatch(state, params.ingredientId, nextCatalog, mediaRef));
  if (!params.silent) {
    params.showToast?.(`Đã cập nhật ảnh cho "${target.name}"!`);
  }
  if (useCloudMedia && params.authUser && params.authScope) {
    void syncUploadedMealImageToCloud({
      userId: params.authUser.id,
      scope: params.authScope,
      foodId: `${MEAL_IMAGE_CONSTANTS.INGREDIENT_STORAGE_KEY_PREFIX}${params.ingredientId}`,
      blob: params.blob,
      isOnline: params.isOnline,
    });
  }
}

const DEFAULT_INGREDIENT_IMAGE_BY_ID: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>();
  for (const food of defaultFoodDb as FoodItem[]) {
    for (const ing of food.ingredients) {
      if (ing.imageUrl && !map.has(ing.ingredientId)) {
        map.set(ing.ingredientId, ing.imageUrl);
      }
    }
  }
  return map;
})();

export async function applyIngredientResetImageMutation(params: {
  ingredientId: string;
  getState: () => IngredientImageMutationContext;
  commit: (patch: Partial<IngredientImageMutationContext>) => void;
  showToast?: (text: string, tone?: 'success' | 'info' | 'error') => void;
  silent?: boolean;
  authUser?: AuthUser | null;
  authScope?: AuthScope;
  isOnline?: () => boolean;
}): Promise<void> {
  const current = params.getState().ingredientCatalog.find((i) => i.id === params.ingredientId);
  await cleanupRemovedIngredientImages({
    ingredientIds: [params.ingredientId],
    previousImageUrls: [current?.imageUrl],
    authUser: params.authUser,
    authScope: params.authScope,
    isOnline: params.isOnline,
  });
  const defaultImageUrl = DEFAULT_INGREDIENT_IMAGE_BY_ID.get(params.ingredientId);
  const state = params.getState();
  const nextCatalog = state.ingredientCatalog.map((item) => {
    if (item.id !== params.ingredientId) return item;
    if (defaultImageUrl) {
      return { ...item, imageUrl: defaultImageUrl };
    }
    const copy = { ...item };
    delete copy.imageUrl;
    return copy;
  });
  params.commit(
    buildIngredientImageSyncPatch(state, params.ingredientId, nextCatalog, defaultImageUrl),
  );
  if (!params.silent) {
    params.showToast?.(
      defaultImageUrl ? 'Đã khôi phục ảnh mặc định' : 'Đã xóa ảnh nguyên liệu',
      'info',
    );
  }
}

export type SourceMealImageBlobResult =
  | { status: 'ok'; blob: Blob }
  | { status: 'missing' }
  | { status: 'retry' };

/**
 * Lấy blob ảnh món ăn từ kho cục bộ (hoặc tải từ bucket riêng tư nếu cần) để sao chép sang vùng công khai.
 */
export async function resolveSourceMealImageBlob(params: {
  foodId: string;
  sourceImageRef: string;
  isOnline?: () => boolean;
}): Promise<SourceMealImageBlobResult> {
  const byRef = await activeLocalMealMediaStore.loadMealImageBlobByRef(params.sourceImageRef);
  if (byRef) {
    return { status: 'ok', blob: byRef };
  }
  const byFoodId = await activeLocalMealMediaStore.loadMealImageBlob(params.foodId);
  if (byFoodId) {
    return { status: 'ok', blob: byFoodId };
  }

  const parsedRemote = parseCloudMealMediaRef(params.sourceImageRef);
  if (parsedRemote && isCloudMealMediaSyncEnabled()) {
    const online = params.isOnline ? params.isOnline() : defaultMediaIsOnline();
    if (!online) {
      return { status: 'retry' };
    }
    const adapter = await resolveCloudMealMediaAdapter();
    if (!adapter.isConfigured()) {
      return { status: 'retry' };
    }
    const downloaded = await adapter.downloadMealImage(parsedRemote.storagePath);
    if (downloaded.ok) {
      await activeLocalMealMediaStore.saveMealImageByRef(params.sourceImageRef, downloaded.blob);
      return { status: 'ok', blob: downloaded.blob };
    }
    if (downloaded.reason === 'not_found') {
      return { status: 'missing' };
    }
    return { status: 'retry' };
  }

  return { status: 'missing' };
}

/**
 * Lấy blob ảnh nguyên liệu từ kho cục bộ (hoặc tải từ bucket riêng tư nếu cần) để sao chép sang vùng công khai.
 */
export async function resolveSourceIngredientImageBlob(params: {
  ingredientId: string;
  sourceImageRef: string;
  isOnline?: () => boolean;
}): Promise<SourceMealImageBlobResult> {
  const byRef = await activeLocalMealMediaStore.loadMealImageBlobByRef(params.sourceImageRef);
  if (byRef) {
    return { status: 'ok', blob: byRef };
  }
  const byIngId = await loadLocalIngredientImageBlob(params.ingredientId);
  if (byIngId) {
    return { status: 'ok', blob: byIngId };
  }

  const parsedRemote = parseCloudIngredientMediaRef(params.sourceImageRef);
  if (parsedRemote && isCloudMealMediaSyncEnabled()) {
    const online = params.isOnline ? params.isOnline() : defaultMediaIsOnline();
    if (!online) {
      return { status: 'retry' };
    }
    const adapter = await resolveCloudMealMediaAdapter();
    if (!adapter.isConfigured()) {
      return { status: 'retry' };
    }
    const downloaded = await adapter.downloadMealImage(parsedRemote.storagePath);
    if (downloaded.ok) {
      await activeLocalMealMediaStore.saveMealImageByRef(params.sourceImageRef, downloaded.blob);
      return { status: 'ok', blob: downloaded.blob };
    }
    if (downloaded.reason === 'not_found') {
      return { status: 'missing' };
    }
    return { status: 'retry' };
  }

  return { status: 'missing' };
}
