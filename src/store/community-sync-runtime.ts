import { AUTH_CONSTANTS } from '../config/constants';
import type { AuthScope, AuthUser } from '../core/auth-scope';
import {
  attachPublicImageToCommunityIngredientPayload,
  attachPublicImageToCommunityPayload,
  canReportCommunityItem,
  dequeueCommunityFoodOp,
  dequeueCommunityIngredientOp,
  enqueueCommunityFoodArchive,
  enqueueCommunityFoodPublish,
  enqueueCommunityIngredientArchive,
  enqueueCommunityIngredientPublish,
  enqueueCommunityProfileSync,
  findMissingCommunityFoodRefs,
  findMissingCommunityIngredientRefs,
  getCheckableCommunityFoodRefs,
  getCheckableCommunityIngredientRefs,
  markCommunityFoodRefsRemoved,
  markCommunityIngredientRefsRemoved,
  markCommunityProfileSynced,
  readCommunityFoodCache,
  readCommunityIngredientCache,
  readPendingCommunityQueue,
  resolveEffectivePublicProfile,
  writeCommunityFoodCache,
  writeCommunityIngredientCache,
  writePendingCommunityQueue,
  type CachedCommunityFood,
  type CachedCommunityIngredient,
  type CommunityCatalogAdapter,
  type CommunityFoodItem,
  type CommunityFoodPayload,
  type CommunityFoodReference,
  type CommunityFoodStatusSummary,
  type CommunityIngredientItem,
  type CommunityIngredientPayload,
  type CommunityIngredientReference,
  type CommunityReportTargetType,
  type PublicProfile,
  type PublishedCommunityFoodMeta,
  type PublishedCommunityIngredientMeta,
} from '../core/community-catalog';
import { getActiveAsyncStorageAdapter } from '../storage/app-storage';
import type { SourceMealImageBlobResult } from '../storage/meal-media-storage';

export type CommunityBrowseStatus = 'idle' | 'loading' | 'ready' | 'offline' | 'error';

export interface CommunityStoreSlice {
  authScope: AuthScope;
  authUser: AuthUser | null;
  publicProfile: PublicProfile | null;
  publishedCommunityFoods: Record<string, PublishedCommunityFoodMeta>;
  communityFoods: CommunityFoodItem[];
  communityLoading: boolean;
  communityStatus: CommunityBrowseStatus;
  communityFoodRefs: CommunityFoodReference[];
  communityFoodCache: Record<string, CachedCommunityFood>;
  communityFoodStatuses: Record<string, CommunityFoodStatusSummary | null>;
  publishedCommunityIngredients: Record<string, PublishedCommunityIngredientMeta>;
  communityIngredients: CommunityIngredientItem[];
  communityIngredientsLoading: boolean;
  communityIngredientsStatus: CommunityBrowseStatus;
  communityIngredientRefs: CommunityIngredientReference[];
  communityIngredientCache: Record<string, CachedCommunityIngredient>;
  communityIngredientStatuses: Record<string, CommunityFoodStatusSummary | null>;
  reportedCommunityFoodIds: string[];
  reportedCommunityIngredientIds: string[];
}

export interface CommunityRuntimeContext {
  getState: () => CommunityStoreSlice;
  setState: (partial: Partial<CommunityStoreSlice>) => void;
  persistPublishedMeta: (
    foodId: string,
    patch: Partial<PublishedCommunityFoodMeta>,
  ) => void;
  persistPublishedIngredientMeta: (
    ingredientId: string,
    patch: Partial<PublishedCommunityIngredientMeta>,
  ) => void;
  persistPublicProfile: (profile: PublicProfile) => void;
  persistCommunityFoodRefs: (refs: CommunityFoodReference[]) => void;
  persistCommunityIngredientRefs: (refs: CommunityIngredientReference[]) => void;
  resolveAdapter: () => Promise<CommunityCatalogAdapter>;
  resolveSourceImageBlob: (foodId: string, sourceImageRef: string) => Promise<SourceMealImageBlobResult>;
  resolveSourceIngredientImageBlob: (
    ingredientId: string,
    sourceImageRef: string,
  ) => Promise<SourceMealImageBlobResult>;
  isEnabled: () => boolean;
  isOnline: () => boolean;
  onSyncError?: (message: string) => void;
}

const loadSupabaseCommunityCatalog = () => import('../adapters/supabase-community-catalog');

