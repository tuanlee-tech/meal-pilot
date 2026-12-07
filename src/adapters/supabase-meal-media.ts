import { MEAL_IMAGE_CONSTANTS } from '../config/constants';
import { ENV, isSupabaseConfigured } from '../config/env';
import {
  buildMealImageStoragePath,
  CLOUD_MEAL_MEDIA_CONSTANTS,
  isStorageNotFoundError,
  type CloudMealMediaAdapter,
  type MealMediaDeleteResult,
  type MealMediaDownloadResult,
  type MealMediaUploadResult,
} from '../core/cloud-meal-media';
import { isLikelyNetworkOfflineError } from '../core/cloud-sync';
import { getSharedSupabaseClient } from './supabase-client';

export interface SupabaseStorageErrorLike {
  message: string;
  statusCode?: number;
}

export interface SupabaseStorageBucketLike {
  upload: (
    path: string,
    fileBody: Blob,
    options?: { contentType?: string; cacheControl?: string; upsert?: boolean },
  ) => Promise<{ data: { path?: string } | null; error: SupabaseStorageErrorLike | null }>;
  download: (
    path: string,
  ) => Promise<{ data: Blob | null; error: SupabaseStorageErrorLike | null }>;
  remove: (
    paths: string[],
  ) => Promise<{ data: unknown[] | null; error: SupabaseStorageErrorLike | null }>;
}

export interface SupabaseStorageClientLike {
  storage: {
    from: (bucket: string) => SupabaseStorageBucketLike;
  };
}

export interface SupabaseMealMediaAdapterOptions {
  url?: string;
  anonKey?: string;
  isOnline?: () => boolean;
  clientFactory?: (url: string, anonKey: string) => Promise<SupabaseStorageClientLike>;
}

function defaultIsOnline(): boolean {
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

async function defaultStorageClientFactory(
  url: string,
  anonKey: string,
): Promise<SupabaseStorageClientLike> {
  return (await getSharedSupabaseClient(url, anonKey)) as SupabaseStorageClientLike;
}

export function createSupabaseMealMediaAdapter(
  options?: SupabaseMealMediaAdapterOptions,
): CloudMealMediaAdapter {
  const url = (options?.url ?? ENV.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = (options?.anonKey ?? ENV.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const isOnline = options?.isOnline ?? defaultIsOnline;
  const clientFactory = options?.clientFactory ?? defaultStorageClientFactory;

  let cachedClientPromise: Promise<SupabaseStorageClientLike> | null = null;

  const isConfigured = () =>
    isSupabaseConfigured({
      VITE_SUPABASE_URL: url,
      VITE_SUPABASE_ANON_KEY: anonKey,
    });

  const getClient = async (): Promise<SupabaseStorageClientLike | null> => {
    if (!isConfigured()) return null;
    if (!cachedClientPromise) {
      cachedClientPromise = clientFactory(url, anonKey);
    }
    return cachedClientPromise;
  };

  return {
    isConfigured,

    async uploadMealImage(
      userId: string,
      foodId: string,
      blob: Blob,
    ): Promise<MealMediaUploadResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: CLOUD_MEAL_MEDIA_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return {
          ok: false,
          reason: 'offline',
          error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
        };
      }

      const storagePath = buildMealImageStoragePath(userId, foodId);
      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: CLOUD_MEAL_MEDIA_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const { data, error } = await client.storage
          .from(CLOUD_MEAL_MEDIA_CONSTANTS.BUCKET_NAME)
          .upload(storagePath, blob, {
            contentType: MEAL_IMAGE_CONSTANTS.CUSTOM_WEBP_MIME,
            cacheControl: CLOUD_MEAL_MEDIA_CONSTANTS.CACHE_CONTROL_SECONDS,
            upsert: true,
          });

        if (error) {
          if (isLikelyNetworkOfflineError(error.message) || !isOnline()) {
            return {
              ok: false,
              reason: 'offline',
              error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
            };
          }
          return { ok: false, reason: 'error', error: error.message };
        }

        return { ok: true, path: data?.path ?? storagePath };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (isLikelyNetworkOfflineError(message) || !isOnline()) {
          return {
            ok: false,
            reason: 'offline',
            error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
          };
        }
        return { ok: false, reason: 'error', error: message || 'Không thể tải ảnh lên đám mây.' };
      }
    },

    async downloadMealImage(storagePath: string): Promise<MealMediaDownloadResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: CLOUD_MEAL_MEDIA_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return {
          ok: false,
          reason: 'offline',
          error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
        };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: CLOUD_MEAL_MEDIA_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const { data, error } = await client.storage
          .from(CLOUD_MEAL_MEDIA_CONSTANTS.BUCKET_NAME)
          .download(storagePath);

        if (error) {
          if (isStorageNotFoundError(error.message, error.statusCode)) {
            return { ok: false, reason: 'not_found', error: error.message };
          }
          if (isLikelyNetworkOfflineError(error.message) || !isOnline()) {
            return {
              ok: false,
              reason: 'offline',
              error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
            };
          }
          return { ok: false, reason: 'error', error: error.message };
        }

        if (!data) {
          return { ok: false, reason: 'not_found', error: 'Không tìm thấy ảnh trên đám mây.' };
        }

        return { ok: true, blob: data };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (isLikelyNetworkOfflineError(message) || !isOnline()) {
          return {
            ok: false,
            reason: 'offline',
            error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
          };
        }
        return { ok: false, reason: 'error', error: message || 'Không thể tải ảnh từ đám mây.' };
      }
    },

    async deleteMealImage(storagePath: string): Promise<MealMediaDeleteResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: CLOUD_MEAL_MEDIA_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return {
          ok: false,
          reason: 'offline',
          error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
        };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: CLOUD_MEAL_MEDIA_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const { error } = await client.storage
          .from(CLOUD_MEAL_MEDIA_CONSTANTS.BUCKET_NAME)
          .remove([storagePath]);

        if (error) {
          if (isStorageNotFoundError(error.message, error.statusCode)) {
            return { ok: true };
          }
          if (isLikelyNetworkOfflineError(error.message) || !isOnline()) {
            return {
              ok: false,
              reason: 'offline',
              error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
            };
          }
          return { ok: false, reason: 'error', error: error.message };
        }

        return { ok: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (isLikelyNetworkOfflineError(message) || !isOnline()) {
          return {
            ok: false,
            reason: 'offline',
            error: CLOUD_MEAL_MEDIA_CONSTANTS.OFFLINE_MESSAGE,
          };
        }
        return { ok: false, reason: 'error', error: message || 'Không thể xóa ảnh trên đám mây.' };
      }
    },
  };
}

let defaultMealMediaAdapter: CloudMealMediaAdapter | null = null;

export function getDefaultSupabaseMealMediaAdapter(): CloudMealMediaAdapter {
  if (!defaultMealMediaAdapter) {
    defaultMealMediaAdapter = createSupabaseMealMediaAdapter();
  }
  return defaultMealMediaAdapter;
}
