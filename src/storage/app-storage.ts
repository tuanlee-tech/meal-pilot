import { get as idbGet, set as idbSet } from 'idb-keyval';
import { z } from 'zod';
import {
  CUSTOM_FOOD_CONSTANTS,
  MEAL_STRUCTURE_CONSTANTS,
  NUTRITION_CONSTANTS,
  PERSISTENCE_CONSTANTS,
  STORAGE_KEYS,
} from '../config/constants';
import { ENV } from '../config/env';
import { calculateNutritionPlan } from '../core/calculator';
import { resolvePersistedMealImageUrl } from '../core/meal-image';
import { generateWeeklyPlan } from '../core/meal-matcher';
import { createDefaultMetabolicAdjustment } from '../core/recalibration';
import defaultFoodDb from '../data/food-database.json';
import type {
  BaselineCheckpoint,
  BodyProfileInput,
  CookingStyleFilter,
  DayMealPlan,
  DefaultFoodOverrides,
  FoodItem,
  GroceryCategory,
  GroceryMode,
  MealSlotType,
  MealStructure,
  MetabolicAdjustment,
  PurchasedGroceryAmounts,
  WalletState,
} from '../types/domain';

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface AsyncStorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface IdbKeyvalDriver {
  get: (key: string) => Promise<unknown>;
  set: (key: string, value: string) => Promise<void>;
}

export interface PersistentStorageHost {
  navigator?: {
    storage?: {
      persist?: () => Promise<boolean>;
    };
  };
}

export interface BodyMetricEntry {
  id: number;
  date: string;
  weightKg: number;
  waistCm: number;
  bodyFatPct: number;
  sleepHours: number;
  energyScore: number;
  waterLiters: number;
  note: string;
}

export interface ManualGroceryItem {
  id: string;
  name: string;
  category: GroceryCategory;
  costVnd: number;
  batch: 1 | 2;
  checked: boolean;
}

export interface PersistedAppState {
  schemaVersion: number;
  startWeightKg: number;
  baselineCheckpoint: BaselineCheckpoint | null;
  metabolicAdjustment: MetabolicAdjustment;
  profile: BodyProfileInput;
  metrics: BodyMetricEntry[];
  cookingStyle: CookingStyleFilter;
  excludedFoodIds: string[];
  customFoods: FoodItem[];
  defaultFoodOverrides: DefaultFoodOverrides;
  deletedDefaultFoodIds: string[];
  mealStructure: MealStructure;
  days: DayMealPlan[];
  activeDayIndex: number;
  emptyPoolMissingMeal: MealSlotType | null;
  groceryMode: GroceryMode;
  selectedGroceryDays: number[];
  checkedGroceryKeys: string[];
  purchasedGroceryAmounts: PurchasedGroceryAmounts;
  customPrices: Record<string, number>;
  manualGroceryItems: ManualGroceryItem[];
  wallet: WalletState;
  earlyBirdFreeMode: boolean;
  gasUrl: string;
  themeMode: 'dark' | 'light';
  osTheme: 'ios' | 'material';
}

const FoodIngredientSchema = z.object({
  ingredientId: z.string(),
  name: z.string(),
  baseAmount: z.number().nonnegative(),
  unit: z.enum(['g', 'ml', 'piece']),
  unitCategory: z.enum(['protein_meat', 'carb_rice', 'egg', 'fat_oil', 'veggie', 'other']),
  groceryCategory: z.enum([
    'meat_seafood',
    'eggs_dairy_tofu',
    'veggies_mushrooms',
    'carbs_snacks',
    'sauces_spices',
  ]),
  pricePerUnitVnd: z.number().nonnegative(),
  portionNote: z.string().optional(),
  calories: z.number().optional(),
  proteinGrams: z.number().optional(),
  carbsGrams: z.number().optional(),
  fatGrams: z.number().optional(),
  scalable: z.boolean().optional(),
});

const CustomFoodItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(CUSTOM_FOOD_CONSTANTS.MAX_NAME_LENGTH),
  mealTypes: z.array(z.enum(['breakfast', 'lunch', 'snack', 'dinner'])).min(1),
  cookingStyles: z.array(z.enum(['quick_10m', 'vietnamese_trad', 'convenience'])),
  isDryForLunch: z.boolean(),
  baseCalories: z
    .number()
    .min(CUSTOM_FOOD_CONSTANTS.MIN_CALORIES)
    .max(CUSTOM_FOOD_CONSTANTS.MAX_CALORIES),
  baseProtein: z.number().min(CUSTOM_FOOD_CONSTANTS.MIN_MACRO_GRAMS),
  baseCarbs: z.number().min(CUSTOM_FOOD_CONSTANTS.MIN_MACRO_GRAMS),
  baseFat: z.number().min(CUSTOM_FOOD_CONSTANTS.MIN_MACRO_GRAMS),
  prepNote: z.string(),
  imageUrl: z.string().optional(),
  videoUrl: z.string().optional(),
  ingredients: z.array(FoodIngredientSchema),
});

const ScaledIngredientSchema = z.object({
  ingredientId: z.string(),
  name: z.string(),
  baseAmount: z.number(),
  unit: z.enum(['g', 'ml', 'piece']),
  unitCategory: z.enum(['protein_meat', 'carb_rice', 'egg', 'fat_oil', 'veggie', 'other']),
  groceryCategory: z.enum([
    'meat_seafood',
    'eggs_dairy_tofu',
    'veggies_mushrooms',
    'carbs_snacks',
    'sauces_spices',
  ]),
  pricePerUnitVnd: z.number(),
  portionNote: z.string().optional(),
  calories: z.number().optional(),
  proteinGrams: z.number().optional(),
  carbsGrams: z.number().optional(),
  fatGrams: z.number().optional(),
  scalable: z.boolean().optional(),
  scaledAmount: z.number(),
  friendlyDisplay: z.string(),
});

const PlannedMealSchema = z.object({
  slotType: z.enum(['breakfast', 'lunch', 'snack', 'dinner']),
  foodId: z.string(),
  name: z.string(),
  isDryForLunch: z.boolean(),
  calories: z.number(),
  proteinGrams: z.number(),
  carbsGrams: z.number(),
  fatGrams: z.number(),
  prepNote: z.string(),
  imageUrl: z.string().optional(),
  ingredients: z.array(ScaledIngredientSchema),
  eaten: z.boolean(),
  isEmpty: z.boolean().optional(),
  isManualPortion: z.boolean().optional(),
});

const DayMealPlanSchema = z.object({
  dayIndex: z.number(),
  dayLabel: z.string(),
  batch: z.union([z.literal(1), z.literal(2)]),
  meals: z.array(PlannedMealSchema),
});

const BaselineCheckpointSchema = z.object({
  weightKg: z.number().positive(),
  bodyFatPct: z.number().nonnegative(),
  capturedAt: z.string(),
  targetWeightKg: z.number().positive(),
});

const MetabolicAdjustmentSchema = z.object({
  deltaCalories: z.number(),
  lastRecalibratedAt: z.string().nullable(),
  referenceWeightKg: z.number().positive().nullable(),
  referenceBodyFatPct: z.number().nonnegative().nullable(),
});