export async function resolveCommunityCatalogAdapter(
  customAdapter?: CommunityCatalogAdapter,
): Promise<CommunityCatalogAdapter> {
  if (customAdapter) {
    return customAdapter;
  }
  const mod = await loadSupabaseCommunityCatalog();
  return mod.getDefaultSupabaseCommunityCatalogAdapter();
}

let inflightDrainPromise: Promise<void> | null = null;
let needsFollowUpDrain = false;
let queueWriteChain: Promise<void> = Promise.resolve();

function serializeQueueWrite(task: () => Promise<void>): Promise<void> {
  const next = queueWriteChain.then(task, task);
  queueWriteChain = next.catch(() => {});
  return next;
}

export async function enqueueProfileSyncRuntime(scope: AuthScope): Promise<void> {
  if (scope === AUTH_CONSTANTS.GUEST_SCOPE) return;
  return serializeQueueWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    const current = await readPendingCommunityQueue(storage, scope);
    await writePendingCommunityQueue(storage, scope, enqueueCommunityProfileSync(current));
  });
}

export async function enqueueFoodPublishRuntime(params: {
  scope: AuthScope;
  foodId: string;
  communityId: string;
  payload: CommunityFoodPayload;
  sourceImageRef?: string;
}): Promise<void> {
  if (params.scope === AUTH_CONSTANTS.GUEST_SCOPE) return;
  return serializeQueueWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    const current = await readPendingCommunityQueue(storage, params.scope);
    await writePendingCommunityQueue(
      storage,
      params.scope,
      enqueueCommunityFoodPublish(current, {
        foodId: params.foodId,
        communityId: params.communityId,
        payload: params.payload,
        ...(params.sourceImageRef ? { sourceImageRef: params.sourceImageRef } : {}),
      }),
    );
  });
}

export async function enqueueFoodArchiveRuntime(params: {
  scope: AuthScope;
  foodId: string;
  communityId: string;
}): Promise<void> {
  if (params.scope === AUTH_CONSTANTS.GUEST_SCOPE) return;
  return serializeQueueWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    const current = await readPendingCommunityQueue(storage, params.scope);
    await writePendingCommunityQueue(
      storage,
      params.scope,
      enqueueCommunityFoodArchive(current, {
        foodId: params.foodId,
        communityId: params.communityId,
      }),
    );
  });
}

export async function enqueueIngredientPublishRuntime(params: {
  scope: AuthScope;
  ingredientId: string;
  communityId: string;
  payload: CommunityIngredientPayload;
  sourceImageRef?: string;
}): Promise<void> {
  if (params.scope === AUTH_CONSTANTS.GUEST_SCOPE) return;
  return serializeQueueWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    const current = await readPendingCommunityQueue(storage, params.scope);
    await writePendingCommunityQueue(
      storage,
      params.scope,
      enqueueCommunityIngredientPublish(current, {
        ingredientId: params.ingredientId,
        communityId: params.communityId,
        payload: params.payload,
        ...(params.sourceImageRef ? { sourceImageRef: params.sourceImageRef } : {}),
      }),
    );
  });
}

export async function enqueueIngredientArchiveRuntime(params: {
  scope: AuthScope;
  ingredientId: string;
  communityId: string;
}): Promise<void> {
  if (params.scope === AUTH_CONSTANTS.GUEST_SCOPE) return;
  return serializeQueueWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    const current = await readPendingCommunityQueue(storage, params.scope);
    await writePendingCommunityQueue(
      storage,
      params.scope,
      enqueueCommunityIngredientArchive(current, {
        ingredientId: params.ingredientId,
        communityId: params.communityId,
      }),
    );
  });
}

