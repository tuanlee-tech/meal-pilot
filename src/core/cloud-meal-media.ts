import { MEAL_IMAGE_CONSTANTS } from '../config/constants';
import type { PersistedAppState } from '../storage/app-storage';
import type { AuthScope } from './auth-scope';
import { isLocalMealMediaRef, parseLocalMealMediaFoodId } from './meal-image';

export const CLOUD_MEAL_MEDIA_CONSTANTS = {
  BUCKET_NAME: 'meal-images',
  CACHE_CONTROL_SECONDS: '3600',
  QUEUE_KEY_PREFIX: 'fitmacro_cloud_media_queue_v1:',
  OFFLINE_MESSAGE: 'Thiết bị đang ngoại tuyến. Ảnh đã lưu cục bộ và sẽ tự đồng bộ khi có mạng.',
  UNCONFIGURED_MESSAGE: 'Chưa cấu hình Supabase Storage. Ảnh đang được lưu cục bộ trên thiết bị.',
} as const;

export type MealMediaUploadResult =
  | { ok: true; path: string }
  | { ok: false; reason: 'unconfigured' | 'offline' | 'error'; error: string };

export type MealMediaDownloadResult =
  | { ok: true; blob: Blob }
  | { ok: false; reason: 'unconfigured' | 'offline' | 'not_found' | 'error'; error: string };

export type MealMediaDeleteResult =
  | { ok: true }
  | { ok: false; reason: 'unconfigured' | 'offline' | 'error'; error: string };

export interface CloudMealMediaAdapter {
  isConfigured: () => boolean;
  uploadMealImage: (userId: string, foodId: string, blob: Blob) => Promise<MealMediaUploadResult>;
  downloadMealImage: (storagePath: string) => Promise<MealMediaDownloadResult>;
  deleteMealImage: (storagePath: string) => Promise<MealMediaDeleteResult>;
}

export interface ParsedCloudMealMediaRef {
  userId: string;
  foodId: string;
  storagePath: string;
}

export interface PendingMealMediaQueue {
  uploads: string[];
  deletes: string[];
}

