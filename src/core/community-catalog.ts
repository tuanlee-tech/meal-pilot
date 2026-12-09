import {
  COMMUNITY_CATALOG_CONSTANTS,
  CUSTOM_FOOD_CONSTANTS,
  MEAL_IMAGE_CONSTANTS,
} from '../config/constants';
import type {
  CatalogIngredient,
  CommunityFoodReference,
  FoodIngredient,
  FoodItem,
} from '../types/domain';
import type { AuthScope, AuthUser } from './auth-scope';
import { normalizeVietnameseSearchText } from './food-catalog';
import { computeFoodNutritionTotals, projectFoodWithCatalog } from './ingredient-catalog';
import { isLocalMealMediaRef } from './meal-image';
import { roundMacroToTenth } from './unit-converter';

export type { CommunityFoodReference };

export interface PublicProfile {
  displayName: string;
  avatarUrl?: string;
}

export interface PublishedCommunityFoodMeta {
  communityId: string;
  ownerId: string;
  isShared: boolean;
  latestVersion: number;
}

export interface CommunityFoodPayload {
  name: string;
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
  prepNote: string;
  imageUrl?: string;
  videoUrl?: string;
  ingredients: FoodIngredient[];
}

export interface CommunityFoodItem {
  communityId: string;
  ownerId: string;
  status: 'active' | 'archived' | 'hidden' | 'removed';
  latestVersion: number;
  contributorName: string;
  contributorAvatarUrl?: string;
  updatedAt: string;
  payload: CommunityFoodPayload;
}

export type CommunityAdapterFailure = {
  ok: false;
  reason: 'unconfigured' | 'offline' | 'error';
  error: string;
};

export type CommunityProfileFetchResult =
  | { ok: true; profile: PublicProfile | null }
  | CommunityAdapterFailure;

export type CommunityProfileUpsertResult =
  | { ok: true; profile: PublicProfile }
  | CommunityAdapterFailure;

export type CommunityFoodPublishResult =
  | { ok: true; communityId: string; version: number; updatedAt: string }
  | CommunityAdapterFailure;

export type CommunityFoodArchiveResult =
  | { ok: true; communityId: string; updatedAt: string }
  | CommunityAdapterFailure;

export type CommunityFoodListResult =
  | { ok: true; items: CommunityFoodItem[] }
  | CommunityAdapterFailure;

export interface CachedCommunityFood {
  communityId: string;
  pinnedVersion: number;
  payload: CommunityFoodPayload;
  cachedAt: string;
}

export type CommunityFoodVersionFetchResult =
  | {
      ok: true;
      item: { communityId: string; version: number; payload: CommunityFoodPayload } | null;
    }
  | CommunityAdapterFailure;

export type CommunityFoodRemoteStatus = 'active' | 'archived' | 'hidden' | 'removed';

export type CommunityFoodLifecycleStatus =
  | 'latest'
  | 'update-available'
  | 'forked'
  | 'removed';

export interface CommunityFoodStatusSummary {
  communityId: string;
  status: CommunityFoodRemoteStatus;
  latestVersion: number;
  updatedAt: string;
}

export type CommunityFoodStatusesFetchResult =
  | { ok: true; statuses: Record<string, CommunityFoodStatusSummary> }
  | CommunityAdapterFailure;

export type CommunityImageUploadResult =
  | { ok: true; path: string; publicUrl: string }
  | CommunityAdapterFailure;

export interface NutritionMetricDiff {
  before: number;
  after: number;
  delta: number;
}

export interface CommunityFoodUpdateComparison {
  nameChanged: boolean;
  beforeName: string;
  afterName: string;
  calories: NutritionMetricDiff;
  protein: NutritionMetricDiff;
  carbs: NutritionMetricDiff;
  fat: NutritionMetricDiff;
  ingredientCountBefore: number;
  ingredientCountAfter: number;
}

