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

  it('tự động nâng cấp imageUrl .png cũ trong localStorage sang -160w.webp khi loadAppState', () => {
    const adapter = createMemoryAdapter();
    const state = createDefaultAppState();
    state.days[0].meals[0] = {
      ...state.days[0].meals[0],
      foodId: 'food_bf_banh_cuon_ga',
      imageUrl: '/meals/food_bf_banh_cuon_ga_6b654223.png',
    };
    saveAppState(state, adapter);

    const loaded = loadAppState(adapter);
    expect(loaded.days[0].meals[0].imageUrl).toBe('/meals/food_bf_banh_cuon_ga_6b654223-160w.webp');
  });

  it('tương thích ngược dữ liệu cũ không có portionNote/macro nguyên liệu và lưu được các trường mới', () => {
    const adapter = createMemoryAdapter();
    const state = createDefaultAppState();
    const firstIng = state.days[0].meals[0].ingredients[0];
    state.days[0].meals[0].ingredients[0] = {
      ...firstIng,
      portionNote: '~1,2 lòng bàn tay',
      calories: 173,
      proteinGrams: 34.5,
      carbsGrams: 0,
      fatGrams: 2.3,
    };
    saveAppState(state, adapter);

    const loaded = loadAppState(adapter);
    expect(loaded.days[0].meals[0].ingredients[0].portionNote).toBe('~1,2 lòng bàn tay');
    expect(loaded.days[0].meals[0].ingredients[0].calories).toBe(173);
    expect(loaded.days[0].meals[0].ingredients[0].proteinGrams).toBe(34.5);
    expect(loaded.days[0].meals[0].ingredients[0].carbsGrams).toBe(0);
    expect(loaded.days[0].meals[0].ingredients[0].fatGrams).toBe(2.3);
  });

  it('tương thích ngược dữ liệu cũ thiếu baselineCheckpoint & metabolicAdjustment mà không tăng SCHEMA_VERSION', () => {
    const adapter = createMemoryAdapter();
    const state = createDefaultAppState();
    const legacyRaw = { ...state } as Record<string, unknown>;
    delete legacyRaw.baselineCheckpoint;
    delete legacyRaw.metabolicAdjustment;
    adapter.setItem(STORAGE_KEYS.APP_STATE_V1, JSON.stringify(legacyRaw));

    const loaded = loadAppState(adapter);
    expect(loaded.schemaVersion).toBe(1);
    expect(loaded.baselineCheckpoint).toBeNull();
    expect(loaded.metabolicAdjustment).toEqual({
      deltaCalories: 0,
      lastRecalibratedAt: null,
      referenceWeightKg: null,
      referenceBodyFatPct: null,
    });
  });

  it('tự động khôi phục Mốc khởi điểm từ startWeightKg cho dữ liệu người dùng thật phiên bản cũ thiếu baselineCheckpoint', () => {
    const adapter = createMemoryAdapter();
    const state = createDefaultAppState(new Date('2026-11-20T08:00:00.000Z'));
    const legacyActiveUserRaw: Record<string, unknown> = {
      ...state,
      startWeightKg: 82,
      profile: {
        ...state.profile,
        weightKg: 78.5,
        bodyFatPct: 24.5,
        dailySteps: 8500,
        targetWeightKg: 70,
      },
      metrics: [
        {
          id: 10,
          date: '2026-11-20',
          weightKg: 82,
          waistCm: 96,
          bodyFatPct: 26,
          sleepHours: 7.5,
          energyScore: 8,
          waterLiters: 2.5,
          note: 'Bắt đầu giảm mỡ',
        },
        {
          id: 11,
          date: '2026-12-01',
          weightKg: 78.5,
          waistCm: 93,
          bodyFatPct: 24.5,
          sleepHours: 7.5,
          energyScore: 8,
          waterLiters: 2.5,
          note: 'Tuần 2',
        },
      ],
    };
    delete legacyActiveUserRaw.baselineCheckpoint;
    delete legacyActiveUserRaw.metabolicAdjustment;
    adapter.setItem(STORAGE_KEYS.APP_STATE_V1, JSON.stringify(legacyActiveUserRaw));

    const loaded = loadAppState(adapter);
    expect(loaded.baselineCheckpoint).toEqual({
      weightKg: 82,
      bodyFatPct: 26,
      capturedAt: '2026-11-20',
      targetWeightKg: 70,
    });
    expect(loaded.profile.weightKg).toBe(82);
    expect(loaded.profile.bodyFatPct).toBe(26);
    expect(loaded.metabolicAdjustment.referenceWeightKg).toBe(78.5);
    expect(loaded.metabolicAdjustment.referenceBodyFatPct).toBe(24.5);
  });

  it('lưu và đọc round-trip baselineCheckpoint và metabolicAdjustment', () => {
    const adapter = createMemoryAdapter();
    const state = {
      ...createDefaultAppState(),
      baselineCheckpoint: {
        weightKg: 79,
        bodyFatPct: 28,
        capturedAt: '2026-12-01',
        targetWeightKg: 68,
      },
      metabolicAdjustment: {
        deltaCalories: -150,
        lastRecalibratedAt: '2026-12-08',
        referenceWeightKg: 78.6,
        referenceBodyFatPct: 27.5,
      },
    };
    saveAppState(state, adapter);

    const loaded = loadAppState(adapter);
    expect(loaded.baselineCheckpoint).toEqual(state.baselineCheckpoint);
    expect(loaded.metabolicAdjustment).toEqual(state.metabolicAdjustment);
  });

  it('tương thích ngược dữ liệu cũ thiếu mealStructure (mặc định 4) và không tăng SCHEMA_VERSION', () => {
    const adapter = createMemoryAdapter();
    const state = createDefaultAppState();
    const legacyRaw = { ...state } as Record<string, unknown>;
    delete legacyRaw.mealStructure;
    adapter.setItem(STORAGE_KEYS.APP_STATE_V1, JSON.stringify(legacyRaw));

    const loaded = loadAppState(adapter);
    expect(loaded.schemaVersion).toBe(STORAGE_KEYS.SCHEMA_VERSION);
    expect(loaded.mealStructure).toBe(4);
  });

  it('tương thích ngược dữ liệu cũ thiếu defaultFoodOverrides, deletedDefaultFoodIds, purchasedGroceryAmounts và giữ nguyên checkedGroceryKeys', () => {
    const adapter = createMemoryAdapter();
    const state = {
      ...createDefaultAppState(),
      checkedGroceryKeys: ['ing_chicken_breast@day0', 'ing_white_rice__1'],
    };
    const legacyRaw = { ...state } as Record<string, unknown>;
    delete legacyRaw.defaultFoodOverrides;
    delete legacyRaw.deletedDefaultFoodIds;
    delete legacyRaw.purchasedGroceryAmounts;
    adapter.setItem(STORAGE_KEYS.APP_STATE_V1, JSON.stringify(legacyRaw));

    const loaded = loadAppState(adapter);
    expect(loaded.schemaVersion).toBe(STORAGE_KEYS.SCHEMA_VERSION);
    expect(loaded.defaultFoodOverrides).toEqual({});
    expect(loaded.deletedDefaultFoodIds).toEqual([]);
    expect(loaded.purchasedGroceryAmounts).toEqual({});
    expect(loaded.checkedGroceryKeys).toEqual(['ing_chicken_breast@day0', 'ing_white_rice__1']);
  });

  it('lưu và đọc round-trip defaultFoodOverrides, deletedDefaultFoodIds (khử trùng lặp) và purchasedGroceryAmounts', () => {
    const adapter = createMemoryAdapter();
    const state = createDefaultAppState();
    const firstMeal = state.days[0].meals[0];
    const overrideItem = {
      id: firstMeal.foodId,
      name: `${firstMeal.name} (đã sửa)`,
      mealTypes: ['breakfast' as const],
      cookingStyles: ['quick_10m' as const],
      isDryForLunch: false,
      baseCalories: 420,
      baseProtein: 32,
      baseCarbs: 40,
      baseFat: 12,
      prepNote: 'Ghi chú mới',
      ingredients: firstMeal.ingredients.map((ing) => ({
        ingredientId: ing.ingredientId,
        name: ing.name,
        baseAmount: ing.baseAmount,
        unit: ing.unit,
        unitCategory: ing.unitCategory,
        groceryCategory: ing.groceryCategory,
        pricePerUnitVnd: ing.pricePerUnitVnd,
        scalable: true,
      })),
    };

    saveAppState(
      {
        ...state,
        defaultFoodOverrides: { [overrideItem.id]: overrideItem },
        deletedDefaultFoodIds: ['food_sn_sua_chua_chuoi', 'food_sn_sua_chua_chuoi'],
        purchasedGroceryAmounts: { 'ing_chicken_breast__split_2__b1': 300 },
      },
      adapter,
    );

    const loaded = loadAppState(adapter);
    expect(loaded.defaultFoodOverrides[overrideItem.id]?.name).toBe(overrideItem.name);
    expect(loaded.deletedDefaultFoodIds).toEqual(['food_sn_sua_chua_chuoi']);
    expect(loaded.purchasedGroceryAmounts).toEqual({ 'ing_chicken_breast__split_2__b1': 300 });
  });

  it('tương thích ngược dữ liệu cũ thiếu onboardingCompleted: người dùng mới là false, người dùng cũ có dữ liệu tự động thành true và giữ nguyên SCHEMA_VERSION', () => {
    const fresh = createDefaultAppState();
    expect(fresh.onboardingCompleted).toBe(false);
    expect(fresh.baselineCheckpoint).toBeNull();

    const adapter = createMemoryAdapter();
    const legacyExistingUser = {
      ...fresh,
      profile: { ...fresh.profile, weightKg: 74.2 },
    } as Record<string, unknown>;
    delete legacyExistingUser.onboardingCompleted;
    adapter.setItem(STORAGE_KEYS.APP_STATE_V1, JSON.stringify(legacyExistingUser));

    const loaded = loadAppState(adapter);
    expect(loaded.schemaVersion).toBe(STORAGE_KEYS.SCHEMA_VERSION);
    expect(loaded.onboardingCompleted).toBe(true);
  });
});
