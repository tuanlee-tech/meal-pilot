import {
  COMMUNITY_CATALOG_CONSTANTS,
  CUSTOM_FOOD_CONSTANTS,
  MEAL_IMAGE_CONSTANTS,
} from '../config/constants';
import type {
  CatalogIngredient,
  CommunityFoodReference,
  CommunityIngredientReference,
  FoodIngredient,
  FoodItem,
  GroceryCategory,
  IngredientReferenceAmount,
  IngredientUnit,
  IngredientUnitCategory,
} from '../types/domain';
import type { AuthScope, AuthUser } from './auth-scope';
import { normalizeVietnameseSearchText } from './food-catalog';
import { computeFoodNutritionTotals, projectFoodWithCatalog } from './ingredient-catalog';
import { isLocalMealMediaRef } from './meal-image';
import { roundMacroToTenth } from './unit-converter';

export type { CommunityFoodReference, CommunityIngredientReference };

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

export type CommunityReportTargetType = 'food' | 'ingredient';

export type CommunityReportResult =
  | { ok: true; alreadyReported?: boolean }
  | CommunityAdapterFailure;

export type CommunityReportedIdsFetchResult =
  | { ok: true; targetIds: string[] }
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
  publishCommunityIngredient: (params: {
    communityId: string;
    ownerId: string;
    payload: CommunityIngredientPayload;
  }) => Promise<CommunityFoodPublishResult>;
  archiveCommunityIngredient: (params: {
    communityId: string;
    ownerId: string;
  }) => Promise<CommunityFoodArchiveResult>;
  listCommunityIngredients: (options?: { limit?: number }) => Promise<CommunityIngredientListResult>;
  getCommunityIngredientVersion: (params: {
    communityId: string;
    version: number;
  }) => Promise<CommunityIngredientVersionFetchResult>;
  getCommunityIngredientStatuses: (
    communityIds: readonly string[],
  ) => Promise<CommunityFoodStatusesFetchResult>;
  uploadCommunityIngredientImage: (params: {
    ownerId: string;
    communityId: string;
    blob: Blob;
    version?: number;
  }) => Promise<CommunityImageUploadResult>;
  reportCommunityItem: (params: {
    targetType: CommunityReportTargetType;
    targetId: string;
    reporterId: string;
    reason?: string;
  }) => Promise<CommunityReportResult>;
  listMyCommunityReports: (params: {
    reporterId: string;
    targetType: CommunityReportTargetType;
  }) => Promise<CommunityReportedIdsFetchResult>;
}

export type PublishedCommunityIngredientMeta = PublishedCommunityFoodMeta;

export interface CommunityIngredientPayload {
  name: string;
  unit: IngredientUnit;
  referenceAmount: IngredientReferenceAmount;
  caloriesPerRef: number;
  proteinPerRef: number;
  carbsPerRef: number;
  fatPerRef: number;
  unitCategory: IngredientUnitCategory;
  groceryCategory: GroceryCategory;
  pricePerUnitVnd: number;
  scalable: boolean;
  imageUrl?: string;
}

export interface CommunityIngredientItem {
  communityId: string;
  ownerId: string;
  status: CommunityFoodRemoteStatus;
  latestVersion: number;
  contributorName: string;
  contributorAvatarUrl?: string;
  updatedAt: string;
  payload: CommunityIngredientPayload;
}

export type CommunityIngredientListResult =
  | { ok: true; items: CommunityIngredientItem[] }
  | CommunityAdapterFailure;

export interface CachedCommunityIngredient {
  communityId: string;
  pinnedVersion: number;
  payload: CommunityIngredientPayload;
  cachedAt: string;
}

export type CommunityIngredientVersionFetchResult =
  | {
      ok: true;
      item: { communityId: string; version: number; payload: CommunityIngredientPayload } | null;
    }
  | CommunityAdapterFailure;

export interface CommunityIngredientUpdateComparison {
  nameChanged: boolean;
  beforeName: string;
  afterName: string;
  calories: NutritionMetricDiff;
  protein: NutritionMetricDiff;
  carbs: NutritionMetricDiff;
  fat: NutritionMetricDiff;
}