export const AppStateSchema = z.object({
  schemaVersion: z.literal(STORAGE_KEYS.SCHEMA_VERSION),
  startWeightKg: z.number().positive(),
  baselineCheckpoint: BaselineCheckpointSchema.nullable().optional().default(null),
  metabolicAdjustment: MetabolicAdjustmentSchema.optional().default(() =>
    createDefaultMetabolicAdjustment(),
  ),
  profile: z.object({
    sex: z.enum(['male', 'female']).optional().default(NUTRITION_CONSTANTS.DEFAULT_SEX),
    ageYears: z
      .number()
      .min(NUTRITION_CONSTANTS.MIN_AGE_YEARS)
      .max(NUTRITION_CONSTANTS.MAX_AGE_YEARS)
      .optional()
      .default(NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS),
    heightCm: z
      .number()
      .min(NUTRITION_CONSTANTS.MIN_HEIGHT_CM)
      .max(NUTRITION_CONSTANTS.MAX_HEIGHT_CM)
      .optional()
      .default(NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM),
    weightKg: z.number().positive(),
    bodyFatPct: z.number(),
    dailySteps: z.number().nonnegative(),
    workoutsPerWeek: z.number().nonnegative(),
    goal: z.enum(['cut', 'maintain', 'bulk']),
    targetWeightKg: z.number().positive().optional(),
  }),
  metrics: z.array(
    z.object({
      id: z.number(),
      date: z.string(),
      weightKg: z.number().positive(),
      waistCm: z.number().nonnegative(),
      bodyFatPct: z.number().nonnegative(),
      sleepHours: z.number().nonnegative(),
      energyScore: z.number().min(1).max(10),
      waterLiters: z.number().nonnegative(),
      note: z.string(),
    }),
  ),
  cookingStyle: z.enum(['all', 'quick_10m', 'vietnamese_trad', 'convenience']),
  excludedFoodIds: z.array(z.string()),
  customFoods: z.array(CustomFoodItemSchema).optional().default([]),
  defaultFoodOverrides: z
    .record(z.string(), CustomFoodItemSchema)
    .optional()
    .default({})
    .transform((overrides) => overrides),
  deletedDefaultFoodIds: z
    .array(z.string().min(1))
    .optional()
    .default([])
    .transform((ids) => Array.from(new Set(ids))),
  mealStructure: z
    .union([z.literal(2), z.literal(3), z.literal(4)])
    .optional()
    .default(MEAL_STRUCTURE_CONSTANTS.DEFAULT_STRUCTURE),
  days: z.array(DayMealPlanSchema),
  activeDayIndex: z.number().int().min(0).max(6),
  emptyPoolMissingMeal: z.enum(['breakfast', 'lunch', 'snack', 'dinner']).nullable(),
  groceryMode: z.enum(['weekly_1', 'split_2', 'custom_days']),
  selectedGroceryDays: z.array(z.number().int().min(0).max(6)),
  checkedGroceryKeys: z.array(z.string()),
  purchasedGroceryAmounts: z
    .record(z.string(), z.number().nonnegative())
    .optional()
    .default({})
    .transform((amounts) => amounts),
  customPrices: z.record(z.string(), z.number().nonnegative()),
  manualGroceryItems: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      category: z.enum([
        'meat_seafood',
        'eggs_dairy_tofu',
        'veggies_mushrooms',
        'carbs_snacks',
        'sauces_spices',
      ]),
      costVnd: z.number().nonnegative(),
      batch: z.union([z.literal(1), z.literal(2)]),
      checked: z.boolean(),
    }),
  ),
  wallet: z.object({
    pointsBalance: z.number().nonnegative(),
    trialStartedAt: z.string(),
    proExpiresAt: z.string().nullable(),
    monthlyAdPoints: z.number().nonnegative(),
    adMonthKey: z.string(),
    dailyAdCount: z.number().nonnegative(),
    lastAdDateKey: z.string().nullable(),
  }),
  earlyBirdFreeMode: z.boolean(),
  gasUrl: z.string(),
  themeMode: z.enum(['dark', 'light']),
  osTheme: z.enum(['ios', 'material']),
});

const memoryFallback: Record<string, string> = {};

const browserStorageAdapter: StorageAdapter = {
  getItem(key) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      return memoryFallback[key] ?? null;
    }
    return memoryFallback[key] ?? null;
  },
  setItem(key, value) {
    memoryFallback[key] = value;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // Bỏ qua lỗi quota / sandbox
    }
  },
};

export function isUntouchedSampleMetric(metrics: readonly BodyMetricEntry[]): boolean {
  return (
    metrics.length === 1 &&
    metrics[0].id === NUTRITION_CONSTANTS.SAMPLE_METRIC_ID &&
    metrics[0].note.startsWith(NUTRITION_CONSTANTS.SAMPLE_METRIC_NOTE_PREFIX)
  );
}

