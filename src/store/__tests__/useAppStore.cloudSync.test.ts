import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_CONSTANTS, STORAGE_KEYS } from '../../config/constants';
import type { AuthAdapter, AuthResult, AuthUser } from '../../core/auth-scope';
import type { CloudSyncAdapter } from '../../core/cloud-sync';
import {
  createDefaultAppState,
  flushPendingAppState,
  setActiveAsyncStorageAdapter,
  setActiveStorageScope,
  type AsyncStorageAdapter,
  type PersistedAppState,
} from '../../storage/app-storage';
import { useAppStore } from '../useAppStore';

function createMemoryAsyncAdapter(): {
  adapter: AsyncStorageAdapter;
  backing: Record<string, string>;
} {
  const backing: Record<string, string> = {};
  return {
    backing,
    adapter: {
      getItem: async (key) => backing[key] ?? null,
      setItem: async (key, value) => {
        backing[key] = value;
      },
    },
  };
}

function createMockAuthAdapter(initialUser: AuthUser | null = null): AuthAdapter {
  let currentUser = initialUser;
  return {
    isConfigured: () => true,
    getSession: async () => currentUser,
    onAuthStateChange: () => () => {},
    signInWithGoogle: vi.fn(async (): Promise<AuthResult> => ({ ok: true, user: null })),
    signInWithEmail: vi.fn(async (email: string): Promise<AuthResult> => {
      const user: AuthUser = {
        id: email.startsWith('new@') ? 'u-new' : 'u-returning',
        email,
        provider: 'email',
      };
      currentUser = user;
      return { ok: true, user };
    }),
    signUpWithEmail: vi.fn(async (): Promise<AuthResult> => ({
      ok: true,
      user: null,
      needsEmailConfirmation: true,
      message: 'Đã gửi email xác nhận',
    })),
    signOut: vi.fn(async (): Promise<AuthResult> => {
      currentUser = null;
      return { ok: true, user: null };
    }),
  };
}

function createMockCloudAdapter(
  initialCloud: Record<string, { state: PersistedAppState; updatedAt: string }> = {},
  options?: { isOnline?: () => boolean },
): {
  adapter: CloudSyncAdapter;
  cloudStore: Record<string, { state: PersistedAppState; updatedAt: string }>;
  pushSpy: ReturnType<typeof vi.fn>;
  pullSpy: ReturnType<typeof vi.fn>;
} {
  const cloudStore: Record<string, { state: PersistedAppState; updatedAt: string }> = {
    ...initialCloud,
  };
  const isOnline = options?.isOnline ?? (() => true);

  const pullSpy = vi.fn(async (userId: string) => {
    if (!isOnline()) {
      return { ok: false as const, reason: 'offline' as const, error: 'offline' };
    }
    const row = cloudStore[userId];
    return {
      ok: true as const,
      snapshot: row ? { state: row.state, updatedAt: row.updatedAt } : null,
    };
  });

  const pushSpy = vi.fn(async (userId: string, state: PersistedAppState) => {
    if (!isOnline()) {
      return { ok: false as const, reason: 'offline' as const, error: 'offline' };
    }
    const updatedAt = '2026-12-07T15:00:00.000Z';
    cloudStore[userId] = { state, updatedAt };
    return { ok: true as const, updatedAt };
  });

  return {
    cloudStore,
    pushSpy,
    pullSpy,
    adapter: {
      isConfigured: () => true,
      pullSnapshot: pullSpy,
      pushSnapshot: pushSpy,
    },
  };
}