async function runDrainOnce(ctx: CommunityRuntimeContext): Promise<void> {
  const initialState = ctx.getState();
  if (
    !initialState.authUser ||
    initialState.authScope === AUTH_CONSTANTS.GUEST_SCOPE ||
    !ctx.isEnabled() ||
    !ctx.isOnline()
  ) {
    return;
  }

  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    return;
  }

  const userId = initialState.authUser.id;
  const scope = initialState.authScope;
  const storage = getActiveAsyncStorageAdapter();
  let queue = await readPendingCommunityQueue(storage, scope);

  if (!queue.profilePending && queue.foodOps.length === 0 && queue.ingredientOps.length === 0) {
    return;
  }

  const effectiveProfile = resolveEffectivePublicProfile(
    ctx.getState().publicProfile,
    ctx.getState().authUser,
  );

  if (
    (queue.profilePending ||
      queue.foodOps.some((op) => op.kind === 'publish') ||
      queue.ingredientOps.some((op) => op.kind === 'publish')) &&
    effectiveProfile
  ) {
    const profileRes = await adapter.upsertPublicProfile(userId, effectiveProfile);
    if (!profileRes.ok) {
      if (profileRes.reason === 'error') {
        console.warn('[MealPilot] Community profile sync failed:', profileRes.error);
        ctx.onSyncError?.('Chưa thể đồng bộ món lên Cộng đồng lúc này. Hệ thống sẽ tự thử lại sau.');
      }
      return;
    }
    if (queue.profilePending) {
      queue = markCommunityProfileSynced(queue);
      await writePendingCommunityQueue(storage, scope, queue);
    }
  }

  for (const op of [...queue.foodOps]) {
    const latestState = ctx.getState();
    if (latestState.authScope !== scope || latestState.authUser?.id !== userId || !ctx.isOnline()) {
      return;
    }

    if (op.kind === 'publish') {
      let resolvedPayload = op.payload;
      if (op.sourceImageRef) {
        const blobRes = await ctx.resolveSourceImageBlob(op.foodId, op.sourceImageRef);
        if (blobRes.status === 'retry') {
          return;
        }
        if (blobRes.status === 'ok') {
          const targetVersion = Math.max(
            1,
            ctx.getState().publishedCommunityFoods[op.foodId]?.latestVersion ?? 1,
          );
          const uploadRes = await adapter.uploadCommunityFoodImage({
            ownerId: userId,
            communityId: op.communityId,
            blob: blobRes.blob,
            version: targetVersion,
          });
          if (!uploadRes.ok) {
            if (uploadRes.reason === 'error') {
              console.warn('[MealPilot] Community food image upload failed:', uploadRes.error);
              ctx.onSyncError?.(
                'Chưa thể đồng bộ món lên Cộng đồng lúc này. Hệ thống sẽ tự thử lại sau.',
              );
            }
            return;
          }
          resolvedPayload = attachPublicImageToCommunityPayload(
            resolvedPayload,
            uploadRes.publicUrl,
          );
        }
      }

      const res = await adapter.publishCommunityFood({
        communityId: op.communityId,
        ownerId: userId,
        payload: resolvedPayload,
      });
      if (!res.ok) {
        if (res.reason === 'error') {
          console.warn('[MealPilot] Community food publish failed:', res.error);
          ctx.onSyncError?.('Chưa thể đồng bộ món lên Cộng đồng lúc này. Hệ thống sẽ tự thử lại sau.');
        }
        return;
      }
      ctx.persistPublishedMeta(op.foodId, {
        latestVersion: res.version,
      });
      queue = dequeueCommunityFoodOp(queue, op.communityId);
      await writePendingCommunityQueue(storage, scope, queue);
    } else {
      const res = await adapter.archiveCommunityFood({
        communityId: op.communityId,
        ownerId: userId,
      });
      if (!res.ok) {
        if (res.reason === 'error') {
          console.warn('[MealPilot] Community food archive failed:', res.error);
          ctx.onSyncError?.('Chưa thể đồng bộ món lên Cộng đồng lúc này. Hệ thống sẽ tự thử lại sau.');
        }
        return;
      }
      queue = dequeueCommunityFoodOp(queue, op.communityId);
      await writePendingCommunityQueue(storage, scope, queue);
    }
  }

  const hadFoodOps = queue.foodOps.length > 0;
  const hadIngredientOps = queue.ingredientOps.length > 0;

  for (const op of [...queue.ingredientOps]) {
    const latestState = ctx.getState();
    if (latestState.authScope !== scope || latestState.authUser?.id !== userId || !ctx.isOnline()) {
      return;
    }

    if (op.kind === 'publish') {
      let resolvedPayload = op.payload;
      if (op.sourceImageRef) {
        const blobRes = await ctx.resolveSourceIngredientImageBlob(op.ingredientId, op.sourceImageRef);
        if (blobRes.status === 'retry') {
          return;
        }
        if (blobRes.status === 'ok') {
          const targetVersion = Math.max(
            1,
            ctx.getState().publishedCommunityIngredients[op.ingredientId]?.latestVersion ?? 1,
          );
          const uploadRes = await adapter.uploadCommunityIngredientImage({
            ownerId: userId,
            communityId: op.communityId,
            blob: blobRes.blob,
            version: targetVersion,
          });
          if (!uploadRes.ok) {
            if (uploadRes.reason === 'error') {
              console.warn('[MealPilot] Community ingredient image upload failed:', uploadRes.error);
              ctx.onSyncError?.(
                'Chưa thể đồng bộ nguyên liệu lên Cộng đồng lúc này. Hệ thống sẽ tự thử lại sau.',
              );
            }
            return;
          }
          resolvedPayload = attachPublicImageToCommunityIngredientPayload(
            resolvedPayload,
            uploadRes.publicUrl,
          );
        }
      }

      const res = await adapter.publishCommunityIngredient({
        communityId: op.communityId,
        ownerId: userId,
        payload: resolvedPayload,
      });
      if (!res.ok) {
        if (res.reason === 'error') {
          console.warn('[MealPilot] Community ingredient publish failed:', res.error);
          ctx.onSyncError?.(
            'Chưa thể đồng bộ nguyên liệu lên Cộng đồng lúc này. Hệ thống sẽ tự thử lại sau.',
          );
        }
        return;
      }
      ctx.persistPublishedIngredientMeta(op.ingredientId, {
        latestVersion: res.version,
      });
      queue = dequeueCommunityIngredientOp(queue, op.communityId);
      await writePendingCommunityQueue(storage, scope, queue);
    } else {
      const res = await adapter.archiveCommunityIngredient({
        communityId: op.communityId,
        ownerId: userId,
      });
      if (!res.ok) {
        if (res.reason === 'error') {
          console.warn('[MealPilot] Community ingredient archive failed:', res.error);
          ctx.onSyncError?.(
            'Chưa thể đồng bộ nguyên liệu lên Cộng đồng lúc này. Hệ thống sẽ tự thử lại sau.',
          );
        }
        return;
      }
      queue = dequeueCommunityIngredientOp(queue, op.communityId);
      await writePendingCommunityQueue(storage, scope, queue);
    }
  }

  if (hadFoodOps) {
    await refreshCommunityFoodsRuntime(ctx);
  }
  if (hadIngredientOps) {
    await refreshCommunityIngredientsRuntime(ctx);
  }
}