function isLegacyDefaultSampleState(state: PersistedAppState): boolean {
  const { profile, startWeightKg, metrics } = state;
  return (
    startWeightKg === NUTRITION_CONSTANTS.DEFAULT_START_WEIGHT_KG &&
    (profile.sex ?? NUTRITION_CONSTANTS.DEFAULT_SEX) === NUTRITION_CONSTANTS.DEFAULT_SEX &&
    (profile.ageYears ?? NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS) ===
      NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS &&
    (profile.heightCm ?? NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM) ===
      NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM &&
    profile.weightKg === NUTRITION_CONSTANTS.DEFAULT_START_WEIGHT_KG &&
    profile.bodyFatPct === NUTRITION_CONSTANTS.DEFAULT_BODY_FAT_PCT &&
    profile.dailySteps === NUTRITION_CONSTANTS.DEFAULT_DAILY_STEPS &&
    profile.workoutsPerWeek === NUTRITION_CONSTANTS.DEFAULT_WORKOUTS_PER_WEEK &&
    profile.goal === 'cut' &&
    (profile.targetWeightKg ?? NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG) ===
      NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG &&
    isUntouchedSampleMetric(metrics)
  );
}

export function createDefaultAppState(now: Date = new Date()): PersistedAppState {
  const defaultProfile: BodyProfileInput = {
    sex: NUTRITION_CONSTANTS.DEFAULT_SEX,
    ageYears: NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS,
    heightCm: NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM,
    weightKg: NUTRITION_CONSTANTS.DEFAULT_START_WEIGHT_KG,
    bodyFatPct: NUTRITION_CONSTANTS.DEFAULT_BODY_FAT_PCT,
    dailySteps: NUTRITION_CONSTANTS.DEFAULT_DAILY_STEPS,
    workoutsPerWeek: NUTRITION_CONSTANTS.DEFAULT_WORKOUTS_PER_WEEK,
    goal: 'cut',
    targetWeightKg: NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG,
  };
  const plan = calculateNutritionPlan(defaultProfile);
  const generated = generateWeeklyPlan({
    targetCalories: plan.targetCalories,
    cookingStyle: 'all',
    excludedFoodIds: [],
    seed: 2026,
  });

  const nowIso = now.toISOString();
  return {
    schemaVersion: STORAGE_KEYS.SCHEMA_VERSION,
    startWeightKg: NUTRITION_CONSTANTS.DEFAULT_START_WEIGHT_KG,
    baselineCheckpoint: null,
    metabolicAdjustment: createDefaultMetabolicAdjustment(),
    profile: defaultProfile,
    metrics: [
      {
        id: NUTRITION_CONSTANTS.SAMPLE_METRIC_ID,
        date: nowIso.slice(0, 10),
        weightKg: NUTRITION_CONSTANTS.DEFAULT_START_WEIGHT_KG,
        waistCm: 98.5,
        bodyFatPct: NUTRITION_CONSTANTS.DEFAULT_BODY_FAT_PCT,
        sleepHours: 7.5,
        energyScore: 8,
        waterLiters: 2.5,
        note: `${NUTRITION_CONSTANTS.SAMPLE_METRIC_NOTE_PREFIX}: Tự động tính khẩu phần + 7.000 bước`,
      },
    ],
    cookingStyle: 'all',
    excludedFoodIds: [],
    customFoods: [],
    defaultFoodOverrides: {},
    deletedDefaultFoodIds: [],
    mealStructure: MEAL_STRUCTURE_CONSTANTS.DEFAULT_STRUCTURE,
    days: generated.status === 'OK' ? generated.days : [],
    activeDayIndex: 0,
    emptyPoolMissingMeal: null,
    groceryMode: 'split_2',
    selectedGroceryDays: [0, 1, 2],
    checkedGroceryKeys: [],
    purchasedGroceryAmounts: {},
    customPrices: {},
    manualGroceryItems: [],
    wallet: {
      pointsBalance: 0,
      trialStartedAt: nowIso,
      proExpiresAt: null,
      monthlyAdPoints: 0,
      adMonthKey: nowIso.slice(0, 7),
      dailyAdCount: 0,
      lastAdDateKey: null,
    },
    earlyBirdFreeMode: ENV.VITE_EARLY_BIRD_FREE_MODE,
    gasUrl: '',
    themeMode: 'dark',
    osTheme: 'ios',
  };
}

