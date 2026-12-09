import { useCallback, useRef, useSyncExternalStore } from 'react';
import { create } from 'zustand';
import {
  AUTH_CONSTANTS,
  COMMUNITY_CATALOG_CONSTANTS,
  ERROR_CODES,
  INGREDIENT_CATALOG_CONSTANTS,
  MEAL_STRUCTURE_CONSTANTS,
  NUTRITION_CONSTANTS,
} from '../config/constants';
import { isSupabaseConfigured } from '../config/env';
import type {
  AuthAdapter,
  AuthResult,
  AuthScope,
  AuthUser,
} from '../core/auth-scope';
import type { CloudSyncAdapter, CloudSyncStatus } from '../core/cloud-sync';
import {
  buildCommunityFoodLocalId,
  buildCommunityFoodPayload,
  buildCommunityIngredientLocalId,
  buildCommunityIngredientPayload,
  buildEffectiveIngredientCatalog,
  buildForkedCommunityFood,
  buildForkedCommunityIngredient,
  buildUpdatedCommunityFoodCacheEntry,
  buildUpdatedCommunityIngredientCacheEntry,
  createCachedCommunityFood,
  createCachedCommunityIngredient,
  createCommunityFoodReference,
  createCommunityIngredientReference,
  generateCommunityId,
  hasAddedCommunityFood,
  hasAddedCommunityIngredient,
  isCommunityIngredientLocalId,
  materializeCommunityFoodItem,
  materializeCommunityIngredientItem,
  readCommunityFoodCache,
  readCommunityIngredientCache,
  resolveAddedCommunityFoodItems,
  resolveEffectivePublicProfile,
  validateCommunityDisplayName,
  type CachedCommunityFood,
  type CachedCommunityIngredient,
  type CommunityCatalogAdapter,
  type CommunityFoodItem,
  type CommunityFoodPayload,
  type CommunityFoodStatusSummary,
  type CommunityIngredientItem,
  type CommunityIngredientPayload,
  type CommunityIngredientReference,
  type CommunityReportTargetType,
  type PublicProfile,
} from '../core/community-catalog';
import { calculateNutritionPlan } from '../core/calculator';
import { isLocalIngredientMediaRef, isLocalMealMediaRef } from '../core/meal-image';
import {
  validateCustomFoodInput,
  validateFoodOverrideInput,
  type CustomFoodDraft,
} from '../core/custom-food';
import {
  cleanExcludedFoodIds,
  resolveEffectiveFoodPool,
  restoreAllDefaultFoodsState,
  restoreSingleDefaultFoodState,
  syncFoodDeletionToWeeklyPlan,
  syncFoodUpdateToWeeklyPlan,
  syncIngredientPriceToWeeklyPlan,
  syncIngredientUpdateToWeeklyPlan,
} from '../core/food-catalog';
import {
  computeNextGroceryPurchaseState,
  resetAllGroceryPurchases,
} from '../core/grocery-tracker';
import {
  buildDefaultIngredientCatalog,
  normalizeNutritionToRef,
  projectFoodWithCatalog,
  syncCatalogIngredientChangeToFood,
  validateCatalogIngredientDraft,
  type CatalogIngredientDraft,
} from '../core/ingredient-catalog';
import {
  addFoodToMealSlot,
  applyMealStructureToWeeklyPlan,
  assignFoodToMealSlot,
  clearEntireMealSlot,
  clearPlannedMealSlot,
  generateWeeklyPlan,
  removeDishFromMealSlot,
  rerollSingleMeal,
  rescaleWeeklyPlan,
  resetMealPortionToAuto,
  swapMealsAcrossWeek,
  updateMealIngredientAmount,
} from '../core/meal-matcher';
import { checkProAccess, redeemProUnlock, rewardAdWatch, rewardReferral } from '../core/quota-engine';
import type { OnboardingCompletionInput } from '../core/onboarding';
import {
  computeMetabolicRecalibration,
  createDefaultMetabolicAdjustment,
  evaluateRecalibrationEligibility,
  formatCalorieDelta,
  getLocalIsoDate,
} from '../core/recalibration';
import defaultFoodDb from '../data/food-database.json';
import {
  createDefaultAppState,
  flushPendingAppState,
  getActiveAsyncStorageAdapter,
  isUntouchedSampleMetric,
  loadAppState,
  loadAppStateFromAsyncStorage,
  scheduleSaveAppState,
  setActiveAsyncStorageAdapter,
  setActiveStorageScope,
  type AsyncStorageAdapter,
  type BodyMetricEntry,
  type PersistedAppState,
  type StorageAdapter,
} from '../storage/app-storage';

const loadMealMedia = () => import('../storage/meal-media-storage');
const loadCloudSyncRuntime = () => import('./cloud-sync-runtime');
const loadCommunitySyncRuntime = () => import('./community-sync-runtime');
import type {
  BaselineCheckpoint,
  BodyProfileInput,
  CatalogIngredient,
  CookingStyleFilter,
  FoodItem,
  GroceryCategory,
  GroceryMode,
  MealSlotType,
  MealStructure,
  PendingMealFocus,
  RecalibrationComputationResult,
  RecalibrationEligibility,
  TrackedGroceryItem,
} from '../types/domain';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'error';
}

