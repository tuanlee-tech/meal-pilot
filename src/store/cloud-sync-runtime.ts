import { AUTH_CONSTANTS, CLOUD_SYNC_CONSTANTS } from '../config/constants';
import { buildAuthScope, type AuthAdapter, type AuthResult, type AuthScope, type AuthUser } from '../core/auth-scope';
import { shouldShowOnboarding } from '../core/onboarding';
import {
  createCloudSyncScheduler,
  readLocalSyncMeta,
  resolveInitialCloudSyncDecision,
  writeLocalSyncMeta,
  type CloudSyncAdapter,
  type CloudSyncScheduler,
  type CloudSyncStatus,
} from '../core/cloud-sync';
import {
  flushPendingAppState,
  getActiveAsyncStorageAdapter,
  loadAppStateFromAsyncStorage,
  readStoredAppStateFromAsyncStorage,
  saveAppStateAsync,
  setActiveStorageScope,
  type PersistedAppState,
} from '../storage/app-storage';

export interface CloudSyncStoreSlice {
  authScope: AuthScope;
  authUser: AuthUser | null;
  hydrated: boolean;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  syncError: string | null;
  syncPending: boolean;
}

export interface CloudSyncRuntimeContext {
  getState: () => CloudSyncStoreSlice;
  setState: (partial: Partial<CloudSyncStoreSlice> & Partial<PersistedAppState> & { pendingMealFocus?: null }) => void;
  resolveAdapter: () => Promise<CloudSyncAdapter>;
  isEnabled: () => boolean;
  isOnline: () => boolean;
  getAuthSwitchSequence: () => number;
  getDebounceMs: () => number | undefined;
}

export interface CloudSyncPayload {
  userId: string;
  scope: AuthScope;
  state: PersistedAppState;
}

const loadSupabaseAuth = () => import('../adapters/supabase-auth');
const loadSupabaseCloudSync = () => import('../adapters/supabase-cloud-sync');
const loadMealMediaStorage = () => import('../storage/meal-media-storage');

export async function resolveAuthAdapter(customAdapter?: AuthAdapter): Promise<AuthAdapter> {
  if (customAdapter) {
    return customAdapter;
  }
  const mod = await loadSupabaseAuth();
  return mod.getDefaultSupabaseAuthAdapter();
}

export async function resolveCloudSyncAdapter(
  customAdapter?: CloudSyncAdapter,
): Promise<CloudSyncAdapter> {
  if (customAdapter) {
    return customAdapter;
  }
  const mod = await loadSupabaseCloudSync();
  return mod.getDefaultSupabaseCloudSyncAdapter();
}

let scheduler: CloudSyncScheduler<CloudSyncPayload> | null = null;
let schedulerDebounceMs: number | null = null;

export function cancelCloudSyncScheduler(): void {
  scheduler?.cancel();
  scheduler = null;
  schedulerDebounceMs = null;
}

export async function pushUserSnapshotToCloud(
  ctx: CloudSyncRuntimeContext,
  userId: string,
  scope: AuthScope,
  snapshot: PersistedAppState,
): Promise<boolean> {
  if (!ctx.isEnabled()) {
    return false;
  }
  const adapter = await ctx.resolveAdapter();
  if (!adapter.isConfigured()) {
    return false;
  }
  const current = ctx.getState();
  if (current.authScope !== scope || current.authUser?.id !== userId) {
    return false;
  }

  if (!ctx.isOnline()) {
    await writeLocalSyncMeta(getActiveAsyncStorageAdapter(), scope, {
      dirty: true,
      lastSyncedAt: current.lastSyncedAt,
      localUpdatedAt: new Date().toISOString(),
    });
    if (ctx.getState().authScope === scope) {
      ctx.setState({ syncStatus: 'offline', syncPending: true, syncError: null });
    }
    return false;
  }

  ctx.setState({ syncStatus: 'syncing', syncError: null });
  const result = await adapter.pushSnapshot(userId, snapshot);
  if (ctx.getState().authScope !== scope || ctx.getState().authUser?.id !== userId) {
    return false;
  }

  if (result.ok) {
    await writeLocalSyncMeta(getActiveAsyncStorageAdapter(), scope, {
      dirty: false,
      lastSyncedAt: result.updatedAt,
      localUpdatedAt: result.updatedAt,
    });
    ctx.setState({
      syncStatus: 'synced',
      lastSyncedAt: result.updatedAt,
      syncError: null,
      syncPending: false,
    });
    return true;
  }

  if (result.reason === 'offline') {
    ctx.setState({ syncStatus: 'offline', syncPending: true, syncError: null });
    return false;
  }

  if (result.reason === 'unconfigured') {
    ctx.setState({ syncStatus: 'idle', syncError: null });
    return false;
  }

  ctx.setState({ syncStatus: 'error', syncPending: true, syncError: result.error });
  return false;
}