const DEFAULT_IMAGE_BY_FOOD_ID = new Map(
  (defaultFoodDb as Array<{ id: string; imageUrl?: string }>)
    .filter((f) => Boolean(f.imageUrl))
    .map((f) => [f.id, f.imageUrl as string]),
);

/**
 * Xác thực dữ liệu thô theo `AppStateSchema` và chuẩn hóa đường dẫn ảnh món ăn.
 */
export function hydratePersistedAppState(rawInput: unknown): PersistedAppState | null {
  const result = AppStateSchema.safeParse(rawInput);
  if (!result.success) {
    return null;
  }

  const rawObject =
    typeof rawInput === 'object' && rawInput !== null
      ? (rawInput as Record<string, unknown>)
      : null;
  const omittedBaselineCheckpoint = rawObject !== null && rawObject.baselineCheckpoint === undefined;

  let baselineCheckpoint = result.data.baselineCheckpoint;
  let profile = result.data.profile;
  let metabolicAdjustment = result.data.metabolicAdjustment;

  if (
    omittedBaselineCheckpoint &&
    baselineCheckpoint === null &&
    !isLegacyDefaultSampleState(result.data)
  ) {
    const sortedMetrics = [...result.data.metrics].sort(
      (a, b) => a.date.localeCompare(b.date) || a.id - b.id,
    );
    const earliestMetric = sortedMetrics[0];
    const baselineBodyFatPct = Math.max(
      0,
      earliestMetric?.bodyFatPct ?? result.data.profile.bodyFatPct,
    );
    const capturedAt = (earliestMetric?.date ?? result.data.wallet.trialStartedAt).slice(0, 10);

    baselineCheckpoint = {
      weightKg: result.data.startWeightKg,
      bodyFatPct: baselineBodyFatPct,
      capturedAt,
      targetWeightKg:
        result.data.profile.targetWeightKg ?? NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG,
    };

    const hadLegacyWeightDrift =
      result.data.profile.weightKg !== baselineCheckpoint.weightKg ||
      result.data.profile.bodyFatPct !== baselineCheckpoint.bodyFatPct;
    if (hadLegacyWeightDrift && metabolicAdjustment.referenceWeightKg === null) {
      metabolicAdjustment = {
        ...metabolicAdjustment,
        referenceWeightKg: result.data.profile.weightKg,
        referenceBodyFatPct: Math.max(0, result.data.profile.bodyFatPct),
      };
    }

    profile = {
      ...result.data.profile,
      weightKg: baselineCheckpoint.weightKg,
      bodyFatPct: baselineCheckpoint.bodyFatPct,
    };
  }

  const hydratedOverrides: DefaultFoodOverrides = {};
  for (const [foodId, item] of Object.entries(result.data.defaultFoodOverrides)) {
    const resolvedImage = resolvePersistedMealImageUrl(
      item.imageUrl,
      DEFAULT_IMAGE_BY_FOOD_ID.get(foodId),
    );
    hydratedOverrides[foodId] = resolvedImage ? { ...item, imageUrl: resolvedImage } : { ...item };
  }

  return {
    ...result.data,
    baselineCheckpoint,
    profile,
    metabolicAdjustment,
    defaultFoodOverrides: hydratedOverrides,
    days: result.data.days.map((day) => ({
      ...day,
      meals: day.meals.map((meal) => ({
        ...meal,
        imageUrl: resolvePersistedMealImageUrl(
          meal.imageUrl,
          DEFAULT_IMAGE_BY_FOOD_ID.get(meal.foodId),
        ),
      })),
    })),
  };
}