export async function drainPendingCommunityQueue(ctx: CommunityRuntimeContext): Promise<void> {
  if (inflightDrainPromise) {
    needsFollowUpDrain = true;
    await inflightDrainPromise;
    return;
  }

  const run = (async () => {
    try {
      await runDrainOnce(ctx);
    } finally {
      inflightDrainPromise = null;
      if (needsFollowUpDrain) {
        needsFollowUpDrain = false;
        void drainPendingCommunityQueue(ctx);
      }
    }
  })();

  inflightDrainPromise = run;
  await run;
}

export async function refreshCommunityFoodsRuntime(ctx: CommunityRuntimeContext): Promise<void> {
  const state = ctx.getState();
  if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE || !ctx.isEnabled()) {
    ctx.setState({ communityFoods: [], communityLoading: false, communityStatus: 'idle' });
    return;
  }
  if (!ctx.isOnline()) {
    ctx.setState({ communityFoods: [], communityLoading: false, communityStatus: 'offline' });
    return;
  }

  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    ctx.setState({ communityLoading: false, communityStatus: 'idle' });
    return;
  }

  const targetUserId = state.authUser.id;
  const targetScope = state.authScope;
  ctx.setState({ communityLoading: true, communityStatus: 'loading' });

  try {
    if (!state.publicProfile) {
      const profileRes = await adapter.getPublicProfile(targetUserId);
      if (
        profileRes.ok &&
        profileRes.profile &&
        ctx.getState().authScope === targetScope &&
        ctx.getState().authUser?.id === targetUserId
      ) {
        ctx.persistPublicProfile(profileRes.profile);
      }
    }

    const [listRes, reportsRes] = await Promise.all([
      adapter.listCommunityFoods(),
      adapter.listMyCommunityReports({ reporterId: targetUserId, targetType: 'food' }),
    ]);
    if (ctx.getState().authScope !== targetScope || ctx.getState().authUser?.id !== targetUserId) {
      return;
    }
    if (listRes.ok) {
      ctx.setState({
        communityFoods: listRes.items,
        ...(reportsRes.ok ? { reportedCommunityFoodIds: reportsRes.targetIds } : {}),
        communityLoading: false,
        communityStatus: 'ready',
      });
    } else if (listRes.reason === 'offline') {
      ctx.setState({ communityFoods: [], communityLoading: false, communityStatus: 'offline' });
    } else {
      ctx.setState({ communityLoading: false, communityStatus: 'error' });
    }
  } catch {
    if (ctx.getState().authScope === targetScope && ctx.getState().authUser?.id === targetUserId) {
      ctx.setState({ communityLoading: false, communityStatus: 'error' });
    }
  }
}

