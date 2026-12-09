import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_CONSTANTS } from '../../config/constants';
import type { AuthAdapter, AuthResult, AuthUser } from '../../core/auth-scope';
import {
  createDefaultAppState,
  flushPendingAppState,
  setActiveAsyncStorageAdapter,
  setActiveStorageScope,
  type AsyncStorageAdapter,
} from '../../storage/app-storage';
import { useAppStore } from '../useAppStore';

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

function createMockAuthAdapter(initialUser: AuthUser | null = null): {
  adapter: AuthAdapter;
  triggerAuthChange: (user: AuthUser | null) => void;
} {
  let currentUser = initialUser;
  let listener: ((user: AuthUser | null) => void) | null = null;

  return {
    triggerAuthChange(user) {
      currentUser = user;
      listener?.(user);
    },
    adapter: {
      isConfigured: () => true,
      getSession: async () => currentUser,
      onAuthStateChange: (cb) => {
        listener = cb;
        return () => {
          listener = null;
        };
      },
      signInWithGoogle: vi.fn(async (): Promise<AuthResult> => ({ ok: true, user: null })),
      signInWithEmail: vi.fn(async (email: string): Promise<AuthResult> => {
        const user: AuthUser = {
          id: email.startsWith('a@') ? 'u-a' : 'u-b',
          email,
          provider: 'email',
        };
        currentUser = user;
        return { ok: true, user };
      }),
      signUpWithEmail: vi.fn(async (email: string): Promise<AuthResult> => ({
        ok: true,
        user: null,
        needsEmailConfirmation: true,
        message: `Đã gửi email xác nhận tới ${email}`,
      })),
      signOut: vi.fn(async (): Promise<AuthResult> => {
        currentUser = null;
        return { ok: true, user: null };
      }),
    },
  };
}

