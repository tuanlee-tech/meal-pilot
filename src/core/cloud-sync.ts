import { CLOUD_SYNC_CONSTANTS } from '../config/constants';
import type { PersistedAppState } from '../storage/app-storage';
import type { AuthScope } from './auth-scope';
import {
  formatSyncStatusView,
  type CloudSyncStatus,
  type SyncStatusView,
} from './cloud-sync-status';
import { hasExistingUserData } from './onboarding';

export { formatSyncStatusView, type CloudSyncStatus, type SyncStatusView };

export interface CloudStateSnapshot {
  state: PersistedAppState;
  updatedAt: string | null;
}

export type CloudPullResult =
  | { ok: true; snapshot: CloudStateSnapshot | null }
  | { ok: false; reason: 'unconfigured' | 'offline' | 'error'; error: string };

export type CloudPushResult =
  | { ok: true; updatedAt: string }
  | { ok: false; reason: 'unconfigured' | 'offline' | 'error'; error: string };

export interface CloudSyncAdapter {
  isConfigured: () => boolean;
  pullSnapshot: (userId: string) => Promise<CloudPullResult>;
  pushSnapshot: (userId: string, state: PersistedAppState) => Promise<CloudPushResult>;
}

export interface LocalSyncMeta {
  dirty: boolean;
  lastSyncedAt: string | null;
  localUpdatedAt: string | null;
}

export type CloudSyncDecision =
  | { action: 'hydrate_remote'; state: PersistedAppState; syncedAt: string | null }
  | { action: 'push_local_user'; state: PersistedAppState }
  | { action: 'merge_guest_to_cloud'; state: PersistedAppState }
  | { action: 'use_fresh_local' };

export interface CloudSyncTimerHost {
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

export interface CloudSyncScheduler<T> {
  schedule: (payload: T) => void;
  flushNow: () => Promise<void>;
  cancel: () => void;
  hasPending: () => boolean;
}

export interface SyncMetaStorageLike {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

const DEFAULT_SYNC_META: LocalSyncMeta = {
  dirty: false,
  lastSyncedAt: null,
  localUpdatedAt: null,
};

function hasMeaningfulState(state: PersistedAppState | null | undefined): state is PersistedAppState {
  if (!state) return false;
  return state.onboardingCompleted || hasExistingUserData(state);
}

/**
 * Quyết định hướng đồng bộ ban đầu khi người dùng đăng nhập hoặc mở app với session sẵn có.
 */
export function resolveInitialCloudSyncDecision(input: {
  remote: CloudStateSnapshot | null;
  localUserState: PersistedAppState | null;
  localMeta: LocalSyncMeta;
  guestState: PersistedAppState | null;
  allowGuestMerge: boolean;
}): CloudSyncDecision {
  const { remote, localUserState, localMeta, guestState, allowGuestMerge } = input;

  if (remote !== null) {
    const localHasData = hasMeaningfulState(localUserState);
    const localIsNewerOrEqual =
      !remote.updatedAt || !localMeta.localUpdatedAt || localMeta.localUpdatedAt >= remote.updatedAt;

    if (localMeta.dirty && localHasData && localIsNewerOrEqual) {
      return { action: 'push_local_user', state: localUserState };
    }
    return {
      action: 'hydrate_remote',
      state: remote.state,
      syncedAt: remote.updatedAt,
    };
  }

  if (hasMeaningfulState(localUserState)) {
    return { action: 'push_local_user', state: localUserState };
  }

  if (allowGuestMerge && hasMeaningfulState(guestState)) {
    return { action: 'merge_guest_to_cloud', state: guestState };
  }

  return { action: 'use_fresh_local' };
}

/**
 * Bộ lập lịch đồng bộ nền có debounce và gom các chỉnh sửa phát sinh trong lúc đang upload.
 */
export function createCloudSyncScheduler<T>(options: {
  debounceMs?: number;
  host?: CloudSyncTimerHost;
  onSync: (payload: T) => Promise<void>;
}): CloudSyncScheduler<T> {
  const debounceMs = options.debounceMs ?? CLOUD_SYNC_CONSTANTS.DEBOUNCE_MS;
  const host: CloudSyncTimerHost = options.host ?? {
    setTimeout: (cb, ms) => globalThis.setTimeout(cb, ms),
    clearTimeout: (id) => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>),
  };

  let timerHandle: unknown = null;
  let pendingPayload: T | null = null;
  let inFlightPromise: Promise<void> | null = null;
  let needsFollowUp = false;
  let epoch = 0;

  const clearTimer = () => {
    if (timerHandle !== null) {
      host.clearTimeout(timerHandle);
      timerHandle = null;
    }
  };

  const runSync = async (): Promise<void> => {
    if (pendingPayload === null) return;
    if (inFlightPromise) {
      needsFollowUp = true;
      await inFlightPromise;
      return;
    }

    const runEpoch = epoch;
    const payloadToSync = pendingPayload;
    pendingPayload = null;
    needsFollowUp = false;

    const currentRun = (async () => {
      try {
        await options.onSync(payloadToSync);
      } finally {
        inFlightPromise = null;
        if (runEpoch === epoch && (needsFollowUp || pendingPayload !== null)) {
          needsFollowUp = false;
          scheduleTimer();
        }
      }
    })();

    inFlightPromise = currentRun;
    await currentRun;
  };

  const scheduleTimer = () => {
    clearTimer();
    timerHandle = host.setTimeout(() => {
      timerHandle = null;
      void runSync();
    }, debounceMs);
  };

  return {
    schedule(payload: T) {
      pendingPayload = payload;
      if (inFlightPromise) {
        needsFollowUp = true;
        return;
      }
      scheduleTimer();
    },
    async flushNow() {
      clearTimer();
      await runSync();
    },
    cancel() {
      epoch += 1;
      clearTimer();
      pendingPayload = null;
      needsFollowUp = false;
    },
    hasPending() {
      return pendingPayload !== null || timerHandle !== null || inFlightPromise !== null;
    },
  };
}

export function isLikelyNetworkOfflineError(message?: string | null): boolean {
  const lower = (message ?? '').toLowerCase();
  if (!lower) return false;
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('err_internet_disconnected') ||
    lower.includes('offline')
  );
}

export function resolveSyncMetaStorageKey(scope: AuthScope): string {
  return `${CLOUD_SYNC_CONSTANTS.SYNC_META_KEY_PREFIX}${scope}`;
}

export async function readLocalSyncMeta(
  adapter: SyncMetaStorageLike,
  scope: AuthScope,
): Promise<LocalSyncMeta> {
  try {
    const raw = await adapter.getItem(resolveSyncMetaStorageKey(scope));
    if (!raw) return { ...DEFAULT_SYNC_META };
    const parsed = JSON.parse(raw) as Partial<LocalSyncMeta>;
    return {
      dirty: Boolean(parsed.dirty),
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
      localUpdatedAt: typeof parsed.localUpdatedAt === 'string' ? parsed.localUpdatedAt : null,
    };
  } catch {
    return { ...DEFAULT_SYNC_META };
  }
}

export async function writeLocalSyncMeta(
  adapter: SyncMetaStorageLike,
  scope: AuthScope,
  meta: LocalSyncMeta,
): Promise<void> {
  try {
    await adapter.setItem(resolveSyncMetaStorageKey(scope), JSON.stringify(meta));
  } catch {
    // Bỏ qua lỗi lưu metadata cục bộ để không làm gián đoạn thao tác chính
  }
}

export {};