let cacheWriteChain: Promise<void> = Promise.resolve();

function serializeCacheWrite(task: () => Promise<void>): Promise<void> {
  const next = cacheWriteChain.then(task, task);
  cacheWriteChain = next.catch(() => {});
  return next;
}

export async function loadCommunityFoodCacheRuntime(
  scope: AuthScope,
): Promise<Record<string, CachedCommunityFood>> {
  const storage = getActiveAsyncStorageAdapter();
  return readCommunityFoodCache(storage, scope);
}

export async function saveCommunityFoodCacheEntryRuntime(
  scope: AuthScope,
  entry: CachedCommunityFood,
): Promise<void> {
  return serializeCacheWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    const current = await readCommunityFoodCache(storage, scope);
    await writeCommunityFoodCache(storage, scope, {
      ...current,
      [entry.communityId]: entry,
    });
  });
}

export async function removeCommunityFoodCacheEntryRuntime(
  scope: AuthScope,
  communityId: string,
): Promise<void> {
  return serializeCacheWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    const current = await readCommunityFoodCache(storage, scope);
    if (!(communityId in current)) return;
    const next = { ...current };
    delete next[communityId];
    await writeCommunityFoodCache(storage, scope, next);
  });
}

export async function clearCommunityFoodCacheRuntime(scope: AuthScope): Promise<void> {
  return serializeCacheWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    await writeCommunityFoodCache(storage, scope, {});
  });
}

export async function hydratePinnedCommunityFoodsRuntime(
  ctx: CommunityRuntimeContext,
): Promise<void> {
  const state = ctx.getState();
  if (
    !state.authUser ||
    state.authScope === AUTH_CONSTANTS.GUEST_SCOPE ||
    !ctx.isEnabled() ||
    !ctx.isOnline()
  ) {
    return;
  }

  const missing = findMissingCommunityFoodRefs(state.communityFoodRefs, state.communityFoodCache);
  if (missing.length === 0) {
    return;
  }

  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    return;
  }

  const targetUserId = state.authUser.id;
  const targetScope = state.authScope;

  const fetched = await Promise.all(
    missing.map(async (ref) => {
      const res = await adapter.getCommunityFoodVersion({
        communityId: ref.communityId,
        version: ref.pinnedVersion,
      });
      if (!res.ok || !res.item) return null;
      return {
        communityId: res.item.communityId,
        pinnedVersion: res.item.version,
        payload: res.item.payload,
        cachedAt: new Date().toISOString(),
      } satisfies CachedCommunityFood;
    }),
  );

  if (ctx.getState().authScope !== targetScope || ctx.getState().authUser?.id !== targetUserId) {
    return;
  }

  const validEntries = fetched.filter((e): e is CachedCommunityFood => e !== null);
  if (validEntries.length === 0) {
    return;
  }

  const nextCache: Record<string, CachedCommunityFood> = {
    ...ctx.getState().communityFoodCache,
  };
  for (const entry of validEntries) {
    nextCache[entry.communityId] = entry;
  }
  ctx.setState({ communityFoodCache: nextCache });

  await serializeCacheWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    const persisted = await readCommunityFoodCache(storage, targetScope);
    const merged = { ...persisted };
    for (const entry of validEntries) {
      merged[entry.communityId] = entry;
    }
    await writeCommunityFoodCache(storage, targetScope, merged);
  });
}

