import { CLOUD_SYNC_CONSTANTS } from '../config/constants';
import { ENV, isSupabaseConfigured } from '../config/env';
import {
  isLikelyNetworkOfflineError,
  type CloudPullResult,
  type CloudPushResult,
  type CloudSyncAdapter,
} from '../core/cloud-sync';
import { hydratePersistedAppState, type PersistedAppState } from '../storage/app-storage';
import { getSharedSupabaseClient } from './supabase-client';

export interface SupabaseUserStateRow {
  user_id: string;
  schema_version: number;
  state: unknown;
  updated_at?: string | null;
}

export interface SupabaseDbClientLike {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        maybeSingle: () => Promise<{
          data: SupabaseUserStateRow | null;
          error: { message: string } | null;
        }>;
      };
    };
    upsert: (
      values: {
        user_id: string;
        schema_version: number;
        state: PersistedAppState;
        updated_at: string;
      },
      options?: { onConflict?: string },
    ) => {
      select: (columns: string) => {
        single: () => Promise<{
          data: { updated_at?: string | null } | null;
          error: { message: string } | null;
        }>;
      };
    };
  };
}

export interface SupabaseCloudSyncAdapterOptions {
  url?: string;
  anonKey?: string;
  isOnline?: () => boolean;
  clientFactory?: (url: string, anonKey: string) => Promise<SupabaseDbClientLike>;
}

function defaultIsOnline(): boolean {
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

async function defaultDbClientFactory(url: string, anonKey: string): Promise<SupabaseDbClientLike> {
  return (await getSharedSupabaseClient(url, anonKey)) as SupabaseDbClientLike;
}

export function createSupabaseCloudSyncAdapter(
  options?: SupabaseCloudSyncAdapterOptions,
): CloudSyncAdapter {
  const url = (options?.url ?? ENV.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = (options?.anonKey ?? ENV.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const isOnline = options?.isOnline ?? defaultIsOnline;
  const clientFactory = options?.clientFactory ?? defaultDbClientFactory;

  let cachedClientPromise: Promise<SupabaseDbClientLike> | null = null;

  const isConfigured = () =>
    isSupabaseConfigured({
      VITE_SUPABASE_URL: url,
      VITE_SUPABASE_ANON_KEY: anonKey,
    });

  const getClient = async (): Promise<SupabaseDbClientLike | null> => {
    if (!isConfigured()) return null;
    if (!cachedClientPromise) {
      cachedClientPromise = clientFactory(url, anonKey);
    }
    return cachedClientPromise;
  };

  return {
    isConfigured,

    async pullSnapshot(userId: string): Promise<CloudPullResult> {
      if (!isConfigured()) {
        return { ok: false, reason: 'unconfigured', error: CLOUD_SYNC_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const client = await getClient();
        if (!client) {
          return { ok: false, reason: 'unconfigured', error: CLOUD_SYNC_CONSTANTS.UNCONFIGURED_MESSAGE };
        }
        const { data, error } = await client
          .from(CLOUD_SYNC_CONSTANTS.TABLE_NAME)
          .select('user_id, schema_version, state, updated_at')
          .eq('user_id', userId)
          .maybeSingle();

        if (error) {
          if (isLikelyNetworkOfflineError(error.message) || !isOnline()) {
            return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
          }
          return { ok: false, reason: 'error', error: error.message };
        }

        if (!data) {
          return { ok: true, snapshot: null };
        }

        const hydrated = hydratePersistedAppState(data.state);
        if (!hydrated) {
          return {
            ok: false,
            reason: 'error',
            error: 'Dữ liệu đám mây không hợp lệ với phiên bản ứng dụng hiện tại.',
          };
        }

        return {
          ok: true,
          snapshot: {
            state: hydrated,
            updatedAt: data.updated_at ?? null,
          },
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (isLikelyNetworkOfflineError(message) || !isOnline()) {
          return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
        }
        return { ok: false, reason: 'error', error: message || 'Không thể tải dữ liệu đám mây.' };
      }
    },

    async pushSnapshot(userId: string, state: PersistedAppState): Promise<CloudPushResult> {
      if (!isConfigured()) {
        return { ok: false, reason: 'unconfigured', error: CLOUD_SYNC_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      const nowIso = new Date().toISOString();
      try {
        const client = await getClient();
        if (!client) {
          return { ok: false, reason: 'unconfigured', error: CLOUD_SYNC_CONSTANTS.UNCONFIGURED_MESSAGE };
        }

        const { data, error } = await client
          .from(CLOUD_SYNC_CONSTANTS.TABLE_NAME)
          .upsert(
            {
              user_id: userId,
              schema_version: state.schemaVersion,
              state,
              updated_at: nowIso,
            },
            { onConflict: 'user_id' },
          )
          .select('updated_at')
          .single();

        if (error) {
          if (isLikelyNetworkOfflineError(error.message) || !isOnline()) {
            return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
          }
          return { ok: false, reason: 'error', error: error.message };
        }

        return { ok: true, updatedAt: data?.updated_at ?? nowIso };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (isLikelyNetworkOfflineError(message) || !isOnline()) {
          return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
        }
        return { ok: false, reason: 'error', error: message || 'Không thể đồng bộ lên đám mây.' };
      }
    },
  };
}

let defaultCloudSyncAdapter: CloudSyncAdapter | null = null;

export function getDefaultSupabaseCloudSyncAdapter(): CloudSyncAdapter {
  if (!defaultCloudSyncAdapter) {
    defaultCloudSyncAdapter = createSupabaseCloudSyncAdapter();
  }
  return defaultCloudSyncAdapter;
}
