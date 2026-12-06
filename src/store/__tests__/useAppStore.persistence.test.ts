// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '../../config/constants';
import { createDefaultAppState, flushPendingAppState } from '../../storage/app-storage';
import { useAppStore } from '../useAppStore';

describe('useAppStore non-blocking persistence', () => {
  const storeMap: Record<string, string> = {};
  const setItemMock = vi.fn((key: string, value: string) => {
    storeMap[key] = value;
  });

  beforeEach(() => {
    flushPendingAppState();
    for (const key of Object.keys(storeMap)) delete storeMap[key];
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        getItem: (key: string) => storeMap[key] ?? null,
        setItem: setItemMock,
        removeItem: (key: string) => {
          delete storeMap[key];
        },
        clear: () => {
          for (const key of Object.keys(storeMap)) delete storeMap[key];
        },
        key: (idx: number) => Object.keys(storeMap)[idx] ?? null,
        get length() {
          return Object.keys(storeMap).length;
        },
      },
    });
    const fresh = createDefaultAppState(new Date('2026-12-05T08:00:00.000Z'));
    useAppStore.setState({ ...fresh, toast: null });
    setItemMock.mockClear();
  });

  afterEach(() => {
    flushPendingAppState();
  });

  it('cập nhật state đồng bộ trong RAM, không chặn main thread bằng localStorage.setItem, và gộp khi flushPendingAppState', () => {
    const initialEaten = useAppStore.getState().days[0].meals[0].eaten;

    useAppStore.getState().toggleMealEaten(0, 0);
    useAppStore.getState().toggleGroceryChecked('ing_chicken_breast', [0]);

    expect(useAppStore.getState().days[0].meals[0].eaten).toBe(!initialEaten);
    expect(useAppStore.getState().checkedGroceryKeys).toContain('ing_chicken_breast@day0');
    expect(setItemMock).toHaveBeenCalledTimes(0);

    flushPendingAppState();

    expect(setItemMock).toHaveBeenCalledTimes(1);
    const [key, raw] = setItemMock.mock.calls[0];
    expect(key).toBe(STORAGE_KEYS.APP_STATE_V1);
    const parsed = JSON.parse(raw);
    expect(parsed.days[0].meals[0].eaten).toBe(!initialEaten);
    expect(parsed.checkedGroceryKeys).toContain('ing_chicken_breast@day0');
  });

  it('tự động ghi coalesced xuống localStorage sau khi nhường luồng chính', async () => {
    useAppStore.getState().setActiveDayIndex(2);
    useAppStore.getState().toggleMealEaten(2, 0);

    expect(setItemMock).toHaveBeenCalledTimes(0);

    await new Promise((resolve) => setTimeout(resolve, 25));

    expect(setItemMock).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(setItemMock.mock.calls[0][1]);
    expect(parsed.activeDayIndex).toBe(2);
  });

  it('restoreFromBackup thay thế toàn bộ trạng thái, ghi ngay xuống localStorage và hiện toast thành công', () => {
    useAppStore.getState().setGasUrl('https://script.google.com/macros/s/old/exec');
    setItemMock.mockClear();

    const nextState = {
      ...createDefaultAppState(new Date('2026-12-06T08:00:00.000Z')),
      gasUrl: 'https://script.google.com/macros/s/restored/exec',
      earlyBirdFreeMode: true,
      customPrices: { ing_rice: 30 },
    };

    useAppStore.getState().restoreFromBackup(nextState);

    expect(setItemMock).toHaveBeenCalledTimes(1);
    const [key, raw] = setItemMock.mock.calls[0];
    expect(key).toBe(STORAGE_KEYS.APP_STATE_V1);
    const persisted = JSON.parse(raw);
    expect(persisted.gasUrl).toBe('https://script.google.com/macros/s/restored/exec');
    expect(persisted.earlyBirdFreeMode).toBe(true);
    expect(persisted.customPrices).toEqual({ ing_rice: 30 });
    expect(useAppStore.getState().toast?.text).toBe('Đã khôi phục dữ liệu từ bản sao lưu!');
  });
});
