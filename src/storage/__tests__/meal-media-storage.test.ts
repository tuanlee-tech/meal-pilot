import { describe, expect, it, vi } from 'vitest';
import {
  createLocalMealMediaStore,
  type MealMediaIdbDriver,
  type ObjectUrlHost,
} from '../meal-media-storage';

function createMemoryIdbDriver(): {
  driver: MealMediaIdbDriver;
  rawMap: Map<string, unknown>;
} {
  const rawMap = new Map<string, unknown>();
  return {
    driver: {
      get: async (key) => rawMap.get(key),
      set: async (key, value) => {
        rawMap.set(key, value);
      },
      del: async (key) => {
        rawMap.delete(key);
      },
      clear: async () => {
        rawMap.clear();
      },
    },
    rawMap,
  };
}

function createFakeObjectUrlHost(): {
  host: ObjectUrlHost;
  created: string[];
  revoked: string[];
} {
  let seq = 0;
  const created: string[] = [];
  const revoked: string[] = [];
  return {
    host: {
      createObjectURL: () => {
        seq += 1;
        const url = `blob:mealpilot/${seq}`;
        created.push(url);
        return url;
      },
      revokeObjectURL: (url) => {
        revoked.push(url);
      },
    },
    created,
    revoked,
  };
}

describe('meal-media-storage (IndexedDB media:<foodId> & GC)', () => {
  it('lưu, đọc, ghi đè và xóa blob theo đúng khóa media:<foodId> tách khỏi state JSON chính', async () => {
    const { driver, rawMap } = createMemoryIdbDriver();
    const { host, created, revoked } = createFakeObjectUrlHost();
    const store = createLocalMealMediaStore({
      idb: driver,
      hasIndexedDb: true,
      urlHost: host,
    });

    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    const blob1 = new Blob(['img-v1'], { type: 'image/webp' });
    const mediaRef = await store.saveMealImage('custom_1', blob1);

    expect(mediaRef).toBe('media:custom_1');
    expect(rawMap.has('media:custom_1')).toBe(true);
    expect(store.getCachedUrl('media:custom_1')).toBe('blob:mealpilot/1');
    expect(listener).toHaveBeenCalledTimes(1);

    // Ghi đè ảnh mới -> thu hồi object URL cũ
    const blob2 = new Blob(['img-v2'], { type: 'image/webp' });
    await store.saveMealImage('custom_1', blob2);
    expect(revoked).toContain('blob:mealpilot/1');
    expect(store.getCachedUrl('media:custom_1')).toBe('blob:mealpilot/2');

    // Xóa ảnh -> thu hồi object URL hiện tại và xóa khỏi IndexedDB
    await store.deleteMealImage('custom_1');
    expect(revoked).toContain('blob:mealpilot/2');
    expect(rawMap.has('media:custom_1')).toBe(false);
    expect(store.getCachedUrl('media:custom_1')).toBeUndefined();

    // Đọc lại khóa đã xóa trả về null
    expect(await store.loadMealImageBlob('custom_1')).toBeNull();
    expect(await store.ensureMealImageUrl('media:custom_1')).toBeNull();

    expect(created).toEqual(['blob:mealpilot/1', 'blob:mealpilot/2']);
    unsubscribe();
  });

  it('nạp lười object URL từ IndexedDB qua ensureMealImageUrl và thông báo subscriber', async () => {
    const { driver, rawMap } = createMemoryIdbDriver();
    const { host } = createFakeObjectUrlHost();
    const persistedBlob = new Blob(['persisted-webp'], { type: 'image/webp' });
    rawMap.set('media:food_bf_banh_cuon_ga', persistedBlob);

    const store = createLocalMealMediaStore({
      idb: driver,
      hasIndexedDb: true,
      urlHost: host,
    });

    const listener = vi.fn();
    store.subscribe(listener);

    const resolvedUrl = await store.ensureMealImageUrl('media:food_bf_banh_cuon_ga');
    expect(resolvedUrl).toBe('blob:mealpilot/1');
    expect(store.getCachedUrl('media:food_bf_banh_cuon_ga')).toBe('blob:mealpilot/1');
    expect(listener).toHaveBeenCalledTimes(1);

    // clearAll thu hồi toàn bộ URL và xóa sạch IDB
    await store.clearAll();
    expect(rawMap.size).toBe(0);
    expect(store.getCachedUrl('media:food_bf_banh_cuon_ga')).toBeUndefined();
  });

  it('fallback an toàn sang bộ nhớ RAM khi IndexedDB bị chặn hoặc ném lỗi', async () => {
    const { host } = createFakeObjectUrlHost();
    const failingIdb: MealMediaIdbDriver = {
      get: vi.fn().mockRejectedValue(new Error('SecurityError')),
      set: vi.fn().mockRejectedValue(new Error('SecurityError')),
      del: vi.fn().mockRejectedValue(new Error('SecurityError')),
      clear: vi.fn().mockRejectedValue(new Error('SecurityError')),
    };

    const store = createLocalMealMediaStore({
      idb: failingIdb,
      hasIndexedDb: true,
      urlHost: host,
    });

    const blob = new Blob(['ram-only'], { type: 'image/webp' });
    await expect(store.saveMealImage('custom_ram', blob)).resolves.toBe('media:custom_ram');
    expect(await store.loadMealImageBlob('custom_ram')).toBe(blob);
    await expect(store.deleteMealImage('custom_ram')).resolves.toBeUndefined();
    expect(await store.loadMealImageBlob('custom_ram')).toBeNull();
  });
});