export async function checkCommunityFoodUpdatesRuntime(
  ctx: CommunityRuntimeContext,
): Promise<void> {
  const state = ctx.getState();
  if (
    !state.authUser ||
    state.authScope === AUTH_CONSTANTS.GUEST_SCOPE ||
    !ctx.isEnabled() ||
    !ctx.isOnline()
  ) {
    return;
  }

  const checkable = getCheckableCommunityFoodRefs(state.communityFoodRefs);
  if (checkable.length === 0) {
    return;
  }

  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    return;
  }

  const targetUserId = state.authUser.id;
  const targetScope = state.authScope;
  const ids = checkable.map((r) => r.communityId);

  const res = await adapter.getCommunityFoodStatuses(ids);
  if (ctx.getState().authScope !== targetScope || ctx.getState().authUser?.id !== targetUserId) {
    return;
  }
  if (!res.ok) {
    return;
  }

  const nextStatuses: Record<string, CommunityFoodStatusSummary | null> = {
    ...ctx.getState().communityFoodStatuses,
  };
  for (const id of ids) {
    nextStatuses[id] = res.statuses[id] ?? null;
  }

  const marked = markCommunityFoodRefsRemoved(ctx.getState().communityFoodRefs, ids, nextStatuses);
  if (marked.changed) {
    ctx.persistCommunityFoodRefs(marked.refs);
  }
  ctx.setState({ communityFoodStatuses: nextStatuses });
}

export async function fetchCommunityFoodVersionRuntime(
  ctx: CommunityRuntimeContext,
  communityId: string,
  version: number,
): Promise<
  | { ok: true; payload: CommunityFoodPayload; version: number }
  | { ok: false; error: string }
> {
  const state = ctx.getState();
  if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE) {
    return { ok: false, error: 'Vui lòng đăng nhập để tải bản cập nhật.' };
  }
  if (!ctx.isOnline()) {
    return { ok: false, error: 'Không có kết nối mạng. Vui lòng thử lại khi có mạng.' };
  }
  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    return { ok: false, error: 'Tính năng cộng đồng hiện chưa sẵn sàng.' };
  }
  const res = await adapter.getCommunityFoodVersion({ communityId, version });
  if (!res.ok) {
    return {
      ok: false,
      error: res.reason === 'offline' ? res.error : 'Không thể tải thông tin bản cập nhật lúc này.',
    };
  }
  if (!res.item) {
    return { ok: false, error: 'Không tìm thấy nội dung bản cập nhật.' };
  }
  return {
    ok: true,
    payload: res.item.payload,
    version: res.item.version,
  };
}

// ============================================================================
// Nguyên liệu cộng đồng runtime (Ticket 05)
// ============================================================================

export async function refreshCommunityIngredientsRuntime(
  ctx: CommunityRuntimeContext,
): Promise<void> {
  const state = ctx.getState();
  if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE || !ctx.isEnabled()) {
    ctx.setState({
      communityIngredients: [],
      communityIngredientsLoading: false,
      communityIngredientsStatus: 'idle',
    });
    return;
  }
  if (!ctx.isOnline()) {
    ctx.setState({
      communityIngredients: [],
      communityIngredientsLoading: false,
      communityIngredientsStatus: 'offline',
    });
    return;
  }

  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    ctx.setState({ communityIngredientsLoading: false, communityIngredientsStatus: 'idle' });
    return;
  }

  const targetUserId = state.authUser.id;
  const targetScope = state.authScope;
  ctx.setState({ communityIngredientsLoading: true, communityIngredientsStatus: 'loading' });

  try {
    if (!state.publicProfile) {
      const profileRes = await adapter.getPublicProfile(targetUserId);
      if (
        profileRes.ok &&
        profileRes.profile &&
        ctx.getState().authScope === targetScope &&
        ctx.getState().authUser?.id === targetUserId
      ) {
        ctx.persistPublicProfile(profileRes.profile);
      }
    }

    const [listRes, reportsRes] = await Promise.all([
      adapter.listCommunityIngredients(),
      adapter.listMyCommunityReports({ reporterId: targetUserId, targetType: 'ingredient' }),
    ]);
    if (ctx.getState().authScope !== targetScope || ctx.getState().authUser?.id !== targetUserId) {
      return;
    }
    if (listRes.ok) {
      ctx.setState({
        communityIngredients: listRes.items,
        ...(reportsRes.ok ? { reportedCommunityIngredientIds: reportsRes.targetIds } : {}),
        communityIngredientsLoading: false,
        communityIngredientsStatus: 'ready',
      });
    } else if (listRes.reason === 'offline') {
      ctx.setState({
        communityIngredients: [],
        communityIngredientsLoading: false,
        communityIngredientsStatus: 'offline',
      });
    } else {
      ctx.setState({ communityIngredientsLoading: false, communityIngredientsStatus: 'error' });
    }
  } catch {
    if (ctx.getState().authScope === targetScope && ctx.getState().authUser?.id === targetUserId) {
      ctx.setState({ communityIngredientsLoading: false, communityIngredientsStatus: 'error' });
    }
  }
}