function parseAndHydrateRawState(raw: string, sourceLabel: string): PersistedAppState | null {
  try {
    const parsedJson = JSON.parse(raw);
    const hydrated = hydratePersistedAppState(parsedJson);
    if (!hydrated) {
      console.warn(`[MealPilot] Invalid persisted schema in ${sourceLabel}, falling back to DEFAULT_APP_STATE`);
      return null;
    }
    return hydrated;
  } catch (err) {
    console.warn(`[MealPilot] Corrupt JSON in ${sourceLabel}, falling back to DEFAULT_APP_STATE`, err);
    return null;
  }
}

export function createIdbStorageAdapter(options?: {
  fallbackSyncAdapter?: StorageAdapter;
  idb?: IdbKeyvalDriver;
  hasIndexedDb?: boolean;
}): AsyncStorageAdapter {
  const fallbackSync = options?.fallbackSyncAdapter ?? browserStorageAdapter;
  const idbDriver: IdbKeyvalDriver = options?.idb ?? {
    get: (key) => idbGet(key),
    set: (key, value) => idbSet(key, value),
  };
  const mapFallback = new Map<string, string>();
  let idbWriteFailed = false;
  const canUseIndexedDb =
    options?.hasIndexedDb ??
    (Boolean(options?.idb) || typeof (globalThis as { indexedDB?: unknown }).indexedDB !== 'undefined');

  const readFallbackSync = (key: string): string | null => {
    try {
      const value = fallbackSync.getItem(key);
      if (value !== null) {
        return value;
      }
    } catch {
      // Fallback sang bộ nhớ tạm trong RAM nếu localStorage bị chặn
    }
    return mapFallback.get(key) ?? null;
  };

  const writeFallbackSync = (key: string, value: string): void => {
    mapFallback.set(key, value);
    try {
      fallbackSync.setItem(key, value);
    } catch {
      // Bỏ qua nếu localStorage ném lỗi quota/sandbox
    }
  };

  return {
    async getItem(key) {
      if (!canUseIndexedDb) {
        return readFallbackSync(key);
      }
      try {
        const value = await idbDriver.get(key);
        if (typeof value === 'string') {
          return value;
        }
        return idbWriteFailed ? readFallbackSync(key) : null;
      } catch {
        return readFallbackSync(key);
      }
    },
    async setItem(key, value) {
      if (!canUseIndexedDb) {
        writeFallbackSync(key, value);
        return;
      }
      try {
        await idbDriver.set(key, value);
        idbWriteFailed = false;
      } catch {
        idbWriteFailed = true;
        writeFallbackSync(key, value);
      }
    },
  };
}

const defaultAsyncStorageAdapter = createIdbStorageAdapter();
let activeAsyncStorageAdapter: AsyncStorageAdapter = defaultAsyncStorageAdapter;

export function setActiveAsyncStorageAdapter(adapter?: AsyncStorageAdapter): void {
  activeAsyncStorageAdapter = adapter ?? defaultAsyncStorageAdapter;
}

export function getActiveAsyncStorageAdapter(): AsyncStorageAdapter {
  return activeAsyncStorageAdapter;
}

export async function requestPersistentStorage(
  host: PersistentStorageHost = globalThis as unknown as PersistentStorageHost,
): Promise<boolean> {
  try {
    const persistFn = host?.navigator?.storage?.persist;
    if (typeof persistFn !== 'function') {
      return false;
    }
    return Boolean(await persistFn.call(host.navigator?.storage));
  } catch {
    return false;
  }
}

async function safeSetAsyncItem(adapter: AsyncStorageAdapter, key: string, value: string): Promise<void> {
  try {
    await adapter.setItem(key, value);
  } catch {
    // Bỏ qua lỗi ghi để không làm sập luồng khởi động
  }
}