export interface MediaQueueStorageLike {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

function isSafePathSegment(segment: string): boolean {
  if (!segment) return false;
  if (segment === '.' || segment === '..') return false;
  if (segment.includes('/') || segment.includes('\\') || segment.includes('..')) return false;
  return true;
}

/**
 * Tạo đường dẫn file trên Supabase Storage: `<userId>/<foodId>.webp`.
 */
export function buildMealImageStoragePath(userId: string, foodId: string): string {
  const cleanUserId = userId.trim();
  const cleanFoodId = foodId.trim();
  if (!isSafePathSegment(cleanUserId) || !isSafePathSegment(cleanFoodId)) {
    throw new Error('Định danh userId hoặc foodId không hợp lệ cho đường dẫn Storage.');
  }
  return `${cleanUserId}/${cleanFoodId}${MEAL_IMAGE_CONSTANTS.FORMAT_EXTENSION}`;
}

/**
 * Tạo tham chiếu media đồng bộ đám mây: `media:<userId>/<foodId>.webp`.
 */
export function buildCloudMealMediaRef(userId: string, foodId: string): string {
  return `${MEAL_IMAGE_CONSTANTS.LOCAL_MEDIA_PREFIX}${buildMealImageStoragePath(userId, foodId)}`;
}

/**
 * Phân tích tham chiếu `media:<userId>/<foodId>.webp`; trả về `null` nếu là ref cục bộ `media:<foodId>` hoặc không hợp lệ.
 */
export function parseCloudMealMediaRef(imageUrl: string | undefined): ParsedCloudMealMediaRef | null {
  if (!isLocalMealMediaRef(imageUrl)) {
    return null;
  }
  const rawPath = imageUrl.slice(MEAL_IMAGE_CONSTANTS.LOCAL_MEDIA_PREFIX.length).trim();
  const parts = rawPath.split('/');
  if (parts.length !== 2) {
    return null;
  }
  const [userId, fileName] = parts;
  const ext = MEAL_IMAGE_CONSTANTS.FORMAT_EXTENSION;
  if (!isSafePathSegment(userId) || !fileName.endsWith(ext)) {
    return null;
  }
  const foodId = fileName.slice(0, fileName.length - ext.length);
  if (!isSafePathSegment(foodId)) {
    return null;
  }
  return {
    userId,
    foodId,
    storagePath: `${userId}/${foodId}${ext}`,
  };
}

export function isCloudMealMediaRef(imageUrl: string | undefined): boolean {
  return parseCloudMealMediaRef(imageUrl) !== null;
}

export function isLocalOnlyMealMediaRef(imageUrl: string | undefined): boolean {
  return isLocalMealMediaRef(imageUrl) && !isCloudMealMediaRef(imageUrl);
}

/**
 * Thu thập danh sách `foodId` đang tham chiếu ảnh cục bộ `media:<foodId>` (chưa gắn `<userId>/...`) trong state.
 */
export function collectLocalOnlyMealMediaFoodIds(
  state: Pick<PersistedAppState, 'customFoods' | 'defaultFoodOverrides' | 'days'>,
): string[] {
  const seen = new Set<string>();
  const inspect = (imageUrl: string | undefined) => {
    if (!isLocalOnlyMealMediaRef(imageUrl)) return;
    const foodId = parseLocalMealMediaFoodId(imageUrl);
    if (foodId) seen.add(foodId);
  };

  for (const food of state.customFoods) {
    inspect(food.imageUrl);
  }
  for (const food of Object.values(state.defaultFoodOverrides)) {
    inspect(food?.imageUrl);
  }
  for (const day of state.days) {
    for (const meal of day.meals) {
      inspect(meal.imageUrl);
    }
  }
  return Array.from(seen);
}

/**
 * Thu thập danh sách đường dẫn Storage `<userId>/<foodId>.webp` trong state.
 */
export function collectCloudMealMediaPaths(
  state: Pick<PersistedAppState, 'customFoods' | 'defaultFoodOverrides' | 'days'>,
): string[] {
  const seen = new Set<string>();
  const inspect = (imageUrl: string | undefined) => {
    const parsed = parseCloudMealMediaRef(imageUrl);
    if (parsed) seen.add(parsed.storagePath);
  };

  for (const food of state.customFoods) {
    inspect(food.imageUrl);
  }
  for (const food of Object.values(state.defaultFoodOverrides)) {
    inspect(food?.imageUrl);
  }
  for (const day of state.days) {
    for (const meal of day.meals) {
      inspect(meal.imageUrl);
    }
  }
  return Array.from(seen);
}

/**
 * Thay thế bất biến `imageUrl` theo bảng ánh xạ `replacements` trên `customFoods`, `defaultFoodOverrides`, `days`.
 */
export function rewriteStateMealMediaRefs<
  T extends Pick<PersistedAppState, 'customFoods' | 'defaultFoodOverrides' | 'days'>,
>(state: T, replacements: Record<string, string>): T {
  const entries = Object.keys(replacements);
  if (entries.length === 0) {
    return state;
  }

  let changed = false;

  const nextCustomFoods = state.customFoods.map((food) => {
    const nextUrl = food.imageUrl ? replacements[food.imageUrl] : undefined;
    if (!nextUrl || nextUrl === food.imageUrl) return food;
    changed = true;
    return { ...food, imageUrl: nextUrl };
  });

  const nextOverrides = { ...state.defaultFoodOverrides };
  for (const [foodId, override] of Object.entries(state.defaultFoodOverrides)) {
    if (!override) continue;
    const nextUrl = override.imageUrl ? replacements[override.imageUrl] : undefined;
    if (nextUrl && nextUrl !== override.imageUrl) {
      changed = true;
      nextOverrides[foodId] = { ...override, imageUrl: nextUrl };
    }
  }

  const nextDays = state.days.map((day) => {
    let dayChanged = false;
    const nextMeals = day.meals.map((meal) => {
      const nextUrl = meal.imageUrl ? replacements[meal.imageUrl] : undefined;
      if (!nextUrl || nextUrl === meal.imageUrl) return meal;
      dayChanged = true;
      return { ...meal, imageUrl: nextUrl };
    });
    if (!dayChanged) return day;
    changed = true;
    return { ...day, meals: nextMeals };
  });

  if (!changed) {
    return state;
  }

  return {
    ...state,
    customFoods: nextCustomFoods,
    defaultFoodOverrides: nextOverrides,
    days: nextDays,
  };
}

export function isStorageNotFoundError(message?: string | null, statusCode?: number): boolean {
  if (statusCode === 404) return true;
  const lower = (message ?? '').toLowerCase();
  return lower.includes('not found') || lower.includes('404');
}

export function resolveMediaQueueStorageKey(scope: AuthScope): string {
  return `${CLOUD_MEAL_MEDIA_CONSTANTS.QUEUE_KEY_PREFIX}${scope}`;
}

export async function readPendingMealMediaQueue(
  adapter: MediaQueueStorageLike,
  scope: AuthScope,
): Promise<PendingMealMediaQueue> {
  try {
    const raw = await adapter.getItem(resolveMediaQueueStorageKey(scope));
    if (!raw) return { uploads: [], deletes: [] };
    const parsed = JSON.parse(raw) as Partial<PendingMealMediaQueue>;
    return {
      uploads: Array.isArray(parsed.uploads)
        ? parsed.uploads.filter((v): v is string => typeof v === 'string' && v.length > 0)
        : [],
      deletes: Array.isArray(parsed.deletes)
        ? parsed.deletes.filter((v): v is string => typeof v === 'string' && v.length > 0)
        : [],
    };
  } catch {
    return { uploads: [], deletes: [] };
  }
}

export async function writePendingMealMediaQueue(
  adapter: MediaQueueStorageLike,
  scope: AuthScope,
  queue: PendingMealMediaQueue,
): Promise<void> {
  try {
    await adapter.setItem(resolveMediaQueueStorageKey(scope), JSON.stringify(queue));
  } catch {
    // Bỏ qua lỗi lưu hàng đợi cục bộ để không gián đoạn luồng chính
  }
}

export function enqueueMediaUpload(
  queue: PendingMealMediaQueue,
  foodId: string,
  userId?: string,
): PendingMealMediaQueue {
  const uploads = queue.uploads.includes(foodId) ? queue.uploads : [...queue.uploads, foodId];
  const targetDeletePath = userId ? buildMealImageStoragePath(userId, foodId) : null;
  const deletes = targetDeletePath
    ? queue.deletes.filter((path) => path !== targetDeletePath)
    : queue.deletes;
  return { uploads, deletes };
}

export function dequeueMediaUpload(
  queue: PendingMealMediaQueue,
  foodId: string,
): PendingMealMediaQueue {
  return {
    uploads: queue.uploads.filter((id) => id !== foodId),
    deletes: queue.deletes,
  };
}

export function enqueueMediaDelete(
  queue: PendingMealMediaQueue,
  storagePath: string,
  foodId?: string,
): PendingMealMediaQueue {
  const deletes = queue.deletes.includes(storagePath)
    ? queue.deletes
    : [...queue.deletes, storagePath];
  const uploads = foodId ? queue.uploads.filter((id) => id !== foodId) : queue.uploads;
  return { uploads, deletes };
}

export function dequeueMediaDelete(
  queue: PendingMealMediaQueue,
  storagePath: string,
): PendingMealMediaQueue {
  return {
    uploads: queue.uploads,
    deletes: queue.deletes.filter((p) => p !== storagePath),
  };
}
