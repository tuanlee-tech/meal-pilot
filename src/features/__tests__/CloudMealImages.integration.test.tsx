// @vitest-environment jsdom
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as F7App } from 'framework7-react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CloudMealMediaAdapter } from '../../core/cloud-meal-media';
import defaultFoodDb from '../../data/food-database.json';
import '../../f7-init';
import { createDefaultAppState } from '../../storage/app-storage';
import {
  createLocalMealMediaStore,
  setActiveCloudMealMediaAdapter,
  setActiveLocalMealMediaStore,
  type MealMediaIdbDriver,
} from '../../storage/meal-media-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';
import type { FoodItem } from '../../types/domain';
import { CustomFoodsPage } from '../custom-foods/CustomFoodsPage';
import { MealImageModal } from '../meal-plan/MealImageModal';
import { MealThumbnail } from '../meal-plan/MealThumbnail';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

function createMemoryMediaDriver(): { driver: MealMediaIdbDriver; map: Map<string, Blob> } {
  const map = new Map<string, Blob>();
  return {
    driver: {
      get: async (k) => map.get(k),
      set: async (k, v) => {
        map.set(k, v);
      },
      del: async (k) => {
        map.delete(k);
      },
      clear: async () => {
        map.clear();
      },
    },
    map,
  };
}

describe('CloudMealImages UI integration (Kho món & Thực đơn)', () => {
  let rawMediaMap: Map<string, Blob>;

  beforeEach(() => {
    installF7JsdomStubs();
    const { driver, map } = createMemoryMediaDriver();
    rawMediaMap = map;
    setActiveLocalMealMediaStore(
      createLocalMealMediaStore({
        idb: driver,
        hasIndexedDb: true,
        urlHost: {
          createObjectURL: (b) => `blob:ui/${b.size}`,
          revokeObjectURL: () => {},
        },
      }),
    );

    const fresh = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    const baseFood = DEFAULT_FOODS[0];
    fresh.customFoods = [
      {
        id: 'custom_cloud_1',
        name: 'Bún cá đồng bộ',
        mealTypes: ['lunch'],
        cookingStyles: ['vietnamese_trad'],
        isDryForLunch: false,
        baseCalories: 450,
        baseProtein: 32,
        baseCarbs: 52,
        baseFat: 10,
        ingredients: [],
        prepNote: '',
        imageUrl: 'media:u-ui/custom_cloud_1.webp',
      },
    ];
    fresh.defaultFoodOverrides = {
      [baseFood.id]: {
        ...baseFood,
        imageUrl: `media:u-ui/${baseFood.id}.webp`,
      },
    };
    fresh.days[0].meals[0] = {
      ...fresh.days[0].meals[0],
      foodId: baseFood.id,
      name: baseFood.name,
      imageUrl: `media:u-ui/${baseFood.id}.webp`,
      isEmpty: false,
    };

    useAppStore.setState({
      ...fresh,
      hydrated: true,
      authScope: 'user:u-ui',
      authUser: { id: 'u-ui', email: 'ui@example.com', provider: 'email' },
      toast: null,
    });
  });

  afterEach(() => {
    setActiveCloudMealMediaAdapter(undefined);
    setActiveLocalMealMediaStore(undefined);
  });

  it('hiển thị ảnh từ Cloud Storage trên Thực đơn & Kho món, cache cục bộ và xóa cả Storage khi Khôi phục ảnh mặc định', async () => {
    const remoteBlob = new Blob(['remote-ui-webp'], { type: 'image/webp' });
    const deleteMealImage = vi.fn().mockResolvedValue({ ok: true as const });
    const adapter: CloudMealMediaAdapter = {
      isConfigured: () => true,
      uploadMealImage: vi.fn().mockResolvedValue({ ok: true as const, path: 'u-ui/x.webp' }),
      downloadMealImage: vi.fn(async () => ({ ok: true as const, blob: remoteBlob })),
      deleteMealImage,
    };
    setActiveCloudMealMediaAdapter(adapter);

    const baseFood = DEFAULT_FOODS[0];
    const meal = useAppStore.getState().days[0].meals[0];

    render(
      <F7App theme="ios" name="MealPilot">
        <MealThumbnail meal={meal} onPreview={() => {}} />
        <MealImageModal meal={meal} onClose={() => {}} />
        <CustomFoodsPage />
      </F7App>,
    );

    await waitFor(() => {
      expect(rawMediaMap.has(`media:u-ui/${baseFood.id}.webp`)).toBe(true);
      expect(rawMediaMap.has('media:u-ui/custom_cloud_1.webp')).toBe(true);
    });

    const mealImgs = screen.getAllByAltText(baseFood.name) as HTMLImageElement[];
    expect(mealImgs.some((img) => img.getAttribute('src')?.startsWith('blob:ui/'))).toBe(true);

    const customImg = screen.getByAltText('Bún cá đồng bộ') as HTMLImageElement;
    expect(customImg.getAttribute('src')).toMatch(/^blob:ui\//);

    // Bấm Khôi phục ảnh mặc định trong MealImageModal -> xóa IndexedDB & gọi deleteMealImage
    fireEvent.click(screen.getByRole('button', { name: 'Khôi phục ảnh mặc định' }));
    await waitFor(() => {
      expect(rawMediaMap.has(`media:u-ui/${baseFood.id}.webp`)).toBe(false);
      expect(deleteMealImage).toHaveBeenCalledWith(`u-ui/${baseFood.id}.webp`);
    });
  });

  it('fallback mượt về ảnh mặc định khi thiết bị mới đang offline', async () => {
    const adapter: CloudMealMediaAdapter = {
      isConfigured: () => true,
      uploadMealImage: vi.fn(),
      downloadMealImage: vi.fn().mockResolvedValue({
        ok: false as const,
        reason: 'offline' as const,
        error: 'offline',
      }),
      deleteMealImage: vi.fn(),
    };
    setActiveCloudMealMediaAdapter(adapter);

    const baseFood = DEFAULT_FOODS[0];
    const meal = useAppStore.getState().days[0].meals[0];

    render(
      <F7App theme="ios" name="MealPilot">
        <MealThumbnail meal={meal} onPreview={() => {}} />
      </F7App>,
    );

    await waitFor(() => {
      const img = screen.getByAltText(baseFood.name) as HTMLImageElement;
      expect(img.getAttribute('src')).toBe(baseFood.imageUrl);
    });
  });
});