export async function loadCommunityIngredientCacheRuntime(
  scope: AuthScope,
): Promise<Record<string, CachedCommunityIngredient>> {
  const storage = getActiveAsyncStorageAdapter();
  return readCommunityIngredientCache(storage, scope);
}

export async function saveCommunityIngredientCacheEntryRuntime(
  scope: AuthScope,
  entry: CachedCommunityIngredient,
): Promise<void> {
  return serializeCacheWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    const current = await readCommunityIngredientCache(storage, scope);
    await writeCommunityIngredientCache(storage, scope, {
      ...current,
      [entry.communityId]: entry,
    });
  });
}

export async function removeCommunityIngredientCacheEntryRuntime(
  scope: AuthScope,
  communityId: string,
): Promise<void> {
  return serializeCacheWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    const current = await readCommunityIngredientCache(storage, scope);
    if (!(communityId in current)) return;
    const next = { ...current };
    delete next[communityId];
    await writeCommunityIngredientCache(storage, scope, next);
  });
}

export async function clearCommunityIngredientCacheRuntime(scope: AuthScope): Promise<void> {
  return serializeCacheWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    await writeCommunityIngredientCache(storage, scope, {});
  });
}

export async function hydratePinnedCommunityIngredientsRuntime(
  ctx: CommunityRuntimeContext,
): Promise<void> {
  const state = ctx.getState();
  if (
    !state.authUser ||
    state.authScope === AUTH_CONSTANTS.GUEST_SCOPE ||
    !ctx.isEnabled() ||
    !ctx.isOnline()
  ) {
    return;
  }

  const missing = findMissingCommunityIngredientRefs(
    state.communityIngredientRefs,
    state.communityIngredientCache,
  );
  if (missing.length === 0) {
    return;
  }

  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    return;
  }

  const targetUserId = state.authUser.id;
  const targetScope = state.authScope;

  const fetched = await Promise.all(
    missing.map(async (ref) => {
      const res = await adapter.getCommunityIngredientVersion({
        communityId: ref.communityId,
        version: ref.pinnedVersion,
      });
      if (!res.ok || !res.item) return null;
      return {
        communityId: res.item.communityId,
        pinnedVersion: res.item.version,
        payload: res.item.payload,
        cachedAt: new Date().toISOString(),
      } satisfies CachedCommunityIngredient;
    }),
  );

  if (ctx.getState().authScope !== targetScope || ctx.getState().authUser?.id !== targetUserId) {
    return;
  }

  const validEntries = fetched.filter((e): e is CachedCommunityIngredient => e !== null);
  if (validEntries.length === 0) {
    return;
  }

  const nextCache: Record<string, CachedCommunityIngredient> = {
    ...ctx.getState().communityIngredientCache,
  };
  for (const entry of validEntries) {
    nextCache[entry.communityId] = entry;
  }
  ctx.setState({ communityIngredientCache: nextCache });

  await serializeCacheWrite(async () => {
    const storage = getActiveAsyncStorageAdapter();
    const persisted = await readCommunityIngredientCache(storage, targetScope);
    const merged = { ...persisted };
    for (const entry of validEntries) {
      merged[entry.communityId] = entry;
    }
    await writeCommunityIngredientCache(storage, targetScope, merged);
  });
}

export async function checkCommunityIngredientUpdatesRuntime(
  ctx: CommunityRuntimeContext,
): Promise<void> {
  const state = ctx.getState();
  if (
    !state.authUser ||
    state.authScope === AUTH_CONSTANTS.GUEST_SCOPE ||
    !ctx.isEnabled() ||
    !ctx.isOnline()
  ) {
    return;
  }

  const checkable = getCheckableCommunityIngredientRefs(state.communityIngredientRefs);
  if (checkable.length === 0) {
    return;
  }

  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    return;
  }

  const targetUserId = state.authUser.id;
  const targetScope = state.authScope;
  const ids = checkable.map((r) => r.communityId);

  const res = await adapter.getCommunityIngredientStatuses(ids);
  if (ctx.getState().authScope !== targetScope || ctx.getState().authUser?.id !== targetUserId) {
    return;
  }
  if (!res.ok) {
    return;
  }

  const nextStatuses: Record<string, CommunityFoodStatusSummary | null> = {
    ...ctx.getState().communityIngredientStatuses,
  };
  for (const id of ids) {
    nextStatuses[id] = res.statuses[id] ?? null;
  }

  const marked = markCommunityIngredientRefsRemoved(
    ctx.getState().communityIngredientRefs,
    ids,
    nextStatuses,
  );
  if (marked.changed) {
    ctx.persistCommunityIngredientRefs(marked.refs);
  }
  ctx.setState({ communityIngredientStatuses: nextStatuses });
}