export function scheduleCloudSync(
  ctx: CloudSyncRuntimeContext,
  payload: CloudSyncPayload,
): void {
  const debounceMs = ctx.getDebounceMs() ?? CLOUD_SYNC_CONSTANTS.DEBOUNCE_MS;
  if (!scheduler || schedulerDebounceMs !== debounceMs) {
    scheduler?.cancel();
    schedulerDebounceMs = debounceMs;
    scheduler = createCloudSyncScheduler({
      debounceMs,
      onSync: async (nextPayload) => {
        await pushUserSnapshotToCloud(ctx, nextPayload.userId, nextPayload.scope, nextPayload.state);
      },
    });
  }

  void writeLocalSyncMeta(getActiveAsyncStorageAdapter(), payload.scope, {
    dirty: true,
    lastSyncedAt: ctx.getState().lastSyncedAt,
    localUpdatedAt: new Date().toISOString(),
  });

  if (!ctx.isOnline()) {
    ctx.setState({ syncStatus: 'offline', syncPending: true, syncError: null });
    return;
  }

  ctx.setState({ syncPending: true, syncError: null });
  scheduler.schedule(payload);
}

export async function reconcileUserCloudState(
  ctx: CloudSyncRuntimeContext,
  user: AuthUser,
  scope: AuthScope,
  seq: number,
  options: { allowGuestMerge: boolean },
): Promise<boolean> {
  if (!ctx.isEnabled()) {
    return false;
  }
  const cloudAdapter = await ctx.resolveAdapter();
  if (!cloudAdapter.isConfigured() || seq !== ctx.getAuthSwitchSequence()) {
    return false;
  }

  const storageAdapter = getActiveAsyncStorageAdapter();
  const [localUserState, guestState, localMeta] = await Promise.all([
    readStoredAppStateFromAsyncStorage({ asyncAdapter: storageAdapter, scope }),
    options.allowGuestMerge
      ? readStoredAppStateFromAsyncStorage({
          asyncAdapter: storageAdapter,
          scope: AUTH_CONSTANTS.GUEST_SCOPE,
        })
      : Promise.resolve(null),
    readLocalSyncMeta(storageAdapter, scope),
  ]);
  if (seq !== ctx.getAuthSwitchSequence()) return false;

  if (!ctx.isOnline()) {
    ctx.setState({
      syncStatus: 'offline',
      lastSyncedAt: localMeta.lastSyncedAt,
      syncPending: localMeta.dirty,
      syncError: null,
    });
    return false;
  }

  ctx.setState({ syncStatus: 'syncing', syncError: null });
  const pullRes = await cloudAdapter.pullSnapshot(user.id);
  if (seq !== ctx.getAuthSwitchSequence()) return false;

  if (!pullRes.ok) {
    if (pullRes.reason === 'offline') {
      ctx.setState({
        syncStatus: 'offline',
        lastSyncedAt: localMeta.lastSyncedAt,
        syncPending: localMeta.dirty,
        syncError: null,
      });
    } else if (pullRes.reason === 'error') {
      ctx.setState({
        syncStatus: 'error',
        lastSyncedAt: localMeta.lastSyncedAt,
        syncPending: localMeta.dirty,
        syncError: pullRes.error,
      });
    }
    return false;
  }

  const decision = resolveInitialCloudSyncDecision({
    remote: pullRes.snapshot,
    localUserState,
    localMeta,
    guestState,
    allowGuestMerge: options.allowGuestMerge,
  });

  if (decision.action === 'hydrate_remote') {
    await saveAppStateAsync(decision.state, storageAdapter, scope);
    await writeLocalSyncMeta(storageAdapter, scope, {
      dirty: false,
      lastSyncedAt: decision.syncedAt,
      localUpdatedAt: decision.syncedAt,
    });
    if (seq !== ctx.getAuthSwitchSequence()) return false;
    ctx.setState({
      ...decision.state,
      hydrated: true,
      pendingMealFocus: null,
      syncStatus: 'synced',
      lastSyncedAt: decision.syncedAt,
      syncError: null,
      syncPending: false,
    });
    void loadMealMediaStorage().then((m) =>
      m.handleMealMediaOnlineRecovery({ userId: user.id, scope, isOnline: ctx.isOnline }),
    );
    return true;
  }

  if (decision.action === 'merge_guest_to_cloud' || decision.action === 'push_local_user') {
    const mediaMod = await loadMealMediaStorage();
    const migratedState = mediaMod.isCloudMealMediaSyncEnabled()
      ? await mediaMod.migrateStateLocalMealImagesToCloud({
          state: decision.state,
          userId: user.id,
          scope,
          isOnline: ctx.isOnline,
        })
      : decision.state;

    let applied = false;
    if (decision.action === 'merge_guest_to_cloud' || migratedState !== decision.state) {
      await saveAppStateAsync(migratedState, storageAdapter, scope);
      if (seq !== ctx.getAuthSwitchSequence()) return false;
      ctx.setState({
        ...migratedState,
        hydrated: true,
        pendingMealFocus: null,
      });
      applied = true;
    }
    await pushUserSnapshotToCloud(ctx, user.id, scope, migratedState);
    void mediaMod.handleMealMediaOnlineRecovery({ userId: user.id, scope, isOnline: ctx.isOnline });
    return applied;
  }

  ctx.setState({
    syncStatus: 'synced',
    lastSyncedAt: localMeta.lastSyncedAt,
    syncError: null,
    syncPending: false,
  });
  void loadMealMediaStorage().then((m) =>
    m.handleMealMediaOnlineRecovery({ userId: user.id, scope, isOnline: ctx.isOnline }),
  );
  return false;
}