interface AppStore extends PersistedAppState {
  hydrated: boolean;
  toast: ToastMessage | null;
  pendingMealFocus: PendingMealFocus | null;
  authScope: AuthScope;
  authUser: AuthUser | null;
  authConfigured: boolean;
  authInitialized: boolean;
  authBusy: boolean;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  syncPending: boolean;
  communityFoods: CommunityFoodItem[];
  communityLoading: boolean;
  communityStatus: 'idle' | 'loading' | 'ready' | 'offline' | 'error';
  communityFoodCache: Record<string, CachedCommunityFood>;
  communityFoodStatuses: Record<string, CommunityFoodStatusSummary | null>;
  communityIngredients: CommunityIngredientItem[];
  communityIngredientsLoading: boolean;
  communityIngredientsStatus: 'idle' | 'loading' | 'ready' | 'offline' | 'error';
  communityIngredientCache: Record<string, CachedCommunityIngredient>;
  communityIngredientStatuses: Record<string, CommunityFoodStatusSummary | null>;
  reportedCommunityFoodIds: string[];
  reportedCommunityIngredientIds: string[];
  authPromptRequestedAt: number;
  passwordRecoveryPending: boolean;
  passwordModalRequestedAt: number;
  welcomeTourReplayOpen: boolean;
  dismissWelcomeTour: () => void;
  openWelcomeTourReplay: () => void;
  requestAuthPrompt: () => void;
  requestPasswordModal: () => void;
  clearPasswordRecovery: () => void;
  setCommunityCatalogAdapter: (adapter?: CommunityCatalogAdapter) => void;
  savePublicProfile: (
    displayName: string,
    avatarUrl?: string,
  ) => { ok: true; profile: PublicProfile } | { ok: false; error: string };
  refreshCommunityFoods: () => Promise<void>;
  checkCommunityFoodUpdates: () => Promise<void>;
  fetchCommunityFoodVersion: (
    communityId: string,
    version: number,
  ) => Promise<
    | { ok: true; payload: CommunityFoodPayload; version: number }
    | { ok: false; error: string }
  >;
  applyCommunityFoodUpdate: (
    communityId: string,
    nextVersion: number,
    nextPayload: CommunityFoodPayload,
  ) => void;
  forkCommunityFood: (
    communityId: string,
    draft: CustomFoodDraft,
  ) => { ok: true; item: FoodItem } | { ok: false; error: string };
  addCommunityFoodToPool: (item: CommunityFoodItem) => { ok: true } | { ok: false; error: string };
  removeCommunityFoodFromPool: (communityId: string) => void;
  refreshCommunityIngredients: () => Promise<void>;
  checkCommunityIngredientUpdates: () => Promise<void>;
  fetchCommunityIngredientVersion: (
    communityId: string,
    version: number,
  ) => Promise<
    | { ok: true; payload: CommunityIngredientPayload; version: number }
    | { ok: false; error: string }
  >;
  applyCommunityIngredientUpdate: (
    communityId: string,
    nextVersion: number,
    nextPayload: CommunityIngredientPayload,
  ) => void;
  forkCommunityIngredient: (
    communityId: string,
    draft: CatalogIngredientDraft,
  ) => { ok: true; item: CatalogIngredient } | { ok: false; error: string };
  addCommunityIngredientToCatalog: (
    item: CommunityIngredientItem,
  ) => { ok: true } | { ok: false; error: string };
  removeCommunityIngredientFromCatalog: (communityId: string) => void;
  reportCommunityItem: (params: {
    targetType: CommunityReportTargetType;
    targetId: string;
    ownerId: string;
    reason?: string;
  }) => Promise<{ ok: true; alreadyReported?: boolean } | { ok: false; error: string }>;
  setStorageAdapter: (adapter?: AsyncStorageAdapter) => void;
  setAuthAdapter: (adapter?: AuthAdapter) => void;
  setCloudSyncAdapter: (adapter?: CloudSyncAdapter) => void;
  setCloudSyncRuntimeOptions: (options?: {
    debounceMs?: number;
    isOnline?: () => boolean;
  }) => void;
  syncNow: (options?: { silent?: boolean }) => Promise<boolean>;
  handleNetworkStatusChange: (online: boolean) => void;
  hydrate: (options?: {
    asyncAdapter?: AsyncStorageAdapter;
    legacySyncAdapter?: StorageAdapter;
    scope?: AuthScope;
  }) => Promise<void>;
  initAuthAndHydrate: () => Promise<() => void>;
  switchAuthSession: (user: AuthUser | null) => Promise<void>;
  signInWithGoogle: (redirectTo?: string) => Promise<AuthResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthResult>;
  signUpWithEmail: (email: string, password: string, redirectTo?: string) => Promise<AuthResult>;
  resendSignupConfirmation: (email: string, redirectTo?: string) => Promise<AuthResult>;
  sendPasswordResetEmail: (email: string, redirectTo?: string) => Promise<AuthResult>;
  updatePassword: (newPassword: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  clearToast: () => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  setPendingMealFocus: (focus: PendingMealFocus | null) => void;
  clearPendingMealFocus: () => void;
  updateProfileAndRecalculate: (
    nextProfile: BodyProfileInput,
    nowIso?: string,
  ) => void;
  completeOnboarding: (input: OnboardingCompletionInput) => void;
  runMetabolicRecalibration: (
    nowIso?: string,
  ) =>
    | { ok: true; result: RecalibrationComputationResult }
    | { ok: false; eligibility: RecalibrationEligibility };
  resetBaselineCheckpoint: () => void;
  addBodyMetric: (entry: Omit<BodyMetricEntry, 'id'>) => void;
  deleteBodyMetric: (id: number) => void;
  setActiveDayIndex: (dayIndex: number) => void;
  setMealStructure: (structure: MealStructure) => void;
  setCookingStyle: (style: CookingStyleFilter) => void;
  regenerateMealPlan: () => void;
  rerollMeal: (dayIndex: number, mealIndex: number) => void;
  assignMealSlotFood: (dayIndex: number, mealIndex: number, foodId: string) => void;
  addMealSlotFood: (dayIndex: number, slotType: MealSlotType, foodId: string) => void;
  removeMealSlotDish: (dayIndex: number, mealIndex: number) => void;
  clearMealSlot: (dayIndex: number, mealIndex: number) => void;
  clearMealSlotByType: (dayIndex: number, slotType: MealSlotType) => void;
  resetMealToAuto: (dayIndex: number, mealIndex: number) => void;
  setMealIngredientAmount: (
    dayIndex: number,
    mealIndex: number,
    ingredientIndex: number,
    amount: number,
  ) => void;
  swapMeals: (
    source: { dayIndex: number; mealIndex?: number; slotType?: MealSlotType },
    target: { dayIndex: number; mealIndex?: number; slotType?: MealSlotType },
  ) => void;
  swapMealsInDay: (dayIndex: number, fromSlotIndex: number, toSlotIndex: number) => void;
  toggleMealEaten: (dayIndex: number, mealIndex: number) => void;
  excludeFoodItem: (foodId: string) => void;
  restoreDefaultFoodPool: () => void;
  addCustomFood: (
    draft: CustomFoodDraft,
    options?: { deferCommunitySync?: boolean },
  ) => { ok: true; item: FoodItem } | { ok: false; error: string };
  updateCustomFood: (
    foodId: string,
    draft: CustomFoodDraft,
    options?: { deferCommunitySync?: boolean },
  ) => { ok: true; item: FoodItem } | { ok: false; error: string };
  deleteCustomFood: (foodId: string) => void;
  updateDefaultFoodOverride: (foodId: string, draft: CustomFoodDraft) => { ok: true; item: FoodItem } | { ok: false; error: string };
  deleteDefaultFood: (foodId: string) => void;
  restoreDefaultFood: (foodId: string) => void;
  restoreAllDefaultFoods: () => void;
  setFoodCustomImage: (
    foodId: string,
    blob: Blob,
    options?: { silent?: boolean; communitySync?: 'publish' | 'flush' | 'none' },
  ) => Promise<void>;
  resetFoodImage: (
    foodId: string,
    options?: { silent?: boolean; communitySync?: 'publish' | 'flush' | 'none' },
  ) => Promise<void>;
  setGroceryMode: (mode: GroceryMode) => void;
  toggleCustomGroceryDay: (dayIndex: number) => void;
  toggleGroceryChecked: (groceryKey: string, dayIndices?: number[]) => void;
  toggleTrackedGroceryItem: (item: TrackedGroceryItem) => void;
  resetGroceryChecked: () => void;
  setCustomIngredientPrice: (ingredientId: string, priceVnd: number) => void;
  addManualGroceryItem: (name: string, category: GroceryCategory, costVnd: number) => void;
  toggleManualGroceryChecked: (id: string) => void;
  addCatalogIngredient: (
    draft: CatalogIngredientDraft,
    options?: {
      buyThisWeek?: boolean;
      buyAmount?: number;
      buyBatch?: 1 | 2;
      deferCommunitySync?: boolean;
    },
  ) => { ok: true; item: CatalogIngredient } | { ok: false; error: string };
  updateCatalogIngredient: (
    ingredientId: string,
    draft: CatalogIngredientDraft,
    options?: { deferCommunitySync?: boolean },
  ) => { ok: true; item: CatalogIngredient } | { ok: false; error: string };
  deleteCatalogIngredient: (ingredientId: string) => void;
  restoreDefaultIngredient: (ingredientId: string) => void;
  setIngredientImage: (
    ingredientId: string,
    blob: Blob,
    options?: { silent?: boolean; communitySync?: 'publish' | 'flush' | 'none' },
  ) => Promise<void>;
  resetIngredientImage: (
    ingredientId: string,
    options?: { silent?: boolean; communitySync?: 'publish' | 'flush' | 'none' },
  ) => Promise<void>;
  addExtraGroceryItem: (ingredientId: string, amount: number, batch?: 1 | 2) => void;
  removeExtraGroceryItem: (extraId: string) => void;
  removeExtraGroceryByIngredient: (ingredientId: string, batch?: 1 | 2) => void;
  watchAdForPoints: () => void;
  claimReferralBonus: () => void;
  unlockProWithPoints: () => void;
  toggleEarlyBirdPreview: () => void;
  setGasUrl: (url: string) => void;
  setThemeMode: (mode: 'dark' | 'light') => void;
  setOsTheme: (os: 'ios' | 'material') => void;
  restoreFromBackup: (nextState: PersistedAppState) => void;
  resetAllData: () => void;
}

export function extractPersistedState(state: AppStore): PersistedAppState {
  return {
    schemaVersion: state.schemaVersion,
    onboardingCompleted: state.onboardingCompleted,
    welcomeTourCompleted: state.welcomeTourCompleted,
    startWeightKg: state.startWeightKg,
    baselineCheckpoint: state.baselineCheckpoint,
    metabolicAdjustment: state.metabolicAdjustment,
    profile: state.profile,
    metrics: state.metrics,
    cookingStyle: state.cookingStyle,
    excludedFoodIds: state.excludedFoodIds,
    customFoods: state.customFoods,
    defaultFoodOverrides: state.defaultFoodOverrides,
    deletedDefaultFoodIds: state.deletedDefaultFoodIds,
    mealStructure: state.mealStructure,
    days: state.days,
    activeDayIndex: state.activeDayIndex,
    emptyPoolMissingMeal: state.emptyPoolMissingMeal,
    groceryMode: state.groceryMode,
    selectedGroceryDays: state.selectedGroceryDays,
    checkedGroceryKeys: state.checkedGroceryKeys,
    purchasedGroceryAmounts: state.purchasedGroceryAmounts,
    customPrices: state.customPrices,
    manualGroceryItems: state.manualGroceryItems,
    ingredientCatalog: state.ingredientCatalog,
    extraGroceryItems: state.extraGroceryItems,
    wallet: state.wallet,
    earlyBirdFreeMode: state.earlyBirdFreeMode,
    gasUrl: state.gasUrl,
    themeMode: state.themeMode,
    osTheme: state.osTheme,
    publicProfile: state.publicProfile,
    publishedCommunityFoods: state.publishedCommunityFoods,
    communityFoodRefs: state.communityFoodRefs,
    publishedCommunityIngredients: state.publishedCommunityIngredients,
    communityIngredientRefs: state.communityIngredientRefs,
  };
}

function persistAndSet(
  set: (partial: Partial<AppStore>) => void,
  get: () => AppStore,
  patch: Partial<AppStore>,
): void {
  set(patch);
  const snapshot = extractPersistedState(get());
  void scheduleSaveAppState(snapshot);
  scheduleCloudSyncForCurrentUser(set, get, snapshot);
}

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

function getEffectiveIngredientCatalog(
  state: Pick<PersistedAppState, 'ingredientCatalog'> & {
    communityIngredientRefs?: readonly CommunityIngredientReference[];
    communityIngredientCache?: Readonly<Record<string, CachedCommunityIngredient>>;
  },
): CatalogIngredient[] {
  return buildEffectiveIngredientCatalog(
    state.ingredientCatalog,
    state.communityIngredientRefs ?? [],
    state.communityIngredientCache ?? {},
  );
}

function getEffectiveFoodPool(
  state: Pick<
    PersistedAppState,
    | 'customFoods'
    | 'defaultFoodOverrides'
    | 'deletedDefaultFoodIds'
    | 'ingredientCatalog'
    | 'communityFoodRefs'
  > & {
    communityFoodCache?: Readonly<Record<string, CachedCommunityFood>>;
    communityIngredientRefs?: readonly CommunityIngredientReference[];
    communityIngredientCache?: Readonly<Record<string, CachedCommunityIngredient>>;
  },
): FoodItem[] {
  const addedCommunityFoods = resolveAddedCommunityFoodItems(
    state.communityFoodRefs ?? [],
    state.communityFoodCache ?? {},
  );
  const effectiveCatalog = getEffectiveIngredientCatalog(state);
  return resolveEffectiveFoodPool(
    DEFAULT_FOODS,
    state.customFoods,
    state.defaultFoodOverrides,
    state.deletedDefaultFoodIds,
    effectiveCatalog,
    addedCommunityFoods,
  );
}

function upsertMissingIngredientsToCatalog(
  catalog: readonly CatalogIngredient[],
  food: FoodItem,
): CatalogIngredient[] {
  const existingIds = new Set(catalog.map((i) => i.id));
  const additions: CatalogIngredient[] = [];
  for (const ing of food.ingredients) {
    if (isCommunityIngredientLocalId(ing.ingredientId)) continue;
    if (existingIds.has(ing.ingredientId)) continue;
    existingIds.add(ing.ingredientId);
    const normalized = normalizeNutritionToRef({
      amount: ing.baseAmount,
      unit: ing.unit,
      calories: ing.calories,
      proteinGrams: ing.proteinGrams,
      carbsGrams: ing.carbsGrams,
      fatGrams: ing.fatGrams,
    });
    additions.push({
      id: ing.ingredientId,
      name: ing.name,
      unit: ing.unit,
      ...normalized,
      unitCategory: ing.unitCategory,
      groceryCategory: ing.groceryCategory,
      pricePerUnitVnd: ing.pricePerUnitVnd,
      scalable: Boolean(ing.scalable),
      ...(ing.imageUrl ? { imageUrl: ing.imageUrl } : {}),
      origin: 'custom',
    });
  }
  return additions.length > 0 ? [...additions, ...catalog] : [...catalog];
}

function resolveCalendarDate(nowIso?: string): string {
  return (typeof nowIso === 'string' ? nowIso : getLocalIsoDate()).slice(0, 10);
}

const hasIndexedDbRuntime =
  typeof (globalThis as { indexedDB?: unknown }).indexedDB !== 'undefined';

const initial = hasIndexedDbRuntime ? createDefaultAppState() : loadAppState();

let activeHydrationPromise: Promise<void> | null = null;
let customAuthAdapter: AuthAdapter | undefined;
let customCloudSyncAdapter: CloudSyncAdapter | undefined;
let customCommunityCatalogAdapter: CommunityCatalogAdapter | undefined;
let cloudSyncRuntimeOptions: { debounceMs?: number; isOnline?: () => boolean } | undefined;
let loadedCloudSyncRuntime: Awaited<ReturnType<typeof loadCloudSyncRuntime>> | null = null;
let pendingPreloadSync: {
  userId: string;
  scope: AuthScope;
  state: PersistedAppState;
} | null = null;
let authSwitchSequence = 0;

function isNetworkOnline(): boolean {
  if (cloudSyncRuntimeOptions?.isOnline) {
    return cloudSyncRuntimeOptions.isOnline();
  }
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

function isCloudSyncEnabled(): boolean {
  if (customCloudSyncAdapter) {
    return customCloudSyncAdapter.isConfigured();
  }
  return isSupabaseConfigured();
}

async function resolveCloudSyncRuntime() {
  if (!loadedCloudSyncRuntime) {
    loadedCloudSyncRuntime = await loadCloudSyncRuntime();
  }
  return loadedCloudSyncRuntime;
}

function buildCloudSyncContext(
  set: (partial: Partial<AppStore>) => void,
  get: () => AppStore,
) {
  return {
    getState: get,
    setState: set,
    resolveAdapter: async () => (await resolveCloudSyncRuntime()).resolveCloudSyncAdapter(customCloudSyncAdapter),
    isEnabled: isCloudSyncEnabled,
    isOnline: isNetworkOnline,
    getAuthSwitchSequence: () => authSwitchSequence,
    getDebounceMs: () => cloudSyncRuntimeOptions?.debounceMs,
  };
}

function isCommunityCatalogEnabled(): boolean {
  if (customCommunityCatalogAdapter) {
    return customCommunityCatalogAdapter.isConfigured();
  }
  return isSupabaseConfigured();
}

function buildCommunityRuntimeContext(
  set: (partial: Partial<AppStore>) => void,
  get: () => AppStore,
) {
  return {
    getState: get,
    setState: set,
    persistPublishedMeta: (
      foodId: string,
      patch: Partial<AppStore['publishedCommunityFoods'][string]>,
    ) => {
      const current = get().publishedCommunityFoods[foodId];
      if (!current) return;
      persistAndSet(set, get, {
        publishedCommunityFoods: {
          ...get().publishedCommunityFoods,
          [foodId]: { ...current, ...patch },
        },
      });
    },
    persistPublishedIngredientMeta: (
      ingredientId: string,
      patch: Partial<AppStore['publishedCommunityIngredients'][string]>,
    ) => {
      const current = get().publishedCommunityIngredients[ingredientId];
      if (!current) return;
      persistAndSet(set, get, {
        publishedCommunityIngredients: {
          ...get().publishedCommunityIngredients,
          [ingredientId]: { ...current, ...patch },
        },
      });
    },
    persistPublicProfile: (profile: PublicProfile) => {
      persistAndSet(set, get, { publicProfile: profile });
    },
    persistCommunityFoodRefs: (refs: AppStore['communityFoodRefs']) => {
      persistAndSet(set, get, { communityFoodRefs: refs });
    },
    persistCommunityIngredientRefs: (refs: AppStore['communityIngredientRefs']) => {
      persistAndSet(set, get, { communityIngredientRefs: refs });
    },
    resolveAdapter: async () => {
      const runtime = await loadCommunitySyncRuntime();
      return runtime.resolveCommunityCatalogAdapter(customCommunityCatalogAdapter);
    },
    resolveSourceImageBlob: async (foodId: string, sourceImageRef: string) => {
      const media = await loadMealMedia();
      return media.resolveSourceMealImageBlob({
        foodId,
        sourceImageRef,
        isOnline: isNetworkOnline,
      });
    },
    resolveSourceIngredientImageBlob: async (ingredientId: string, sourceImageRef: string) => {
      const media = await loadMealMedia();
      return media.resolveSourceIngredientImageBlob({
        ingredientId,
        sourceImageRef,
        isOnline: isNetworkOnline,
      });
    },
    isEnabled: isCommunityCatalogEnabled,
    isOnline: isNetworkOnline,
    onSyncError: (message: string) => get().showToast(message, 'error'),
  };
}

function scheduleCommunityQueueDrain(
  set: (partial: Partial<AppStore>) => void,
  get: () => AppStore,
): void {
  const { authUser, authScope } = get();
  if (!authUser || authScope === AUTH_CONSTANTS.GUEST_SCOPE || !isCommunityCatalogEnabled()) {
    return;
  }
  void loadCommunitySyncRuntime().then((runtime) =>
    runtime.drainPendingCommunityQueue(buildCommunityRuntimeContext(set, get)),
  );
}

async function syncSharedFoodAfterImageMutation(
  set: (partial: Partial<AppStore>) => void,
  get: () => AppStore,
  foodId: string,
  mode: 'publish' | 'flush' | 'none' = 'publish',
): Promise<void> {
  if (mode === 'none') return;
  const state = get();
  if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE) {
    return;
  }
  const meta = state.publishedCommunityFoods[foodId];
  if (!meta || !meta.isShared || meta.ownerId !== state.authUser.id) {
    return;
  }
  const food = state.customFoods.find((f) => f.id === foodId);
  if (!food) return;
  const packaged = buildCommunityFoodPayload(food, getEffectiveIngredientCatalog(state));
  if (!packaged.ok) return;

  if (mode === 'publish') {
    persistAndSet(set, get, {
      publishedCommunityFoods: {
        ...state.publishedCommunityFoods,
        [foodId]: {
          ...meta,
          latestVersion: meta.latestVersion + 1,
        },
      },
    });
  }

  const targetScope = state.authScope;
  const sourceImageRef = isLocalMealMediaRef(food.imageUrl) ? food.imageUrl : undefined;
  const runtime = await loadCommunitySyncRuntime();
  await runtime.enqueueFoodPublishRuntime({
    scope: targetScope,
    foodId,
    communityId: meta.communityId,
    payload: packaged.payload,
    ...(sourceImageRef ? { sourceImageRef } : {}),
  });
  if (isNetworkOnline() && isCommunityCatalogEnabled()) {
    await runtime.drainPendingCommunityQueue(buildCommunityRuntimeContext(set, get));
  }
}

async function syncSharedIngredientAfterImageMutation(
  set: (partial: Partial<AppStore>) => void,
  get: () => AppStore,
  ingredientId: string,
  mode: 'publish' | 'flush' | 'none' = 'publish',
): Promise<void> {
  if (mode === 'none') return;
  const state = get();
  if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE) {
    return;
  }
  const meta = state.publishedCommunityIngredients[ingredientId];
  if (!meta || !meta.isShared || meta.ownerId !== state.authUser.id) {
    return;
  }
  const ingredient = state.ingredientCatalog.find((i) => i.id === ingredientId);
  if (!ingredient) return;
  const packaged = buildCommunityIngredientPayload(ingredient);
  if (!packaged.ok) return;

  if (mode === 'publish') {
    persistAndSet(set, get, {
      publishedCommunityIngredients: {
        ...state.publishedCommunityIngredients,
        [ingredientId]: {
          ...meta,
          latestVersion: meta.latestVersion + 1,
        },
      },
    });
  }

  const targetScope = state.authScope;
  const sourceImageRef = isLocalIngredientMediaRef(ingredient.imageUrl)
    ? ingredient.imageUrl
    : undefined;
  const runtime = await loadCommunitySyncRuntime();
  await runtime.enqueueIngredientPublishRuntime({
    scope: targetScope,
    ingredientId,
    communityId: meta.communityId,
    payload: packaged.payload,
    ...(sourceImageRef ? { sourceImageRef } : {}),
  });
  if (isNetworkOnline() && isCommunityCatalogEnabled()) {
    await runtime.drainPendingCommunityQueue(buildCommunityRuntimeContext(set, get));
  }
}

function resetCloudSyncScheduler(): void {
  pendingPreloadSync = null;
  loadedCloudSyncRuntime?.cancelCloudSyncScheduler();
}

function scheduleCloudSyncForCurrentUser(
  set: (partial: Partial<AppStore>) => void,
  get: () => AppStore,
  snapshot: PersistedAppState,
): void {
  const { authUser, authScope } = get();
  if (!authUser || authScope === AUTH_CONSTANTS.GUEST_SCOPE || !isCloudSyncEnabled()) return;

  const payload = { userId: authUser.id, scope: authScope, state: snapshot };
  if (loadedCloudSyncRuntime) {
    loadedCloudSyncRuntime.scheduleCloudSync(buildCloudSyncContext(set, get), payload);
    return;
  }

  pendingPreloadSync = payload;
  set(isNetworkOnline() ? { syncPending: true, syncError: null } : { syncStatus: 'offline', syncPending: true, syncError: null });

  void resolveCloudSyncRuntime().then((runtime) => {
    const latest = pendingPreloadSync;
    if (!latest) return;
    pendingPreloadSync = null;
    if (get().authScope === latest.scope && get().authUser?.id === latest.userId) {
      runtime.scheduleCloudSync(buildCloudSyncContext(set, get), latest);
    }
  });
}

function cleanupFoodImagesForStore(
  get: () => AppStore,
  foodIds: readonly string[],
  previousImageUrls?: readonly (string | undefined)[],
): void {
  void loadMealMedia().then((m) =>
    m.cleanupRemovedFoodImages({
      ...get(),
      foodIds,
      previousImageUrls,
      isOnline: isNetworkOnline,
    }),
  );
}