export async function fetchCommunityIngredientVersionRuntime(
  ctx: CommunityRuntimeContext,
  communityId: string,
  version: number,
): Promise<
  | { ok: true; payload: CommunityIngredientPayload; version: number }
  | { ok: false; error: string }
> {
  const state = ctx.getState();
  if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE) {
    return { ok: false, error: 'Vui lòng đăng nhập để tải bản cập nhật.' };
  }
  if (!ctx.isOnline()) {
    return { ok: false, error: 'Không có kết nối mạng. Vui lòng thử lại khi có mạng.' };
  }
  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    return { ok: false, error: 'Tính năng cộng đồng hiện chưa sẵn sàng.' };
  }
  const res = await adapter.getCommunityIngredientVersion({ communityId, version });
  if (!res.ok) {
    return {
      ok: false,
      error: res.reason === 'offline' ? res.error : 'Không thể tải thông tin bản cập nhật lúc này.',
    };
  }
  if (!res.item) {
    return { ok: false, error: 'Không tìm thấy nội dung bản cập nhật.' };
  }
  return {
    ok: true,
    payload: res.item.payload,
    version: res.item.version,
  };
}

export async function reportCommunityItemRuntime(
  ctx: CommunityRuntimeContext,
  params: {
    targetType: CommunityReportTargetType;
    targetId: string;
    ownerId: string;
    reason?: string;
  },
): Promise<{ ok: true; alreadyReported?: boolean } | { ok: false; error: string }> {
  const state = ctx.getState();
  const reportedList =
    params.targetType === 'food'
      ? state.reportedCommunityFoodIds
      : state.reportedCommunityIngredientIds;

  const check = canReportCommunityItem({
    currentUserId:
      state.authUser && state.authScope !== AUTH_CONSTANTS.GUEST_SCOPE ? state.authUser.id : null,
    ownerId: params.ownerId,
    targetId: params.targetId,
    reportedIds: reportedList,
  });

  if (!check.allowed) {
    if (check.reason === 'guest') {
      return { ok: false, error: 'Vui lòng đăng nhập để báo cáo nội dung.' };
    }
    if (check.reason === 'own') {
      return { ok: false, error: 'Bạn không thể tự báo cáo mục của chính mình.' };
    }
    return { ok: true, alreadyReported: true };
  }

  if (!ctx.isOnline()) {
    return { ok: false, error: 'Không có kết nối mạng. Vui lòng thử lại khi có mạng.' };
  }

  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    return { ok: false, error: 'Tính năng cộng đồng hiện chưa sẵn sàng.' };
  }

  const targetUserId = state.authUser!.id;
  const targetScope = state.authScope;

  const res = await adapter.reportCommunityItem({
    targetType: params.targetType,
    targetId: params.targetId,
    reporterId: targetUserId,
    reason: params.reason,
  });

  if (ctx.getState().authScope !== targetScope || ctx.getState().authUser?.id !== targetUserId) {
    return { ok: false, error: 'Phiên đăng nhập đã thay đổi.' };
  }

  if (!res.ok) {
    return {
      ok: false,
      error: res.reason === 'offline' ? res.error : 'Không thể gửi báo cáo lúc này. Vui lòng thử lại sau.',
    };
  }

  const latestState = ctx.getState();
  if (params.targetType === 'food') {
    if (!latestState.reportedCommunityFoodIds.includes(params.targetId)) {
      ctx.setState({
        reportedCommunityFoodIds: [...latestState.reportedCommunityFoodIds, params.targetId],
      });
    }
    await refreshCommunityFoodsRuntime(ctx);
  } else {
    if (!latestState.reportedCommunityIngredientIds.includes(params.targetId)) {
      ctx.setState({
        reportedCommunityIngredientIds: [
          ...latestState.reportedCommunityIngredientIds,
          params.targetId,
        ],
      });
    }
    await refreshCommunityIngredientsRuntime(ctx);
  }

  return { ok: true, ...(res.alreadyReported ? { alreadyReported: true } : {}) };
}
