import { AUTH_CONSTANTS } from '../config/constants';
import type { AuthScope, AuthUser } from '../core/auth-scope';
import {
  dequeueCommunityFoodOp,
  enqueueCommunityFoodArchive,
  enqueueCommunityFoodPublish,
  enqueueCommunityProfileSync,
  markCommunityProfileSynced,
  readPendingCommunityQueue,
  resolveEffectivePublicProfile,
  writePendingCommunityQueue,
  type CommunityCatalogAdapter,
  type CommunityFoodItem,
  type CommunityFoodPayload,
  type PublicProfile,
  type PublishedCommunityFoodMeta,
} from '../core/community-catalog';
import { getActiveAsyncStorageAdapter } from '../storage/app-storage';

export interface CommunityStoreSlice {
  authScope: AuthScope;
  authUser: AuthUser | null;
  publicProfile: PublicProfile | null;
  publishedCommunityFoods: Record<string, PublishedCommunityFoodMeta>;
  communityFoods: CommunityFoodItem[];
  communityLoading: boolean;
}

export interface CommunityRuntimeContext {
  getState: () => CommunityStoreSlice;
  setState: (partial: Partial<CommunityStoreSlice>) => void;
  persistPublishedMeta: (
    foodId: string,
    patch: Partial<PublishedCommunityFoodMeta>,
  ) => void;
  persistPublicProfile: (profile: PublicProfile) => void;
  resolveAdapter: () => Promise<CommunityCatalogAdapter>;
  isEnabled: () => boolean;
  isOnline: () => boolean;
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

  if (!queue.profilePending && queue.foodOps.length === 0) {
    return;
  }

  const effectiveProfile = resolveEffectivePublicProfile(
    ctx.getState().publicProfile,
    ctx.getState().authUser,
  );

  if ((queue.profilePending || queue.foodOps.some((op) => op.kind === 'publish')) && effectiveProfile) {
    const profileRes = await adapter.upsertPublicProfile(userId, effectiveProfile);
    if (!profileRes.ok) {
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
      const res = await adapter.publishCommunityFood({
        communityId: op.communityId,
        ownerId: userId,
        payload: op.payload,
      });
      if (!res.ok) {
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
        return;
      }
      queue = dequeueCommunityFoodOp(queue, op.communityId);
      await writePendingCommunityQueue(storage, scope, queue);
    }
  }

  await refreshCommunityFoodsRuntime(ctx);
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
    ctx.setState({ communityFoods: [], communityLoading: false });
    return;
  }
  if (!ctx.isOnline()) {
    ctx.setState({ communityLoading: false });
    return;
  }

  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    ctx.setState({ communityLoading: false });
    return;
  }

  const targetUserId = state.authUser.id;
  const targetScope = state.authScope;
  ctx.setState({ communityLoading: true });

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

    const listRes = await adapter.listCommunityFoods();
    if (ctx.getState().authScope !== targetScope || ctx.getState().authUser?.id !== targetUserId) {
      return;
    }
    if (listRes.ok) {
      ctx.setState({ communityFoods: listRes.items, communityLoading: false });
    } else {
      ctx.setState({ communityLoading: false });
    }
  } catch {
    if (ctx.getState().authScope === targetScope && ctx.getState().authUser?.id === targetUserId) {
      ctx.setState({ communityLoading: false });
    }
  }
}