export interface CommunityCatalogAdapter {
  isConfigured: () => boolean;
  getPublicProfile: (userId: string) => Promise<CommunityProfileFetchResult>;
  upsertPublicProfile: (userId: string, profile: PublicProfile) => Promise<CommunityProfileUpsertResult>;
  publishCommunityFood: (params: {
    communityId: string;
    ownerId: string;
    payload: CommunityFoodPayload;
  }) => Promise<CommunityFoodPublishResult>;
  archiveCommunityFood: (params: {
    communityId: string;
    ownerId: string;
  }) => Promise<CommunityFoodArchiveResult>;
  listCommunityFoods: (options?: { limit?: number }) => Promise<CommunityFoodListResult>;
  getCommunityFoodVersion: (params: {
    communityId: string;
    version: number;
  }) => Promise<CommunityFoodVersionFetchResult>;
  getCommunityFoodStatuses: (
    communityIds: readonly string[],
  ) => Promise<CommunityFoodStatusesFetchResult>;
  uploadCommunityFoodImage: (params: {
    ownerId: string;
    communityId: string;
    blob: Blob;
    version?: number;
  }) => Promise<CommunityImageUploadResult>;
}

export type CommunityQueueFoodOp =
  | {
      kind: 'publish';
      foodId: string;
      communityId: string;
      payload: CommunityFoodPayload;
      sourceImageRef?: string;
      queuedAt: string;
    }
  | {
      kind: 'archive';
      foodId: string;
      communityId: string;
      queuedAt: string;
    };

export interface PendingCommunitySyncQueue {
  profilePending: boolean;
  foodOps: CommunityQueueFoodOp[];
}

export interface CommunityQueueStorageLike {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
}

export function validateCommunityDisplayName(
  rawName: string,
): { ok: true; displayName: string } | { ok: false; error: string } {
  const displayName = rawName.trim().replace(/\s+/g, ' ');
  if (!displayName) {
    return { ok: false, error: 'Vui lòng nhập Tên hiển thị cộng đồng' };
  }
  if (displayName.includes('@')) {
    return { ok: false, error: 'Vui lòng đặt tên hiển thị thay vì địa chỉ email' };
  }
  if (displayName.length > COMMUNITY_CATALOG_CONSTANTS.MAX_DISPLAY_NAME_LENGTH) {
    return {
      ok: false,
      error: `Tên hiển thị cộng đồng tối đa ${COMMUNITY_CATALOG_CONSTANTS.MAX_DISPLAY_NAME_LENGTH} ký tự`,
    };
  }
  return { ok: true, displayName };
}

export function resolveEffectivePublicProfile(
  persistedProfile: PublicProfile | null | undefined,
  authUser: AuthUser | null | undefined,
): PublicProfile | null {
  if (persistedProfile) {
    const validated = validateCommunityDisplayName(persistedProfile.displayName);
    if (validated.ok) {
      const avatarUrl = persistedProfile.avatarUrl?.trim() || authUser?.avatarUrl?.trim() || undefined;
      return {
        displayName: validated.displayName,
        ...(avatarUrl ? { avatarUrl } : {}),
      };
    }
  }

  if (!authUser?.displayName) {
    return null;
  }

  const normalizedEmail = authUser.email.trim().toLowerCase();
  const validated = validateCommunityDisplayName(authUser.displayName);
  if (!validated.ok || validated.displayName.toLowerCase() === normalizedEmail) {
    return null;
  }

  const avatarUrl = authUser.avatarUrl?.trim() || undefined;
  return {
    displayName: validated.displayName,
    ...(avatarUrl ? { avatarUrl } : {}),
  };
}

export function getContributorInitial(displayName: string): string {
  const trimmed = displayName.trim();
  if (!trimmed) {
    return 'N';
  }
  return trimmed.charAt(0).toUpperCase();
}

function sanitizeCommunityImageUrl(imageUrl: string | undefined): string | undefined {
  const trimmed = typeof imageUrl === 'string' ? imageUrl.trim() : '';
  if (!trimmed || trimmed.startsWith('blob:') || isLocalMealMediaRef(trimmed)) {
    return undefined;
  }
  return trimmed;
}

