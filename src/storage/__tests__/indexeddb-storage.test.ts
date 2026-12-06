import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '../../config/constants';
import {
  createDefaultAppState,
  createIdbStorageAdapter,
  loadAppStateFromAsyncStorage,
  requestPersistentStorage,
  saveAppStateAsync,
  type AsyncStorageAdapter,
  type StorageAdapter,
} from '../app-storage';

function createMemoryAsyncAdapter(initial: Record<string, string> = {}): {
  adapter: AsyncStorageAdapter;
  store: Record<string, string>;
  setItemSpy: ReturnType<typeof vi.fn>;
} {
  const store: Record<string, string> = { ...initial };
  const setItemSpy = vi.fn(async (key: string, value: string) => {
    store[key] = value;
  });
  return {
    adapter: {
      getItem: async (key) => store[key] ?? null,
      setItem: setItemSpy,
    },
    store,
    setItemSpy,
  };
}

function createMemorySyncAdapter(initial: Record<string, string> = {}): {
  adapter: StorageAdapter;
  store: Record<string, string>;
} {
  const store: Record<string, string> = { ...initial };
  return {
    adapter: {
      getItem: (key) => store[key] ?? null,
      setItem: (key, value) => {
        store[key] = value;
      },
    },
    store,
  };
}

describe('indexeddb-storage (AsyncStorageAdapter & Migration)', () => {
  it('tải trực tiếp dữ liệu hợp lệ đã có trong IndexedDB', async () => {
    const existing = createDefaultAppState(new Date('2026-12-01T00:00:00.000Z'));
    existing.profile.weightKg = 73.5;
    existing.gasUrl = 'https://script.google.com/macros/s/idb/exec';

    const { adapter } = createMemoryAsyncAdapter({
      [STORAGE_KEYS.APP_STATE_V1]: JSON.stringify(existing),
    });
    const { adapter: legacyAdapter } = createMemorySyncAdapter();

    const loaded = await loadAppStateFromAsyncStorage({
      asyncAdapter: adapter,
      legacySyncAdapter: legacyAdapter,
    });

    expect(loaded.profile.weightKg).toBe(73.5);
    expect(loaded.gasUrl).toBe('https://script.google.com/macros/s/idb/exec');
  });

  it('migrate dữ liệu hợp lệ từ localStorage sang IndexedDB khi IndexedDB trống và giữ nguyên bản localStorage', async () => {
    const legacyState = createDefaultAppState(new Date('2026-12-02T00:00:00.000Z'));
    legacyState.profile.weightKg = 81.2;
    legacyState.customPrices = { ing_rice: 25000 };
    const legacyRaw = JSON.stringify(legacyState);

    const { adapter: asyncAdapter, store: idbStore, setItemSpy } = createMemoryAsyncAdapter();
    const { adapter: legacyAdapter, store: legacyStore } = createMemorySyncAdapter({
      [STORAGE_KEYS.APP_STATE_V1]: legacyRaw,
    });

    const loaded = await loadAppStateFromAsyncStorage({
      asyncAdapter,
      legacySyncAdapter: legacyAdapter,
    });

    expect(loaded.profile.weightKg).toBe(81.2);
    expect(loaded.customPrices).toEqual({ ing_rice: 25000 });
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(idbStore[STORAGE_KEYS.APP_STATE_V1]).toBeTruthy();
    expect(JSON.parse(idbStore[STORAGE_KEYS.APP_STATE_V1]).profile.weightKg).toBe(81.2);
    // Giữ nguyên bản localStorage dự phòng
    expect(legacyStore[STORAGE_KEYS.APP_STATE_V1]).toBe(legacyRaw);
  });

  it('khởi tạo trạng thái mặc định và lưu vào IndexedDB khi cả IndexedDB và localStorage đều trống', async () => {
    const { adapter: asyncAdapter, store: idbStore, setItemSpy } = createMemoryAsyncAdapter();
    const { adapter: legacyAdapter } = createMemorySyncAdapter();

    const loaded = await loadAppStateFromAsyncStorage({
      asyncAdapter,
      legacySyncAdapter: legacyAdapter,
    });

    expect(loaded.schemaVersion).toBe(STORAGE_KEYS.SCHEMA_VERSION);
    expect(loaded.days).toHaveLength(7);
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(idbStore[STORAGE_KEYS.APP_STATE_V1]).toBeTruthy();
  });

  it('cảnh báo và fallback về trạng thái mặc định khi JSON hỏng hoặc sai schema Zod trong IndexedDB', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { adapter: legacyAdapter } = createMemorySyncAdapter();

    const { adapter: corruptAdapter } = createMemoryAsyncAdapter({
      [STORAGE_KEYS.APP_STATE_V1]: '{corrupt-json',
    });
    const fromCorrupt = await loadAppStateFromAsyncStorage({
      asyncAdapter: corruptAdapter,
      legacySyncAdapter: legacyAdapter,
    });
    expect(fromCorrupt.schemaVersion).toBe(STORAGE_KEYS.SCHEMA_VERSION);
    expect(fromCorrupt.days).toHaveLength(7);

    const { adapter: badSchemaAdapter } = createMemoryAsyncAdapter({
      [STORAGE_KEYS.APP_STATE_V1]: JSON.stringify({
        schemaVersion: 999,
        profile: { weightKg: 'not-a-number' },
      }),
    });
    const fromBadSchema = await loadAppStateFromAsyncStorage({
      asyncAdapter: badSchemaAdapter,
      legacySyncAdapter: legacyAdapter,
    });
    expect(fromBadSchema.schemaVersion).toBe(STORAGE_KEYS.SCHEMA_VERSION);
    expect(warnSpy).toHaveBeenCalledTimes(2);

    warnSpy.mockRestore();
  });

  it('fallback an toàn sang localStorage hoặc memory khi IndexedDB bị lỗi, và gọi navigator.storage.persist() an toàn', async () => {
    const { adapter: fallbackSyncAdapter } = createMemorySyncAdapter();
    const idbThrowing = {
      get: vi.fn().mockRejectedValue(new Error('SecurityError: Private Mode')),
      set: vi.fn().mockRejectedValue(new Error('SecurityError: Private Mode')),
    };

    const adapter = createIdbStorageAdapter({
      fallbackSyncAdapter,
      idb: idbThrowing,
      hasIndexedDb: true,
    });

    const state = createDefaultAppState();
    state.profile.weightKg = 68.4;

    await expect(saveAppStateAsync(state, adapter)).resolves.toBeUndefined();
    const raw = await adapter.getItem(STORAGE_KEYS.APP_STATE_V1);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!).profile.weightKg).toBe(68.4);

    // Nếu cả fallbackSyncAdapter cũng ném lỗi, vẫn fallback sang memory Map nội bộ
    const throwingSync: StorageAdapter = {
      getItem: () => {
        throw new Error('localStorage disabled');
      },
      setItem: () => {
        throw new Error('localStorage disabled');
      },
    };
    const memoryOnlyFallback = createIdbStorageAdapter({
      fallbackSyncAdapter: throwingSync,
      idb: idbThrowing,
      hasIndexedDb: true,
    });
    await expect(memoryOnlyFallback.setItem('k1', 'v1')).resolves.toBeUndefined();
    await expect(memoryOnlyFallback.getItem('k1')).resolves.toBe('v1');

    // Nếu idb.get trả undefined nhưng idb.set bị chặn, getItem vẫn đọc lại được từ fallback
    const splitFailureAdapter = createIdbStorageAdapter({
      fallbackSyncAdapter: createMemorySyncAdapter().adapter,
      idb: {
        get: vi.fn().mockResolvedValue(undefined),
        set: vi.fn().mockRejectedValue(new Error('QuotaExceededError')),
      },
      hasIndexedDb: true,
    });
    await splitFailureAdapter.setItem('k2', 'v2');
    await expect(splitFailureAdapter.getItem('k2')).resolves.toBe('v2');

    // requestPersistentStorage gọi persist() an toàn và không ném lỗi khi từ chối
    const persistMock = vi.fn().mockResolvedValue(true);
    await expect(
      requestPersistentStorage({ navigator: { storage: { persist: persistMock } } }),
    ).resolves.toBe(true);
    expect(persistMock).toHaveBeenCalledTimes(1);

    const rejectingPersist = vi.fn().mockRejectedValue(new Error('denied'));
    await expect(
      requestPersistentStorage({ navigator: { storage: { persist: rejectingPersist } } }),
    ).resolves.toBe(false);
    await expect(requestPersistentStorage({})).resolves.toBe(false);
  });
});
