import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_CONSTANTS } from '../../config/constants';
import type { AuthAdapter, AuthResult, AuthUser } from '../../core/auth-scope';
import type { CloudMealMediaAdapter } from '../../core/cloud-meal-media';
import type { CloudSyncAdapter } from '../../core/cloud-sync';
import defaultFoodDb from '../../data/food-database.json';
import {
  createDefaultAppState,
  flushPendingAppState,
  setActiveAsyncStorageAdapter,
  setActiveStorageScope,
  type AsyncStorageAdapter,
  type PersistedAppState,
} from '../../storage/app-storage';
import {
  createLocalMealMediaStore,
  ensureLocalMealImageUrl,
  setActiveCloudMealMediaAdapter,
  setActiveLocalMealMediaStore,
  type MealMediaIdbDriver,
} from '../../storage/meal-media-storage';
import type { FoodItem } from '../../types/domain';
import { useAppStore } from '../useAppStore';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

function createMemoryAsyncAdapter(): {
  adapter: AsyncStorageAdapter;
  backing: Record<string, string>;
} {
  const backing: Record<string, string> = {};
  return {
    backing,
    adapter: {
      getItem: async (key) => backing[key] ?? null,
      setItem: async (key, value) => {
        backing[key] = value;
      },
    },
  };
}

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

function createMockAuthAdapter(initialUser: AuthUser | null = null): AuthAdapter {
  let currentUser = initialUser;
  return {
    isConfigured: () => true,
    getSession: async () => currentUser,
    onAuthStateChange: () => () => {},
    signInWithGoogle: vi.fn(async (): Promise<AuthResult> => ({ ok: true, user: null })),
    signInWithEmail: vi.fn(async (email: string): Promise<AuthResult> => {
      const user: AuthUser = {
        id: email.startsWith('new@') ? 'u-new' : 'u-remote',
        email,
        provider: 'email',
      };
      currentUser = user;
      return { ok: true, user };
    }),
    signUpWithEmail: vi.fn(async (): Promise<AuthResult> => ({
      ok: true,
      user: null,
      needsEmailConfirmation: true,
      message: 'Đã gửi email xác nhận',
    })),
    signOut: vi.fn(async (): Promise<AuthResult> => {
      currentUser = null;
      return { ok: true, user: null };
    }),
  };
}

function createMockCloudAdapter(
  initialCloud: Record<string, { state: PersistedAppState; updatedAt: string }> = {},
  options?: { isOnline?: () => boolean },
): {
  adapter: CloudSyncAdapter;
  cloudStore: Record<string, { state: PersistedAppState; updatedAt: string }>;
} {
  const cloudStore = { ...initialCloud };
  const isOnline = options?.isOnline ?? (() => true);
  return {
    cloudStore,
    adapter: {
      isConfigured: () => true,
      pullSnapshot: async (userId) => {
        if (!isOnline()) return { ok: false, reason: 'offline', error: 'offline' };
        const row = cloudStore[userId];
        return {
          ok: true,
          snapshot: row ? { state: row.state, updatedAt: row.updatedAt } : null,
        };
      },
      pushSnapshot: async (userId, state) => {
        if (!isOnline()) return { ok: false, reason: 'offline', error: 'offline' };
        const updatedAt = '2026-12-07T16:00:00.000Z';
        cloudStore[userId] = { state, updatedAt };
        return { ok: true, updatedAt };
      },
    },
  };
}

function createMockMediaAdapter(
  initialFiles: Record<string, Blob> = {},
  options?: { isOnline?: () => boolean },
) {
  const files = new Map<string, Blob>(Object.entries(initialFiles));
  const isOnline = options?.isOnline ?? (() => true);

  const uploadMealImage = vi.fn(async (userId: string, foodId: string, blob: Blob) => {
    if (!isOnline()) {
      return { ok: false as const, reason: 'offline' as const, error: 'offline' };
    }
    const path = `${userId}/${foodId}.webp`;
    files.set(path, blob);
    return { ok: true as const, path };
  });

  const downloadMealImage = vi.fn(async (storagePath: string) => {
    if (!isOnline()) {
      return { ok: false as const, reason: 'offline' as const, error: 'offline' };
    }
    const blob = files.get(storagePath);
    if (!blob) {
      return { ok: false as const, reason: 'not_found' as const, error: 'Object not found' };
    }
    return { ok: true as const, blob };
  });

  const deleteMealImage = vi.fn(async (storagePath: string) => {
    if (!isOnline()) {
      return { ok: false as const, reason: 'offline' as const, error: 'offline' };
    }
    files.delete(storagePath);
    return { ok: true as const };
  });

  const adapter: CloudMealMediaAdapter = {
    isConfigured: () => true,
    uploadMealImage,
    downloadMealImage,
    deleteMealImage,
  };

  return { adapter, files, uploadMealImage, downloadMealImage, deleteMealImage };
}