export type CommunityQueueIngredientOp =
  | {
      kind: 'publish';
      ingredientId: string;
      communityId: string;
      payload: CommunityIngredientPayload;
      sourceImageRef?: string;
      queuedAt: string;
    }
  | {
      kind: 'archive';
      ingredientId: string;
      communityId: string;
      queuedAt: string;
    };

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
  ingredientOps: CommunityQueueIngredientOp[];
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
      return { profilePending: false, foodOps: [], ingredientOps: [] };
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
    const ingredientOps = Array.isArray(parsed.ingredientOps)
      ? parsed.ingredientOps
          .filter(
            (op): op is CommunityQueueIngredientOp =>
              Boolean(op) &&
              typeof op === 'object' &&
              (op.kind === 'publish' || op.kind === 'archive') &&
              typeof op.ingredientId === 'string' &&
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
              ingredientId: op.ingredientId,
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
      ingredientOps,
    };
  } catch {
    return { profilePending: false, foodOps: [], ingredientOps: [] };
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

// ============================================================================
// Nguyên liệu cộng đồng (Ticket 05) — đối xứng với Món cộng đồng
// ============================================================================

export function buildCommunityIngredientImageStoragePath(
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
  return `${cleanOwnerId}/ing-${cleanCommunityId}${versionSuffix}${MEAL_IMAGE_CONSTANTS.FORMAT_EXTENSION}`;
}

export function attachPublicImageToCommunityIngredientPayload(
  payload: CommunityIngredientPayload,
  publicImageUrl: string | undefined,
): CommunityIngredientPayload {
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

export function buildCommunityIngredientPayload(
  ingredient: CatalogIngredient,
): { ok: true; payload: CommunityIngredientPayload } | { ok: false; error: string } {
  const trimmedName = ingredient.name.trim();
  if (!trimmedName) {
    return { ok: false, error: 'Vui lòng nhập tên nguyên liệu' };
  }
  if (trimmedName.length > CUSTOM_FOOD_CONSTANTS.MAX_INGREDIENT_NAME_LENGTH) {
    return {
      ok: false,
      error: `Tên nguyên liệu tối đa ${CUSTOM_FOOD_CONSTANTS.MAX_INGREDIENT_NAME_LENGTH} ký tự`,
    };
  }
  if (!Number.isFinite(ingredient.caloriesPerRef) || ingredient.caloriesPerRef < 0) {
    return { ok: false, error: 'Năng lượng nguyên liệu phải là số không âm' };
  }
  if (
    (ingredient.unit === 'g' || ingredient.unit === 'ml') &&
    ingredient.caloriesPerRef > COMMUNITY_CATALOG_CONSTANTS.MAX_INGREDIENT_KCAL_PER_100G
  ) {
    return {
      ok: false,
      error:
        ingredient.unit === 'ml'
          ? `Nguyên liệu chia sẻ cho cộng đồng không được vượt quá ${COMMUNITY_CATALOG_CONSTANTS.MAX_INGREDIENT_KCAL_PER_100G} kcal/100ml`
          : `Nguyên liệu chia sẻ cho cộng đồng không được vượt quá ${COMMUNITY_CATALOG_CONSTANTS.MAX_INGREDIENT_KCAL_PER_100G} kcal/100g`,
    };
  }
  if (
    [ingredient.proteinPerRef, ingredient.carbsPerRef, ingredient.fatPerRef].some(
      (v) => !Number.isFinite(v) || v < CUSTOM_FOOD_CONSTANTS.MIN_MACRO_GRAMS,
    )
  ) {
    return { ok: false, error: 'Đạm, tinh bột và chất béo phải là số không âm' };
  }
  if (!Number.isFinite(ingredient.pricePerUnitVnd) || ingredient.pricePerUnitVnd < 0) {
    return { ok: false, error: 'Đơn giá phải lớn hơn hoặc bằng 0 VNĐ' };
  }

  const cleanImage = sanitizeCommunityImageUrl(ingredient.imageUrl);
  return {
    ok: true,
    payload: {
      name: trimmedName,
      unit: ingredient.unit,
      referenceAmount: ingredient.referenceAmount,
      caloriesPerRef: Math.round(ingredient.caloriesPerRef),
      proteinPerRef: roundMacroToTenth(ingredient.proteinPerRef),
      carbsPerRef: roundMacroToTenth(ingredient.carbsPerRef),
      fatPerRef: roundMacroToTenth(ingredient.fatPerRef),
      unitCategory: ingredient.unitCategory,
      groceryCategory: ingredient.groceryCategory,
      pricePerUnitVnd: Math.max(0, Math.round(ingredient.pricePerUnitVnd)),
      scalable: Boolean(ingredient.scalable),
      ...(cleanImage ? { imageUrl: cleanImage } : {}),
    },
  };
}

export function enqueueCommunityIngredientPublish(
  queue: PendingCommunitySyncQueue,
  op: {
    ingredientId: string;
    communityId: string;
    payload: CommunityIngredientPayload;
    sourceImageRef?: string;
    queuedAt?: string;
  },
): PendingCommunitySyncQueue {
  const cleanSourceRef = op.sourceImageRef?.trim() || undefined;
  const nextOp: CommunityQueueIngredientOp = {
    kind: 'publish',
    ingredientId: op.ingredientId,
    communityId: op.communityId,
    payload: op.payload,
    ...(cleanSourceRef ? { sourceImageRef: cleanSourceRef } : {}),
    queuedAt: op.queuedAt ?? new Date().toISOString(),
  };
  return {
    ...queue,
    ingredientOps: [
      ...queue.ingredientOps.filter((item) => item.communityId !== op.communityId),
      nextOp,
    ],
  };
}

export function enqueueCommunityIngredientArchive(
  queue: PendingCommunitySyncQueue,
  op: {
    ingredientId: string;
    communityId: string;
    queuedAt?: string;
  },
): PendingCommunitySyncQueue {
  const nextOp: CommunityQueueIngredientOp = {
    kind: 'archive',
    ingredientId: op.ingredientId,
    communityId: op.communityId,
    queuedAt: op.queuedAt ?? new Date().toISOString(),
  };
  return {
    ...queue,
    ingredientOps: [
      ...queue.ingredientOps.filter((item) => item.communityId !== op.communityId),
      nextOp,
    ],
  };
}

export function dequeueCommunityIngredientOp(
  queue: PendingCommunitySyncQueue,
  communityId: string,
): PendingCommunitySyncQueue {
  return {
    ...queue,
    ingredientOps: queue.ingredientOps.filter((item) => item.communityId !== communityId),
  };
}

export function buildCommunityIngredientLocalId(communityId: string): string {
  return `${COMMUNITY_CATALOG_CONSTANTS.INGREDIENT_ID_PREFIX}${communityId}`;
}

export function isCommunityIngredientLocalId(ingredientId: string): boolean {
  return ingredientId.startsWith(COMMUNITY_CATALOG_CONSTANTS.INGREDIENT_ID_PREFIX);
}

function cloneCommunityIngredientPayload(
  payload: CommunityIngredientPayload,
): CommunityIngredientPayload {
  return {
    name: payload.name,
    unit: payload.unit,
    referenceAmount: payload.referenceAmount,
    caloriesPerRef: payload.caloriesPerRef,
    proteinPerRef: payload.proteinPerRef,
    carbsPerRef: payload.carbsPerRef,
    fatPerRef: payload.fatPerRef,
    unitCategory: payload.unitCategory,
    groceryCategory: payload.groceryCategory,
    pricePerUnitVnd: payload.pricePerUnitVnd,
    scalable: payload.scalable,
    ...(payload.imageUrl ? { imageUrl: payload.imageUrl } : {}),
  };
}

export function createCommunityIngredientReference(
  item: CommunityIngredientItem,
  addedAt: string = new Date().toISOString(),
): CommunityIngredientReference {
  const avatarUrl = item.contributorAvatarUrl?.trim() || undefined;
  return {
    communityId: item.communityId,
    pinnedVersion: item.latestVersion,
    contributorName: item.contributorName,
    ...(avatarUrl ? { contributorAvatarUrl: avatarUrl } : {}),
    addedAt,
  };
}

export function createCachedCommunityIngredient(
  item: CommunityIngredientItem,
  cachedAt: string = new Date().toISOString(),
): CachedCommunityIngredient {
  return {
    communityId: item.communityId,
    pinnedVersion: item.latestVersion,
    payload: cloneCommunityIngredientPayload(item.payload),
    cachedAt,
  };
}

export function materializeCommunityIngredientItem(
  ref: CommunityIngredientReference,
  cached: CachedCommunityIngredient,
): CatalogIngredient {
  const p = cached.payload;
  return {
    id: buildCommunityIngredientLocalId(ref.communityId),
    name: p.name,
    unit: p.unit,
    referenceAmount: p.referenceAmount,
    caloriesPerRef: p.caloriesPerRef,
    proteinPerRef: p.proteinPerRef,
    carbsPerRef: p.carbsPerRef,
    fatPerRef: p.fatPerRef,
    unitCategory: p.unitCategory,
    groceryCategory: p.groceryCategory,
    pricePerUnitVnd: p.pricePerUnitVnd,
    scalable: p.scalable,
    ...(p.imageUrl ? { imageUrl: p.imageUrl } : {}),
    origin: 'community',
  };
}

export function resolveAddedCommunityIngredientItems(
  refs: readonly CommunityIngredientReference[],
  cache: Readonly<Record<string, CachedCommunityIngredient>>,
): CatalogIngredient[] {
  const items: CatalogIngredient[] = [];
  for (const ref of refs) {
    if (ref.forked) continue;
    const cached = cache[ref.communityId];
    if (!cached || cached.pinnedVersion !== ref.pinnedVersion) {
      continue;
    }
    items.push(materializeCommunityIngredientItem(ref, cached));
  }
  return items;
}

export function buildEffectiveIngredientCatalog(
  ingredientCatalog: readonly CatalogIngredient[],
  refs: readonly CommunityIngredientReference[],
  cache: Readonly<Record<string, CachedCommunityIngredient>>,
): CatalogIngredient[] {
  const communityItems = resolveAddedCommunityIngredientItems(refs, cache);
  if (communityItems.length === 0) {
    return [...ingredientCatalog];
  }
  const seen = new Set(communityItems.map((i) => i.id));
  return [...communityItems, ...ingredientCatalog.filter((i) => !seen.has(i.id))];
}

export function findMissingCommunityIngredientRefs(
  refs: readonly CommunityIngredientReference[],
  cache: Readonly<Record<string, CachedCommunityIngredient>>,
): CommunityIngredientReference[] {
  return refs.filter((ref) => {
    if (ref.forked) return false;
    const cached = cache[ref.communityId];
    return !cached || cached.pinnedVersion !== ref.pinnedVersion;
  });
}

export function getCheckableCommunityIngredientRefs(
  refs: readonly CommunityIngredientReference[],
): CommunityIngredientReference[] {
  return refs.filter((ref) => !ref.forked && !ref.removed);
}

export function resolveCommunityIngredientLifecycleStatus(
  ref: CommunityIngredientReference,
  remoteStatus?: CommunityFoodStatusSummary | null,
): CommunityFoodLifecycleStatus {
  if (ref.forked) return 'forked';
  if (ref.removed) return 'removed';
  if (remoteStatus === null) return 'removed';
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

export function markCommunityIngredientRefsRemoved(
  refs: readonly CommunityIngredientReference[],
  checkedIds: readonly string[],
  remoteStatuses: Readonly<Record<string, CommunityFoodStatusSummary | null>>,
): { refs: CommunityIngredientReference[]; changed: boolean } {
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

export function computeCommunityIngredientNutritionDiff(
  before: Pick<
    CommunityIngredientPayload,
    'name' | 'caloriesPerRef' | 'proteinPerRef' | 'carbsPerRef' | 'fatPerRef'
  >,
  after: Pick<
    CommunityIngredientPayload,
    'name' | 'caloriesPerRef' | 'proteinPerRef' | 'carbsPerRef' | 'fatPerRef'
  >,
): CommunityIngredientUpdateComparison {
  const calBefore = Math.round(before.caloriesPerRef);
  const calAfter = Math.round(after.caloriesPerRef);
  const pBefore = roundMacroToTenth(before.proteinPerRef);
  const pAfter = roundMacroToTenth(after.proteinPerRef);
  const cBefore = roundMacroToTenth(before.carbsPerRef);
  const cAfter = roundMacroToTenth(after.carbsPerRef);
  const fBefore = roundMacroToTenth(before.fatPerRef);
  const fAfter = roundMacroToTenth(after.fatPerRef);

  return {
    nameChanged: before.name.trim() !== after.name.trim(),
    beforeName: before.name,
    afterName: after.name,
    calories: { before: calBefore, after: calAfter, delta: calAfter - calBefore },
    protein: { before: pBefore, after: pAfter, delta: roundMacroToTenth(pAfter - pBefore) },
    carbs: { before: cBefore, after: cAfter, delta: roundMacroToTenth(cAfter - cBefore) },
    fat: { before: fBefore, after: fAfter, delta: roundMacroToTenth(fAfter - fBefore) },
  };
}

export function buildForkedCommunityIngredient(
  ref: CommunityIngredientReference,
  customIngredient: CatalogIngredient,
): { forkedIngredient: CatalogIngredient; forkedRef: CommunityIngredientReference } {
  const forkedIngredient: CatalogIngredient = {
    ...customIngredient,
    origin: 'custom',
    forkedFrom: {
      communityId: ref.communityId,
      contributorName: ref.contributorName,
      ...(ref.contributorAvatarUrl ? { contributorAvatarUrl: ref.contributorAvatarUrl } : {}),
    },
  };
  const { removed: _removed, ...restRef } = ref;
  const forkedRef: CommunityIngredientReference = {
    ...restRef,
    forked: true,
    forkedIngredientId: customIngredient.id,
  };
  return { forkedIngredient, forkedRef };
}

export function buildUpdatedCommunityIngredientCacheEntry(
  communityId: string,
  nextVersion: number,
  nextPayload: CommunityIngredientPayload,
  cachedAt: string = new Date().toISOString(),
): CachedCommunityIngredient {
  return {
    communityId,
    pinnedVersion: nextVersion,
    payload: cloneCommunityIngredientPayload(nextPayload),
    cachedAt,
  };
}

export function hasAddedCommunityIngredient(
  refs: readonly CommunityIngredientReference[],
  communityId: string,
): boolean {
  return refs.some((ref) => ref.communityId === communityId);
}

export function filterAndSortCommunityIngredients(
  items: readonly CommunityIngredientItem[],
  query: string,
): CommunityIngredientItem[] {
  const normalizedQuery = normalizeVietnameseSearchText(query);
  const filtered = normalizedQuery
    ? items.filter((item) =>
        normalizeVietnameseSearchText(item.payload.name).includes(normalizedQuery),
      )
    : [...items];
  return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function resolveCommunityIngredientCacheStorageKey(scope: AuthScope): string {
  return `${COMMUNITY_CATALOG_CONSTANTS.INGREDIENT_LOCAL_CACHE_KEY_PREFIX}${scope}`;
}

export async function readCommunityIngredientCache(
  adapter: CommunityQueueStorageLike,
  scope: AuthScope,
): Promise<Record<string, CachedCommunityIngredient>> {
  try {
    const raw = await adapter.getItem(resolveCommunityIngredientCacheStorageKey(scope));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, CachedCommunityIngredient> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object') continue;
      const candidate = val as Partial<CachedCommunityIngredient>;
      if (
        typeof candidate.communityId === 'string' &&
        typeof candidate.pinnedVersion === 'number' &&
        candidate.payload &&
        typeof candidate.payload === 'object' &&
        typeof candidate.payload.name === 'string'
      ) {
        result[key] = {
          communityId: candidate.communityId,
          pinnedVersion: candidate.pinnedVersion,
          payload: cloneCommunityIngredientPayload(candidate.payload),
          cachedAt: typeof candidate.cachedAt === 'string' ? candidate.cachedAt : '',
        };
      }
    }
    return result;
  } catch {
    return {};
  }
}

export async function writeCommunityIngredientCache(
  adapter: CommunityQueueStorageLike,
  scope: AuthScope,
  cache: Readonly<Record<string, CachedCommunityIngredient>>,
): Promise<void> {
  try {
    await adapter.setItem(resolveCommunityIngredientCacheStorageKey(scope), JSON.stringify(cache));
  } catch {
    // Bỏ qua lỗi ghi cache cục bộ để không gián đoạn luồng chính
  }
}

export function normalizeCommunityReportReason(rawReason?: string): string | undefined {
  if (typeof rawReason !== 'string') {
    return undefined;
  }
  const collapsed = rawReason.trim().replace(/\s+/g, ' ');
  if (!collapsed) {
    return undefined;
  }
  return collapsed.slice(0, COMMUNITY_CATALOG_CONSTANTS.MAX_REPORT_REASON_LENGTH);
}

export function canReportCommunityItem(params: {
  currentUserId?: string | null;
  ownerId: string;
  targetId: string;
  reportedIds: readonly string[];
}):
  | { allowed: true }
  | { allowed: false; reason: 'guest' | 'own' | 'already-reported' } {
  const userId = params.currentUserId?.trim();
  if (!userId) {
    return { allowed: false, reason: 'guest' };
  }
  if (params.ownerId === userId) {
    return { allowed: false, reason: 'own' };
  }
  if (params.reportedIds.includes(params.targetId)) {
    return { allowed: false, reason: 'already-reported' };
  }
  return { allowed: true };
}
