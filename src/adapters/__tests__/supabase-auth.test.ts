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
      },
    });
    expect(mockClient.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'email@example.com',
      password: 'secret123',
    });

    const signUpRes = await adapter.signUpWithEmail('new@example.com', 'secret123');
    expect(signUpRes).toMatchObject({
      ok: true,
      user: null,
      needsEmailConfirmation: true,
    });

    const signOutRes = await adapter.signOut();
    expect(signOutRes).toEqual({ ok: true, user: null });
    expect(mockClient.auth.signOut).toHaveBeenCalledTimes(1);
  });
});