function isSafeStorageSegment(segment: string): boolean {
  if (!segment) return false;
  if (segment === '.' || segment === '..') return false;
  if (segment.includes('/') || segment.includes('\\') || segment.includes('..')) return false;
  return true;
}

export function buildCommunityFoodImageStoragePath(
  ownerId: string,
  communityId: string,
  version?: number,
): string {
  const cleanOwnerId = ownerId.trim();
  const cleanCommunityId = communityId.trim();
  if (!isSafeStorageSegment(cleanOwnerId) || !isSafeStorageSegment(cleanCommunityId)) {
    throw new Error('Định danh ownerId hoặc communityId không hợp lệ cho đường dẫn Storage.');
  }
  const versionSuffix =
    typeof version === 'number' && Number.isFinite(version) && version >= 1
      ? `-v${Math.floor(version)}`
      : '';
  return `${cleanOwnerId}/${cleanCommunityId}${versionSuffix}${MEAL_IMAGE_CONSTANTS.FORMAT_EXTENSION}`;
}

export function attachPublicImageToCommunityPayload(
  payload: CommunityFoodPayload,
  publicImageUrl: string | undefined,
): CommunityFoodPayload {
  const cleanUrl = sanitizeCommunityImageUrl(publicImageUrl);
  if (!cleanUrl) {
    if (!payload.imageUrl) {
      return payload;
    }
    const { imageUrl: _removed, ...rest } = payload;
    return rest;
  }
  return {
    ...payload,
    imageUrl: cleanUrl,
  };
}

export function buildCommunityFoodPayload(
  food: FoodItem,
  ingredientCatalog?: readonly CatalogIngredient[],
): { ok: true; payload: CommunityFoodPayload } | { ok: false; error: string } {
  const trimmedName = food.name.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Vui lòng nhập tên món ăn' };
  }
  if (trimmedName.length > CUSTOM_FOOD_CONSTANTS.MAX_NAME_LENGTH) {
    return {
      ok: false,
      error: `Tên món ăn tối đa ${CUSTOM_FOOD_CONSTANTS.MAX_NAME_LENGTH} ký tự`,
    };
  }
  if (!food.ingredients || food.ingredients.length === 0) {
    return { ok: false, error: 'Món chia sẻ cho cộng đồng cần có ít nhất 1 nguyên liệu' };
  }

  const projected =
    ingredientCatalog && ingredientCatalog.length > 0
      ? projectFoodWithCatalog(food, ingredientCatalog, { forceRecompute: true })
      : food;

  const clonedIngredients: FoodIngredient[] = [];
  for (const ing of projected.ingredients) {
    const ingName = ing.name.trim();
    if (!ingName || !Number.isFinite(ing.baseAmount) || ing.baseAmount <= 0) {
      return { ok: false, error: 'Nguyên liệu trong món chia sẻ phải có tên và định lượng hợp lệ' };
    }
    const cleanImg = sanitizeCommunityImageUrl(ing.imageUrl);
    const cloned: FoodIngredient = {
      ingredientId: ing.ingredientId,
      name: ingName,
      baseAmount: ing.baseAmount,
      unit: ing.unit,
      unitCategory: ing.unitCategory,
      groceryCategory: ing.groceryCategory,
      pricePerUnitVnd: ing.pricePerUnitVnd,
      ...(ing.portionNote ? { portionNote: ing.portionNote } : {}),
      ...(ing.calories !== undefined ? { calories: ing.calories } : {}),
      ...(ing.proteinGrams !== undefined ? { proteinGrams: ing.proteinGrams } : {}),
      ...(ing.carbsGrams !== undefined ? { carbsGrams: ing.carbsGrams } : {}),
      ...(ing.fatGrams !== undefined ? { fatGrams: ing.fatGrams } : {}),
      ...(typeof ing.scalable === 'boolean' ? { scalable: ing.scalable } : {}),
      ...(cleanImg ? { imageUrl: cleanImg } : {}),
    };
    clonedIngredients.push(cloned);
  }

  const totals = computeFoodNutritionTotals(clonedIngredients);
  const resolvedCalories =
    totals.baseCalories > 0 ? totals.baseCalories : Math.round(projected.baseCalories);
  if (!Number.isFinite(resolvedCalories) || resolvedCalories <= 0) {
    return {
      ok: false,
      error: 'Món chia sẻ cho cộng đồng cần có tổng năng lượng lớn hơn 0 kcal',
    };
  }

  const cleanFoodImage = sanitizeCommunityImageUrl(projected.imageUrl);
  const cleanVideoUrl = projected.videoUrl?.trim() || undefined;

  return {
    ok: true,
    payload: {
      name: trimmedName,
      baseCalories: resolvedCalories,
      baseProtein: totals.baseCalories > 0 ? totals.baseProtein : projected.baseProtein,
      baseCarbs: totals.baseCalories > 0 ? totals.baseCarbs : projected.baseCarbs,
      baseFat: totals.baseCalories > 0 ? totals.baseFat : projected.baseFat,
      prepNote: projected.prepNote.trim(),
      ...(cleanFoodImage ? { imageUrl: cleanFoodImage } : {}),
      ...(cleanVideoUrl ? { videoUrl: cleanVideoUrl } : {}),
      ingredients: clonedIngredients,
    },
  };
}