export const useAppStore = create<AppStore>((set, get) => ({
  ...initial,
  hydrated: !hasIndexedDbRuntime,
  toast: null,
  pendingMealFocus: null,
  authScope: AUTH_CONSTANTS.GUEST_SCOPE,
  authUser: null,
  authConfigured: isSupabaseConfigured(),
  authInitialized: false,
  authBusy: false,
  syncStatus: 'idle',
  lastSyncedAt: null,
  syncError: null,
  syncPending: false,
  communityFoods: [],
  communityLoading: false,
  communityStatus: 'idle',
  communityFoodCache: {},
  communityFoodStatuses: {},
  communityIngredients: [],
  communityIngredientsLoading: false,
  communityIngredientsStatus: 'idle',
  communityIngredientCache: {},
  communityIngredientStatuses: {},
  reportedCommunityFoodIds: [],
  reportedCommunityIngredientIds: [],
  authPromptRequestedAt: 0,
  passwordRecoveryPending: false,
  passwordModalRequestedAt: 0,
  welcomeTourReplayOpen: false,

  requestAuthPrompt: () => {
    set({ authPromptRequestedAt: Date.now() });
  },
  requestPasswordModal: () => {
    set({ passwordModalRequestedAt: Date.now() });
  },
  clearPasswordRecovery: () => {
    set({ passwordRecoveryPending: false });
  },

  setCommunityCatalogAdapter: (adapter) => {
    customCommunityCatalogAdapter = adapter;
  },

  savePublicProfile: (displayName, avatarUrl) => {
    const validated = validateCommunityDisplayName(displayName);
    if (!validated.ok) {
      return validated;
    }
    const state = get();
    const resolvedAvatar =
      avatarUrl?.trim() || state.authUser?.avatarUrl?.trim() || state.publicProfile?.avatarUrl;
    const nextProfile: PublicProfile = {
      displayName: validated.displayName,
      ...(resolvedAvatar ? { avatarUrl: resolvedAvatar } : {}),
    };
    persistAndSet(set, get, { publicProfile: nextProfile });
    if (state.authUser && state.authScope !== AUTH_CONSTANTS.GUEST_SCOPE) {
      const targetScope = state.authScope;
      void loadCommunitySyncRuntime().then(async (runtime) => {
        await runtime.enqueueProfileSyncRuntime(targetScope);
        if (isNetworkOnline() && isCommunityCatalogEnabled()) {
          await runtime.drainPendingCommunityQueue(buildCommunityRuntimeContext(set, get));
        }
      });
    }
    return { ok: true, profile: nextProfile };
  },

  refreshCommunityFoods: async () => {
    const runtime = await loadCommunitySyncRuntime();
    await runtime.refreshCommunityFoodsRuntime(buildCommunityRuntimeContext(set, get));
  },

  checkCommunityFoodUpdates: async () => {
    const runtime = await loadCommunitySyncRuntime();
    await runtime.checkCommunityFoodUpdatesRuntime(buildCommunityRuntimeContext(set, get));
  },

  fetchCommunityFoodVersion: async (communityId, version) => {
    const runtime = await loadCommunitySyncRuntime();
    return runtime.fetchCommunityFoodVersionRuntime(
      buildCommunityRuntimeContext(set, get),
      communityId,
      version,
    );
  },

  reportCommunityItem: async (params) => {
    const runtime = await loadCommunitySyncRuntime();
    const res = await runtime.reportCommunityItemRuntime(
      buildCommunityRuntimeContext(set, get),
      params,
    );
    if (!res.ok) {
      get().showToast(res.error, 'error');
      return res;
    }
    if (res.alreadyReported) {
      get().showToast(COMMUNITY_CATALOG_CONSTANTS.REPORT_DUPLICATE_MESSAGE, 'info');
      return res;
    }
    get().showToast(COMMUNITY_CATALOG_CONSTANTS.REPORT_SUCCESS_MESSAGE, 'success');
    return res;
  },

  applyCommunityFoodUpdate: (communityId, nextVersion, nextPayload) => {
    const state = get();
    const targetRef = state.communityFoodRefs.find(
      (r) => r.communityId === communityId && !r.forked && !r.removed,
    );
    if (!targetRef) return;

    const nextRef = { ...targetRef, pinnedVersion: nextVersion };
    const nextRefs = state.communityFoodRefs.map((r) =>
      r.communityId === communityId ? nextRef : r,
    );
    const nextCached = buildUpdatedCommunityFoodCacheEntry(
      communityId,
      nextVersion,
      nextPayload,
    );
    const nextCache = { ...state.communityFoodCache, [communityId]: nextCached };
    const updatedFood = materializeCommunityFoodItem(nextRef, nextCached);

    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextPool = getEffectiveFoodPool({
      customFoods: state.customFoods,
      defaultFoodOverrides: state.defaultFoodOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      ingredientCatalog: state.ingredientCatalog,
      communityFoodRefs: nextRefs,
      communityFoodCache: nextCache,
    });
    const nextDays = syncFoodUpdateToWeeklyPlan(state.days, updatedFood, {
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: nextPool,
    });

    const prevStatus = state.communityFoodStatuses[communityId];
    const nextStatuses = prevStatus
      ? {
          ...state.communityFoodStatuses,
          [communityId]: {
            ...prevStatus,
            latestVersion: Math.max(prevStatus.latestVersion, nextVersion),
          },
        }
      : state.communityFoodStatuses;

    persistAndSet(set, get, {
      communityFoodRefs: nextRefs,
      communityFoodCache: nextCache,
      days: nextDays,
      communityFoodStatuses: nextStatuses,
    });

    const targetScope = state.authScope;
    void loadCommunitySyncRuntime().then((runtime) =>
      runtime.saveCommunityFoodCacheEntryRuntime(targetScope, nextCached),
    );
    get().showToast(`Đã cập nhật "${updatedFood.name}" và tính lại các bữa chưa ăn trong tuần!`);
  },

  forkCommunityFood: (communityId, draft) => {
    const state = get();
    const targetRef = state.communityFoodRefs.find(
      (r) => r.communityId === communityId && !r.forked,
    );
    if (!targetRef) {
      return { ok: false, error: 'Không tìm thấy món cộng đồng để tách nhánh' };
    }

    const cached = state.communityFoodCache[communityId];
    const existingIds = new Set(getEffectiveIngredientCatalog(state).map((i) => i.id));
    const embeddedIngredients: CatalogIngredient[] = [];
    for (const ing of cached?.payload.ingredients ?? []) {
      if (existingIds.has(ing.ingredientId)) continue;
      existingIds.add(ing.ingredientId);
      const normalized = normalizeNutritionToRef({
        amount: ing.baseAmount,
        unit: ing.unit,
        calories: ing.calories,
        proteinGrams: ing.proteinGrams,
        carbsGrams: ing.carbsGrams,
        fatGrams: ing.fatGrams,
      });
      embeddedIngredients.push({
        id: ing.ingredientId,
        name: ing.name,
        unit: ing.unit,
        ...normalized,
        unitCategory: ing.unitCategory,
        groceryCategory: ing.groceryCategory,
        pricePerUnitVnd: ing.pricePerUnitVnd,
        scalable: Boolean(ing.scalable),
        ...(ing.imageUrl ? { imageUrl: ing.imageUrl } : {}),
        origin: 'custom',
      });
    }
    const combinedCatalog =
      embeddedIngredients.length > 0
        ? [...embeddedIngredients, ...getEffectiveIngredientCatalog(state)]
        : getEffectiveIngredientCatalog(state);

    const validated = validateCustomFoodInput(draft, {
      ingredientCatalog: combinedCatalog,
    });
    if (!validated.ok) {
      return validated;
    }

    const itemWithImage: FoodItem = {
      ...validated.item,
      ...(draft.imageUrl === undefined && cached?.payload.imageUrl
        ? { imageUrl: cached.payload.imageUrl }
        : {}),
    };

    const { forkedFood, forkedRef } = buildForkedCommunityFood(targetRef, itemWithImage);
    const nextCustomFoods = [forkedFood, ...state.customFoods];
    const nextCatalog = upsertMissingIngredientsToCatalog(state.ingredientCatalog, forkedFood);
    const nextRefs = state.communityFoodRefs.map((r) =>
      r.communityId === communityId ? forkedRef : r,
    );
    const nextCache = { ...state.communityFoodCache };
    delete nextCache[communityId];
    const nextStatuses = { ...state.communityFoodStatuses };
    delete nextStatuses[communityId];

    const localFoodId = buildCommunityFoodLocalId(communityId);
    const nextExcluded = state.excludedFoodIds.map((id) =>
      id === localFoodId ? forkedFood.id : id,
    );

    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextPool = getEffectiveFoodPool({
      customFoods: nextCustomFoods,
      defaultFoodOverrides: state.defaultFoodOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      ingredientCatalog: nextCatalog,
      communityFoodRefs: nextRefs,
      communityFoodCache: nextCache,
    });
    const nextDays = syncFoodUpdateToWeeklyPlan(state.days, forkedFood, {
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: nextPool,
      previousFoodId: localFoodId,
    });

    persistAndSet(set, get, {
      customFoods: nextCustomFoods,
      ingredientCatalog: nextCatalog,
      communityFoodRefs: nextRefs,
      communityFoodCache: nextCache,
      communityFoodStatuses: nextStatuses,
      excludedFoodIds: nextExcluded,
      days: nextDays,
    });

    const targetScope = state.authScope;
    void loadCommunitySyncRuntime().then((runtime) =>
      runtime.removeCommunityFoodCacheEntryRuntime(targetScope, communityId),
    );
    get().showToast(`Đã tách thành bản riêng "${forkedFood.name}" trong Kho món!`);
    return { ok: true, item: forkedFood };
  },

  addCommunityFoodToPool: (item) => {
    const state = get();
    if (hasAddedCommunityFood(state.communityFoodRefs, item.communityId)) {
      return { ok: false, error: 'Món này đã có trong Kho món của bạn' };
    }
    const nowIso = new Date().toISOString();
    const ref = createCommunityFoodReference(item, nowIso);
    const cached = createCachedCommunityFood(item, nowIso);
    const nextCache = { ...state.communityFoodCache, [item.communityId]: cached };

    persistAndSet(set, get, {
      communityFoodRefs: [ref, ...state.communityFoodRefs],
      communityFoodCache: nextCache,
    });

    const targetScope = state.authScope;
    void loadCommunitySyncRuntime().then((runtime) =>
      runtime.saveCommunityFoodCacheEntryRuntime(targetScope, cached),
    );

    get().showToast(`Đã thêm "${item.payload.name}" vào Kho món!`);
    return { ok: true };
  },

  removeCommunityFoodFromPool: (communityId) => {
    const state = get();
    if (!hasAddedCommunityFood(state.communityFoodRefs, communityId)) {
      return;
    }
    const localFoodId = buildCommunityFoodLocalId(communityId);
    const nextRefs = state.communityFoodRefs.filter((r) => r.communityId !== communityId);
    const nextCache = { ...state.communityFoodCache };
    delete nextCache[communityId];
    const nextStatuses = { ...state.communityFoodStatuses };
    delete nextStatuses[communityId];
    const nextExcluded = cleanExcludedFoodIds(state.excludedFoodIds, localFoodId);
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextPool = getEffectiveFoodPool({
      customFoods: state.customFoods,
      defaultFoodOverrides: state.defaultFoodOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      ingredientCatalog: state.ingredientCatalog,
      communityFoodRefs: nextRefs,
      communityFoodCache: nextCache,
    });
    const nextDays = syncFoodDeletionToWeeklyPlan(state.days, localFoodId, {
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: nextPool,
    });

    persistAndSet(set, get, {
      communityFoodRefs: nextRefs,
      communityFoodCache: nextCache,
      communityFoodStatuses: nextStatuses,
      excludedFoodIds: nextExcluded,
      days: nextDays,
    });

    const targetScope = state.authScope;
    void loadCommunitySyncRuntime().then((runtime) =>
      runtime.removeCommunityFoodCacheEntryRuntime(targetScope, communityId),
    );
    get().showToast('Đã gỡ món cộng đồng khỏi Kho món', 'info');
  },

  refreshCommunityIngredients: async () => {
    const runtime = await loadCommunitySyncRuntime();
    await runtime.refreshCommunityIngredientsRuntime(buildCommunityRuntimeContext(set, get));
  },

  checkCommunityIngredientUpdates: async () => {
    const runtime = await loadCommunitySyncRuntime();
    await runtime.checkCommunityIngredientUpdatesRuntime(buildCommunityRuntimeContext(set, get));
  },

  fetchCommunityIngredientVersion: async (communityId, version) => {
    const runtime = await loadCommunitySyncRuntime();
    return runtime.fetchCommunityIngredientVersionRuntime(
      buildCommunityRuntimeContext(set, get),
      communityId,
      version,
    );
  },

  applyCommunityIngredientUpdate: (communityId, nextVersion, nextPayload) => {
    const state = get();
    const targetRef = state.communityIngredientRefs.find(
      (r) => r.communityId === communityId && !r.forked && !r.removed,
    );
    if (!targetRef) return;

    const existingMat = state.communityIngredientCache[communityId]
      ? materializeCommunityIngredientItem(targetRef, state.communityIngredientCache[communityId])
      : undefined;

    const nextRef = { ...targetRef, pinnedVersion: nextVersion };
    const nextRefs = state.communityIngredientRefs.map((r) =>
      r.communityId === communityId ? nextRef : r,
    );
    const nextCached = buildUpdatedCommunityIngredientCacheEntry(
      communityId,
      nextVersion,
      nextPayload,
    );
    const nextCache = { ...state.communityIngredientCache, [communityId]: nextCached };
    const updatedIng = materializeCommunityIngredientItem(nextRef, nextCached);

    const nextCustomFoods = state.customFoods.map(
      (f) => syncCatalogIngredientChangeToFood(f, updatedIng, existingMat).food,
    );
    const nextOverrides: Record<string, FoodItem> = {};
    for (const [fId, fItem] of Object.entries(state.defaultFoodOverrides)) {
      nextOverrides[fId] = syncCatalogIngredientChangeToFood(fItem, updatedIng, existingMat).food;
    }

    const nextPool = getEffectiveFoodPool({
      customFoods: nextCustomFoods,
      defaultFoodOverrides: nextOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      ingredientCatalog: state.ingredientCatalog,
      communityFoodRefs: state.communityFoodRefs,
      communityFoodCache: state.communityFoodCache,
      communityIngredientRefs: nextRefs,
      communityIngredientCache: nextCache,
    });
    const affectedFoods = nextPool.filter((f) =>
      f.ingredients.some((i) => i.ingredientId === updatedIng.id),
    );
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextDays = syncIngredientUpdateToWeeklyPlan({
      days: state.days,
      ingredientId: updatedIng.id,
      updatedFoods: affectedFoods,
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: nextPool,
    });

    const prevStatus = state.communityIngredientStatuses[communityId];
    const nextStatuses = prevStatus
      ? {
          ...state.communityIngredientStatuses,
          [communityId]: {
            ...prevStatus,
            latestVersion: Math.max(prevStatus.latestVersion, nextVersion),
          },
        }
      : state.communityIngredientStatuses;

    persistAndSet(set, get, {
      communityIngredientRefs: nextRefs,
      communityIngredientCache: nextCache,
      customFoods: nextCustomFoods,
      defaultFoodOverrides: nextOverrides,
      days: nextDays,
      communityIngredientStatuses: nextStatuses,
    });

    const targetScope = state.authScope;
    void loadCommunitySyncRuntime().then((runtime) =>
      runtime.saveCommunityIngredientCacheEntryRuntime(targetScope, nextCached),
    );
    get().showToast(`Đã cập nhật "${updatedIng.name}" và tính lại các bữa chưa ăn trong tuần!`);
  },

  forkCommunityIngredient: (communityId, draft) => {
    const state = get();
    const targetRef = state.communityIngredientRefs.find(
      (r) => r.communityId === communityId && !r.forked,
    );
    if (!targetRef) {
      return { ok: false, error: 'Không tìm thấy nguyên liệu cộng đồng để tách nhánh' };
    }

    const cached = state.communityIngredientCache[communityId];
    const existingIds = state.ingredientCatalog.map((i) => i.id);
    const validated = validateCatalogIngredientDraft(
      {
        ...draft,
        origin: 'custom',
        imageUrl:
          draft.imageUrl === null || draft.imageUrl === ''
            ? undefined
            : typeof draft.imageUrl === 'string'
              ? draft.imageUrl
              : cached?.payload.imageUrl,
      },
      { existingIds },
    );
    if (!validated.ok) {
      return validated;
    }

    const { forkedIngredient, forkedRef } = buildForkedCommunityIngredient(
      targetRef,
      validated.ingredient,
    );
    const localIngId = buildCommunityIngredientLocalId(communityId);
    const nextCatalog = [forkedIngredient, ...state.ingredientCatalog];
    const nextRefs = state.communityIngredientRefs.map((r) =>
      r.communityId === communityId ? forkedRef : r,
    );
    const nextCache = { ...state.communityIngredientCache };
    delete nextCache[communityId];
    const nextStatuses = { ...state.communityIngredientStatuses };
    delete nextStatuses[communityId];

    const rewriteFoodIng = (food: FoodItem): FoodItem => {
      if (!food.ingredients.some((i) => i.ingredientId === localIngId)) {
        return food;
      }
      const remapped: FoodItem = {
        ...food,
        ingredients: food.ingredients.map((i) =>
          i.ingredientId === localIngId ? { ...i, ingredientId: forkedIngredient.id } : i,
        ),
      };
      return syncCatalogIngredientChangeToFood(remapped, forkedIngredient).food;
    };

    const nextCustomFoods = state.customFoods.map(rewriteFoodIng);
    const nextOverrides: Record<string, FoodItem> = {};
    for (const [fId, fItem] of Object.entries(state.defaultFoodOverrides)) {
      nextOverrides[fId] = rewriteFoodIng(fItem);
    }
    const nextExtra = state.extraGroceryItems.map((ex) =>
      ex.ingredientId === localIngId ? { ...ex, ingredientId: forkedIngredient.id } : ex,
    );
    const nextPrices = { ...state.customPrices };
    if (localIngId in nextPrices) {
      delete nextPrices[localIngId];
    }
    nextPrices[forkedIngredient.id] = forkedIngredient.pricePerUnitVnd;

    const nextPool = getEffectiveFoodPool({
      customFoods: nextCustomFoods,
      defaultFoodOverrides: nextOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      ingredientCatalog: nextCatalog,
      communityFoodRefs: state.communityFoodRefs,
      communityFoodCache: state.communityFoodCache,
      communityIngredientRefs: nextRefs,
      communityIngredientCache: nextCache,
    });
    const affectedFoods = nextPool.filter((f) =>
      f.ingredients.some((i) => i.ingredientId === forkedIngredient.id),
    );
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextDays = syncIngredientUpdateToWeeklyPlan({
      days: state.days,
      ingredientId: forkedIngredient.id,
      updatedFoods: affectedFoods,
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: nextPool,
    });

    persistAndSet(set, get, {
      ingredientCatalog: nextCatalog,
      communityIngredientRefs: nextRefs,
      communityIngredientCache: nextCache,
      communityIngredientStatuses: nextStatuses,
      customFoods: nextCustomFoods,
      defaultFoodOverrides: nextOverrides,
      extraGroceryItems: nextExtra,
      customPrices: nextPrices,
      days: nextDays,
    });

    const targetScope = state.authScope;
    void loadCommunitySyncRuntime().then((runtime) =>
      runtime.removeCommunityIngredientCacheEntryRuntime(targetScope, communityId),
    );
    get().showToast(`Đã tách thành bản riêng "${forkedIngredient.name}" trong Kho nguyên liệu!`);
    return { ok: true, item: forkedIngredient };
  },

  addCommunityIngredientToCatalog: (item) => {
    const state = get();
    if (hasAddedCommunityIngredient(state.communityIngredientRefs, item.communityId)) {
      return { ok: false, error: 'Nguyên liệu này đã có trong Kho nguyên liệu của bạn' };
    }
    const nowIso = new Date().toISOString();
    const ref = createCommunityIngredientReference(item, nowIso);
    const cached = createCachedCommunityIngredient(item, nowIso);
    const nextCache = { ...state.communityIngredientCache, [item.communityId]: cached };

    persistAndSet(set, get, {
      communityIngredientRefs: [ref, ...state.communityIngredientRefs],
      communityIngredientCache: nextCache,
    });

    const targetScope = state.authScope;
    void loadCommunitySyncRuntime().then((runtime) =>
      runtime.saveCommunityIngredientCacheEntryRuntime(targetScope, cached),
    );

    get().showToast(`Đã thêm "${item.payload.name}" vào Kho nguyên liệu!`);
    return { ok: true };
  },

  removeCommunityIngredientFromCatalog: (communityId) => {
    const state = get();
    if (!hasAddedCommunityIngredient(state.communityIngredientRefs, communityId)) {
      return;
    }
    const localIngId = buildCommunityIngredientLocalId(communityId);
    const usedBy = getEffectiveFoodPool(state).find((f) =>
      f.ingredients.some((i) => i.ingredientId === localIngId),
    );
    if (usedBy) {
      get().showToast(
        `Không thể gỡ nguyên liệu này vì đang được dùng trong món "${usedBy.name}"`,
        'error',
      );
      return;
    }

    const nextRefs = state.communityIngredientRefs.filter((r) => r.communityId !== communityId);
    const nextCache = { ...state.communityIngredientCache };
    delete nextCache[communityId];
    const nextStatuses = { ...state.communityIngredientStatuses };
    delete nextStatuses[communityId];
    const nextPrices = { ...state.customPrices };
    delete nextPrices[localIngId];

    persistAndSet(set, get, {
      communityIngredientRefs: nextRefs,
      communityIngredientCache: nextCache,
      communityIngredientStatuses: nextStatuses,
      extraGroceryItems: state.extraGroceryItems.filter((ex) => ex.ingredientId !== localIngId),
      customPrices: nextPrices,
    });

    const targetScope = state.authScope;
    void loadCommunitySyncRuntime().then((runtime) =>
      runtime.removeCommunityIngredientCacheEntryRuntime(targetScope, communityId),
    );
    get().showToast('Đã gỡ nguyên liệu cộng đồng khỏi Kho nguyên liệu', 'info');
  },

  setStorageAdapter: (adapter) => {
    setActiveAsyncStorageAdapter(adapter);
  },

  setAuthAdapter: (adapter) => {
    customAuthAdapter = adapter;
    set({ authConfigured: adapter ? adapter.isConfigured() : isSupabaseConfigured() });
  },

  setCloudSyncAdapter: (adapter) => {
    customCloudSyncAdapter = adapter;
    resetCloudSyncScheduler();
  },

  setCloudSyncRuntimeOptions: (options) => {
    cloudSyncRuntimeOptions = options;
    resetCloudSyncScheduler();
  },

  syncNow: async (options) => {
    const state = get();
    if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE || !isCloudSyncEnabled()) {
      return false;
    }
    const runtime = await resolveCloudSyncRuntime();
    return runtime.syncNowRuntime(
      buildCloudSyncContext(set, get),
      extractPersistedState(get()),
      get().showToast,
      options,
    );
  },

  handleNetworkStatusChange: (online) => {
    const state = get();
    if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE) {
      return;
    }
    if (!online) {
      set({
        syncStatus: 'offline',
        syncError: null,
        communityStatus: 'offline',
        communityFoods: [],
        communityLoading: false,
        communityIngredientsStatus: 'offline',
        communityIngredients: [],
        communityIngredientsLoading: false,
      });
      return;
    }
    if (state.syncPending || state.syncStatus === 'offline' || state.syncStatus === 'error') {
      void get().syncNow({ silent: true });
    }
    scheduleCommunityQueueDrain(set, get);
    void loadCommunitySyncRuntime().then(async (runtime) => {
      const ctx = buildCommunityRuntimeContext(set, get);
      await runtime.hydratePinnedCommunityFoodsRuntime(ctx);
      await runtime.checkCommunityFoodUpdatesRuntime(ctx);
      await runtime.hydratePinnedCommunityIngredientsRuntime(ctx);
      await runtime.checkCommunityIngredientUpdatesRuntime(ctx);
    });
    if (state.communityStatus === 'offline') {
      void get().refreshCommunityFoods();
    }
    if (state.communityIngredientsStatus === 'offline') {
      void get().refreshCommunityIngredients();
    }
    void resolveCloudSyncRuntime().then((r) => r.onNetworkOnline(buildCloudSyncContext(set, get)));
  },

  hydrate: async (options) => {
    if (options?.asyncAdapter) {
      setActiveAsyncStorageAdapter(options.asyncAdapter);
    }
    const targetScope = options?.scope ?? get().authScope;
    setActiveStorageScope(targetScope);
    if (activeHydrationPromise && !options) {
      return activeHydrationPromise;
    }
    const run = (async () => {
      try {
        const loaded = await loadAppStateFromAsyncStorage({
          ...options,
          scope: targetScope,
        });
        const cachedCommunity =
          loaded.communityFoodRefs.length > 0
            ? await readCommunityFoodCache(
                options?.asyncAdapter ?? getActiveAsyncStorageAdapter(),
                targetScope,
              )
            : {};
        const cachedCommunityIngredients =
          loaded.communityIngredientRefs.length > 0
            ? await readCommunityIngredientCache(
                options?.asyncAdapter ?? getActiveAsyncStorageAdapter(),
                targetScope,
              )
            : {};
        set({
          ...loaded,
          communityFoodCache: cachedCommunity,
          communityIngredientCache: cachedCommunityIngredients,
          hydrated: true,
          pendingMealFocus: null,
        });
      } finally {
        activeHydrationPromise = null;
      }
    })();
    if (!options) {
      activeHydrationPromise = run;
    }
    return run;
  },

  switchAuthSession: async (user) => {
    const runtime = await resolveCloudSyncRuntime();
    await runtime.runSwitchAuthSession({
      ctx: buildCloudSyncContext(set, get),
      user,
      bumpAuthSwitchSequence: () => ++authSwitchSequence,
      resetScheduler: resetCloudSyncScheduler,
    });
    if (!user) {
      set({
        communityFoods: [],
        communityLoading: false,
        communityStatus: 'idle',
        communityFoodCache: {},
        communityFoodStatuses: {},
        communityIngredients: [],
        communityIngredientsLoading: false,
        communityIngredientsStatus: 'idle',
        communityIngredientCache: {},
        communityIngredientStatuses: {},
        reportedCommunityFoodIds: [],
        reportedCommunityIngredientIds: [],
        welcomeTourReplayOpen: false,
      });
    } else {
      set({
        reportedCommunityFoodIds: [],
        reportedCommunityIngredientIds: [],
        welcomeTourReplayOpen: false,
      });
      const runtime = await loadCommunitySyncRuntime();
      const [loadedCache, loadedIngCache] = await Promise.all([
        runtime.loadCommunityFoodCacheRuntime(get().authScope),
        runtime.loadCommunityIngredientCacheRuntime(get().authScope),
      ]);
      set({ communityFoodCache: loadedCache, communityIngredientCache: loadedIngCache });
      const ctx = buildCommunityRuntimeContext(set, get);
      await runtime.hydratePinnedCommunityFoodsRuntime(ctx);
      await runtime.checkCommunityFoodUpdatesRuntime(ctx);
      await runtime.hydratePinnedCommunityIngredientsRuntime(ctx);
      await runtime.checkCommunityIngredientUpdatesRuntime(ctx);
      scheduleCommunityQueueDrain(set, get);
    }
  },

  initAuthAndHydrate: async () => {
    if (!customAuthAdapter && !isSupabaseConfigured()) {
      setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
      set({
        authConfigured: false,
        authScope: AUTH_CONSTANTS.GUEST_SCOPE,
        authUser: null,
        authInitialized: true,
        syncStatus: 'idle',
        lastSyncedAt: null,
        syncError: null,
        syncPending: false,
      });
      await get().hydrate({ scope: AUTH_CONSTANTS.GUEST_SCOPE });
      return () => {};
    }

    const runtime = await resolveCloudSyncRuntime();
    const unsub = await runtime.runInitAuthAndHydrate({
      ctx: buildCloudSyncContext(set, get),
      customAuthAdapter,
      setAuthConfigured: (authConfigured) => set({ authConfigured }),
      setAuthInitialized: (authInitialized) => set({ authInitialized }),
      hydrateScope: (scope) => get().hydrate({ scope }),
      onAuthChange: (nextUser) => {
        void get().switchAuthSession(nextUser);
      },
      onPasswordRecovery: () => {
        set({ passwordRecoveryPending: true });
      },
      showToast: get().showToast,
    });
    if (get().authUser && get().authScope !== AUTH_CONSTANTS.GUEST_SCOPE) {
      const commRuntime = await loadCommunitySyncRuntime();
      const ctx = buildCommunityRuntimeContext(set, get);
      await commRuntime.hydratePinnedCommunityFoodsRuntime(ctx);
      await commRuntime.hydratePinnedCommunityIngredientsRuntime(ctx);
    }
    return unsub;
  },

  signInWithGoogle: async (redirectTo) => {
    const runtime = await resolveCloudSyncRuntime();
    return runtime.runSignInWithGoogle({
      resolveAuthAdapter: () => runtime.resolveAuthAdapter(customAuthAdapter),
      setBusy: (authBusy) => set({ authBusy }),
      showToast: get().showToast,
      redirectTo,
    });
  },

  signInWithEmail: async (email, password) => {
    const runtime = await resolveCloudSyncRuntime();
    return runtime.runSignInWithEmail({
      resolveAuthAdapter: () => runtime.resolveAuthAdapter(customAuthAdapter),
      switchAuthSession: get().switchAuthSession,
      setBusy: (authBusy) => set({ authBusy }),
      showToast: get().showToast,
      email,
      password,
    });
  },

  signUpWithEmail: async (email, password, redirectTo) => {
    const runtime = await resolveCloudSyncRuntime();
    return runtime.runSignUpWithEmail({
      resolveAuthAdapter: () => runtime.resolveAuthAdapter(customAuthAdapter),
      switchAuthSession: get().switchAuthSession,
      setBusy: (authBusy) => set({ authBusy }),
      showToast: get().showToast,
      email,
      password,
      redirectTo,
    });
  },

  resendSignupConfirmation: async (email, redirectTo) => {
    const runtime = await resolveCloudSyncRuntime();
    return runtime.runResendSignupConfirmation({
      resolveAuthAdapter: () => runtime.resolveAuthAdapter(customAuthAdapter),
      setBusy: (authBusy) => set({ authBusy }),
      showToast: get().showToast,
      email,
      redirectTo,
    });
  },

  sendPasswordResetEmail: async (email, redirectTo) => {
    const runtime = await resolveCloudSyncRuntime();
    return runtime.runSendPasswordResetEmail({
      resolveAuthAdapter: () => runtime.resolveAuthAdapter(customAuthAdapter),
      setBusy: (authBusy) => set({ authBusy }),
      showToast: get().showToast,
      email,
      redirectTo,
    });
  },

  updatePassword: async (newPassword) => {
    const runtime = await resolveCloudSyncRuntime();
    const res = await runtime.runUpdatePassword({
      resolveAuthAdapter: () => runtime.resolveAuthAdapter(customAuthAdapter),
      setBusy: (authBusy) => set({ authBusy }),
      showToast: get().showToast,
      onUserUpdated: (user) => set({ authUser: user }),
      newPassword,
    });
    if (res.ok) {
      set({ passwordRecoveryPending: false });
    }
    return res;
  },

  signOut: async () => {
    const runtime = await resolveCloudSyncRuntime();
    await runtime.runSignOut({
      resolveAuthAdapter: () => runtime.resolveAuthAdapter(customAuthAdapter),
      switchAuthSession: get().switchAuthSession,
      syncBeforeSignOut: async () => {
        if (get().syncPending && isNetworkOnline()) {
          await get().syncNow({ silent: true });
        }
        if (
          get().authUser &&
          get().authScope !== AUTH_CONSTANTS.GUEST_SCOPE &&
          isNetworkOnline() &&
          isCommunityCatalogEnabled()
        ) {
          const commRuntime = await loadCommunitySyncRuntime();
          await commRuntime.drainPendingCommunityQueue(buildCommunityRuntimeContext(set, get));
        }
      },
      resetScheduler: resetCloudSyncScheduler,
      setBusy: (authBusy) => set({ authBusy }),
      showToast: get().showToast,
    });
  },

  clearToast: () => set({ toast: null }),
  showToast: (text, tone = 'success') => set({ toast: { id: Date.now(), text, tone } }),
  setPendingMealFocus: (focus) => set({ pendingMealFocus: focus }),
  clearPendingMealFocus: () => set({ pendingMealFocus: null }),

  updateProfileAndRecalculate: (nextProfile, nowIso) => {
    const state = get();
    const existingCheckpoint = state.baselineCheckpoint;
    const isFirstCheckpoint = existingCheckpoint === null;
    const capturedAt = resolveCalendarDate(nowIso);

    const nextCheckpoint: BaselineCheckpoint =
      existingCheckpoint === null
        ? {
            weightKg: nextProfile.weightKg,
            bodyFatPct: nextProfile.bodyFatPct,
            capturedAt,
            targetWeightKg:
              nextProfile.targetWeightKg ?? NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG,
          }
        : existingCheckpoint;

    const sanitizedProfile: BodyProfileInput = {
      ...nextProfile,
      weightKg: nextCheckpoint.weightKg,
      bodyFatPct: nextCheckpoint.bodyFatPct,
    };

    const plan = calculateNutritionPlan(sanitizedProfile, state.metabolicAdjustment);
    let nextDays = state.days;
    let nextMissingMeal = state.emptyPoolMissingMeal;

    if (nextDays.length === 0) {
      const result = generateWeeklyPlan({
        targetCalories: plan.targetCalories,
        mealStructure: state.mealStructure,
        cookingStyle: state.cookingStyle,
        excludedFoodIds: state.excludedFoodIds,
        foodDatabase: getEffectiveFoodPool(state),
      });
      if (result.status === 'OK') {
        nextDays = result.days;
        nextMissingMeal = null;
      } else {
        nextMissingMeal = result.missingMealType;
      }
    } else {
      nextDays = rescaleWeeklyPlan(nextDays, {
        targetCalories: plan.targetCalories,
        mealStructure: state.mealStructure,
        foodDatabase: getEffectiveFoodPool(state),
      });
    }

    const nextMetrics =
      isFirstCheckpoint && isUntouchedSampleMetric(state.metrics) ? [] : state.metrics;

    persistAndSet(set, get, {
      onboardingCompleted: true,
      welcomeTourCompleted: state.onboardingCompleted ? state.welcomeTourCompleted : true,
      profile: sanitizedProfile,
      startWeightKg: nextCheckpoint.weightKg,
      baselineCheckpoint: nextCheckpoint,
      metrics: nextMetrics,
      days: nextDays,
      emptyPoolMissingMeal: nextMissingMeal,
    });
    get().showToast(
      isFirstCheckpoint
        ? `Đã chốt Mốc khởi điểm ${nextCheckpoint.weightKg.toFixed(1)}kg (${plan.targetCalories} kcal/ngày)`
        : `Đã cập nhật hồ sơ: ${plan.targetCalories} kcal/ngày`,
    );
  },

  completeOnboarding: ({ profile: nextProfile, mealStructure, nowIso }) => {
    const state = get();
    const capturedAt = resolveCalendarDate(nowIso);
    const checkpoint: BaselineCheckpoint = {
      weightKg: nextProfile.weightKg,
      bodyFatPct: Math.max(0, nextProfile.bodyFatPct),
      capturedAt,
      targetWeightKg: nextProfile.targetWeightKg ?? NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG,
    };
    const sanitizedProfile: BodyProfileInput = {
      ...nextProfile,
      weightKg: checkpoint.weightKg,
      bodyFatPct: checkpoint.bodyFatPct,
    };
    const defaultAdjustment = createDefaultMetabolicAdjustment();
    const plan = calculateNutritionPlan(sanitizedProfile, defaultAdjustment);
    const pool = getEffectiveFoodPool(state);
    const result = generateWeeklyPlan({
      targetCalories: plan.targetCalories,
      mealStructure,
      cookingStyle: 'all',
      excludedFoodIds: state.excludedFoodIds,
      foodDatabase: pool,
    });

    const nextMetrics = isUntouchedSampleMetric(state.metrics) ? [] : state.metrics;

    persistAndSet(set, get, {
      onboardingCompleted: true,
      welcomeTourCompleted: false,
      profile: sanitizedProfile,
      startWeightKg: checkpoint.weightKg,
      baselineCheckpoint: checkpoint,
      metabolicAdjustment: defaultAdjustment,
      metrics: nextMetrics,
      mealStructure,
      cookingStyle: 'all',
      activeDayIndex: 0,
      days: result.status === 'OK' ? result.days : state.days,
      emptyPoolMissingMeal: result.status === ERROR_CODES.EMPTY_FOOD_POOL ? result.missingMealType : null,
    });
    get().showToast(
      `Đã tạo thực đơn ${mealStructure} bữa/ngày (${plan.targetCalories} kcal/ngày)!`,
    );
  },

  dismissWelcomeTour: () => {
    const state = get();
    if (!state.welcomeTourCompleted) {
      persistAndSet(set, get, {
        welcomeTourCompleted: true,
        welcomeTourReplayOpen: false,
      });
    } else if (state.welcomeTourReplayOpen) {
      set({ welcomeTourReplayOpen: false });
    }
  },

  openWelcomeTourReplay: () => {
    set({ welcomeTourReplayOpen: true });
  },

  runMetabolicRecalibration: (nowIso) => {
    const state = get();
    const currentDate = resolveCalendarDate(nowIso);
    const eligibility = evaluateRecalibrationEligibility({
      baselineCheckpoint: state.baselineCheckpoint,
      metabolicAdjustment: state.metabolicAdjustment,
      metrics: state.metrics,
      currentDate,
    });

    if (!eligibility.eligible || !state.baselineCheckpoint) {
      const message =
        eligibility.reason === 'NO_CHECKPOINT'
          ? 'Hãy lưu Hồ sơ cơ thể để chốt Mốc khởi điểm trước khi hiệu chỉnh.'
          : `Cần thêm ${eligibility.daysRemaining} ngày và ${eligibility.weighInsRemaining} lần cân để mở khóa hiệu chỉnh.`;
      get().showToast(message, 'info');
      return { ok: false, eligibility };
    }

    const result = computeMetabolicRecalibration({
      profile: state.profile,
      baselineCheckpoint: state.baselineCheckpoint,
      metabolicAdjustment: state.metabolicAdjustment,
      eligibility,
      currentDate,
    });

    const nextDays = rescaleWeeklyPlan(state.days, {
      targetCalories: result.nextPlan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: getEffectiveFoodPool(state),
    });

    persistAndSet(set, get, {
      metabolicAdjustment: result.nextAdjustment,
      days: nextDays,
    });

    const deltaLabel = formatCalorieDelta(result.stepCalories);
    get().showToast(
      `Đã hiệu chỉnh sinh học (${deltaLabel}): ${result.nextPlan.targetCalories} kcal, ${result.nextPlan.proteinGrams}g Đạm`,
    );
    return { ok: true, result };
  },

  resetBaselineCheckpoint: () => {
    persistAndSet(set, get, {
      baselineCheckpoint: null,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
    });
    get().showToast('Đã mở khóa Mốc khởi điểm mới. Nhập thông số và bấm Lưu để chốt chu kỳ.', 'info');
  },

  addBodyMetric: (entry) => {
    const state = get();
    const nextId = Math.max(Date.now(), ...state.metrics.map((m) => m.id + 1));
    const newEntry: BodyMetricEntry = { ...entry, id: nextId };
    const nextMetrics = [...state.metrics, newEntry].sort(
      (a, b) => a.date.localeCompare(b.date) || a.id - b.id,
    );
    const latestExistingDate = state.metrics[state.metrics.length - 1]?.date;
    const isBackfill = Boolean(latestExistingDate && entry.date < latestExistingDate);

    persistAndSet(set, get, {
      metrics: nextMetrics,
    });

    get().showToast(
      isBackfill
        ? `Đã bổ sung chỉ số ngày ${entry.date} vào lịch sử`
        : 'Đã lưu chỉ số cơ thể vào lịch sử xu hướng',
    );
  },

  deleteBodyMetric: (id) => {
    const state = get();
    const remaining = state.metrics.filter((m) => m.id !== id);
    if (remaining.length === state.metrics.length) {
      return;
    }
    persistAndSet(set, get, {
      metrics: remaining,
    });
    get().showToast('Đã xóa dòng chỉ số', 'info');
  },

  setActiveDayIndex: (dayIndex) => {
    persistAndSet(set, get, { activeDayIndex: Math.min(6, Math.max(0, dayIndex)) });
  },

  setMealStructure: (structure) => {
    const state = get();
    if (state.mealStructure === structure) return;
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const result = applyMealStructureToWeeklyPlan(state.days, structure, {
      targetCalories: plan.targetCalories,
      cookingStyle: state.cookingStyle,
      excludedFoodIds: state.excludedFoodIds,
      foodDatabase: getEffectiveFoodPool(state),
    });
    if (result.status === 'OK') {
      persistAndSet(set, get, {
        mealStructure: structure,
        days: result.days,
        emptyPoolMissingMeal: null,
      });
      get().showToast(`Đã chuyển sang cấu trúc ${structure} bữa/ngày!`);
    } else {
      persistAndSet(set, get, {
        mealStructure: structure,
        emptyPoolMissingMeal: result.missingMealType,
      });
    }
  },

  setCookingStyle: (style) => {
    const state = get();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const result = generateWeeklyPlan({
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      cookingStyle: style,
      excludedFoodIds: state.excludedFoodIds,
      foodDatabase: getEffectiveFoodPool(state),
    });
    persistAndSet(set, get, {
      cookingStyle: style,
      days: result.status === 'OK' ? result.days : state.days,
      emptyPoolMissingMeal: result.status === ERROR_CODES.EMPTY_FOOD_POOL ? result.missingMealType : null,
    });
  },

  regenerateMealPlan: () => {
    const state = get();
    const access = checkProAccess(state.wallet, new Date().toISOString(), {
      earlyBirdFreeMode: state.earlyBirdFreeMode,
    });
    if (!access.hasProAccess) {
      get().showToast('Đã hết 7 ngày dùng thử Tự động hóa. Vào tab Ví để tích điểm gia hạn!', 'error');
      return;
    }
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const result = generateWeeklyPlan({
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      cookingStyle: state.cookingStyle,
      excludedFoodIds: state.excludedFoodIds,
      foodDatabase: getEffectiveFoodPool(state),
    });
    persistAndSet(set, get, {
      days: result.status === 'OK' ? result.days : state.days,
      emptyPoolMissingMeal: result.status === ERROR_CODES.EMPTY_FOOD_POOL ? result.missingMealType : null,
    });
    if (result.status === 'OK') {
      get().showToast('Đã xếp lại thực đơn 7 ngày mới!');
    }
  },

  rerollMeal: (dayIndex, mealIndex) => {
    const state = get();
    const access = checkProAccess(state.wallet, new Date().toISOString(), {
      earlyBirdFreeMode: state.earlyBirdFreeMode,
    });
    if (!access.hasProAccess) {
      get().showToast('Cần gói Tự động hóa để xúc xắc đổi món!', 'error');
      return;
    }
    const adjacentDayFoodIds: string[] = [];
    for (const offset of [-2, -1, 1, 2]) {
      const adjDay = state.days[dayIndex + offset];
      if (!adjDay) continue;
      for (const m of adjDay.meals) {
        if (m.foodId) adjacentDayFoodIds.push(m.foodId);
      }
    }
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextDays = state.days.map((d, idx) =>
      idx === dayIndex
        ? rerollSingleMeal(d, mealIndex, {
            targetCalories: plan.targetCalories,
            mealStructure: state.mealStructure,
            cookingStyle: state.cookingStyle,
            excludedFoodIds: state.excludedFoodIds,
            foodDatabase: getEffectiveFoodPool(state),
            adjacentDayFoodIds,
          })
        : d,
    );
    persistAndSet(set, get, { days: nextDays });
    get().showToast('Đã đổi món mới cùng nhóm dinh dưỡng!');
  },

  assignMealSlotFood: (dayIndex, mealIndex, foodId) => {
    const state = get();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const pool = getEffectiveFoodPool(state);
    const nextDays = state.days.map((d, idx) =>
      idx === dayIndex
        ? assignFoodToMealSlot(d, mealIndex, foodId, {
            targetCalories: plan.targetCalories,
            mealStructure: state.mealStructure,
            foodDatabase: pool,
          })
        : d,
    );
    const assignedName = nextDays[dayIndex]?.meals[mealIndex]?.name;
    persistAndSet(set, get, { days: nextDays });
    if (assignedName) {
      get().showToast(`Đã chọn "${assignedName}" vào lịch ngày!`);
    }
  },

  addMealSlotFood: (dayIndex, slotType, foodId) => {
    const state = get();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const pool = getEffectiveFoodPool(state);
    const addedFoodName = pool.find((f) => f.id === foodId)?.name;
    const nextDays = state.days.map((d, idx) =>
      idx === dayIndex
        ? addFoodToMealSlot(d, slotType, foodId, {
            targetCalories: plan.targetCalories,
            mealStructure: state.mealStructure,
            foodDatabase: pool,
          })
        : d,
    );
    persistAndSet(set, get, { days: nextDays });
    if (addedFoodName) {
      get().showToast(`Đã thêm "${addedFoodName}" vào bữa!`);
    }
  },

  removeMealSlotDish: (dayIndex, mealIndex) => {
    const state = get();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const pool = getEffectiveFoodPool(state);
    const removedName = state.days[dayIndex]?.meals[mealIndex]?.name;
    const nextDays = state.days.map((d, idx) =>
      idx === dayIndex
        ? removeDishFromMealSlot(d, mealIndex, {
            targetCalories: plan.targetCalories,
            mealStructure: state.mealStructure,
            foodDatabase: pool,
          })
        : d,
    );
    persistAndSet(set, get, { days: nextDays });
    if (removedName) {
      get().showToast(`Đã gỡ "${removedName}" khỏi bữa`, 'info');
    }
  },

  clearMealSlot: (dayIndex, mealIndex) => {
    const state = get();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const pool = getEffectiveFoodPool(state);
    const nextDays = state.days.map((d, idx) =>
      idx === dayIndex
        ? clearPlannedMealSlot(d, mealIndex, {
            targetCalories: plan.targetCalories,
            mealStructure: state.mealStructure,
            foodDatabase: pool,
          })
        : d,
    );
    persistAndSet(set, get, { days: nextDays });
    get().showToast('Đã chuyển sang khung bữa ăn ngoài (giữ riêng ngân sách)', 'info');
  },

  clearMealSlotByType: (dayIndex, slotType) => {
    const state = get();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const pool = getEffectiveFoodPool(state);
    const nextDays = state.days.map((d, idx) =>
      idx === dayIndex
        ? clearEntireMealSlot(d, slotType, {
            targetCalories: plan.targetCalories,
            mealStructure: state.mealStructure,
            foodDatabase: pool,
          })
        : d,
    );
    persistAndSet(set, get, { days: nextDays });
    get().showToast('Đã chuyển sang khung bữa ăn ngoài (giữ riêng ngân sách)', 'info');
  },

  resetMealToAuto: (dayIndex, mealIndex) => {
    const state = get();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const pool = getEffectiveFoodPool(state);
    const nextDays = state.days.map((d, idx) =>
      idx === dayIndex
        ? resetMealPortionToAuto(d, mealIndex, {
            targetCalories: plan.targetCalories,
            mealStructure: state.mealStructure,
            foodDatabase: pool,
          })
        : d,
    );
    persistAndSet(set, get, { days: nextDays });
    get().showToast('Đã tự động cân định lượng theo hồ sơ');
  },

  setMealIngredientAmount: (dayIndex, mealIndex, ingredientIndex, amount) => {
    const state = get();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const pool = getEffectiveFoodPool(state);
    const nextDays = state.days.map((d, idx) =>
      idx === dayIndex
        ? updateMealIngredientAmount(d, mealIndex, ingredientIndex, amount, {
            targetCalories: plan.targetCalories,
            mealStructure: state.mealStructure,
            foodDatabase: pool,
          })
        : d,
    );
    persistAndSet(set, get, { days: nextDays });
  },

  swapMeals: (source, target) => {
    const state = get();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const pool = getEffectiveFoodPool(state);
    const nextDays = swapMealsAcrossWeek(state.days, source, target, {
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: pool,
    });
    persistAndSet(set, get, { days: nextDays });
    get().showToast(
      source.dayIndex === target.dayIndex
        ? 'Đã hoán đổi hai buổi ăn trong ngày!'
        : 'Đã đổi buổi xuyên ngày và cân chỉnh lại khẩu phần!',
    );
  },

  swapMealsInDay: (dayIndex, fromSlotIndex, toSlotIndex) => {
    const activeSlots = MEAL_STRUCTURE_CONSTANTS.SLOTS_BY_STRUCTURE[get().mealStructure];
    const fromSlot = activeSlots[fromSlotIndex];
    const toSlot = activeSlots[toSlotIndex];
    if (!fromSlot || !toSlot || fromSlot === toSlot) return;
    get().swapMeals({ dayIndex, slotType: fromSlot }, { dayIndex, slotType: toSlot });
  },

  toggleMealEaten: (dayIndex, mealIndex) => {
    const state = get();
    const nextDays = state.days.map((d, idx) => {
      if (idx !== dayIndex) return d;
      return {
        ...d,
        meals: d.meals.map((m, mIdx) => (mIdx === mealIndex ? { ...m, eaten: !m.eaten } : m)),
      };
    });
    persistAndSet(set, get, { days: nextDays });
  },

  excludeFoodItem: (foodId) => {
    const state = get();
    if (state.excludedFoodIds.includes(foodId)) return;
    const nextExcluded = [...state.excludedFoodIds, foodId];
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const result = generateWeeklyPlan({
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      cookingStyle: state.cookingStyle,
      excludedFoodIds: nextExcluded,
      foodDatabase: getEffectiveFoodPool(state),
    });
    persistAndSet(set, get, {
      excludedFoodIds: nextExcluded,
      days: result.status === 'OK' ? result.days : state.days,
      emptyPoolMissingMeal: result.status === ERROR_CODES.EMPTY_FOOD_POOL ? result.missingMealType : null,
    });
    get().showToast('Đã loại món khỏi vòng quay xúc xắc', 'info');
  },

  restoreDefaultFoodPool: () => {
    const state = get();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const restoredPool = getEffectiveFoodPool({
      customFoods: state.customFoods,
      defaultFoodOverrides: state.defaultFoodOverrides,
      deletedDefaultFoodIds: [],
      ingredientCatalog: state.ingredientCatalog,
      communityFoodRefs: state.communityFoodRefs,
      communityFoodCache: state.communityFoodCache,
    });
    const result = generateWeeklyPlan({
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      cookingStyle: 'all',
      excludedFoodIds: [],
      foodDatabase: restoredPool,
    });
    persistAndSet(set, get, {
      cookingStyle: 'all',
      excludedFoodIds: [],
      deletedDefaultFoodIds: [],
      days: result.status === 'OK' ? result.days : state.days,
      emptyPoolMissingMeal: null,
    });
    get().showToast('Đã khôi phục toàn bộ kho món ăn mặc định!');
  },

  addCustomFood: (draft, options) => {
    const state = get();
    const validated = validateCustomFoodInput(draft, {
      ingredientCatalog: getEffectiveIngredientCatalog(state),
    });
    if (!validated.ok) {
      return validated;
    }
    const nextCatalog = upsertMissingIngredientsToCatalog(state.ingredientCatalog, validated.item);

    if (draft.shareToCommunity) {
      if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE) {
        return { ok: false, error: 'Vui lòng đăng nhập tài khoản để chia sẻ món ăn với cộng đồng' };
      }
      const effectiveProfile = resolveEffectivePublicProfile(state.publicProfile, state.authUser);
      if (!effectiveProfile) {
        return { ok: false, error: 'Vui lòng đặt Tên hiển thị cộng đồng trước khi chia sẻ' };
      }
      const packaged = buildCommunityFoodPayload(
        validated.item,
        buildEffectiveIngredientCatalog(
          nextCatalog,
          state.communityIngredientRefs,
          state.communityIngredientCache,
        ),
      );
      if (!packaged.ok) {
        return packaged;
      }

      const communityId = generateCommunityId();
      const hadPersistedProfile = Boolean(state.publicProfile);
      const nextPublished = {
        ...state.publishedCommunityFoods,
        [validated.item.id]: {
          communityId,
          ownerId: state.authUser.id,
          isShared: true,
          latestVersion: 1,
        },
      };

      persistAndSet(set, get, {
        customFoods: [validated.item, ...state.customFoods],
        ingredientCatalog: nextCatalog,
        publicProfile: effectiveProfile,
        publishedCommunityFoods: nextPublished,
      });

      const targetScope = state.authScope;
      const sourceImageRef = isLocalMealMediaRef(validated.item.imageUrl)
        ? validated.item.imageUrl
        : undefined;
      if (!options?.deferCommunitySync) {
        void loadCommunitySyncRuntime().then(async (runtime) => {
          if (!hadPersistedProfile) {
            await runtime.enqueueProfileSyncRuntime(targetScope);
          }
          await runtime.enqueueFoodPublishRuntime({
            scope: targetScope,
            foodId: validated.item.id,
            communityId,
            payload: packaged.payload,
            ...(sourceImageRef ? { sourceImageRef } : {}),
          });
          if (isNetworkOnline() && isCommunityCatalogEnabled()) {
            await runtime.drainPendingCommunityQueue(buildCommunityRuntimeContext(set, get));
          }
        });
      } else if (!hadPersistedProfile) {
        void loadCommunitySyncRuntime().then((runtime) =>
          runtime.enqueueProfileSyncRuntime(targetScope),
        );
      }

      get().showToast(
        isNetworkOnline()
          ? `Đã thêm "${validated.item.name}" và chia sẻ lên Cộng đồng!`
          : COMMUNITY_CATALOG_CONSTANTS.OFFLINE_SHARE_SAVED_MESSAGE,
        isNetworkOnline() ? 'success' : 'info',
      );
      return { ok: true, item: validated.item };
    }

    persistAndSet(set, get, {
      customFoods: [validated.item, ...state.customFoods],
      ingredientCatalog: nextCatalog,
    });
    get().showToast(`Đã thêm "${validated.item.name}" vào Kho món!`);
    return { ok: true, item: validated.item };
  },

  updateCustomFood: (foodId, draft, options) => {
    const state = get();
    const existing = state.customFoods.find((item) => item.id === foodId);
    if (!existing) {
      return { ok: false, error: 'Không tìm thấy món ăn cần cập nhật' };
    }
    const validated = validateCustomFoodInput(draft, {
      ingredientCatalog: getEffectiveIngredientCatalog(state),
    });
    if (!validated.ok) {
      return validated;
    }
    const updatedItem: FoodItem = {
      ...validated.item,
      id: existing.id,
      ...(existing.forkedFrom ? { forkedFrom: existing.forkedFrom } : {}),
      ...(draft.imageUrl === null || draft.imageUrl === ''
        ? {}
        : typeof draft.imageUrl === 'string'
          ? { imageUrl: draft.imageUrl.trim() }
          : existing.imageUrl
            ? { imageUrl: existing.imageUrl }
            : {}),
    };
    if (draft.imageUrl === null || draft.imageUrl === '') {
      cleanupFoodImagesForStore(get, [foodId], [existing.imageUrl]);
    }
    const nextCustomFoods = state.customFoods.map((item) => (item.id === foodId ? updatedItem : item));
    const nextCatalog = upsertMissingIngredientsToCatalog(state.ingredientCatalog, updatedItem);

    const prevMeta = state.publishedCommunityFoods[foodId];
    const isOwnerMeta = Boolean(prevMeta && state.authUser && prevMeta.ownerId === state.authUser.id);
    const wasShared = Boolean(prevMeta?.isShared && isOwnerMeta);
    const nextShared =
      typeof draft.shareToCommunity === 'boolean' ? draft.shareToCommunity : wasShared;

    let nextPublished = state.publishedCommunityFoods;
    let nextProfile = state.publicProfile;
    let communityOp:
      | {
          kind: 'publish';
          communityId: string;
          payload: CommunityFoodPayload;
          sourceImageRef?: string;
          enqueueProfile: boolean;
        }
      | { kind: 'archive'; communityId: string }
      | null = null;

    if (nextShared) {
      if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE) {
        return { ok: false, error: 'Vui lòng đăng nhập tài khoản để chia sẻ món ăn với cộng đồng' };
      }
      const effectiveProfile = resolveEffectivePublicProfile(state.publicProfile, state.authUser);
      if (!effectiveProfile) {
        return { ok: false, error: 'Vui lòng đặt Tên hiển thị cộng đồng trước khi chia sẻ' };
      }
      const packaged = buildCommunityFoodPayload(
        updatedItem,
        buildEffectiveIngredientCatalog(
          nextCatalog,
          state.communityIngredientRefs,
          state.communityIngredientCache,
        ),
      );
      if (!packaged.ok) {
        return packaged;
      }

      const communityId = isOwnerMeta && prevMeta ? prevMeta.communityId : generateCommunityId();
      const nextVersion = isOwnerMeta && prevMeta ? prevMeta.latestVersion + 1 : 1;
      nextPublished = {
        ...state.publishedCommunityFoods,
        [foodId]: {
          communityId,
          ownerId: state.authUser.id,
          isShared: true,
          latestVersion: nextVersion,
        },
      };
      nextProfile = effectiveProfile;
      const sourceImageRef = isLocalMealMediaRef(updatedItem.imageUrl)
        ? updatedItem.imageUrl
        : undefined;
      communityOp = {
        kind: 'publish',
        communityId,
        payload: packaged.payload,
        ...(sourceImageRef ? { sourceImageRef } : {}),
        enqueueProfile: !state.publicProfile,
      };
    } else if (wasShared && prevMeta) {
      nextPublished = {
        ...state.publishedCommunityFoods,
        [foodId]: {
          ...prevMeta,
          isShared: false,
        },
      };
      communityOp = {
        kind: 'archive',
        communityId: prevMeta.communityId,
      };
    }

    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextPool = getEffectiveFoodPool({
      customFoods: nextCustomFoods,
      defaultFoodOverrides: state.defaultFoodOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      ingredientCatalog: nextCatalog,
      communityFoodRefs: state.communityFoodRefs,
      communityFoodCache: state.communityFoodCache,
    });
    const nextDays = syncFoodUpdateToWeeklyPlan(state.days, updatedItem, {
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: nextPool,
    });
    persistAndSet(set, get, {
      customFoods: nextCustomFoods,
      ingredientCatalog: nextCatalog,
      days: nextDays,
      publicProfile: nextProfile,
      publishedCommunityFoods: nextPublished,
    });

    if (communityOp && state.authUser && state.authScope !== AUTH_CONSTANTS.GUEST_SCOPE) {
      const targetScope = state.authScope;
      if (communityOp.kind === 'publish' && options?.deferCommunitySync) {
        if (communityOp.enqueueProfile) {
          void loadCommunitySyncRuntime().then((runtime) =>
            runtime.enqueueProfileSyncRuntime(targetScope),
          );
        }
      } else {
        void loadCommunitySyncRuntime().then(async (runtime) => {
          if (communityOp.kind === 'publish') {
            if (communityOp.enqueueProfile) {
              await runtime.enqueueProfileSyncRuntime(targetScope);
            }
            await runtime.enqueueFoodPublishRuntime({
              scope: targetScope,
              foodId,
              communityId: communityOp.communityId,
              payload: communityOp.payload,
              ...(communityOp.sourceImageRef ? { sourceImageRef: communityOp.sourceImageRef } : {}),
            });
          } else {
            await runtime.enqueueFoodArchiveRuntime({
              scope: targetScope,
              foodId,
              communityId: communityOp.communityId,
            });
          }
          if (isNetworkOnline() && isCommunityCatalogEnabled()) {
            await runtime.drainPendingCommunityQueue(buildCommunityRuntimeContext(set, get));
          }
        });
      }
    }

    if (communityOp && !isNetworkOnline()) {
      get().showToast(COMMUNITY_CATALOG_CONSTANTS.OFFLINE_SHARE_SAVED_MESSAGE, 'info');
    } else {
      get().showToast(`Đã cập nhật "${updatedItem.name}" và đồng bộ thực đơn tuần!`);
    }
    return { ok: true, item: updatedItem };
  },

  deleteCustomFood: (foodId) => {
    const state = get();
    const deletedItem = state.customFoods.find((item) => item.id === foodId);
    if (!deletedItem) {
      return;
    }
    const nextCustomFoods = state.customFoods.filter((item) => item.id !== foodId);
    const nextExcluded = cleanExcludedFoodIds(state.excludedFoodIds, foodId);
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextPool = getEffectiveFoodPool({
      customFoods: nextCustomFoods,
      defaultFoodOverrides: state.defaultFoodOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      ingredientCatalog: state.ingredientCatalog,
      communityFoodRefs: state.communityFoodRefs,
      communityFoodCache: state.communityFoodCache,
    });
    const nextDays = syncFoodDeletionToWeeklyPlan(state.days, foodId, {
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: nextPool,
    });
    const prevMeta = state.publishedCommunityFoods[foodId];
    const nextPublished = { ...state.publishedCommunityFoods };
    delete nextPublished[foodId];
    const nextRefs = state.communityFoodRefs.filter(
      (r) => !(r.forked && r.forkedFoodId === foodId),
    );

    persistAndSet(set, get, {
      customFoods: nextCustomFoods,
      excludedFoodIds: nextExcluded,
      days: nextDays,
      publishedCommunityFoods: nextPublished,
      ...(nextRefs.length !== state.communityFoodRefs.length ? { communityFoodRefs: nextRefs } : {}),
    });
    if (
      prevMeta &&
      state.authUser &&
      state.authScope !== AUTH_CONSTANTS.GUEST_SCOPE &&
      prevMeta.ownerId === state.authUser.id
    ) {
      const targetScope = state.authScope;
      void loadCommunitySyncRuntime().then(async (runtime) => {
        await runtime.enqueueFoodArchiveRuntime({
          scope: targetScope,
          foodId,
          communityId: prevMeta.communityId,
        });
        if (isNetworkOnline() && isCommunityCatalogEnabled()) {
          await runtime.drainPendingCommunityQueue(buildCommunityRuntimeContext(set, get));
        }
      });
    }
    cleanupFoodImagesForStore(get, [foodId], [deletedItem.imageUrl]);
    get().showToast('Đã xóa món ăn khỏi Kho món và cập nhật lịch ăn tuần', 'info');
  },

  updateDefaultFoodOverride: (foodId, draft) => {
    const state = get();
    const baseFood = DEFAULT_FOODS.find((f) => f.id === foodId);
    if (!baseFood) {
      return { ok: false, error: 'Không tìm thấy món mặc định cần cập nhật' };
    }
    const existing = state.defaultFoodOverrides[foodId] ?? baseFood;
    const validated = validateFoodOverrideInput(existing, draft, {
      ingredientCatalog: getEffectiveIngredientCatalog(state),
    });
    if (!validated.ok) {
      return validated;
    }
    const updatedItem: FoodItem = {
      ...validated.item,
      id: baseFood.id,
    };
    if (draft.imageUrl === null || draft.imageUrl === '') {
      cleanupFoodImagesForStore(get, [foodId], [existing.imageUrl]);
      if (baseFood.imageUrl) {
        updatedItem.imageUrl = baseFood.imageUrl;
      } else {
        delete updatedItem.imageUrl;
      }
    }
    const nextOverrides = {
      ...state.defaultFoodOverrides,
      [foodId]: updatedItem,
    };
    const nextDeleted = state.deletedDefaultFoodIds.filter((id) => id !== foodId);
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextPool = getEffectiveFoodPool({
      customFoods: state.customFoods,
      defaultFoodOverrides: nextOverrides,
      deletedDefaultFoodIds: nextDeleted,
      ingredientCatalog: state.ingredientCatalog,
      communityFoodRefs: state.communityFoodRefs,
      communityFoodCache: state.communityFoodCache,
    });
    const nextDays = syncFoodUpdateToWeeklyPlan(state.days, updatedItem, {
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: nextPool,
    });
    persistAndSet(set, get, {
      defaultFoodOverrides: nextOverrides,
      deletedDefaultFoodIds: nextDeleted,
      days: nextDays,
    });
    get().showToast(`Đã lưu tùy chỉnh "${updatedItem.name}" và đồng bộ thực đơn tuần!`);
    return { ok: true, item: updatedItem };
  },

  deleteDefaultFood: (foodId) => {
    const state = get();
    if (!DEFAULT_FOODS.some((f) => f.id === foodId)) {
      return;
    }
    const nextDeleted = state.deletedDefaultFoodIds.includes(foodId)
      ? state.deletedDefaultFoodIds
      : [...state.deletedDefaultFoodIds, foodId];
    const nextExcluded = cleanExcludedFoodIds(state.excludedFoodIds, foodId);
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextPool = getEffectiveFoodPool({
      customFoods: state.customFoods,
      defaultFoodOverrides: state.defaultFoodOverrides,
      deletedDefaultFoodIds: nextDeleted,
      ingredientCatalog: state.ingredientCatalog,
      communityFoodRefs: state.communityFoodRefs,
      communityFoodCache: state.communityFoodCache,
    });
    const nextDays = syncFoodDeletionToWeeklyPlan(state.days, foodId, {
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: nextPool,
    });
    persistAndSet(set, get, {
      deletedDefaultFoodIds: nextDeleted,
      excludedFoodIds: nextExcluded,
      days: nextDays,
    });
    get().showToast('Đã xóa món mặc định khỏi Kho món (có thể khôi phục bất cứ lúc nào)', 'info');
  },

  restoreDefaultFood: (foodId) => {
    const state = get();
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const restored = restoreSingleDefaultFoodState({
      foodId,
      defaultFoods: DEFAULT_FOODS,
      customFoods: state.customFoods,
      defaultFoodOverrides: state.defaultFoodOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      ingredientCatalog: state.ingredientCatalog,
      addedCommunityFoods: resolveAddedCommunityFoodItems(
        state.communityFoodRefs,
        state.communityFoodCache,
      ),
      days: state.days,
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
    });
    const prevOverrideUrl = state.defaultFoodOverrides[foodId]?.imageUrl;
    persistAndSet(set, get, {
      defaultFoodOverrides: restored.defaultFoodOverrides,
      deletedDefaultFoodIds: restored.deletedDefaultFoodIds,
      days: restored.days,
    });
    cleanupFoodImagesForStore(get, [foodId], [prevOverrideUrl]);
    if (restored.restoredFood) {
      get().showToast(`Đã khôi phục mặc định cho "${restored.restoredFood.name}"!`);
    }
  },

  restoreAllDefaultFoods: () => {
    const state = get();
    const overriddenIds = Object.keys(state.defaultFoodOverrides);
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const restoredAll = restoreAllDefaultFoodsState({
      defaultFoods: DEFAULT_FOODS,
      customFoods: state.customFoods,
      defaultFoodOverrides: state.defaultFoodOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      ingredientCatalog: state.ingredientCatalog,
      addedCommunityFoods: resolveAddedCommunityFoodItems(
        state.communityFoodRefs,
        state.communityFoodCache,
      ),
      days: state.days,
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
    });
    persistAndSet(set, get, {
      defaultFoodOverrides: restoredAll.defaultFoodOverrides,
      deletedDefaultFoodIds: restoredAll.deletedDefaultFoodIds,
      days: restoredAll.days,
    });
    if (overriddenIds.length > 0) {
      cleanupFoodImagesForStore(
        get,
        overriddenIds,
        overriddenIds.map((id) => state.defaultFoodOverrides[id]?.imageUrl),
      );
    }
    get().showToast('Đã khôi phục toàn bộ 24 món mặc định gốc!');
  },

  setFoodCustomImage: async (foodId, blob, options) => {
    const { applyFoodCustomImageMutation } = await loadMealMedia();
    await applyFoodCustomImageMutation({
      ...get(),
      foodId,
      blob,
      defaultFoods: DEFAULT_FOODS,
      getState: get,
      commit: (patch) => persistAndSet(set, get, patch),
      silent: options?.silent,
      isOnline: isNetworkOnline,
    });
    await syncSharedFoodAfterImageMutation(set, get, foodId, options?.communitySync ?? 'publish');
  },

  resetFoodImage: async (foodId, options) => {
    const { applyFoodResetImageMutation } = await loadMealMedia();
    await applyFoodResetImageMutation({
      ...get(),
      foodId,
      defaultFoods: DEFAULT_FOODS,
      getState: get,
      commit: (patch) => persistAndSet(set, get, patch),
      silent: options?.silent,
      isOnline: isNetworkOnline,
    });
    await syncSharedFoodAfterImageMutation(set, get, foodId, options?.communitySync ?? 'publish');
  },

  setGroceryMode: (mode) => {
    const state = get();
    persistAndSet(set, get, {
      groceryMode: mode,
      ...(mode === 'custom_days' && state.selectedGroceryDays.length === 0
        ? { selectedGroceryDays: [state.activeDayIndex] }
        : {}),
    });
  },

  toggleCustomGroceryDay: (dayIndex) => {
    const state = get();
    const exists = state.selectedGroceryDays.includes(dayIndex);
    const nextDays = exists
      ? state.selectedGroceryDays.filter((d) => d !== dayIndex)
      : [...state.selectedGroceryDays, dayIndex].sort((a, b) => a - b);
    persistAndSet(set, get, { selectedGroceryDays: nextDays });
  },

  toggleGroceryChecked: (groceryKey, dayIndices) => {
    const state = get();
    const baseId = groceryKey.split('__')[0].split('@day')[0];
    const targetDays = dayIndices && dayIndices.length > 0 ? dayIndices : [0, 1, 2, 3, 4, 5, 6];

    // Expand any legacy keys (bare id or __1 / __2) into per-day keys for baseId
    const existingDays = new Set<number>();
    const otherKeys: string[] = [];
    for (const k of state.checkedGroceryKeys) {
      if (k === baseId) {
        for (let d = 0; d < 7; d += 1) existingDays.add(d);
      } else if (k === `${baseId}__1`) {
        for (let d = 0; d < 3; d += 1) existingDays.add(d);
      } else if (k === `${baseId}__2`) {
        for (let d = 3; d < 7; d += 1) existingDays.add(d);
      } else if (k.startsWith(`${baseId}@day`)) {
        const parsed = Number(k.slice(`${baseId}@day`.length));
        if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 6) {
          existingDays.add(parsed);
        }
      } else {
        otherKeys.push(k);
      }
    }

    const allTargetChecked = targetDays.every((d) => existingDays.has(d));
    if (allTargetChecked) {
      for (const d of targetDays) existingDays.delete(d);
    } else {
      for (const d of targetDays) existingDays.add(d);
    }

    const updatedBaseKeys = Array.from(existingDays)
      .sort((a, b) => a - b)
      .map((d) => `${baseId}@day${d}`);

    persistAndSet(set, get, { checkedGroceryKeys: [...otherKeys, ...updatedBaseKeys] });
  },

  toggleTrackedGroceryItem: (item) => {
    const state = get();
    const nextPurchase = computeNextGroceryPurchaseState(
      item,
      state.purchasedGroceryAmounts,
      state.checkedGroceryKeys,
    );
    const nextChecked = item.purchaseStatus === 'unpurchased' || item.purchaseStatus === 'partial';
    const extraIdSet = item.extraItemIds ? new Set(item.extraItemIds) : null;
    const nextExtraGroceryItems = extraIdSet
      ? state.extraGroceryItems.map((ex) =>
          extraIdSet.has(ex.id) ? { ...ex, checked: nextChecked } : ex,
        )
      : state.extraGroceryItems;

    persistAndSet(set, get, {
      purchasedGroceryAmounts: nextPurchase.purchasedGroceryAmounts,
      checkedGroceryKeys: nextPurchase.checkedGroceryKeys,
      extraGroceryItems: nextExtraGroceryItems,
    });
  },

  resetGroceryChecked: () => {
    const state = get();
    persistAndSet(set, get, {
      ...resetAllGroceryPurchases(),
      manualGroceryItems: state.manualGroceryItems.map((m) => ({ ...m, checked: false })),
      extraGroceryItems: state.extraGroceryItems.map((ex) => ({ ...ex, checked: false })),
    });
    get().showToast('Đã bỏ tích toàn bộ danh sách mua', 'info');
  },

  setCustomIngredientPrice: (ingredientId, priceVnd) => {
    const state = get();
    const safePrice = Math.max(0, priceVnd);
    const nextCatalog = state.ingredientCatalog.map((item) =>
      item.id === ingredientId ? { ...item, pricePerUnitVnd: safePrice } : item,
    );
    const nextCustomFoods = state.customFoods.map((food) =>
      food.ingredients.some((i) => i.ingredientId === ingredientId)
        ? {
            ...food,
            ingredients: food.ingredients.map((i) =>
              i.ingredientId === ingredientId ? { ...i, pricePerUnitVnd: safePrice } : i,
            ),
          }
        : food,
    );
    const nextOverrides: Record<string, FoodItem> = {};
    for (const [fId, fItem] of Object.entries(state.defaultFoodOverrides)) {
      nextOverrides[fId] = fItem.ingredients.some((i) => i.ingredientId === ingredientId)
        ? {
            ...fItem,
            ingredients: fItem.ingredients.map((i) =>
              i.ingredientId === ingredientId ? { ...i, pricePerUnitVnd: safePrice } : i,
            ),
          }
        : fItem;
    }
    const nextDays = syncIngredientPriceToWeeklyPlan(state.days, ingredientId, safePrice);
    persistAndSet(set, get, {
      customPrices: { ...state.customPrices, [ingredientId]: safePrice },
      ingredientCatalog: nextCatalog,
      customFoods: nextCustomFoods,
      defaultFoodOverrides: nextOverrides,
      days: nextDays,
    });
    get().showToast('Đã cập nhật đơn giá mới!');
  },

  addManualGroceryItem: (name, category, costVnd) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const res = get().addCatalogIngredient(
      {
        name: trimmed,
        unit: 'piece',
        caloriesPerRef: 0,
        proteinPerRef: 0,
        carbsPerRef: 0,
        fatPerRef: 0,
        unitCategory: 'other',
        groceryCategory: category,
        pricePerUnitVnd: Math.max(0, costVnd),
        scalable: false,
      },
      { buyThisWeek: true, buyAmount: 1, buyBatch: 1 },
    );
    if (!res.ok) {
      get().showToast(res.error, 'error');
    }
  },

  toggleManualGroceryChecked: (id) => {
    const state = get();
    persistAndSet(set, get, {
      manualGroceryItems: state.manualGroceryItems.map((m) =>
        m.id === id ? { ...m, checked: !m.checked } : m,
      ),
    });
  },

  addCatalogIngredient: (draft, options) => {
    const state = get();
    const existingIds = state.ingredientCatalog.map((i) => i.id);
    const validated = validateCatalogIngredientDraft(draft, { existingIds });
    if (!validated.ok) {
      return validated;
    }

    if (draft.shareToCommunity) {
      if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE) {
        return {
          ok: false,
          error: 'Vui lòng đăng nhập tài khoản để chia sẻ nguyên liệu với cộng đồng',
        };
      }
      const effectiveProfile = resolveEffectivePublicProfile(state.publicProfile, state.authUser);
      if (!effectiveProfile) {
        return { ok: false, error: 'Vui lòng đặt Tên hiển thị cộng đồng trước khi chia sẻ' };
      }
      const packaged = buildCommunityIngredientPayload(validated.ingredient);
      if (!packaged.ok) {
        return packaged;
      }

      const nextCatalog = [validated.ingredient, ...state.ingredientCatalog];
      let nextExtra = state.extraGroceryItems;
      if (options?.buyThisWeek) {
        const amount =
          options.buyAmount && options.buyAmount > 0
            ? options.buyAmount
            : validated.ingredient.unit === 'piece'
              ? INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_PIECE
              : validated.ingredient.unit === 'ml'
                ? INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_ML
                : INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_G;
        nextExtra = [
          {
            id: `${INGREDIENT_CATALOG_CONSTANTS.EXTRA_ITEM_ID_PREFIX}${Date.now()}`,
            ingredientId: validated.ingredient.id,
            amount,
            batch: options.buyBatch ?? 1,
            checked: false,
          },
          ...state.extraGroceryItems,
        ];
      }

      const communityId = generateCommunityId();
      const hadPersistedProfile = Boolean(state.publicProfile);
      const nextPublished = {
        ...state.publishedCommunityIngredients,
        [validated.ingredient.id]: {
          communityId,
          ownerId: state.authUser.id,
          isShared: true,
          latestVersion: 1,
        },
      };

      persistAndSet(set, get, {
        ingredientCatalog: nextCatalog,
        extraGroceryItems: nextExtra,
        publicProfile: effectiveProfile,
        publishedCommunityIngredients: nextPublished,
      });

      const targetScope = state.authScope;
      const sourceImageRef = isLocalIngredientMediaRef(validated.ingredient.imageUrl)
        ? validated.ingredient.imageUrl
        : undefined;
      if (!options?.deferCommunitySync) {
        void loadCommunitySyncRuntime().then(async (runtime) => {
          if (!hadPersistedProfile) {
            await runtime.enqueueProfileSyncRuntime(targetScope);
          }
          await runtime.enqueueIngredientPublishRuntime({
            scope: targetScope,
            ingredientId: validated.ingredient.id,
            communityId,
            payload: packaged.payload,
            ...(sourceImageRef ? { sourceImageRef } : {}),
          });
          if (isNetworkOnline() && isCommunityCatalogEnabled()) {
            await runtime.drainPendingCommunityQueue(buildCommunityRuntimeContext(set, get));
          }
        });
      } else if (!hadPersistedProfile) {
        void loadCommunitySyncRuntime().then((runtime) =>
          runtime.enqueueProfileSyncRuntime(targetScope),
        );
      }

      get().showToast(
        isNetworkOnline()
          ? `Đã thêm "${validated.ingredient.name}" và chia sẻ lên Cộng đồng!`
          : COMMUNITY_CATALOG_CONSTANTS.OFFLINE_INGREDIENT_SHARE_SAVED_MESSAGE,
        isNetworkOnline() ? 'success' : 'info',
      );
      return { ok: true, item: validated.ingredient };
    }

    const nextCatalog = [validated.ingredient, ...state.ingredientCatalog];
    let nextExtra = state.extraGroceryItems;
    if (options?.buyThisWeek) {
      const amount =
        options.buyAmount && options.buyAmount > 0
          ? options.buyAmount
          : validated.ingredient.unit === 'piece'
            ? INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_PIECE
            : validated.ingredient.unit === 'ml'
              ? INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_ML
              : INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_G;
      nextExtra = [
        {
          id: `${INGREDIENT_CATALOG_CONSTANTS.EXTRA_ITEM_ID_PREFIX}${Date.now()}`,
          ingredientId: validated.ingredient.id,
          amount,
          batch: options.buyBatch ?? 1,
          checked: false,
        },
        ...state.extraGroceryItems,
      ];
    }

    persistAndSet(set, get, {
      ingredientCatalog: nextCatalog,
      extraGroceryItems: nextExtra,
    });
    get().showToast(
      options?.buyThisWeek
        ? `Đã thêm "${validated.ingredient.name}" vào Kho nguyên liệu & Cần mua!`
        : `Đã thêm "${validated.ingredient.name}" vào Kho nguyên liệu!`,
    );
    return { ok: true, item: validated.ingredient };
  },

  updateCatalogIngredient: (ingredientId, draft, options) => {
    const state = get();
    const existing = state.ingredientCatalog.find((i) => i.id === ingredientId);
    if (!existing) {
      return { ok: false, error: 'Không tìm thấy nguyên liệu cần cập nhật' };
    }
    const validated = validateCatalogIngredientDraft({
      ...draft,
      id: existing.id,
      origin: existing.origin,
      imageUrl:
        draft.imageUrl === null || draft.imageUrl === ''
          ? undefined
          : typeof draft.imageUrl === 'string'
            ? draft.imageUrl
            : existing.imageUrl,
    });
    if (!validated.ok) {
      return validated;
    }
    const nextIng: CatalogIngredient = {
      ...validated.ingredient,
      ...(existing.forkedFrom ? { forkedFrom: existing.forkedFrom } : {}),
    };

    const prevMeta = state.publishedCommunityIngredients[ingredientId];
    const isOwnerMeta = Boolean(
      prevMeta && state.authUser && prevMeta.ownerId === state.authUser.id,
    );
    const wasShared = Boolean(prevMeta?.isShared && isOwnerMeta);
    const nextShared =
      existing.origin === 'custom' && typeof draft.shareToCommunity === 'boolean'
        ? draft.shareToCommunity
        : wasShared;

    let nextPublished = state.publishedCommunityIngredients;
    let nextProfile = state.publicProfile;
    let communityOp:
      | {
          kind: 'publish';
          communityId: string;
          payload: CommunityIngredientPayload;
          sourceImageRef?: string;
          enqueueProfile: boolean;
        }
      | { kind: 'archive'; communityId: string }
      | null = null;

    if (nextShared) {
      if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE) {
        return {
          ok: false,
          error: 'Vui lòng đăng nhập tài khoản để chia sẻ nguyên liệu với cộng đồng',
        };
      }
      const effectiveProfile = resolveEffectivePublicProfile(state.publicProfile, state.authUser);
      if (!effectiveProfile) {
        return { ok: false, error: 'Vui lòng đặt Tên hiển thị cộng đồng trước khi chia sẻ' };
      }
      const packaged = buildCommunityIngredientPayload(nextIng);
      if (!packaged.ok) {
        return packaged;
      }

      const communityId = isOwnerMeta && prevMeta ? prevMeta.communityId : generateCommunityId();
      const nextVersion = isOwnerMeta && prevMeta ? prevMeta.latestVersion + 1 : 1;
      nextPublished = {
        ...state.publishedCommunityIngredients,
        [ingredientId]: {
          communityId,
          ownerId: state.authUser.id,
          isShared: true,
          latestVersion: nextVersion,
        },
      };
      nextProfile = effectiveProfile;
      const sourceImageRef = isLocalIngredientMediaRef(nextIng.imageUrl)
        ? nextIng.imageUrl
        : undefined;
      communityOp = {
        kind: 'publish',
        communityId,
        payload: packaged.payload,
        ...(sourceImageRef ? { sourceImageRef } : {}),
        enqueueProfile: !state.publicProfile,
      };
    } else if (wasShared && prevMeta) {
      nextPublished = {
        ...state.publishedCommunityIngredients,
        [ingredientId]: {
          ...prevMeta,
          isShared: false,
        },
      };
      communityOp = {
        kind: 'archive',
        communityId: prevMeta.communityId,
      };
    }

    const nextCustomPrices = {
      ...state.customPrices,
      [ingredientId]: nextIng.pricePerUnitVnd,
    };
    const nextCatalog = state.ingredientCatalog.map((i) =>
      i.id === ingredientId ? nextIng : i,
    );
    const nextCustomFoods = state.customFoods.map(
      (f) => syncCatalogIngredientChangeToFood(f, nextIng, existing).food,
    );
    const nextOverrides: Record<string, FoodItem> = {};
    for (const [fId, fItem] of Object.entries(state.defaultFoodOverrides)) {
      nextOverrides[fId] = syncCatalogIngredientChangeToFood(fItem, nextIng, existing).food;
    }
    const nextPool = getEffectiveFoodPool({
      customFoods: nextCustomFoods,
      defaultFoodOverrides: nextOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      ingredientCatalog: nextCatalog,
      communityFoodRefs: state.communityFoodRefs,
      communityFoodCache: state.communityFoodCache,
      communityIngredientRefs: state.communityIngredientRefs,
      communityIngredientCache: state.communityIngredientCache,
    });
    const affectedFoods = nextPool.filter((f) =>
      f.ingredients.some((i) => i.ingredientId === ingredientId),
    );
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextDays = syncIngredientUpdateToWeeklyPlan({
      days: state.days,
      ingredientId,
      updatedFoods: affectedFoods,
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: nextPool,
    });
    persistAndSet(set, get, {
      ingredientCatalog: nextCatalog,
      customPrices: nextCustomPrices,
      customFoods: nextCustomFoods,
      defaultFoodOverrides: nextOverrides,
      days: nextDays,
      publicProfile: nextProfile,
      publishedCommunityIngredients: nextPublished,
    });

    if (communityOp && state.authUser && state.authScope !== AUTH_CONSTANTS.GUEST_SCOPE) {
      const targetScope = state.authScope;
      if (communityOp.kind === 'publish' && options?.deferCommunitySync) {
        if (communityOp.enqueueProfile) {
          void loadCommunitySyncRuntime().then((runtime) =>
            runtime.enqueueProfileSyncRuntime(targetScope),
          );
        }
      } else {
        void loadCommunitySyncRuntime().then(async (runtime) => {
          if (communityOp.kind === 'publish') {
            if (communityOp.enqueueProfile) {
              await runtime.enqueueProfileSyncRuntime(targetScope);
            }
            await runtime.enqueueIngredientPublishRuntime({
              scope: targetScope,
              ingredientId,
              communityId: communityOp.communityId,
              payload: communityOp.payload,
              ...(communityOp.sourceImageRef ? { sourceImageRef: communityOp.sourceImageRef } : {}),
            });
          } else {
            await runtime.enqueueIngredientArchiveRuntime({
              scope: targetScope,
              ingredientId,
              communityId: communityOp.communityId,
            });
          }
          if (isNetworkOnline() && isCommunityCatalogEnabled()) {
            await runtime.drainPendingCommunityQueue(buildCommunityRuntimeContext(set, get));
          }
        });
      }
    }

    if (communityOp && !isNetworkOnline()) {
      get().showToast(COMMUNITY_CATALOG_CONSTANTS.OFFLINE_INGREDIENT_SHARE_SAVED_MESSAGE, 'info');
    } else {
      get().showToast(`Đã cập nhật "${nextIng.name}"!`);
    }
    return { ok: true, item: nextIng };
  },

  deleteCatalogIngredient: (ingredientId) => {
    const state = get();
    const target = state.ingredientCatalog.find((i) => i.id === ingredientId);
    if (!target || target.origin === 'default') {
      return;
    }
    const usedBy = getEffectiveFoodPool(state).find((f) =>
      f.ingredients.some((i) => i.ingredientId === ingredientId),
    );
    if (usedBy) {
      get().showToast(
        `Không thể xóa "${target.name}" vì đang được dùng trong món "${usedBy.name}"`,
        'error',
      );
      return;
    }
    const nextPrices = { ...state.customPrices };
    delete nextPrices[ingredientId];
    const prevMeta = state.publishedCommunityIngredients[ingredientId];
    const nextPublished = { ...state.publishedCommunityIngredients };
    delete nextPublished[ingredientId];
    const nextRefs = state.communityIngredientRefs.filter(
      (r) => !(r.forked && r.forkedIngredientId === ingredientId),
    );
    persistAndSet(set, get, {
      ingredientCatalog: state.ingredientCatalog.filter((i) => i.id !== ingredientId),
      extraGroceryItems: state.extraGroceryItems.filter((ex) => ex.ingredientId !== ingredientId),
      customPrices: nextPrices,
      publishedCommunityIngredients: nextPublished,
      ...(nextRefs.length !== state.communityIngredientRefs.length
        ? { communityIngredientRefs: nextRefs }
        : {}),
    });
    if (
      prevMeta &&
      state.authUser &&
      state.authScope !== AUTH_CONSTANTS.GUEST_SCOPE &&
      prevMeta.ownerId === state.authUser.id
    ) {
      const targetScope = state.authScope;
      void loadCommunitySyncRuntime().then(async (runtime) => {
        await runtime.enqueueIngredientArchiveRuntime({
          scope: targetScope,
          ingredientId,
          communityId: prevMeta.communityId,
        });
        if (isNetworkOnline() && isCommunityCatalogEnabled()) {
          await runtime.drainPendingCommunityQueue(buildCommunityRuntimeContext(set, get));
        }
      });
    }
    if (target.imageUrl) {
      void loadMealMedia().then((m) =>
        m.cleanupRemovedIngredientImages({
          ...get(),
          ingredientIds: [ingredientId],
          previousImageUrls: [target.imageUrl],
          isOnline: isNetworkOnline,
        }),
      );
    }
    get().showToast(`Đã xóa "${target.name}" khỏi Kho nguyên liệu`, 'info');
  },

  restoreDefaultIngredient: (ingredientId) => {
    const state = get();
    const defaultItem = buildDefaultIngredientCatalog(DEFAULT_FOODS).find(
      (i) => i.id === ingredientId,
    );
    if (!defaultItem) {
      return;
    }
    const existing = state.ingredientCatalog.find((i) => i.id === ingredientId);
    const prevUrl = existing?.imageUrl;
    const nextPrices = { ...state.customPrices };
    delete nextPrices[ingredientId];
    const nextCatalog = state.ingredientCatalog.map((i) =>
      i.id === ingredientId ? defaultItem : i,
    );
    const nextCustomFoods = state.customFoods.map(
      (f) => syncCatalogIngredientChangeToFood(f, defaultItem, existing).food,
    );
    const nextOverrides: Record<string, FoodItem> = {};
    for (const [fId, fItem] of Object.entries(state.defaultFoodOverrides)) {
      nextOverrides[fId] = syncCatalogIngredientChangeToFood(fItem, defaultItem, existing).food;
    }
    const nextPool = getEffectiveFoodPool({
      customFoods: nextCustomFoods,
      defaultFoodOverrides: nextOverrides,
      deletedDefaultFoodIds: state.deletedDefaultFoodIds,
      ingredientCatalog: nextCatalog,
      communityFoodRefs: state.communityFoodRefs,
      communityFoodCache: state.communityFoodCache,
    });
    const affectedFoods = nextPool.filter((f) =>
      f.ingredients.some((i) => i.ingredientId === ingredientId),
    );
    const plan = calculateNutritionPlan(state.profile, state.metabolicAdjustment);
    const nextDays = syncIngredientUpdateToWeeklyPlan({
      days: state.days,
      ingredientId,
      updatedFoods: affectedFoods,
      targetCalories: plan.targetCalories,
      mealStructure: state.mealStructure,
      foodDatabase: nextPool,
    });
    persistAndSet(set, get, {
      ingredientCatalog: nextCatalog,
      customPrices: nextPrices,
      customFoods: nextCustomFoods,
      defaultFoodOverrides: nextOverrides,
      days: nextDays,
    });
    if (prevUrl) {
      void loadMealMedia().then((m) =>
        m.cleanupRemovedIngredientImages({
          ...get(),
          ingredientIds: [ingredientId],
          previousImageUrls: [prevUrl],
          isOnline: isNetworkOnline,
        }),
      );
    }
    get().showToast(`Đã khôi phục mặc định cho "${defaultItem.name}"!`);
  },

  setIngredientImage: async (ingredientId, blob, options) => {
    const { applyIngredientImageMutation } = await loadMealMedia();
    await applyIngredientImageMutation({
      ...get(),
      ingredientId,
      blob,
      getState: get,
      commit: (patch) => persistAndSet(set, get, patch),
      silent: options?.silent,
      isOnline: isNetworkOnline,
    });
    await syncSharedIngredientAfterImageMutation(
      set,
      get,
      ingredientId,
      options?.communitySync ?? 'publish',
    );
  },

  resetIngredientImage: async (ingredientId, options) => {
    const { applyIngredientResetImageMutation } = await loadMealMedia();
    await applyIngredientResetImageMutation({
      ...get(),
      ingredientId,
      getState: get,
      commit: (patch) => persistAndSet(set, get, patch),
      silent: options?.silent,
      isOnline: isNetworkOnline,
    });
    await syncSharedIngredientAfterImageMutation(
      set,
      get,
      ingredientId,
      options?.communitySync ?? 'publish',
    );
  },

  addExtraGroceryItem: (ingredientId, amount, batch = 1) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    const state = get();
    const ing = getEffectiveIngredientCatalog(state).find((i) => i.id === ingredientId);
    if (!ing) return;

    const existingIdx = state.extraGroceryItems.findIndex(
      (ex) => ex.ingredientId === ingredientId && ex.batch === batch,
    );
    const nextExtra =
      existingIdx !== -1
        ? state.extraGroceryItems.map((ex, idx) =>
            idx === existingIdx ? { ...ex, amount: ex.amount + amount, checked: false } : ex,
          )
        : [
            {
              id: `${INGREDIENT_CATALOG_CONSTANTS.EXTRA_ITEM_ID_PREFIX}${Date.now()}`,
              ingredientId,
              amount,
              batch,
              checked: false,
            },
            ...state.extraGroceryItems,
          ];
    persistAndSet(set, get, { extraGroceryItems: nextExtra });
    get().showToast(`Đã thêm "${ing.name}" vào Cần mua!`);
  },

  removeExtraGroceryItem: (extraId) => {
    const state = get();
    persistAndSet(set, get, {
      extraGroceryItems: state.extraGroceryItems.filter((ex) => ex.id !== extraId),
    });
  },

  removeExtraGroceryByIngredient: (ingredientId, batch) => {
    const state = get();
    persistAndSet(set, get, {
      extraGroceryItems: state.extraGroceryItems.filter(
        (ex) =>
          ex.ingredientId !== ingredientId || (batch !== undefined && ex.batch !== batch),
      ),
    });
    get().showToast('Đã gỡ khỏi danh sách mua thêm', 'info');
  },

  watchAdForPoints: () => {
    const state = get();
    const result = rewardAdWatch(state.wallet, new Date().toISOString());
    if (!result.ok) {
      get().showToast(
        result.errorCode === ERROR_CODES.MONTHLY_AD_CAP_REACHED
          ? 'Đã đạt trần 300đ xem quảng cáo trong tháng này! Bạn vẫn có thể mời bạn bè (+30đ).'
          : 'Không tìm thấy ví điểm.',
        'info',
      );
      return;
    }
    persistAndSet(set, get, { wallet: result.wallet });
    get().showToast(`+${result.pointsAdded} điểm tích lũy vào ví!`);
  },

  claimReferralBonus: () => {
    const state = get();
    const result = rewardReferral(state.wallet);
    if (!result.ok) return;
    persistAndSet(set, get, { wallet: result.wallet });
    get().showToast(`+${result.pointsAdded} điểm thưởng mời bạn bè!`);
  },

  unlockProWithPoints: () => {
    const state = get();
    const result = redeemProUnlock(state.wallet, new Date().toISOString());
    if (!result.ok) {
      get().showToast('Chưa đủ 300 điểm để gia hạn 30 ngày Tự động hóa!', 'error');
      return;
    }
    persistAndSet(set, get, { wallet: result.wallet, earlyBirdFreeMode: false });
    get().showToast('Mở khóa thành công 30 ngày Tự động hóa Pro!');
  },

  toggleEarlyBirdPreview: () => {
    const state = get();
    persistAndSet(set, get, { earlyBirdFreeMode: !state.earlyBirdFreeMode });
  },

  setGasUrl: (url) => {
    persistAndSet(set, get, { gasUrl: url.trim() });
    get().showToast(url.trim() ? 'Đã lưu URL Google Apps Script!' : 'Đã xóa URL kết nối', 'info');
  },

  setThemeMode: (mode) => {
    persistAndSet(set, get, { themeMode: mode });
  },

  setOsTheme: (os) => {
    persistAndSet(set, get, { osTheme: os });
  },

  restoreFromBackup: (nextState) => {
    persistAndSet(set, get, nextState);
    void flushPendingAppState();
    get().showToast('Đã khôi phục dữ liệu từ bản sao lưu!');
  },

  resetAllData: () => {
    const fresh = createDefaultAppState();
    const targetScope = get().authScope;
    persistAndSet(set, get, {
      ...fresh,
      welcomeTourReplayOpen: false,
      communityFoodCache: {},
      communityIngredientCache: {},
    } as Partial<AppStore>);
    void loadMealMedia().then((m) => m.clearAllLocalMealImages());
    void loadCommunitySyncRuntime().then((r) => {
      void r.clearCommunityFoodCacheRuntime(targetScope);
      void r.clearCommunityIngredientCacheRuntime(targetScope);
    });
    get().showToast('Đã khôi phục toàn bộ dữ liệu mặc định', 'info');
  },
}));

const noopUnsubscribe = () => {};
const noopSubscribe = () => noopUnsubscribe;

/**
 * Selector chỉ đăng ký cập nhật store khi tab/màn hình đang hoạt động (`isActive = true`).
 * Khi ẩn, giữ nguyên snapshot cuối cùng để tránh tính toán lại và re-render thừa.
 */
export function useActiveAppStore<T>(
  selector: (state: AppStore) => T,
  isActive = true,
): T {
  const cacheRef = useRef<{ initialized: boolean; value: T }>({
    initialized: false,
    value: undefined as T,
  });

  const subscribe = isActive ? useAppStore.subscribe : noopSubscribe;

  const getSnapshot = useCallback(() => {
    if (!isActive && cacheRef.current.initialized) {
      return cacheRef.current.value;
    }
    const nextValue = selector(useAppStore.getState());
    cacheRef.current = { initialized: true, value: nextValue };
    return nextValue;
  }, [isActive, selector]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