describe('useAppStore auth lifecycle & per-user IndexedDB isolation', () => {
  beforeEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(undefined);
    useAppStore.getState().setAuthAdapter(undefined);
    useAppStore.setState({
      ...createDefaultAppState(new Date('2026-12-07T00:00:00.000Z')),
      hydrated: false,
      toast: null,
      authScope: AUTH_CONSTANTS.GUEST_SCOPE,
      authUser: null,
      authConfigured: false,
      authInitialized: false,
      authBusy: false,
    });
  });

  afterEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(undefined);
    useAppStore.getState().setAuthAdapter(undefined);
  });

  it('cô lập hoàn toàn Hồ sơ cơ thể, Mốc khởi điểm và Thực đơn tuần giữa Guest, User A và User B', async () => {
    const { adapter: asyncAdapter } = createMemoryAsyncAdapter();
    const { adapter: authAdapter } = createMockAuthAdapter(null);

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);
    await useAppStore.getState().initAuthAndHydrate();

    expect(useAppStore.getState().authScope).toBe('guest');
    expect(useAppStore.getState().authConfigured).toBe(true);

    // 1. Guest hoàn tất Onboarding với 88kg, 4 bữa
    useAppStore.getState().completeOnboarding({
      profile: {
        sex: 'male',
        ageYears: 30,
        heightCm: 175,
        weightKg: 88,
        bodyFatPct: 26,
        dailySteps: 7000,
        workoutsPerWeek: 3,
        goal: 'cut',
        targetWeightKg: 74,
      },
      mealStructure: 4,
      cookingStyle: 'all',
    });
    expect(useAppStore.getState().baselineCheckpoint?.weightKg).toBe(88);

    // 2. User A đăng nhập -> phải nạp không gian user:u-a sạch sẽ, KHÔNG rò rỉ 88kg của Guest
    const signInA = await useAppStore.getState().signInWithEmail('a@example.com', 'secret123');
    expect(signInA.ok).toBe(true);
    expect(useAppStore.getState().authScope).toBe('user:u-a');
    expect(useAppStore.getState().authUser?.email).toBe('a@example.com');
    expect(useAppStore.getState().onboardingCompleted).toBe(false);
    expect(useAppStore.getState().baselineCheckpoint).toBeNull();

    // User A thiết lập 62kg, 3 bữa
    useAppStore.getState().completeOnboarding({
      profile: {
        sex: 'female',
        ageYears: 26,
        heightCm: 162,
        weightKg: 62,
        bodyFatPct: 22,
        dailySteps: 8000,
        workoutsPerWeek: 4,
        goal: 'maintain',
        targetWeightKg: 60,
      },
      mealStructure: 3,
      cookingStyle: 'quick_10m',
    });
    expect(useAppStore.getState().baselineCheckpoint?.weightKg).toBe(62);

    // 3. Đăng xuất -> quay về Guest, khôi phục đúng 88kg & 4 bữa
    await useAppStore.getState().signOut();
    expect(useAppStore.getState().authScope).toBe('guest');
    expect(useAppStore.getState().authUser).toBeNull();
    expect(useAppStore.getState().baselineCheckpoint?.weightKg).toBe(88);
    expect(useAppStore.getState().mealStructure).toBe(4);

    // 4. User B đăng nhập -> sạch sẽ hoàn toàn, không rò rỉ 88kg hay 62kg
    await useAppStore.getState().signInWithEmail('b@example.com', 'secret123');
    expect(useAppStore.getState().authScope).toBe('user:u-b');
    expect(useAppStore.getState().onboardingCompleted).toBe(false);
    expect(useAppStore.getState().baselineCheckpoint).toBeNull();

    // 5. User A đăng nhập lại -> khôi phục đúng 62kg & 3 bữa
    await useAppStore.getState().signInWithEmail('a@example.com', 'secret123');
    expect(useAppStore.getState().authScope).toBe('user:u-a');
    expect(useAppStore.getState().baselineCheckpoint?.weightKg).toBe(62);
    expect(useAppStore.getState().mealStructure).toBe(3);
  });

  it('initAuthAndHydrate với session sẵn có sẽ hydrate thẳng user:<id> và lắng nghe onAuthStateChange', async () => {
    const { adapter: asyncAdapter } = createMemoryAsyncAdapter();
    const { adapter: authAdapter, triggerAuthChange } = createMockAuthAdapter({
      id: 'u-reload',
      email: 'reload@example.com',
      provider: 'google',
    });

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);

    const unsubscribe = await useAppStore.getState().initAuthAndHydrate();
    expect(useAppStore.getState().hydrated).toBe(true);
    expect(useAppStore.getState().authScope).toBe('user:u-reload');
    expect(useAppStore.getState().authUser?.email).toBe('reload@example.com');

    triggerAuthChange(null);
    await vi.waitFor(() => {
      expect(useAppStore.getState().authScope).toBe('guest');
    });

    unsubscribe();
  });

  it('khi chưa cấu hình Supabase, các thao tác đăng nhập trả về lỗi rõ ràng và giữ nguyên Chế độ Khách', async () => {
    const { adapter: asyncAdapter } = createMemoryAsyncAdapter();
    const unconfiguredAdapter: AuthAdapter = {
      isConfigured: () => false,
      getSession: async () => null,
      onAuthStateChange: () => () => {},
      signInWithGoogle: async () => ({ ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE }),
      signInWithEmail: async () => ({ ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE }),
      signUpWithEmail: async () => ({ ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE }),
      signOut: async () => ({ ok: true, user: null }),
    };

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(unconfiguredAdapter);
    await useAppStore.getState().initAuthAndHydrate();

    expect(useAppStore.getState().authConfigured).toBe(false);
    expect(useAppStore.getState().authScope).toBe('guest');

    const res = await useAppStore.getState().signInWithGoogle();
    expect(res).toEqual({ ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE });
    expect(useAppStore.getState().authScope).toBe('guest');
  });

  it('initAuthAndHydrate hiển thị toast lỗi nếu consumeAuthCallbackError trả về thông báo lỗi liên kết', async () => {
    const { adapter: asyncAdapter } = createMemoryAsyncAdapter();
    const { adapter: authAdapter } = createMockAuthAdapter(null);
    authAdapter.consumeAuthCallbackError = () => AUTH_CONSTANTS.CONFIRMATION_LINK_EXPIRED_MESSAGE;

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);

    const unsub = await useAppStore.getState().initAuthAndHydrate();
    expect(useAppStore.getState().toast).toMatchObject({
      text: AUTH_CONSTANTS.CONFIRMATION_LINK_EXPIRED_MESSAGE,
      tone: 'error',
    });
    unsub();
  });

  it('resendSignupConfirmation cập nhật authBusy và hiển thị toast kết quả', async () => {
    const { adapter: asyncAdapter } = createMemoryAsyncAdapter();
    const { adapter: authAdapter } = createMockAuthAdapter(null);
    authAdapter.resendSignupConfirmation = vi.fn(async (): Promise<AuthResult> => ({
      ok: true,
      user: null,
      needsEmailConfirmation: true,
      message: AUTH_CONSTANTS.EMAIL_CONFIRMATION_RESENT_MESSAGE,
    }));

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);

    const res = await useAppStore
      .getState()
      .resendSignupConfirmation('user@example.com', 'http://localhost:5173/');
    expect(res.ok).toBe(true);
    expect(useAppStore.getState().authBusy).toBe(false);
    expect(useAppStore.getState().toast).toMatchObject({
      text: AUTH_CONSTANTS.EMAIL_CONFIRMATION_RESENT_MESSAGE,
      tone: 'info',
    });
  });

  it('kích hoạt passwordRecoveryPending khi nhận sự kiện onPasswordRecovery và cập nhật authUser khi updatePassword', async () => {
    const { adapter: asyncAdapter } = createMemoryAsyncAdapter();
    const { adapter: authAdapter } = createMockAuthAdapter({
      id: 'u-google',
      email: 'g@example.com',
      provider: 'google',
      providers: ['google'],
    });
    let recoveryCb: (() => void) | undefined;
    authAdapter.onPasswordRecovery = (cb) => {
      recoveryCb = cb;
      return () => {
        recoveryCb = undefined;
      };
    };
    authAdapter.updatePassword = vi.fn(async (): Promise<AuthResult> => ({
      ok: true,
      user: {
        id: 'u-google',
        email: 'g@example.com',
        provider: 'google',
        providers: ['google', 'email'],
      },
      message: AUTH_CONSTANTS.PASSWORD_UPDATED_MESSAGE,
    }));

    useAppStore.getState().setStorageAdapter(asyncAdapter);
    useAppStore.getState().setAuthAdapter(authAdapter);
    const unsub = await useAppStore.getState().initAuthAndHydrate();

    recoveryCb?.();
    expect(useAppStore.getState().passwordRecoveryPending).toBe(true);

    const res = await useAppStore.getState().updatePassword('secret123');
    expect(res.ok).toBe(true);
    expect(useAppStore.getState().passwordRecoveryPending).toBe(false);
    expect(useAppStore.getState().authUser?.providers).toEqual(['google', 'email']);
    unsub();
  });
});
