import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBackupPayload, parseBackupPayload } from '../../core/backup';
import defaultFoodDb from '../../data/food-database.json';
import { createDefaultAppState } from '../../storage/app-storage';
import {
  createLocalMealMediaStore,
  setActiveLocalMealMediaStore,
  type MealMediaIdbDriver,
} from '../../storage/meal-media-storage';
import type { FoodItem } from '../../types/domain';
import { useAppStore } from '../useAppStore';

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

describe('useAppStore mealImages (single source of truth & GC)', () => {
  let rawMediaMap: Map<string, Blob>;

  beforeEach(() => {
    const { driver, map } = createMemoryMediaDriver();
    rawMediaMap = map;
    setActiveLocalMealMediaStore(
      createLocalMealMediaStore({
        idb: driver,
        hasIndexedDb: true,
        urlHost: {
          createObjectURL: (b) => `blob:test/${b.size}`,
          revokeObjectURL: () => {},
        },
      }),
    );
    const fresh = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    useAppStore.setState({ ...fresh, toast: null });
  });

  afterEach(() => {
    setActiveLocalMealMediaStore(undefined);
  });

  it('setFoodCustomImage cho Món của tôi lưu media:<foodId>, đồng bộ cả bữa chưa ăn & đã ăn, và giữ Bản sao lưu gọn nhẹ', async () => {
    const created = useAppStore.getState().addCustomFood({
      name: 'Cơm gà xé',
      mealTypes: ['lunch'],
      baseCalories: 480,
      baseProtein: 38,
      baseCarbs: 55,
      baseFat: 10,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const foodId = created.item.id;
    useAppStore.getState().assignMealSlotFood(0, 1, foodId);
    useAppStore.getState().assignMealSlotFood(1, 1, foodId);
    useAppStore.getState().toggleMealEaten(1, 1);

    const blob = new Blob(['webp-custom'], { type: 'image/webp' });
    await useAppStore.getState().setFoodCustomImage(foodId, blob);

    const state = useAppStore.getState();
    expect(rawMediaMap.has(`media:${foodId}`)).toBe(true);
    expect(state.customFoods.find((f) => f.id === foodId)?.imageUrl).toBe(`media:${foodId}`);
    expect(state.days[0].meals[1].imageUrl).toBe(`media:${foodId}`);
    expect(state.days[1].meals[1].imageUrl).toBe(`media:${foodId}`);
    expect(state.days[1].meals[1].eaten).toBe(true);

    // Bản sao lưu JSON không chứa base64 và giữ nguyên schemaVersion = 1
    const backup = createBackupPayload({ ...state });
    expect(backup.json).not.toContain('data:image/');
    const parsed = parseBackupPayload(backup.json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state.schemaVersion).toBe(1);
    }

    // Xóa Món của tôi -> tự động dọn rác media:<foodId>
    useAppStore.getState().deleteCustomFood(foodId);
    await vi.waitFor(() => {
      expect(rawMediaMap.has(`media:${foodId}`)).toBe(false);
    });
  });

  it('setFoodCustomImage & resetFoodImage cho món mặc định ghi đè qua defaultFoodOverrides, giữ ảnh khi sửa tên và dọn sạch khi khôi phục ảnh mặc định', async () => {
    const baseFood = DEFAULT_FOODS[0];
    useAppStore.getState().assignMealSlotFood(0, 0, baseFood.id);

    const blob = new Blob(['webp-default-override'], { type: 'image/webp' });
    await useAppStore.getState().setFoodCustomImage(baseFood.id, blob);

    expect(rawMediaMap.has(`media:${baseFood.id}`)).toBe(true);
    expect(useAppStore.getState().defaultFoodOverrides[baseFood.id]?.imageUrl).toBe(
      `media:${baseFood.id}`,
    );
    expect(useAppStore.getState().days[0].meals[0].imageUrl).toBe(`media:${baseFood.id}`);

    // Sửa tên món mặc định sau khi đã đổi ảnh -> vẫn giữ ảnh tùy chỉnh
    const editRes = useAppStore.getState().updateDefaultFoodOverride(baseFood.id, {
      name: `${baseFood.name} (phiên bản nhà làm)`,
      mealTypes: baseFood.mealTypes,
      baseCalories: baseFood.baseCalories,
      baseProtein: baseFood.baseProtein,
      baseCarbs: baseFood.baseCarbs,
      baseFat: baseFood.baseFat,
    });
    expect(editRes.ok).toBe(true);
    expect(useAppStore.getState().defaultFoodOverrides[baseFood.id]?.imageUrl).toBe(
      `media:${baseFood.id}`,
    );

    // Khôi phục ảnh mặc định -> xóa media:<foodId>, trả về ảnh gốc, vẫn giữ tên đã sửa
    await useAppStore.getState().resetFoodImage(baseFood.id);
    expect(rawMediaMap.has(`media:${baseFood.id}`)).toBe(false);
    expect(useAppStore.getState().defaultFoodOverrides[baseFood.id]?.imageUrl).toBe(baseFood.imageUrl);
    expect(useAppStore.getState().defaultFoodOverrides[baseFood.id]?.name).toBe(
      `${baseFood.name} (phiên bản nhà làm)`,
    );
    expect(useAppStore.getState().days[0].meals[0].imageUrl).toBe(baseFood.imageUrl);

    // Nếu chỉ đổi ảnh (không sửa tên) rồi khôi phục ảnh mặc định -> xóa luôn entry khỏi defaultFoodOverrides
    await useAppStore.getState().restoreDefaultFood(baseFood.id);
    await useAppStore.getState().setFoodCustomImage(baseFood.id, blob);
    expect(useAppStore.getState().defaultFoodOverrides[baseFood.id]).toBeDefined();
    await useAppStore.getState().resetFoodImage(baseFood.id);
    expect(useAppStore.getState().defaultFoodOverrides[baseFood.id]).toBeUndefined();
  });
});
