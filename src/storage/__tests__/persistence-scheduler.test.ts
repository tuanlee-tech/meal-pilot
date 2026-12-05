import { describe, expect, it, vi } from 'vitest';
import { PERSISTENCE_CONSTANTS, STORAGE_KEYS } from '../../config/constants';
import {
  createDefaultAppState,
  createDeferredStatePersister,
  type MainThreadYieldHost,
  type StorageAdapter,
} from '../app-storage';

function createSpyAdapter() {
  const store: Record<string, string> = {};
  const setItem = vi.fn((key: string, value: string) => {
    store[key] = value;
  });
  const adapter: StorageAdapter = {
    getItem: (key) => store[key] ?? null,
    setItem,
  };
  return { adapter, setItem, store };
}

describe('createDeferredStatePersister', () => {
  it('không gọi setItem đồng bộ và sử dụng host.scheduler.yield khi khả dụng', async () => {
    const { adapter, setItem } = createSpyAdapter();
    let resolveYield!: () => void;
    const yieldMock = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveYield = resolve;
        }),
    );
    const host: MainThreadYieldHost = {
      scheduler: { yield: yieldMock },
    };

    const persister = createDeferredStatePersister({ adapter, host });
    const state = { ...createDefaultAppState(), activeDayIndex: 3 };

    const pendingPromise = persister.scheduleSave(state);

    expect(setItem).not.toHaveBeenCalled();
    expect(persister.hasPendingSave()).toBe(true);
    expect(yieldMock).toHaveBeenCalledTimes(1);

    resolveYield();
    await pendingPromise;

    expect(persister.hasPendingSave()).toBe(false);
    expect(setItem).toHaveBeenCalledTimes(1);
    const [key, raw] = setItem.mock.calls[0];
    expect(key).toBe(STORAGE_KEYS.APP_STATE_V1);
    expect(JSON.parse(raw).activeDayIndex).toBe(3);
  });

  it('fallback sang host.setTimeout với FALLBACK_YIELD_DELAY_MS khi thiếu scheduler.yield', async () => {
    const { adapter, setItem } = createSpyAdapter();
    const timerRef = { current: null as (() => void) | null };
    const setTimeoutMock = vi.fn((cb: () => void) => {
      timerRef.current = cb;
      return 101;
    });
    const host: MainThreadYieldHost = {
      setTimeout: setTimeoutMock,
      clearTimeout: vi.fn(),
    };

    const persister = createDeferredStatePersister({ adapter, host });
    const state = { ...createDefaultAppState(), activeDayIndex: 4 };

    const pendingPromise = persister.scheduleSave(state);

    expect(setItem).not.toHaveBeenCalled();
    expect(persister.hasPendingSave()).toBe(true);
    expect(setTimeoutMock).toHaveBeenCalledWith(
      expect.any(Function),
      PERSISTENCE_CONSTANTS.FALLBACK_YIELD_DELAY_MS,
    );

    timerRef.current?.();
    await pendingPromise;

    expect(persister.hasPendingSave()).toBe(false);
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(JSON.parse(setItem.mock.calls[0][1]).activeDayIndex).toBe(4);
  });

  it('gộp nhiều lần scheduleSave đồng bộ thành 1 lần ghi duy nhất với state mới nhất', async () => {
    const { adapter, setItem } = createSpyAdapter();
    const resolvers: Array<() => void> = [];
    const yieldMock = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolvers.push(resolve);
        }),
    );
    const persister = createDeferredStatePersister({
      adapter,
      host: { scheduler: { yield: yieldMock } },
    });

    const base = createDefaultAppState();
    const p1 = persister.scheduleSave({ ...base, activeDayIndex: 1 });
    const p2 = persister.scheduleSave({ ...base, activeDayIndex: 2 });
    const p3 = persister.scheduleSave({ ...base, activeDayIndex: 5 });

    expect(setItem).not.toHaveBeenCalled();
    expect(persister.hasPendingSave()).toBe(true);

    for (const r of resolvers) r();
    await Promise.all([p1, p2, p3]);

    expect(persister.hasPendingSave()).toBe(false);
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(JSON.parse(setItem.mock.calls[0][1]).activeDayIndex).toBe(5);
  });

  it('flushNow ghi đồng bộ ngay lập tức, clearTimeout và chặn callback cũ ghi đúp', async () => {
    const { adapter, setItem } = createSpyAdapter();
    const timerRef = { current: null as (() => void) | null };
    const clearTimeoutMock = vi.fn();
    const persister = createDeferredStatePersister({
      adapter,
      host: {
        setTimeout: (cb) => {
          timerRef.current = cb;
          return 77;
        },
        clearTimeout: clearTimeoutMock,
      },
    });

    const base = createDefaultAppState();
    const pendingPromise = persister.scheduleSave({ ...base, activeDayIndex: 6 });

    persister.flushNow();

    expect(clearTimeoutMock).toHaveBeenCalledWith(77);
    expect(persister.hasPendingSave()).toBe(false);
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(JSON.parse(setItem.mock.calls[0][1]).activeDayIndex).toBe(6);

    timerRef.current?.();
    await pendingPromise;
    expect(setItem).toHaveBeenCalledTimes(1);
  });
});