describe('useAppStore cloudMealImages (Storage sync, guest migration, cross-device & offline)', () => {
  let rawMediaMap: Map<string, Blob>;

  beforeEach(async () => {
    await flushPendingAppState();
    const { driver, map } = createMemoryMediaDriver();
    rawMediaMap = map;
    setActiveLocalMealMediaStore(
      createLocalMealMediaStore({
        idb: driver,
        hasIndexedDb: true,
        urlHost: {
          createObjectURL: (b) => `blob:test/${b.size}-${Math.random().toString(36).slice(2, 6)}`,
          revokeObjectURL: () => {},
        },
      }),
    );
    setActiveCloudMealMediaAdapter(undefined);
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(undefined);
    useAppStore.getState().setAuthAdapter(undefined);
    useAppStore.getState().setCloudSyncAdapter(undefined);
    useAppStore.getState().setCloudSyncRuntimeOptions(undefined);
    useAppStore.setState({
      ...createDefaultAppState(new Date('2026-12-07T00:00:00.000Z')),
      hydrated: false,
      toast: null,
      authScope: AUTH_CONSTANTS.GUEST_SCOPE,
      authUser: null,
      authConfigured: false,
      authInitialized: false,
      authBusy: false,
      syncStatus: 'idle',
      lastSyncedAt: null,
      syncError: null,
      syncPending: false,
    });
  });

  afterEach(async () => {
    await flushPendingAppState();
    setActiveCloudMealMediaAdapter(undefined);
    setActiveLocalMealMediaStore(undefined);
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(undefined);
    useAppStore.getState().setAuthAdapter(undefined);
    useAppStore.getState().setCloudSyncAdapter(undefined);
    useAppStore.getState().setCloudSyncRuntimeOptions(undefined);
  });

  it('khi đã đăng nhập, setFoodCustomImage lưu IndexedDB tức thì và upload nền lên <userId>/<foodId>.webp', async () => {
    const { adapter: asyncAdapter } = createMemoryAsyncAdapter();
    const authAdapter = createMockAuthAdapter({
      id: 'u-1',
      email: 'u1@example.com',
      provider: 'email',
    });
    const { adapter: cloudAdapter } = createMockCloudAdapter();
    let resolveUpload!: (res: { ok: true; path: string }) => void;
    const uploadDeferred = new Promise<{ ok: true; path: string }>((resolve) => {
      resolveUpload = resolve;
    });
    const { adapter: mediaAdapter, uploadMealImage } = createMockMediaAdapter();
    uploadMealImage.mockImplementationOnce(async () => uploadDeferred);

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);
    useAppStore.getState().setCloudSyncAdapter(cloudAdapter);
    useAppStore.getState().setCloudSyncRuntimeOptions({ debounceMs: 50, isOnline: () => true });
    setActiveCloudMealMediaAdapter(mediaAdapter);

    const unsub = await useAppStore.getState().initAuthAndHydrate();
    const created = useAppStore.getState().addCustomFood({
      name: 'Bún bò Huế',
      mealTypes: ['lunch'],
      baseCalories: 520,
      baseProtein: 35,
      baseCarbs: 62,
      baseFat: 12,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const blob = new Blob(['webp-bun-bo'], { type: 'image/webp' });
    // Không bị block bởi upload mạng
    await useAppStore.getState().setFoodCustomImage(created.item.id, blob);

    expect(rawMediaMap.has(`media:u-1/${created.item.id}.webp`)).toBe(true);
    expect(useAppStore.getState().customFoods[0].imageUrl).toBe(`media:u-1/${created.item.id}.webp`);

    resolveUpload({ ok: true, path: `u-1/${created.item.id}.webp` });
    await vi.waitFor(() => {
      expect(uploadMealImage).toHaveBeenCalledWith('u-1', created.item.id, blob);
    });
    unsub();
  });

  it('đồng bộ ngược ảnh tạo ở Chế độ Khách sau khi gộp sang Tài khoản người dùng mới và giữ nguyên khóa guest', async () => {
    const { adapter: asyncAdapter } = createMemoryAsyncAdapter();
    const authAdapter = createMockAuthAdapter(null);
    const { adapter: cloudAdapter, cloudStore } = createMockCloudAdapter({});
    const { adapter: mediaAdapter, files } = createMockMediaAdapter();

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);
    useAppStore.getState().setCloudSyncAdapter(cloudAdapter);
    setActiveCloudMealMediaAdapter(mediaAdapter);

    await useAppStore.getState().initAuthAndHydrate();

    const created = useAppStore.getState().addCustomFood({
      name: 'Salad ức gà',
      mealTypes: ['lunch'],
      baseCalories: 390,
      baseProtein: 42,
      baseCarbs: 20,
      baseFat: 12,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const customBlob = new Blob(['guest-custom-webp'], { type: 'image/webp' });
    const defaultBlob = new Blob(['guest-default-webp'], { type: 'image/webp' });
    const defaultId = DEFAULT_FOODS[0].id;

    await useAppStore.getState().setFoodCustomImage(created.item.id, customBlob);
    await useAppStore.getState().setFoodCustomImage(defaultId, defaultBlob);
    await flushPendingAppState();

    expect(rawMediaMap.has(`media:${created.item.id}`)).toBe(true);
    expect(rawMediaMap.has(`media:${defaultId}`)).toBe(true);

    // Đăng nhập tài khoản mới chưa có bản ghi cloud -> gộp cả state lẫn ảnh
    await useAppStore.getState().signInWithEmail('new@example.com', 'secret123');

    await vi.waitFor(() => {
      expect(files.has(`u-new/${created.item.id}.webp`)).toBe(true);
      expect(files.has(`u-new/${defaultId}.webp`)).toBe(true);
    });

    expect(useAppStore.getState().customFoods[0].imageUrl).toBe(`media:u-new/${created.item.id}.webp`);
    expect(useAppStore.getState().defaultFoodOverrides[defaultId]?.imageUrl).toBe(
      `media:u-new/${defaultId}.webp`,
    );
    expect(cloudStore['u-new']?.state.customFoods[0].imageUrl).toBe(
      `media:u-new/${created.item.id}.webp`,
    );

    // Ảnh gốc của Chế độ Khách vẫn còn nguyên
    expect(rawMediaMap.has(`media:${created.item.id}`)).toBe(true);
    expect(rawMediaMap.has(`media:${defaultId}`)).toBe(true);
  });

  it('trên thiết bị khác: tải ảnh từ Storage, cache vào IndexedDB để dùng offline và tự retry khi có mạng lại', async () => {
    let online = false;
    const { adapter: asyncAdapter } = createMemoryAsyncAdapter();
    const remoteState = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    remoteState.onboardingCompleted = true;
    remoteState.customFoods = [
      {
        id: 'custom_remote_1',
        name: 'Phở bò',
        mealTypes: ['breakfast'],
        cookingStyles: ['vietnamese_trad'],
        isDryForLunch: false,
        baseCalories: 460,
        baseProtein: 32,
        baseCarbs: 55,
        baseFat: 10,
        ingredients: [],
        prepNote: '',
        imageUrl: 'media:u-remote/custom_remote_1.webp',
      },
    ];

    const authAdapter = createMockAuthAdapter({
      id: 'u-remote',
      email: 'remote@example.com',
      provider: 'email',
    });
    const { adapter: cloudAdapter } = createMockCloudAdapter({
      'u-remote': { state: remoteState, updatedAt: '2026-12-07T10:00:00.000Z' },
    });
    const remoteBlob = new Blob(['remote-pho-webp'], { type: 'image/webp' });
    const { adapter: mediaAdapter, downloadMealImage } = createMockMediaAdapter(
      { 'u-remote/custom_remote_1.webp': remoteBlob },
      { isOnline: () => online },
    );

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);
    useAppStore.getState().setCloudSyncAdapter(cloudAdapter);
    useAppStore.getState().setCloudSyncRuntimeOptions({ isOnline: () => online });
    setActiveCloudMealMediaAdapter(mediaAdapter);

    const unsub = await useAppStore.getState().initAuthAndHydrate();

    // 1. Offline lúc đầu -> không ném lỗi, trả về null
    expect(await ensureLocalMealImageUrl('media:u-remote/custom_remote_1.webp')).toBeNull();

    // 2. Có mạng trở lại -> tự tải từ Storage và cache vào IndexedDB
    online = true;
    useAppStore.getState().handleNetworkStatusChange(true);

    await vi.waitFor(() => {
      expect(rawMediaMap.has('media:u-remote/custom_remote_1.webp')).toBe(true);
    });
    expect(downloadMealImage).toHaveBeenCalledWith('u-remote/custom_remote_1.webp');

    // 3. Mất mạng lại -> đọc từ cache cục bộ, không gọi Storage nữa
    online = false;
    downloadMealImage.mockClear();
    const cachedUrl = await ensureLocalMealImageUrl('media:u-remote/custom_remote_1.webp');
    expect(cachedUrl).toMatch(/^blob:test\//);
    expect(downloadMealImage).not.toHaveBeenCalled();
    unsub();
  });

  it('xóa Món của tôi hoặc Khôi phục ảnh mặc định xóa cả IndexedDB lẫn Storage (kể cả qua hàng đợi offline)', async () => {
    let online = true;
    const { adapter: asyncAdapter } = createMemoryAsyncAdapter();
    const authAdapter = createMockAuthAdapter({
      id: 'u-del',
      email: 'del@example.com',
      provider: 'email',
    });
    const { adapter: cloudAdapter } = createMockCloudAdapter({}, { isOnline: () => online });
    const { adapter: mediaAdapter, files, deleteMealImage } = createMockMediaAdapter(
      {},
      { isOnline: () => online },
    );

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);
    useAppStore.getState().setCloudSyncAdapter(cloudAdapter);
    useAppStore.getState().setCloudSyncRuntimeOptions({ debounceMs: 50, isOnline: () => online });
    setActiveCloudMealMediaAdapter(mediaAdapter);

    const unsub = await useAppStore.getState().initAuthAndHydrate();
    const created = useAppStore.getState().addCustomFood({
      name: 'Cơm tấm',
      mealTypes: ['lunch'],
      baseCalories: 560,
      baseProtein: 36,
      baseCarbs: 65,
      baseFat: 15,
    });
    if (!created.ok) return;

    const blob = new Blob(['webp-com-tam'], { type: 'image/webp' });
    await useAppStore.getState().setFoodCustomImage(created.item.id, blob);
    await vi.waitFor(() => {
      expect(files.has(`u-del/${created.item.id}.webp`)).toBe(true);
    });

    // Xóa Món của tôi khi online -> xóa cả IndexedDB lẫn Storage
    useAppStore.getState().deleteCustomFood(created.item.id);
    await vi.waitFor(() => {
      expect(rawMediaMap.has(`media:u-del/${created.item.id}.webp`)).toBe(false);
      expect(files.has(`u-del/${created.item.id}.webp`)).toBe(false);
    });

    // Cập nhật ảnh món mặc định -> mất mạng -> bấm Khôi phục ảnh mặc định -> khi có mạng lại tự xóa trên Storage
    const defaultId = DEFAULT_FOODS[0].id;
    await useAppStore.getState().setFoodCustomImage(defaultId, blob);
    await vi.waitFor(() => {
      expect(files.has(`u-del/${defaultId}.webp`)).toBe(true);
    });

    online = false;
    useAppStore.getState().handleNetworkStatusChange(false);
    await useAppStore.getState().resetFoodImage(defaultId);
    expect(rawMediaMap.has(`media:u-del/${defaultId}.webp`)).toBe(false);
    expect(files.has(`u-del/${defaultId}.webp`)).toBe(true);

    online = true;
    useAppStore.getState().handleNetworkStatusChange(true);
    await vi.waitFor(() => {
      expect(deleteMealImage).toHaveBeenCalledWith(`u-del/${defaultId}.webp`);
      expect(files.has(`u-del/${defaultId}.webp`)).toBe(false);
    });
    unsub();
  });

  it('Chế độ Khách hoạt động bình thường không lỗi và không gọi Cloud Storage', async () => {
    const { adapter: mediaAdapter, uploadMealImage, deleteMealImage } = createMockMediaAdapter();
    setActiveCloudMealMediaAdapter(mediaAdapter);

    const created = useAppStore.getState().addCustomFood({
      name: 'Cháo yến mạch',
      mealTypes: ['breakfast'],
      baseCalories: 320,
      baseProtein: 18,
      baseCarbs: 48,
      baseFat: 6,
    });
    if (!created.ok) return;

    await useAppStore.getState().setFoodCustomImage(created.item.id, new Blob(['guest']));
    expect(rawMediaMap.has(`media:${created.item.id}`)).toBe(true);

    useAppStore.getState().deleteCustomFood(created.item.id);
    await vi.waitFor(() => {
      expect(rawMediaMap.has(`media:${created.item.id}`)).toBe(false);
    });
    expect(uploadMealImage).not.toHaveBeenCalled();
    expect(deleteMealImage).not.toHaveBeenCalled();
  });
});