export async function syncNowRuntime(
  ctx: CloudSyncRuntimeContext,
  snapshot: PersistedAppState,
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void,
  options?: { silent?: boolean },
): Promise<boolean> {
  const state = ctx.getState();
  if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE || !ctx.isEnabled()) {
    return false;
  }
  if (!ctx.isOnline()) {
    ctx.setState({ syncStatus: 'offline', syncError: null });
    if (!options?.silent) {
      showToast(CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE, 'info');
    }
    return false;
  }

  await flushPendingAppState();
  cancelCloudSyncScheduler();
  void loadMealMediaStorage().then((m) =>
    m.handleMealMediaOnlineRecovery({
      userId: state.authUser!.id,
      scope: state.authScope,
      isOnline: ctx.isOnline,
    }),
  );
  const ok = await pushUserSnapshotToCloud(ctx, state.authUser.id, state.authScope, snapshot);
  if (!options?.silent) {
    if (ok) {
      showToast('Đã đồng bộ dữ liệu lên đám mây!');
    } else if (ctx.getState().syncStatus === 'error') {
      showToast(ctx.getState().syncError ?? 'Không thể đồng bộ lên đám mây.', 'error');
    }
  }
  return ok;
}

export function onNetworkOnline(ctx: CloudSyncRuntimeContext): void {
  const state = ctx.getState();
  if (!state.authUser || state.authScope === AUTH_CONSTANTS.GUEST_SCOPE) {
    return;
  }
  void loadMealMediaStorage().then((m) =>
    m.handleMealMediaOnlineRecovery({
      userId: state.authUser!.id,
      scope: state.authScope,
      isOnline: ctx.isOnline,
    }),
  );
}

export async function runSignInWithGoogle(params: {
  resolveAuthAdapter: () => Promise<AuthAdapter>;
  setBusy: (busy: boolean) => void;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
  redirectTo?: string;
}): Promise<AuthResult> {
  params.setBusy(true);
  try {
    const adapter = await params.resolveAuthAdapter();
    const result = await adapter.signInWithGoogle(params.redirectTo);
    if (!result.ok) {
      params.showToast(result.error, 'info');
    }
    return result;
  } finally {
    params.setBusy(false);
  }
}

export async function runSignInWithEmail(params: {
  resolveAuthAdapter: () => Promise<AuthAdapter>;
  switchAuthSession: (user: AuthUser | null) => Promise<void>;
  setBusy: (busy: boolean) => void;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
  email: string;
  password: string;
}): Promise<AuthResult> {
  params.setBusy(true);
  try {
    const adapter = await params.resolveAuthAdapter();
    const result = await adapter.signInWithEmail(params.email, params.password);
    if (result.ok && result.user) {
      await params.switchAuthSession(result.user);
      params.showToast(`Đã đăng nhập ${result.user.email}`);
    } else if (!result.ok) {
      params.showToast(result.error, 'error');
    }
    return result;
  } finally {
    params.setBusy(false);
  }
}

