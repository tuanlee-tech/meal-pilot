import { describe, expect, it, vi } from 'vitest';
import { AUTH_CONSTANTS } from '../../config/constants';
import { createSupabaseAuthAdapter, type SupabaseClientLike } from '../supabase-auth';

describe('supabase-auth adapter', () => {
  it('chạy mượt ở Chế độ Khách và không gọi clientFactory khi chưa cấu hình env', async () => {
    const clientFactory = vi.fn();
    const adapter = createSupabaseAuthAdapter({
      url: '',
      anonKey: '',
      clientFactory,
    });

    expect(adapter.isConfigured()).toBe(false);
    expect(await adapter.getSession()).toBeNull();
    const unsubscribe = adapter.onAuthStateChange(vi.fn());
    expect(typeof unsubscribe).toBe('function');
    unsubscribe();

    const googleRes = await adapter.signInWithGoogle();
    expect(googleRes).toEqual({ ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE });

    const emailRes = await adapter.signInWithEmail('a@b.com', '123456');
    expect(emailRes).toEqual({ ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE });

    const signUpRes = await adapter.signUpWithEmail('a@b.com', '123456');
    expect(signUpRes).toEqual({ ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE });

    const signOutRes = await adapter.signOut();
    expect(signOutRes).toEqual({ ok: true, user: null });

    expect(clientFactory).not.toHaveBeenCalled();
  });

  it('ánh xạ getSession, onAuthStateChange, Google OAuth, Email signIn/signUp và signOut khi đã cấu hình', async () => {
    const unsubscribeSpy = vi.fn();
    let authChangeCb: ((event: string, session: { user?: unknown } | null) => void) | undefined;

    const mockClient: SupabaseClientLike = {
      auth: {
        getSession: vi.fn(async () => ({
          data: {
            session: {
              user: {
                id: 'usr-google-1',
                email: 'Tuan@Example.com',
                user_metadata: {
                  full_name: 'Tuan Lee',
                  avatar_url: 'https://lh3.googleusercontent.com/a/tuan.jpg',
                },
                app_metadata: { provider: 'google' },
              },
            },
          },
          error: null,
        })),
        onAuthStateChange: vi.fn((cb) => {
          authChangeCb = cb as (event: string, session: { user?: unknown } | null) => void;
          return { data: { subscription: { unsubscribe: unsubscribeSpy } } };
        }),
        signInWithOAuth: vi.fn(async () => ({ error: null })),
        signInWithPassword: vi.fn(async () => ({
          data: {
            user: {
              id: 'usr-email-1',
              email: 'email@example.com',
              user_metadata: {},
              app_metadata: { provider: 'email' },
            },
            session: { user: { id: 'usr-email-1' } },
          },
          error: null,
        })),
        signUp: vi.fn(async () => ({
          data: {
            user: {
              id: 'usr-new-1',
              email: 'new@example.com',
              user_metadata: {},
              app_metadata: { provider: 'email' },
            },
            session: null,
          },
          error: null,
        })),
        signOut: vi.fn(async () => ({ error: null })),
      },
    };

    const adapter = createSupabaseAuthAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      clientFactory: async () => mockClient,
    });

    expect(adapter.isConfigured()).toBe(true);

    const sessionUser = await adapter.getSession();
    expect(sessionUser).toEqual({
      id: 'usr-google-1',
      email: 'Tuan@Example.com',
      displayName: 'Tuan Lee',
      avatarUrl: 'https://lh3.googleusercontent.com/a/tuan.jpg',
      provider: 'google',
      providers: ['google'],
    });

    const listener = vi.fn();
    const unsub = adapter.onAuthStateChange(listener);
    await vi.waitFor(() => expect(mockClient.auth.onAuthStateChange).toHaveBeenCalledTimes(1));
    authChangeCb?.('SIGNED_IN', {
      user: { id: 'usr-2', email: 'b@example.com', app_metadata: { provider: 'email' } },
    });
    expect(listener).toHaveBeenCalledWith({
      id: 'usr-2',
      email: 'b@example.com',
      displayName: undefined,
      provider: 'email',
      providers: ['email'],
    });
    unsub();
    expect(unsubscribeSpy).toHaveBeenCalledTimes(1);

    const googleRes = await adapter.signInWithGoogle('http://localhost:5173/');
    expect(googleRes).toEqual({ ok: true, user: null });
    expect(mockClient.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'http://localhost:5173/' },
    });

    const badEmailRes = await adapter.signInWithEmail('invalid', '123456');
    expect(badEmailRes.ok).toBe(false);
    expect(mockClient.auth.signInWithPassword).not.toHaveBeenCalled();

    const signInRes = await adapter.signInWithEmail('  Email@Example.com ', 'secret123');
    expect(signInRes).toEqual({
      ok: true,
      user: {
        id: 'usr-email-1',
        email: 'email@example.com',
        displayName: undefined,
        provider: 'email',
        providers: ['email'],
      },
    });
    expect(mockClient.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'email@example.com',
      password: 'secret123',
    });

    const signUpRes = await adapter.signUpWithEmail(
      'new@example.com',
      'secret123',
      'http://localhost:5173/',
    );
    expect(signUpRes).toMatchObject({
      ok: true,
      user: null,
      needsEmailConfirmation: true,
    });
    expect(mockClient.auth.signUp).toHaveBeenCalledWith({
      email: 'new@example.com',
      password: 'secret123',
      options: { emailRedirectTo: 'http://localhost:5173/' },
    });

    const signOutRes = await adapter.signOut();
    expect(signOutRes).toEqual({ ok: true, user: null });
    expect(mockClient.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('phát hiện email đã đăng ký (identities rỗng), bắt lỗi ngoại lệ và gắn cờ needsEmailConfirmation khi chưa xác nhận', async () => {
    const mockClient: SupabaseClientLike = {
      auth: {
        getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
        signInWithOAuth: vi.fn(async () => {
          throw new Error('Failed to fetch');
        }),
        signInWithPassword: vi.fn(async () => ({
          data: { user: null, session: null },
          error: { message: 'Email not confirmed' },
        })),
        signUp: vi.fn(async () => ({
          data: {
            user: {
              id: 'obfuscated-id',
              email: 'dup@example.com',
              identities: [],
            },
            session: null,
          },
          error: null,
        })),
        signOut: vi.fn(async () => ({ error: null })),
      },
    };

    const adapter = createSupabaseAuthAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      clientFactory: async () => mockClient,
    });

    const dupRes = await adapter.signUpWithEmail('dup@example.com', 'secret123');
    expect(dupRes).toEqual({
      ok: false,
      error: AUTH_CONSTANTS.EMAIL_ALREADY_REGISTERED_MESSAGE,
      alreadyRegistered: true,
    });

    const unconfirmedSignIn = await adapter.signInWithEmail('dup@example.com', 'secret123');
    expect(unconfirmedSignIn).toEqual({
      ok: false,
      error: 'Vui lòng mở hộp thư để xác nhận email trước khi đăng nhập.',
      needsEmailConfirmation: true,
    });

    const networkErr = await adapter.signInWithGoogle();
    expect(networkErr).toEqual({
      ok: false,
      error: 'Không có kết nối mạng. Bạn vẫn có thể dùng Chế độ Khách offline.',
    });
  });

  it('resendSignupConfirmation gọi client.auth.resend với emailRedirectTo và xử lý lỗi hợp lệ', async () => {
    const resendMock = vi.fn(async () => ({ error: null }));
    const mockClient: SupabaseClientLike = {
      auth: {
        getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
        signInWithOAuth: vi.fn(async () => ({ error: null })),
        signInWithPassword: vi.fn(async () => ({
          data: { user: null, session: null },
          error: null,
        })),
        signUp: vi.fn(async () => ({
          data: { user: null, session: null },
          error: null,
        })),
        resend: resendMock,
        signOut: vi.fn(async () => ({ error: null })),
      },
    };

    const adapter = createSupabaseAuthAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      clientFactory: async () => mockClient,
    });

    const badRes = await adapter.resendSignupConfirmation?.('invalid');
    expect(badRes?.ok).toBe(false);
    expect(resendMock).not.toHaveBeenCalled();

    const okRes = await adapter.resendSignupConfirmation?.(
      '  User@Example.com ',
      'http://localhost:5173/',
    );
    expect(okRes).toEqual({
      ok: true,
      user: null,
      needsEmailConfirmation: true,
      message: AUTH_CONSTANTS.EMAIL_CONFIRMATION_RESENT_MESSAGE,
    });
    expect(resendMock).toHaveBeenCalledWith({
      type: 'signup',
      email: 'user@example.com',
      options: { emailRedirectTo: 'http://localhost:5173/' },
    });
  });

  it('resolveRedirectUrl mặc định thêm dấu / cuối từ window.location.origin để khớp wildcard /** của Supabase', async () => {
    const signUpMock = vi.fn(async () => ({ data: { user: null, session: null }, error: null }));
    const resendMock = vi.fn(async () => ({ error: null }));
    const oAuthMock = vi.fn(async () => ({ error: null }));
    const mockClient: SupabaseClientLike = {
      auth: {
        getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
        signInWithOAuth: oAuthMock,
        signInWithPassword: vi.fn(async () => ({ data: { user: null, session: null }, error: null })),
        signUp: signUpMock,
        resend: resendMock,
        signOut: vi.fn(async () => ({ error: null })),
      },
    };

    const adapter = createSupabaseAuthAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      clientFactory: async () => mockClient,
    });

    const originalWindow = globalThis.window;
    Object.defineProperty(globalThis, 'window', {
      value: { location: { origin: 'http://localhost:5173' } },
      configurable: true,
    });

    try {
      await adapter.signUpWithEmail('a@example.com', 'secret123');
      await adapter.resendSignupConfirmation?.('a@example.com');
      await adapter.signInWithGoogle();

      expect(signUpMock).toHaveBeenCalledWith(
        expect.objectContaining({ options: { emailRedirectTo: 'http://localhost:5173/' } }),
      );
      expect(resendMock).toHaveBeenCalledWith(
        expect.objectContaining({ options: { emailRedirectTo: 'http://localhost:5173/' } }),
      );
      expect(oAuthMock).toHaveBeenCalledWith(
        expect.objectContaining({ options: { redirectTo: 'http://localhost:5173/' } }),
      );
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
      });
    }
  });

  it('hỗ trợ onPasswordRecovery, sendPasswordResetEmail và updatePassword cho tài khoản Google', async () => {
    let authChangeCb: ((event: string, session: { user?: unknown } | null) => void) | undefined;
    const resetMock = vi.fn(async () => ({ error: null }));
    const updateMock = vi.fn(async () => ({
      data: {
        user: {
          id: 'usr-google-1',
          email: 'g@example.com',
          app_metadata: { provider: 'google', providers: ['google', 'email'] },
          identities: [{ provider: 'google' }, { provider: 'email' }],
        },
      },
      error: null,
    }));

    const mockClient: SupabaseClientLike = {
      auth: {
        getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
        onAuthStateChange: vi.fn((cb) => {
          authChangeCb = cb as (event: string, session: { user?: unknown } | null) => void;
          return { data: { subscription: { unsubscribe: vi.fn() } } };
        }),
        signInWithOAuth: vi.fn(async () => ({ error: null })),
        signInWithPassword: vi.fn(async () => ({ data: { user: null, session: null }, error: null })),
        signUp: vi.fn(async () => ({ data: { user: null, session: null }, error: null })),
        resetPasswordForEmail: resetMock,
        updateUser: updateMock,
        signOut: vi.fn(async () => ({ error: null })),
      },
    };

    const adapter = createSupabaseAuthAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      clientFactory: async () => mockClient,
    });

    const recoveryListener = vi.fn();
    const unsubRecovery = adapter.onPasswordRecovery?.(recoveryListener);
    await vi.waitFor(() => expect(mockClient.auth.onAuthStateChange).toHaveBeenCalledTimes(1));
    authChangeCb?.('PASSWORD_RECOVERY', null);
    expect(recoveryListener).toHaveBeenCalledTimes(1);
    unsubRecovery?.();

    const resetRes = await adapter.sendPasswordResetEmail?.('  G@Example.com ', 'http://localhost:5173/');
    expect(resetRes).toEqual({
      ok: true,
      user: null,
      message: AUTH_CONSTANTS.PASSWORD_RESET_SENT_MESSAGE,
    });
    expect(resetMock).toHaveBeenCalledWith('g@example.com', { redirectTo: 'http://localhost:5173/' });

    const updateRes = await adapter.updatePassword?.('secret123');
    expect(updateRes).toMatchObject({
      ok: true,
      message: AUTH_CONSTANTS.PASSWORD_UPDATED_MESSAGE,
      user: {
        id: 'usr-google-1',
        email: 'g@example.com',
        providers: ['google', 'email'],
      },
    });
  });

  it('onPasswordRecovery vẫn kích hoạt listener nếu URL ban đầu có type=recovery kể cả khi getSession đã xóa hash', async () => {
    const originalWindow = globalThis.window;
    const mockLocation = { origin: 'http://localhost:5173', search: '', hash: '#access_token=tok&type=recovery' };
    Object.defineProperty(globalThis, 'window', {
      value: { location: mockLocation },
      configurable: true,
    });

    try {
      const mockClient: SupabaseClientLike = {
        auth: {
          getSession: vi.fn(async () => {
            mockLocation.hash = '';
            return { data: { session: null }, error: null };
          }),
          onAuthStateChange: vi.fn(() => ({
            data: { subscription: { unsubscribe: vi.fn() } },
          })),
          signInWithOAuth: vi.fn(async () => ({ error: null })),
          signInWithPassword: vi.fn(async () => ({ data: { user: null, session: null }, error: null })),
          signUp: vi.fn(async () => ({ data: { user: null, session: null }, error: null })),
          signOut: vi.fn(async () => ({ error: null })),
        },
      };

      const adapter = createSupabaseAuthAdapter({
        url: 'https://example.supabase.co',
        anonKey: 'anon-key',
        clientFactory: async () => mockClient,
      });

      await adapter.getSession();
      const recoveryListener = vi.fn();
      const unsub = adapter.onPasswordRecovery?.(recoveryListener);
      expect(recoveryListener).toHaveBeenCalledTimes(1);
      unsub?.();
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
      });
    }
  });
});
