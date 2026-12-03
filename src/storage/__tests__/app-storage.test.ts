import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '../../config/constants';
import {
  createDefaultAppState,
  loadAppState,
  saveAppState,
  type StorageAdapter,
} from '../app-storage';

function createMemoryAdapter(initial: Record<string, string> = {}): StorageAdapter {
  const store = { ...initial };
  return {
    getItem: (key) => store[key] ?? null,
    setItem: (key, value) => {
      store[key] = value;
    },
  };
}

describe('app-storage (Zod Schema Versioning)', () => {
  it('tạo và lưu trữ state đúng STORAGE_KEYS.APP_STATE_V1 và SCHEMA_VERSION', () => {
    const adapter = createMemoryAdapter();
    const defaultState = createDefaultAppState();
    saveAppState(defaultState, adapter);

    const rawSaved = adapter.getItem(STORAGE_KEYS.APP_STATE_V1);
    expect(rawSaved).toBeTruthy();

    const loaded = loadAppState(adapter);
    expect(loaded.schemaVersion).toBe(STORAGE_KEYS.SCHEMA_VERSION);
    expect(loaded.profile.weightKg).toBe(defaultState.profile.weightKg);
    expect(loaded.days).toHaveLength(7);
  });

  it('fallback về DEFAULT_APP_STATE và log cảnh báo khi JSON hỏng hoặc sai schemaVersion', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const corruptAdapter = createMemoryAdapter({
      [STORAGE_KEYS.APP_STATE_V1]: '{not-valid-json',
    });
    const recoveredFromCorrupt = loadAppState(corruptAdapter);
    expect(recoveredFromCorrupt.schemaVersion).toBe(STORAGE_KEYS.SCHEMA_VERSION);
    expect(recoveredFromCorrupt.days).toHaveLength(7);

    const wrongVersionAdapter = createMemoryAdapter({
      [STORAGE_KEYS.APP_STATE_V1]: JSON.stringify({
        schemaVersion: 999,
        profile: { weightKg: 'invalid' },
      }),
    });
    const recoveredFromBadSchema = loadAppState(wrongVersionAdapter);
    expect(recoveredFromBadSchema.schemaVersion).toBe(STORAGE_KEYS.SCHEMA_VERSION);
    expect(warnSpy).toHaveBeenCalled();

    warnSpy.mockRestore();
  });
});
