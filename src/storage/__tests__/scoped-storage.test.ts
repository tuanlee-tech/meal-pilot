import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '../../config/constants';
import {
  createDefaultAppState,
  createDeferredStatePersister,
  loadAppStateFromAsyncStorage,
  saveAppStateAsync,
  type AsyncStorageAdapter,
  type StorageAdapter,
} from '../app-storage';

describe('Partitioned IndexedDB storage theo AuthScope', () => {
  it('scope guest giữ khóa gốc và vẫn migrate từ localStorage khi IndexedDB trống', async () => {
    const legacyState = createDefaultAppState(new Date('2026-12-01T00:00:00.000Z'));
    legacyState.profile.weightKg = 84;
    const legacyStore: Record<string, string> = {
      [STORAGE_KEYS.APP_STATE_V1]: JSON.stringify(legacyState),
    };
    const idbStore: Record<string, string> = {};

    const asyncAdapter: AsyncStorageAdapter = {
      getItem: async (key) => idbStore[key] ?? null,
      setItem: async (key, value) => {
        idbStore[key] = value;
      },
    };
    const legacySyncAdapter: StorageAdapter = {
      getItem: (key) => legacyStore[key] ?? null,
      setItem: (key, value) => {
        legacyStore[key] = value;
      },
    };

    const loaded = await loadAppStateFromAsyncStorage({
      scope: 'guest',
      asyncAdapter,
      legacySyncAdapter,
    });

    expect(loaded.profile.weightKg).toBe(84);
    expect(idbStore[STORAGE_KEYS.APP_STATE_V1]).toBeTruthy();
  });

  it('scope user:<id> dùng khóa riêng và tuyệt đối KHÔNG đọc/migrate dữ liệu guest từ localStorage', async () => {
    const guestState = createDefaultAppState(new Date('2026-12-01T00:00:00.000Z'));
    guestState.profile.weightKg = 91;
    guestState.onboardingCompleted = true;

    const idbStore: Record<string, string> = {
      [STORAGE_KEYS.APP_STATE_V1]: JSON.stringify(guestState),
    };
    const legacyStore: Record<string, string> = {
      [STORAGE_KEYS.APP_STATE_V1]: JSON.stringify(guestState),
    };

    const asyncAdapter: AsyncStorageAdapter = {
      getItem: async (key) => idbStore[key] ?? null,
      setItem: async (key, value) => {
        idbStore[key] = value;
      },
    };
    const legacySyncAdapter: StorageAdapter = {
      getItem: (key) => legacyStore[key] ?? null,
      setItem: (key, value) => {
        legacyStore[key] = value;
      },
    };

    const userLoaded = await loadAppStateFromAsyncStorage({
      scope: 'user:u1',
      asyncAdapter,
      legacySyncAdapter,
    });

    expect(userLoaded.onboardingCompleted).toBe(false);
    expect(userLoaded.baselineCheckpoint).toBeNull();
    expect(userLoaded.profile.weightKg).not.toBe(91);
    expect(idbStore[`${STORAGE_KEYS.APP_STATE_V1}:user:u1`]).toBeTruthy();
  });

  it('saveAppStateAsync cô lập dữ liệu giữa guest, user:u1 và user:u2', async () => {
    const idbStore: Record<string, string> = {};
    const asyncAdapter: AsyncStorageAdapter = {
      getItem: async (key) => idbStore[key] ?? null,
      setItem: async (key, value) => {
        idbStore[key] = value;
      },
    };

    const stateA = createDefaultAppState();
    stateA.profile.weightKg = 62;
    const stateB = createDefaultAppState();
    stateB.profile.weightKg = 75;

    await saveAppStateAsync(stateA, asyncAdapter, 'user:u1');
    await saveAppStateAsync(stateB, asyncAdapter, 'user:u2');

    const loadedA = await loadAppStateFromAsyncStorage({ scope: 'user:u1', asyncAdapter });
    const loadedB = await loadAppStateFromAsyncStorage({ scope: 'user:u2', asyncAdapter });

    expect(loadedA.profile.weightKg).toBe(62);
    expect(loadedB.profile.weightKg).toBe(75);
    expect(idbStore[STORAGE_KEYS.APP_STATE_V1]).toBeUndefined();
  });

  it('createDeferredStatePersister giữ đúng khóa lúc scheduleSave dù scope đổi trước khi flush', async () => {
    const idbStore: Record<string, string> = {};
    const asyncAdapter: AsyncStorageAdapter = {
      getItem: async (key) => idbStore[key] ?? null,
      setItem: async (key, value) => {
        idbStore[key] = value;
      },
    };

    let currentKey = `${STORAGE_KEYS.APP_STATE_V1}:user:u1`;
    const persister = createDeferredStatePersister({
      adapter: asyncAdapter,
      getStorageKey: () => currentKey,
      host: {
        setTimeout: vi.fn(() => 1) as unknown as (cb: () => void, ms?: number) => unknown,
        clearTimeout: vi.fn(),
      },
    });

    const stateU1 = createDefaultAppState();
    stateU1.profile.weightKg = 66;
    void persister.scheduleSave(stateU1);

    // Đổi scope trước khi flush
    currentKey = `${STORAGE_KEYS.APP_STATE_V1}:user:u2`;
    await persister.flushNow();

    expect(idbStore[`${STORAGE_KEYS.APP_STATE_V1}:user:u1`]).toBeTruthy();
    expect(JSON.parse(idbStore[`${STORAGE_KEYS.APP_STATE_V1}:user:u1`]).profile.weightKg).toBe(66);
    expect(idbStore[`${STORAGE_KEYS.APP_STATE_V1}:user:u2`]).toBeUndefined();
  });
});