describe('useAppStore cloud sync, guest migration & offline-first', () => {
  beforeEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(undefined);
    useAppStore.getState().setAuthAdapter(undefined);
    useAppStore.getState().setCloudSyncAdapter(undefined);
    useAppStore.getState().setCloudSyncRuntimeOptions(undefined);
    useAppStore.setState({
      ...createDefaultAppState(new Date('2026-12-07T00:00:00.000Z')),
      hydrated: false,
      toast: null,
      authScope: AUTH_CONSTANTS.GUEST_SCOPE,
      authUser: null,
      authConfigured: false,
      authInitialized: false,
      authBusy: false,
      syncStatus: 'idle',
      lastSyncedAt: null,
      syncError: null,
      syncPending: false,
    });
  });

  afterEach(async () => {
    vi.useRealTimers();
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(undefined);
    useAppStore.getState().setAuthAdapter(undefined);
    useAppStore.getState().setCloudSyncAdapter(undefined);
    useAppStore.getState().setCloudSyncRuntimeOptions(undefined);
  });

  it('tự động gộp toàn bộ dữ liệu Khách lên tài khoản mới chưa có bản ghi đám mây và giữ nguyên khóa guest', async () => {
    const { adapter: asyncAdapter, backing } = createMemoryAsyncAdapter();
    const authAdapter = createMockAuthAdapter(null);
    const { adapter: cloudAdapter, cloudStore, pushSpy } = createMockCloudAdapter({});

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);
    useAppStore.getState().setCloudSyncAdapter(cloudAdapter);
    useAppStore.getState().setCloudSyncRuntimeOptions({ debounceMs: 50, isOnline: () => true });

    await useAppStore.getState().initAuthAndHydrate();

    useAppStore.getState().completeOnboarding({
      profile: {
        sex: 'male',
        ageYears: 29,
        heightCm: 174,
        weightKg: 86,
        bodyFatPct: 25,
        dailySteps: 8000,
        workoutsPerWeek: 4,
        goal: 'cut',
        targetWeightKg: 74,
      },
      mealStructure: 3,
      cookingStyle: 'vietnamese_trad',
    });
    await flushPendingAppState();

    const res = await useAppStore.getState().signInWithEmail('new@example.com', 'secret123');
    expect(res.ok).toBe(true);
    expect(useAppStore.getState().authScope).toBe('user:u-new');
    expect(useAppStore.getState().baselineCheckpoint?.weightKg).toBe(86);
    expect(useAppStore.getState().mealStructure).toBe(3);
    expect(useAppStore.getState().syncStatus).toBe('synced');

    expect(pushSpy).toHaveBeenCalledTimes(1);
    expect(cloudStore['u-new']?.state.baselineCheckpoint?.weightKg).toBe(86);
    expect(JSON.parse(backing[STORAGE_KEYS.APP_STATE_V1]).baselineCheckpoint.weightKg).toBe(86);
  });

  it('gộp dữ liệu Khách khi khởi động qua initAuthAndHydrate với session OAuth mới chưa có dữ liệu cloud', async () => {
    const { adapter: asyncAdapter, backing } = createMemoryAsyncAdapter();
    const guestState = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    guestState.onboardingCompleted = true;
    guestState.baselineCheckpoint = {
      weightKg: 90,
      bodyFatPct: 27,
      capturedAt: '2026-12-06',
      targetWeightKg: 76,
    };
    backing[STORAGE_KEYS.APP_STATE_V1] = JSON.stringify(guestState);

    const authAdapter = createMockAuthAdapter({
      id: 'u-oauth-new',
      email: 'oauth-new@example.com',
      provider: 'google',
    });
    const { adapter: cloudAdapter, cloudStore } = createMockCloudAdapter({});

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);
    useAppStore.getState().setCloudSyncAdapter(cloudAdapter);

    const unsub = await useAppStore.getState().initAuthAndHydrate();
    expect(useAppStore.getState().authScope).toBe('user:u-oauth-new');
    expect(useAppStore.getState().baselineCheckpoint?.weightKg).toBe(90);
    expect(useAppStore.getState().syncStatus).toBe('synced');
    expect(cloudStore['u-oauth-new']?.state.baselineCheckpoint?.weightKg).toBe(90);
    unsub();
  });

  it('tải bản đám mây về user:<id> khi tài khoản đã có dữ liệu cloud và giữ nguyên dữ liệu guest', async () => {
    const { adapter: asyncAdapter } = createMemoryAsyncAdapter();
    const cloudUserState = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    cloudUserState.onboardingCompleted = true;
    cloudUserState.baselineCheckpoint = {
      weightKg: 64,
      bodyFatPct: 19,
      capturedAt: '2026-12-01',
      targetWeightKg: 60,
    };
    cloudUserState.mealStructure = 4;

    const authAdapter = createMockAuthAdapter(null);
    const { adapter: cloudAdapter, pushSpy } = createMockCloudAdapter({
      'u-returning': { state: cloudUserState, updatedAt: '2026-12-07T10:00:00.000Z' },
    });

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);
    useAppStore.getState().setCloudSyncAdapter(cloudAdapter);

    await useAppStore.getState().initAuthAndHydrate();
    useAppStore.getState().completeOnboarding({
      profile: {
        sex: 'male',
        ageYears: 30,
        heightCm: 175,
        weightKg: 85,
        bodyFatPct: 24,
        dailySteps: 7000,
        workoutsPerWeek: 3,
        goal: 'cut',
        targetWeightKg: 72,
      },
      mealStructure: 2,
      cookingStyle: 'all',
    });

    await useAppStore.getState().signInWithEmail('returning@example.com', 'secret123');
    expect(useAppStore.getState().authScope).toBe('user:u-returning');
    expect(useAppStore.getState().baselineCheckpoint?.weightKg).toBe(64);
    expect(useAppStore.getState().mealStructure).toBe(4);
    expect(useAppStore.getState().syncStatus).toBe('synced');
    expect(pushSpy).not.toHaveBeenCalled();

    // Đăng xuất quay lại guest vẫn còn nguyên 85kg & 2 bữa
    await useAppStore.getState().signOut();
    expect(useAppStore.getState().authScope).toBe('guest');
    expect(useAppStore.getState().baselineCheckpoint?.weightKg).toBe(85);
    expect(useAppStore.getState().mealStructure).toBe(2);
  });

  it('đồng bộ nền có debounce khi có mạng và tự đồng bộ lại khi từ offline chuyển sang online', async () => {
    vi.useFakeTimers();
    let online = true;
    const { adapter: asyncAdapter, backing } = createMemoryAsyncAdapter();
    const authAdapter = createMockAuthAdapter({
      id: 'u-sync-1',
      email: 'sync@example.com',
      provider: 'email',
    });
    const { adapter: cloudAdapter, cloudStore, pushSpy } = createMockCloudAdapter(
      {},
      { isOnline: () => online },
    );

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);
    useAppStore.getState().setCloudSyncAdapter(cloudAdapter);
    useAppStore.getState().setCloudSyncRuntimeOptions({
      debounceMs: 400,
      isOnline: () => online,
    });

    const unsub = await useAppStore.getState().initAuthAndHydrate();
    pushSpy.mockClear();

    // Nhiều thay đổi liên tiếp khi đang online -> debounce thành 1 lần push
    useAppStore.getState().toggleMealEaten(0, 0);
    useAppStore.getState().setActiveDayIndex(2);
    expect(pushSpy).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(450);
    expect(pushSpy).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().syncStatus).toBe('synced');

    // Mất mạng -> vẫn lưu IndexedDB, syncStatus = offline, syncPending = true
    online = false;
    useAppStore.getState().handleNetworkStatusChange(false);
    useAppStore.getState().setActiveDayIndex(4);
    await flushPendingAppState();

    expect(useAppStore.getState().syncStatus).toBe('offline');
    expect(useAppStore.getState().syncPending).toBe(true);
    expect(
      JSON.parse(backing[`${STORAGE_KEYS.APP_STATE_V1}:user:u-sync-1`]).activeDayIndex,
    ).toBe(4);
    expect(pushSpy).toHaveBeenCalledTimes(1);

    // Có mạng trở lại -> tự động đồng bộ bản đang chờ
    online = true;
    useAppStore.getState().handleNetworkStatusChange(true);
    await vi.waitFor(() => {
      expect(pushSpy).toHaveBeenCalledTimes(2);
    });
    expect(useAppStore.getState().syncStatus).toBe('synced');
    expect(useAppStore.getState().syncPending).toBe(false);
    expect(cloudStore['u-sync-1']?.state.activeDayIndex).toBe(4);

    // Đăng xuất hủy debounce, không rò rỉ upload
    await useAppStore.getState().signOut();
    expect(useAppStore.getState().syncStatus).toBe('idle');
    unsub();
  });
});