export async function runSignUpWithEmail(params: {
  resolveAuthAdapter: () => Promise<AuthAdapter>;
  switchAuthSession: (user: AuthUser | null) => Promise<void>;
  setBusy: (busy: boolean) => void;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
  email: string;
  password: string;
  redirectTo?: string;
}): Promise<AuthResult> {
  params.setBusy(true);
  try {
    const adapter = await params.resolveAuthAdapter();
    const result = await adapter.signUpWithEmail(params.email, params.password, params.redirectTo);
    if (result.ok && result.user) {
      await params.switchAuthSession(result.user);
      params.showToast(`Đã tạo tài khoản ${result.user.email}`);
    } else if (result.ok && result.message) {
      params.showToast(result.message, 'info');
    } else if (!result.ok) {
      params.showToast(result.error, 'error');
    }
    return result;
  } finally {
    params.setBusy(false);
  }
}

export async function runResendSignupConfirmation(params: {
  resolveAuthAdapter: () => Promise<AuthAdapter>;
  setBusy: (busy: boolean) => void;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
  email: string;
  redirectTo?: string;
}): Promise<AuthResult> {
  params.setBusy(true);
  try {
    const adapter = await params.resolveAuthAdapter();
    if (!adapter.resendSignupConfirmation) {
      const error = AUTH_CONSTANTS.UNCONFIGURED_MESSAGE;
      params.showToast(error, 'error');
      return { ok: false, error };
    }
    const result = await adapter.resendSignupConfirmation(params.email, params.redirectTo);
    if (result.ok && result.message) {
      params.showToast(result.message, 'info');
    } else if (!result.ok) {
      params.showToast(result.error, 'error');
    }
    return result;
  } finally {
    params.setBusy(false);
  }
}

export async function runSendPasswordResetEmail(params: {
  resolveAuthAdapter: () => Promise<AuthAdapter>;
  setBusy: (busy: boolean) => void;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
  email: string;
  redirectTo?: string;
}): Promise<AuthResult> {
  params.setBusy(true);
  try {
    const adapter = await params.resolveAuthAdapter();
    if (!adapter.sendPasswordResetEmail) {
      const error = AUTH_CONSTANTS.UNCONFIGURED_MESSAGE;
      params.showToast(error, 'error');
      return { ok: false, error };
    }
    const result = await adapter.sendPasswordResetEmail(params.email, params.redirectTo);
    if (result.ok && result.message) {
      params.showToast(result.message, 'info');
    } else if (!result.ok) {
      params.showToast(result.error, 'error');
    }
    return result;
  } finally {
    params.setBusy(false);
  }
}

export async function runUpdatePassword(params: {
  resolveAuthAdapter: () => Promise<AuthAdapter>;
  setBusy: (busy: boolean) => void;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
  onUserUpdated?: (user: AuthUser) => void;
  newPassword: string;
}): Promise<AuthResult> {
  params.setBusy(true);
  try {
    const adapter = await params.resolveAuthAdapter();
    if (!adapter.updatePassword) {
      const error = AUTH_CONSTANTS.UNCONFIGURED_MESSAGE;
      params.showToast(error, 'error');
      return { ok: false, error };
    }
    const result = await adapter.updatePassword(params.newPassword);
    if (result.ok) {
      if (result.user) {
        params.onUserUpdated?.(result.user);
      }
      params.showToast(result.message ?? AUTH_CONSTANTS.PASSWORD_UPDATED_MESSAGE, 'success');
    } else {
      params.showToast(result.error, 'error');
    }
    return result;
  } finally {
    params.setBusy(false);
  }
}

export async function runSignOut(params: {
  resolveAuthAdapter: () => Promise<AuthAdapter>;
  switchAuthSession: (user: AuthUser | null) => Promise<void>;
  syncBeforeSignOut: () => Promise<void>;
  resetScheduler: () => void;
  setBusy: (busy: boolean) => void;
  showToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
}): Promise<void> {
  params.setBusy(true);
  try {
    await params.syncBeforeSignOut();
    params.resetScheduler();
    const adapter = await params.resolveAuthAdapter();
    const result = await adapter.signOut();
    if (!result.ok) {
      params.showToast(result.error, 'error');
      return;
    }
    await params.switchAuthSession(null);
    params.showToast('Đã đăng xuất. Đang dùng Chế độ Khách.', 'info');
  } finally {
    params.setBusy(false);
  }
}