export async function loadAppStateFromAsyncStorage(options?: {
  asyncAdapter?: AsyncStorageAdapter;
  legacySyncAdapter?: StorageAdapter;
}): Promise<PersistedAppState> {
  const asyncAdapter = options?.asyncAdapter ?? activeAsyncStorageAdapter;
  const legacySyncAdapter = options?.legacySyncAdapter ?? browserStorageAdapter;

  let rawIdb: string | null = null;
  try {
    rawIdb = await asyncAdapter.getItem(STORAGE_KEYS.APP_STATE_V1);
  } catch (err) {
    console.warn('[MealPilot] Failed to read IndexedDB storage, checking fallback', err);
    rawIdb = null;
  }

  if (rawIdb !== null) {
    return parseAndHydrateRawState(rawIdb, 'IndexedDB') ?? createDefaultAppState();
  }

  let rawLegacy: string | null = null;
  try {
    rawLegacy = legacySyncAdapter.getItem(STORAGE_KEYS.APP_STATE_V1);
  } catch {
    rawLegacy = null;
  }

  if (rawLegacy !== null) {
    const migratedState = parseAndHydrateRawState(rawLegacy, 'localStorage');
    if (migratedState) {
      await safeSetAsyncItem(asyncAdapter, STORAGE_KEYS.APP_STATE_V1, JSON.stringify(migratedState));
      return migratedState;
    }
  }

  const fresh = createDefaultAppState();
  await safeSetAsyncItem(asyncAdapter, STORAGE_KEYS.APP_STATE_V1, JSON.stringify(fresh));
  return fresh;
}

export async function saveAppStateAsync(
  state: PersistedAppState,
  adapter: AsyncStorageAdapter = activeAsyncStorageAdapter,
): Promise<void> {
  await safeSetAsyncItem(adapter, STORAGE_KEYS.APP_STATE_V1, JSON.stringify(state));
}

export function loadAppState(adapter: StorageAdapter = browserStorageAdapter): PersistedAppState {
  const raw = adapter.getItem(STORAGE_KEYS.APP_STATE_V1);
  if (!raw) {
    return createDefaultAppState();
  }
  return parseAndHydrateRawState(raw, 'localStorage') ?? createDefaultAppState();
}

export function saveAppState(
  state: PersistedAppState,
  adapter: StorageAdapter = browserStorageAdapter,
): void {
  adapter.setItem(STORAGE_KEYS.APP_STATE_V1, JSON.stringify(state));
}

