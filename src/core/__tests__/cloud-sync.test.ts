import { describe, expect, it, vi } from 'vitest';
import migrationSql from '../../../supabase/migrations/20261207_create_user_app_states.sql?raw';
import { createDefaultAppState } from '../../storage/app-storage';
import {
  createCloudSyncScheduler,
  formatSyncStatusView,
  isLikelyNetworkOfflineError,
  readLocalSyncMeta,
  resolveInitialCloudSyncDecision,
  resolveSyncMetaStorageKey,
  writeLocalSyncMeta,
} from '../cloud-sync';

describe('cloud-sync pure core', () => {
  it('SQL migration định nghĩa bảng user_app_states và bật RLS theo auth.uid() = user_id', () => {
    const sql = migrationSql.toLowerCase();
    expect(sql).toContain('user_app_states');
    expect(sql).toContain('enable row level security');
    expect(sql).toContain('auth.uid() = user_id');
  });

  it('resolveInitialCloudSyncDecision: gộp dữ liệu Khách lên cloud khi tài khoản mới chưa có bản ghi trên đám mây', () => {
    const guestState = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    guestState.onboardingCompleted = true;
    guestState.baselineCheckpoint = {
      weightKg: 82,
      bodyFatPct: 24,
      capturedAt: '2026-12-07',
      targetWeightKg: 70,
    };

    const decision = resolveInitialCloudSyncDecision({
      remote: null,
      localUserState: null,
      localMeta: { dirty: false, lastSyncedAt: null, localUpdatedAt: null },
      guestState,
      allowGuestMerge: true,
    });

    expect(decision).toEqual({
      action: 'merge_guest_to_cloud',
      state: guestState,
    });
  });

  it('resolveInitialCloudSyncDecision: tải bản đám mây về hydrate khi tài khoản đã có dữ liệu trên cloud', () => {
    const guestState = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    guestState.onboardingCompleted = true;
    guestState.baselineCheckpoint = {
      weightKg: 82,
      bodyFatPct: 24,
      capturedAt: '2026-12-07',
      targetWeightKg: 70,
    };

    const remoteState = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    remoteState.onboardingCompleted = true;
    remoteState.baselineCheckpoint = {
      weightKg: 65,
      bodyFatPct: 19,
      capturedAt: '2026-12-01',
      targetWeightKg: 62,
    };

    const decision = resolveInitialCloudSyncDecision({
      remote: { state: remoteState, updatedAt: '2026-12-07T10:00:00.000Z' },
      localUserState: null,
      localMeta: { dirty: false, lastSyncedAt: null, localUpdatedAt: null },
      guestState,
      allowGuestMerge: true,
    });

    expect(decision).toEqual({
      action: 'hydrate_remote',
      state: remoteState,
      syncedAt: '2026-12-07T10:00:00.000Z',
    });
  });

  it('resolveInitialCloudSyncDecision: ưu tiên đẩy bản local user nếu đang dirty mới hơn bản cloud (offline-first)', () => {
    const remoteState = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    remoteState.onboardingCompleted = true;

    const localUserState = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    localUserState.onboardingCompleted = true;
    localUserState.profile.weightKg = 73;

    const decision = resolveInitialCloudSyncDecision({
      remote: { state: remoteState, updatedAt: '2026-12-07T09:00:00.000Z' },
      localUserState,
      localMeta: {
        dirty: true,
        lastSyncedAt: '2026-12-07T09:00:00.000Z',
        localUpdatedAt: '2026-12-07T09:30:00.000Z',
      },
      guestState: null,
      allowGuestMerge: false,
    });

    expect(decision).toEqual({
      action: 'push_local_user',
      state: localUserState,
    });
  });

  it('createCloudSyncScheduler: debounce nhiều thay đổi liên tiếp và gom thay đổi phát sinh lúc đang upload', async () => {
    vi.useFakeTimers();
    try {
      let resolveFirstUpload: (() => void) | undefined;
      const uploadedWeights: number[] = [];

      const scheduler = createCloudSyncScheduler<number>({
        debounceMs: 500,
        onSync: (weight) => {
          uploadedWeights.push(weight);
          if (uploadedWeights.length === 1) {
            return new Promise<void>((resolve) => {
              resolveFirstUpload = resolve;
            });
          }
          return Promise.resolve();
        },
      });

      scheduler.schedule(80);
      scheduler.schedule(79);
      scheduler.schedule(78);
      expect(uploadedWeights).toEqual([]);

      await vi.advanceTimersByTimeAsync(500);
      expect(uploadedWeights).toEqual([78]);

      // Thay đổi mới phát sinh trong lúc đang upload 78
      scheduler.schedule(77);
      resolveFirstUpload?.();
      await vi.advanceTimersByTimeAsync(500);

      expect(uploadedWeights).toEqual([78, 77]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('isLikelyNetworkOfflineError nhận diện lỗi mạng phổ biến', () => {
    expect(isLikelyNetworkOfflineError('Failed to fetch')).toBe(true);
    expect(isLikelyNetworkOfflineError('NetworkError when attempting to fetch resource')).toBe(true);
    expect(isLikelyNetworkOfflineError('JWT expired')).toBe(false);
  });

  it('readLocalSyncMeta & writeLocalSyncMeta lưu và đọc metadata theo scope', async () => {
    const store: Record<string, string> = {};
    const adapter = {
      getItem: async (key: string) => store[key] ?? null,
      setItem: async (key: string, value: string) => {
        store[key] = value;
      },
    };

    expect(resolveSyncMetaStorageKey('user:u1')).toContain('user:u1');
    expect(await readLocalSyncMeta(adapter, 'user:u1')).toEqual({
      dirty: false,
      lastSyncedAt: null,
      localUpdatedAt: null,
    });

    await writeLocalSyncMeta(adapter, 'user:u1', {
      dirty: true,
      lastSyncedAt: '2026-12-07T10:00:00.000Z',
      localUpdatedAt: '2026-12-07T10:05:00.000Z',
    });

    expect(await readLocalSyncMeta(adapter, 'user:u1')).toEqual({
      dirty: true,
      lastSyncedAt: '2026-12-07T10:00:00.000Z',
      localUpdatedAt: '2026-12-07T10:05:00.000Z',
    });
  });

  it('formatSyncStatusView trả về nhãn tiếng Việt sạch, không chứa ký tự nhiễu', () => {
    const synced = formatSyncStatusView({
      status: 'synced',
      lastSyncedAt: '2026-12-07T10:15:00.000Z',
      syncError: null,
      syncPending: false,
      configured: true,
    });
    expect(synced.label).toBe('Đã đồng bộ');
    expect(synced.tone).toBe('synced');

    const syncing = formatSyncStatusView({
      status: 'syncing',
      lastSyncedAt: null,
      syncError: null,
      syncPending: true,
      configured: true,
    });
    expect(syncing.label).toBe('Đang đồng bộ');

    const offline = formatSyncStatusView({
      status: 'offline',
      lastSyncedAt: null,
      syncError: null,
      syncPending: true,
      configured: true,
    });
    expect(offline.label).toBe('Ngoại tuyến');
    expect(offline.detail).toContain('tự đồng bộ khi có mạng');
    expect(`${synced.label}${synced.detail}${offline.detail}`).not.toMatch(/[•·→↗✓]/);
    expect(`${synced.label}${synced.detail}${offline.detail}`).not.toMatch(/cục bộ/i);
  });
});