let activeSwitchPromise: Promise<void> | null = null;
let activeSwitchTargetScope: AuthScope | null = null;

export async function runSwitchAuthSession(params: {
  ctx: CloudSyncRuntimeContext;
  user: AuthUser | null;
  bumpAuthSwitchSequence: () => number;
  resetScheduler: () => void;
}): Promise<void> {
  const nextScope = buildAuthScope(params.user?.id);
  const currentScope = params.ctx.getState().authScope;

  if (nextScope === currentScope && params.ctx.getState().hydrated) {
    params.ctx.setState({ authUser: params.user });
    return;
  }

  if (activeSwitchPromise && activeSwitchTargetScope === nextScope) {
    return activeSwitchPromise;
  }

  const seq = params.bumpAuthSwitchSequence();
  activeSwitchTargetScope = nextScope;

  const run = (async () => {
    params.resetScheduler();
    await flushPendingAppState();
    if (seq !== params.ctx.getAuthSwitchSequence()) return;

    setActiveStorageScope(nextScope);
    params.ctx.setState({
      authScope: nextScope,
      authUser: params.user,
      pendingMealFocus: null,
      syncStatus: params.user ? params.ctx.getState().syncStatus : 'idle',
      syncError: null,
      syncPending: false,
    });

    const loaded = await loadAppStateFromAsyncStorage({ scope: nextScope });
    if (seq !== params.ctx.getAuthSwitchSequence()) return;
    const shouldDeferEmptyUserCommit =
      Boolean(params.user) &&
      params.ctx.isEnabled() &&
      params.ctx.isOnline() &&
      shouldShowOnboarding(loaded);

    if (!shouldDeferEmptyUserCommit) {
      params.ctx.setState({ ...loaded, hydrated: true, pendingMealFocus: null });
    }

    if (params.user && params.ctx.isEnabled()) {
      const appliedState = await reconcileUserCloudState(params.ctx, params.user, nextScope, seq, {
        allowGuestMerge: true,
      });
      if (shouldDeferEmptyUserCommit && !appliedState && seq === params.ctx.getAuthSwitchSequence()) {
        params.ctx.setState({ ...loaded, hydrated: true, pendingMealFocus: null });
      }
    } else if (!params.user) {
      params.ctx.setState({
        syncStatus: 'idle',
        lastSyncedAt: null,
        syncError: null,
        syncPending: false,
      });
    }
  })();

  activeSwitchPromise = run;
  try {
    await run;
  } finally {
    if (activeSwitchPromise === run) {
      activeSwitchPromise = null;
      activeSwitchTargetScope = null;
    }
  }
}

export async function runInitAuthAndHydrate(params: {
  ctx: CloudSyncRuntimeContext;
  customAuthAdapter?: AuthAdapter;
  setAuthConfigured: (configured: boolean) => void;
  setAuthInitialized: (initialized: boolean) => void;
  hydrateScope: (scope: AuthScope) => Promise<void>;
  onAuthChange: (user: AuthUser | null) => void;
  onPasswordRecovery?: () => void;
  showToast?: (text: string, tone?: 'success' | 'info' | 'error') => void;
}): Promise<() => void> {
  const adapter = await resolveAuthAdapter(params.customAuthAdapter);
  const configured = adapter.isConfigured();
  params.setAuthConfigured(configured);

  const callbackError = adapter.consumeAuthCallbackError?.();
  if (callbackError) {
    params.showToast?.(callbackError, 'error');
  }

  const unsubRecovery = params.onPasswordRecovery
    ? adapter.onPasswordRecovery?.(params.onPasswordRecovery)
    : undefined;

  let sessionUser: AuthUser | null = null;
  if (configured) {
    try {
      sessionUser = await adapter.getSession();
    } catch {
      sessionUser = null;
    }
  }
  const initialScope = buildAuthScope(sessionUser?.id);
  setActiveStorageScope(initialScope);
  params.ctx.setState({
    authScope: initialScope,
    authUser: sessionUser,
  });
  params.setAuthInitialized(true);

  await params.hydrateScope(initialScope);

  if (sessionUser && params.ctx.isEnabled()) {
    await reconcileUserCloudState(
      params.ctx,
      sessionUser,
      initialScope,
      params.ctx.getAuthSwitchSequence(),
      { allowGuestMerge: true },
    );
  }

  const unsubAuth = adapter.onAuthStateChange(params.onAuthChange);
  return () => {
    unsubAuth();
    unsubRecovery?.();
  };
}