export interface MainThreadYieldHost {
  scheduler?: {
    yield?: () => Promise<void>;
  };
  setTimeout?: (callback: () => void, ms?: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
}

export interface DeferredStatePersister {
  scheduleSave: (state: PersistedAppState) => Promise<void>;
  flushNow: () => Promise<void>;
  hasPendingSave: () => boolean;
}

/**
 * Nhường luồng chính qua `scheduler.yield()` nếu trình duyệt hỗ trợ, fallback về `setTimeout(..., 0)`.
 */
export function yieldToMainThread(
  host: MainThreadYieldHost = globalThis as unknown as MainThreadYieldHost,
  onTimerHandle?: (handle: unknown) => void,
): Promise<void> {
  const yieldFn = host.scheduler?.yield;
  if (typeof yieldFn === 'function') {
    return yieldFn.call(host.scheduler);
  }
  const setTimeoutFn = host.setTimeout ?? ((cb: () => void, ms?: number) => globalThis.setTimeout(cb, ms));
  return new Promise<void>((resolve) => {
    const handle = setTimeoutFn(() => resolve(), PERSISTENCE_CONSTANTS.FALLBACK_YIELD_DELAY_MS);
    onTimerHandle?.(handle);
  });
}

/**
 * Tạo bộ lập lịch ghi trạng thái không chặn luồng (INP), tự gộp nhiều cập nhật liên tiếp
 * và hỗ trợ xả đồng bộ tức thì khi ẩn trang hoặc đóng phiên.
 */
export function createDeferredStatePersister(options?: {
  adapter?: StorageAdapter | AsyncStorageAdapter;
  getAdapter?: () => StorageAdapter | AsyncStorageAdapter;
  host?: MainThreadYieldHost;
}): DeferredStatePersister {
  const resolveAdapter = () => options?.getAdapter?.() ?? options?.adapter ?? activeAsyncStorageAdapter;
  const host = options?.host ?? (globalThis as unknown as MainThreadYieldHost);

  let pendingState: PersistedAppState | null = null;
  let generation = 0;
  let pendingTimerHandle: unknown = null;

  const cancelPendingTimer = () => {
    if (pendingTimerHandle !== null) {
      const clearTimeoutFn = host.clearTimeout ?? ((id: unknown) => globalThis.clearTimeout(id as ReturnType<typeof setTimeout>));
      clearTimeoutFn(pendingTimerHandle);
      pendingTimerHandle = null;
    }
  };

  const commitPending = (): Promise<void> => {
    if (!pendingState) return Promise.resolve();
    const snapshot = pendingState;
    pendingState = null;
    return Promise.resolve(resolveAdapter().setItem(STORAGE_KEYS.APP_STATE_V1, JSON.stringify(snapshot))).catch(() => {
      // Bỏ qua lỗi ghi nền để không làm văng unhandled rejection
    });
  };

  const flushNow = (): Promise<void> => {
    cancelPendingTimer();
    generation += 1;
    return commitPending();
  };

  const scheduleSave = async (state: PersistedAppState): Promise<void> => {
    cancelPendingTimer();
    pendingState = state;
    generation += 1;
    const targetGeneration = generation;

    await yieldToMainThread(host, (handle) => {
      if (generation === targetGeneration) {
        pendingTimerHandle = handle;
      }
    });

    if (targetGeneration !== generation || !pendingState) {
      return;
    }

    pendingTimerHandle = null;
    await commitPending();
  };

  const hasPendingSave = () => pendingState !== null;

  return {
    scheduleSave,
    flushNow,
    hasPendingSave,
  };
}

const defaultStatePersister = createDeferredStatePersister({
  getAdapter: () => activeAsyncStorageAdapter,
});

export function scheduleSaveAppState(state: PersistedAppState): Promise<void> {
  return defaultStatePersister.scheduleSave(state);
}

export function flushPendingAppState(): Promise<void> {
  return defaultStatePersister.flushNow();
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPendingAppState();
    }
  });
  window.addEventListener('pagehide', () => {
    flushPendingAppState();
  });
}

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `/**
 * MEALPILOT — GOOGLE SHEET DATABASE & WEBAPP API
 */
const SHEETS = {
  PROFILE: 'HoSo_MucTieu',
  MEALS: 'ThucDon_7Ngay',
  GROCERY: 'DanhSach_DiCho',
  METRICS: 'ChiSo_CoThe'
};

function getOrCreateSheet(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  return sheet;
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (data.profile) {
      const s = getOrCreateSheet(ss, SHEETS.PROFILE);
      s.getRange('A1:B7').setValues([
        ['Thông số', 'Giá trị'],
        ['Mục tiêu', data.profile.goal],
        ['Cân hiện tại (kg)', data.profile.weightKg],
        ['Cân mục tiêu (kg)', data.profile.targetWeightKg || 65],
        ['Body Fat (%)', data.profile.bodyFatPct],
        ['Bước/ngày', data.profile.dailySteps],
        ['Buổi tập/tuần', data.profile.workoutsPerWeek]
      ]);
    }
    if (Array.isArray(data.metrics)) {
      const s = getOrCreateSheet(ss, SHEETS.METRICS);
      s.clear();
      const rows = [['Ngày', 'Cân (kg)', 'Eo (cm)', 'BF%', 'Ngủ (h)', 'Năng lượng', 'Nước (L)', 'Ghi chú']];
      data.metrics.forEach(m => rows.push([m.date, m.weightKg, m.waistCm, m.bodyFatPct, m.sleepHours, m.energyScore, m.waterLiters, m.note]));
      s.getRange(1, 1, rows.length, 8).setValues(rows);
    }
    return ContentService.createTextOutput(JSON.stringify({ status: 'ok' })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: 'error', message: err.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}`;