export function generateCommunityId(): string {
  const cryptoObj = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function resolveCommunityQueueStorageKey(scope: AuthScope): string {
  return `${COMMUNITY_CATALOG_CONSTANTS.QUEUE_KEY_PREFIX}${scope}`;
}

export async function readPendingCommunityQueue(
  adapter: CommunityQueueStorageLike,
  scope: AuthScope,
): Promise<PendingCommunitySyncQueue> {
  try {
    const raw = await adapter.getItem(resolveCommunityQueueStorageKey(scope));
    if (!raw) {
      return { profilePending: false, foodOps: [] };
    }
    const parsed = JSON.parse(raw) as Partial<PendingCommunitySyncQueue>;
    const foodOps = Array.isArray(parsed.foodOps)
      ? parsed.foodOps
          .filter(
            (op): op is CommunityQueueFoodOp =>
              Boolean(op) &&
              typeof op === 'object' &&
              (op.kind === 'publish' || op.kind === 'archive') &&
              typeof op.foodId === 'string' &&
              typeof op.communityId === 'string',
          )
          .map((op) => {
            if (op.kind !== 'publish') return op;
            const cleanSource =
              typeof op.sourceImageRef === 'string' && op.sourceImageRef.trim().length > 0
                ? op.sourceImageRef.trim()
                : undefined;
            return {
              kind: 'publish' as const,
              foodId: op.foodId,
              communityId: op.communityId,
              payload: op.payload,
              ...(cleanSource ? { sourceImageRef: cleanSource } : {}),
              queuedAt: op.queuedAt,
            };
          })
      : [];
    return {
      profilePending: Boolean(parsed.profilePending),
      foodOps,
    };
  } catch {
    return { profilePending: false, foodOps: [] };
  }
}

export async function writePendingCommunityQueue(
  adapter: CommunityQueueStorageLike,
  scope: AuthScope,
  queue: PendingCommunitySyncQueue,
): Promise<void> {
  try {
    await adapter.setItem(resolveCommunityQueueStorageKey(scope), JSON.stringify(queue));
  } catch {
    // Bỏ qua lỗi ghi hàng đợi cục bộ để không gián đoạn luồng chính
  }
}

export function enqueueCommunityProfileSync(
  queue: PendingCommunitySyncQueue,
): PendingCommunitySyncQueue {
  return {
    ...queue,
    profilePending: true,
  };
}

export function markCommunityProfileSynced(
  queue: PendingCommunitySyncQueue,
): PendingCommunitySyncQueue {
  return {
    ...queue,
    profilePending: false,
  };
}

export function enqueueCommunityFoodPublish(
  queue: PendingCommunitySyncQueue,
  op: {
    foodId: string;
    communityId: string;
    payload: CommunityFoodPayload;
    sourceImageRef?: string;
    queuedAt?: string;
  },
): PendingCommunitySyncQueue {
  const cleanSourceRef = op.sourceImageRef?.trim() || undefined;
  const nextOp: CommunityQueueFoodOp = {
    kind: 'publish',
    foodId: op.foodId,
    communityId: op.communityId,
    payload: op.payload,
    ...(cleanSourceRef ? { sourceImageRef: cleanSourceRef } : {}),
    queuedAt: op.queuedAt ?? new Date().toISOString(),
  };
  return {
    ...queue,
    foodOps: [...queue.foodOps.filter((item) => item.communityId !== op.communityId), nextOp],
  };
}

export function enqueueCommunityFoodArchive(
  queue: PendingCommunitySyncQueue,
  op: {
    foodId: string;
    communityId: string;
    queuedAt?: string;
  },
): PendingCommunitySyncQueue {
  const nextOp: CommunityQueueFoodOp = {
    kind: 'archive',
    foodId: op.foodId,
    communityId: op.communityId,
    queuedAt: op.queuedAt ?? new Date().toISOString(),
  };
  return {
    ...queue,
    foodOps: [...queue.foodOps.filter((item) => item.communityId !== op.communityId), nextOp],
  };
}

export function dequeueCommunityFoodOp(
  queue: PendingCommunitySyncQueue,
  communityId: string,
): PendingCommunitySyncQueue {
  return {
    ...queue,
    foodOps: queue.foodOps.filter((item) => item.communityId !== communityId),
  };
}

export function buildCommunityFoodLocalId(communityId: string): string {
  return `${COMMUNITY_CATALOG_CONSTANTS.FOOD_ID_PREFIX}${communityId}`;
}

export function isCommunityFoodLocalId(foodId: string): boolean {
  return foodId.startsWith(COMMUNITY_CATALOG_CONSTANTS.FOOD_ID_PREFIX);
}

function cloneCommunityFoodPayload(payload: CommunityFoodPayload): CommunityFoodPayload {
  return {
    name: payload.name,
    baseCalories: payload.baseCalories,
    baseProtein: payload.baseProtein,
    baseCarbs: payload.baseCarbs,
    baseFat: payload.baseFat,
    prepNote: payload.prepNote,
    ...(payload.imageUrl ? { imageUrl: payload.imageUrl } : {}),
    ...(payload.videoUrl ? { videoUrl: payload.videoUrl } : {}),
    ingredients: payload.ingredients.map((ing) => ({ ...ing })),
  };
}

export function createCommunityFoodReference(
  item: CommunityFoodItem,
  addedAt: string = new Date().toISOString(),
): CommunityFoodReference {
  const avatarUrl = item.contributorAvatarUrl?.trim() || undefined;
  return {
    communityId: item.communityId,
    pinnedVersion: item.latestVersion,
    contributorName: item.contributorName,
    ...(avatarUrl ? { contributorAvatarUrl: avatarUrl } : {}),
    addedAt,
  };
}

export function createCachedCommunityFood(
  item: CommunityFoodItem,
  cachedAt: string = new Date().toISOString(),
): CachedCommunityFood {
  return {
    communityId: item.communityId,
    pinnedVersion: item.latestVersion,
    payload: cloneCommunityFoodPayload(item.payload),
    cachedAt,
  };
}

export function materializeCommunityFoodItem(
  ref: CommunityFoodReference,
  cached: CachedCommunityFood,
): FoodItem {
  const payload = cached.payload;
  return {
    id: buildCommunityFoodLocalId(ref.communityId),
    name: payload.name,
    mealTypes: [],
    cookingStyles: [],
    isDryForLunch: false,
    baseCalories: payload.baseCalories,
    baseProtein: payload.baseProtein,
    baseCarbs: payload.baseCarbs,
    baseFat: payload.baseFat,
    prepNote: payload.prepNote,
    ...(payload.imageUrl ? { imageUrl: payload.imageUrl } : {}),
    ...(payload.videoUrl ? { videoUrl: payload.videoUrl } : {}),
    ingredients: payload.ingredients.map((ing) => ({ ...ing })),
  };
}

export function resolveAddedCommunityFoodItems(
  refs: readonly CommunityFoodReference[],
  cache: Readonly<Record<string, CachedCommunityFood>>,
): FoodItem[] {
  const items: FoodItem[] = [];
  for (const ref of refs) {
    if (ref.forked) continue;
    const cached = cache[ref.communityId];
    if (!cached || cached.pinnedVersion !== ref.pinnedVersion) {
      continue;
    }
    items.push(materializeCommunityFoodItem(ref, cached));
  }
  return items;
}

export function findMissingCommunityFoodRefs(
  refs: readonly CommunityFoodReference[],
  cache: Readonly<Record<string, CachedCommunityFood>>,
): CommunityFoodReference[] {
  return refs.filter((ref) => {
    if (ref.forked) return false;
    const cached = cache[ref.communityId];
    return !cached || cached.pinnedVersion !== ref.pinnedVersion;
  });
}

export function getCheckableCommunityFoodRefs(
  refs: readonly CommunityFoodReference[],
): CommunityFoodReference[] {
  return refs.filter((ref) => !ref.forked && !ref.removed);
}

export function resolveCommunityFoodLifecycleStatus(
  ref: CommunityFoodReference,
  remoteStatus?: CommunityFoodStatusSummary | null,
): CommunityFoodLifecycleStatus {
  if (ref.forked) {
    return 'forked';
  }
  if (ref.removed) {
    return 'removed';
  }
  if (remoteStatus === null) {
    return 'removed';
  }
  if (remoteStatus && (remoteStatus.status === 'archived' || remoteStatus.status === 'removed')) {
    return 'removed';
  }
  if (
    remoteStatus &&
    remoteStatus.status === 'active' &&
    remoteStatus.latestVersion > ref.pinnedVersion
  ) {
    return 'update-available';
  }
  return 'latest';
}

export function markCommunityFoodRefsRemoved(
  refs: readonly CommunityFoodReference[],
  checkedIds: readonly string[],
  remoteStatuses: Readonly<Record<string, CommunityFoodStatusSummary | null>>,
): { refs: CommunityFoodReference[]; changed: boolean } {
  const checkedSet = new Set(checkedIds);
  let changed = false;
  const nextRefs = refs.map((ref) => {
    if (!checkedSet.has(ref.communityId) || ref.forked || ref.removed) {
      return ref;
    }
    const remote = remoteStatuses[ref.communityId];
    if (remote === null || (remote && (remote.status === 'archived' || remote.status === 'removed'))) {
      changed = true;
      return { ...ref, removed: true };
    }
    return ref;
  });
  return { refs: nextRefs, changed };
}

export function computeCommunityFoodNutritionDiff(
  before: Pick<
    CommunityFoodPayload,
    'name' | 'baseCalories' | 'baseProtein' | 'baseCarbs' | 'baseFat' | 'ingredients'
  >,
  after: Pick<
    CommunityFoodPayload,
    'name' | 'baseCalories' | 'baseProtein' | 'baseCarbs' | 'baseFat' | 'ingredients'
  >,
): CommunityFoodUpdateComparison {
  const calBefore = Math.round(before.baseCalories);
  const calAfter = Math.round(after.baseCalories);
  const pBefore = roundMacroToTenth(before.baseProtein);
  const pAfter = roundMacroToTenth(after.baseProtein);
  const cBefore = roundMacroToTenth(before.baseCarbs);
  const cAfter = roundMacroToTenth(after.baseCarbs);
  const fBefore = roundMacroToTenth(before.baseFat);
  const fAfter = roundMacroToTenth(after.baseFat);

  return {
    nameChanged: before.name.trim() !== after.name.trim(),
    beforeName: before.name,
    afterName: after.name,
    calories: {
      before: calBefore,
      after: calAfter,
      delta: calAfter - calBefore,
    },
    protein: {
      before: pBefore,
      after: pAfter,
      delta: roundMacroToTenth(pAfter - pBefore),
    },
    carbs: {
      before: cBefore,
      after: cAfter,
      delta: roundMacroToTenth(cAfter - cBefore),
    },
    fat: {
      before: fBefore,
      after: fAfter,
      delta: roundMacroToTenth(fAfter - fBefore),
    },
    ingredientCountBefore: before.ingredients.length,
    ingredientCountAfter: after.ingredients.length,
  };
}

export function buildForkedCommunityFood(
  ref: CommunityFoodReference,
  customFood: FoodItem,
): { forkedFood: FoodItem; forkedRef: CommunityFoodReference } {
  const forkedFood: FoodItem = {
    ...customFood,
    forkedFrom: {
      communityId: ref.communityId,
      contributorName: ref.contributorName,
      ...(ref.contributorAvatarUrl ? { contributorAvatarUrl: ref.contributorAvatarUrl } : {}),
    },
  };
  const { removed: _removed, ...restRef } = ref;
  const forkedRef: CommunityFoodReference = {
    ...restRef,
    forked: true,
    forkedFoodId: customFood.id,
  };
  return { forkedFood, forkedRef };
}

export function buildUpdatedCommunityFoodCacheEntry(
  communityId: string,
  nextVersion: number,
  nextPayload: CommunityFoodPayload,
  cachedAt: string = new Date().toISOString(),
): CachedCommunityFood {
  return {
    communityId,
    pinnedVersion: nextVersion,
    payload: cloneCommunityFoodPayload(nextPayload),
    cachedAt,
  };
}

export function hasAddedCommunityFood(
  refs: readonly CommunityFoodReference[],
  communityId: string,
): boolean {
  return refs.some((ref) => ref.communityId === communityId);
}

export function filterAndSortCommunityFoods(
  items: readonly CommunityFoodItem[],
  query: string,
): CommunityFoodItem[] {
  const normalizedQuery = normalizeVietnameseSearchText(query);
  const filtered = normalizedQuery
    ? items.filter((item) =>
        normalizeVietnameseSearchText(item.payload.name).includes(normalizedQuery),
      )
    : [...items];
  return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function resolveCommunityFoodCacheStorageKey(scope: AuthScope): string {
  return `${COMMUNITY_CATALOG_CONSTANTS.LOCAL_CACHE_KEY_PREFIX}${scope}`;
}

export async function readCommunityFoodCache(
  adapter: CommunityQueueStorageLike,
  scope: AuthScope,
): Promise<Record<string, CachedCommunityFood>> {
  try {
    const raw = await adapter.getItem(resolveCommunityFoodCacheStorageKey(scope));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, CachedCommunityFood> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object') continue;
      const candidate = val as Partial<CachedCommunityFood>;
      if (
        typeof candidate.communityId === 'string' &&
        typeof candidate.pinnedVersion === 'number' &&
        candidate.payload &&
        typeof candidate.payload === 'object' &&
        typeof candidate.payload.name === 'string' &&
        Array.isArray(candidate.payload.ingredients)
      ) {
        result[key] = {
          communityId: candidate.communityId,
          pinnedVersion: candidate.pinnedVersion,
          payload: cloneCommunityFoodPayload(candidate.payload),
          cachedAt: typeof candidate.cachedAt === 'string' ? candidate.cachedAt : '',
        };
      }
    }
    return result;
  } catch {
    return {};
  }
}

export async function writeCommunityFoodCache(
  adapter: CommunityQueueStorageLike,
  scope: AuthScope,
  cache: Readonly<Record<string, CachedCommunityFood>>,
): Promise<void> {
  try {
    await adapter.setItem(resolveCommunityFoodCacheStorageKey(scope), JSON.stringify(cache));
  } catch {
    // Bỏ qua lỗi ghi cache cục bộ để không gián đoạn luồng chính
  }
}
