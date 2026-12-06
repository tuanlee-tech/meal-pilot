// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { STORAGE_KEYS } from '../../config/constants';
import { createBackupPayload, parseBackupPayload } from '../../core/backup';
import {
  createDefaultAppState,
  flushPendingAppState,
  setActiveAsyncStorageAdapter,
  type AsyncStorageAdapter,
} from '../../storage/app-storage';
import { extractPersistedState, useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

describe('IndexedDB Hydration & Durable Persistence Integration', () => {
  beforeEach(() => {
    flushPendingAppState();
  });

  afterEach(() => {
    flushPendingAppState();
    setActiveAsyncStorageAdapter(undefined);
    useAppStore.setState({ ...createDefaultAppState(), hydrated: true, toast: null });
    cleanup();
    vi.restoreAllMocks();
  });

  it('hiển thị màn chờ iOS khi hydrated=false và không nhấp nháy tab mặc định cho đến khi hydrate() hoàn tất', async () => {
    const persisted = createDefaultAppState(new Date('2026-12-05T08:00:00.000Z'));
    persisted.profile.weightKg = 74.5;
    persisted.metrics = [
      {
        ...persisted.metrics[0],
        weightKg: 74.5,
      },
    ];
    persisted.customFoods = [
      {
        id: 'custom_bun_bo_whey',
        name: 'Bún bò Whey',
        mealTypes: ['lunch'],
        cookingStyles: ['vietnamese_trad'],
        isDryForLunch: false,
        baseCalories: 520,
        baseProtein: 42,
        baseCarbs: 55,
        baseFat: 12,
        prepNote: 'Nấu nhanh 10 phút',
        ingredients: [
          {
            ingredientId: 'ing_custom_thit_bo',
            name: 'Thịt bò',
            baseAmount: 150,
            unit: 'g',
            unitCategory: 'protein_meat',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 260,
          },
        ],
      },
    ];

    let resolveGet!: (val: string | null) => void;
    const delayedAdapter: AsyncStorageAdapter = {
      getItem: vi.fn(
        () =>
          new Promise<string | null>((resolve) => {
            resolveGet = resolve;
          }),
      ),
      setItem: vi.fn(async () => {}),
    };

    setActiveAsyncStorageAdapter(delayedAdapter);
    useAppStore.setState({
      ...createDefaultAppState(),
      hydrated: false,
      toast: null,
    });

    const { container } = render(<App />);

    // Đang hydrate: chỉ thấy màn hình chờ, tuyệt đối không render tab mặc định
    const loadingStatus = screen.getByRole('status');
    expect(loadingStatus).toHaveTextContent('MealPilot');
    expect(loadingStatus).toHaveTextContent('Đang tải dữ liệu...');
    expect(container.querySelector('a[data-tab="#view-mealplan"]')).toBeNull();
    expect(container.querySelector('a[data-tab="#view-dashboard"]')).toBeNull();

    // Giải phóng dữ liệu IndexedDB
    await act(async () => {
      resolveGet(JSON.stringify(persisted));
    });

    await waitFor(() => {
      expect(useAppStore.getState().hydrated).toBe(true);
    });

    // Sau khi hydrate xong: render các tab và dữ liệu thật từ IndexedDB
    expect(screen.queryByText('Đang tải dữ liệu...')).not.toBeInTheDocument();
    expect(container.querySelector('a[data-tab="#view-mealplan"]')).not.toBeNull();
    expect(useAppStore.getState().profile.weightKg).toBe(74.5);
    expect(useAppStore.getState().customFoods).toHaveLength(1);
    expect(useAppStore.getState().customFoods[0].name).toBe('Bún bò Whey');
  });

  it('tạo Món của tôi và Xuất/Khôi phục Bản sao lưu ghi bền vững vào AsyncStorageAdapter qua các lần hydrate()', async () => {
    const idbBackingStore: Record<string, string> = {};
    const asyncAdapter: AsyncStorageAdapter = {
      getItem: async (key) => idbBackingStore[key] ?? null,
      setItem: async (key, value) => {
        idbBackingStore[key] = value;
      },
    };

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.setState({ ...createDefaultAppState(), hydrated: false, toast: null });
    await useAppStore.getState().hydrate({ asyncAdapter });

    // 1. Thêm Món của tôi
    const added = useAppStore.getState().addCustomFood({
      name: 'Ức gà áp chảo mật ong',
      mealTypes: ['lunch', 'dinner'],
      cookingStyles: ['quick_10m'],
      isDryForLunch: true,
      baseCalories: 420,
      baseProtein: 45,
      baseCarbs: 30,
      baseFat: 10,
      prepNote: 'Áp chảo 6 phút',
      ingredients: [
        {
          name: 'Ức gà',
          baseAmount: 180,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 95,
        },
      ],
    });
    expect(added.ok).toBe(true);
    await flushPendingAppState();

    expect(idbBackingStore[STORAGE_KEYS.APP_STATE_V1]).toBeTruthy();

    // 2. Xuất Bản sao lưu từ state hiện tại
    const exportedJson = createBackupPayload(
      extractPersistedState(useAppStore.getState()),
    ).json;
    const parsedBackup = parseBackupPayload(exportedJson);
    expect(parsedBackup.ok).toBe(true);
    if (!parsedBackup.ok) return;

    // 3. Reset dữ liệu khác rồi Khôi phục từ Bản sao lưu
    useAppStore.getState().resetAllData();
    expect(useAppStore.getState().customFoods).toHaveLength(0);

    useAppStore.getState().restoreFromBackup(parsedBackup.state);
    await flushPendingAppState();

    // 4. Mô phỏng tải lại trang (reset RAM store -> hydrate từ asyncAdapter)
    useAppStore.setState({ ...createDefaultAppState(), hydrated: false, toast: null });
    await useAppStore.getState().hydrate({ asyncAdapter });

    expect(useAppStore.getState().hydrated).toBe(true);
    expect(useAppStore.getState().customFoods).toHaveLength(1);
    expect(useAppStore.getState().customFoods[0].name).toBe('Ức gà áp chảo mật ong');
  });
});
