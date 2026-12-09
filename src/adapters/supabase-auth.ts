import { AUTH_CONSTANTS } from '../config/constants';
import { ENV, isSupabaseConfigured } from '../config/env';
import {
  mapAuthErrorMessage,
  validateEmailPasswordInput,
  type AuthAdapter,
  type AuthProvider,
  type AuthResult,
  type AuthUser,
} from '../core/auth-scope';

export interface SupabaseRawUser {
  id: string;
  email?: string | null;
  user_metadata?: {
    full_name?: string;
    name?: string;
    avatar_url?: string;
    picture?: string;
  } | null;
  app_metadata?: {
    provider?: string;
  } | null;
}

export interface SupabaseClientLike {
  auth: {
    getSession: () => Promise<{
      data: { session: { user: SupabaseRawUser } | null };
      error: { message: string } | null;
    }>;
    onAuthStateChange: (
      callback: (event: string, session: { user: SupabaseRawUser } | null) => void,
    ) => { data: { subscription: { unsubscribe: () => void } } };
    signInWithOAuth: (params: {
      provider: 'google';
      options?: { redirectTo?: string };
    }) => Promise<{ error: { message: string } | null }>;
    signInWithPassword: (params: {
      email: string;
      password: string;
    }) => Promise<{
      data: { user: SupabaseRawUser | null; session: { user: SupabaseRawUser } | null };
      error: { message: string } | null;
    }>;
    signUp: (params: {
      email: string;
      password: string;
    }) => Promise<{
      data: { user: SupabaseRawUser | null; session: { user: SupabaseRawUser } | null };
      error: { message: string } | null;
    }>;
    signOut: () => Promise<{ error: { message: string } | null }>;
  };
}

export interface SupabaseAuthAdapterOptions {
  url?: string;
  anonKey?: string;
  clientFactory?: (url: string, anonKey: string) => Promise<SupabaseClientLike>;
}

function mapSupabaseUser(raw: SupabaseRawUser | null | undefined): AuthUser | null {
  if (!raw?.id) return null;
  const providerRaw = raw.app_metadata?.provider;
  const provider: AuthProvider | undefined =
    providerRaw === 'google' || providerRaw === 'email' ? providerRaw : undefined;
  const displayName = raw.user_metadata?.full_name || raw.user_metadata?.name || undefined;
  const avatarUrl = raw.user_metadata?.avatar_url || raw.user_metadata?.picture || undefined;
  return {
    id: raw.id,
    email: raw.email ?? '',
    displayName,
    ...(avatarUrl ? { avatarUrl } : {}),
    provider,
  };
}

import { getSharedSupabaseClient } from './supabase-client';

async function defaultSupabaseClientFactory(
  url: string,
  anonKey: string,
): Promise<SupabaseClientLike> {
  return (await getSharedSupabaseClient(url, anonKey)) as SupabaseClientLike;
}

export function createSupabaseAuthAdapter(options?: SupabaseAuthAdapterOptions): AuthAdapter {
  const url = (options?.url ?? ENV.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = (options?.anonKey ?? ENV.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const clientFactory = options?.clientFactory ?? defaultSupabaseClientFactory;

  let cachedClientPromise: Promise<SupabaseClientLike> | null = null;

  const isConfigured = () =>
    isSupabaseConfigured({
      VITE_SUPABASE_URL: url,
      VITE_SUPABASE_ANON_KEY: anonKey,
    });

  const getClient = async (): Promise<SupabaseClientLike | null> => {
    if (!isConfigured()) return null;
    if (!cachedClientPromise) {
      cachedClientPromise = clientFactory(url, anonKey);
    }
    return cachedClientPromise;
  };

  return {
    isConfigured,

    async getSession() {
      const client = await getClient();
      if (!client) return null;
      const { data, error } = await client.auth.getSession();
      if (error) return null;
      return mapSupabaseUser(data.session?.user);
    },

    onAuthStateChange(listener) {
      if (!isConfigured()) {
        return () => {};
      }
      let active = true;
      let unsubscribeFn: (() => void) | null = null;

      void getClient().then((client) => {
        if (!active || !client) return;
        const { data } = client.auth.onAuthStateChange((_event, session) => {
          listener(mapSupabaseUser(session?.user));
        });
        unsubscribeFn = () => data.subscription.unsubscribe();
      });

      return () => {
        active = false;
        unsubscribeFn?.();
      };
    },

    async signInWithGoogle(redirectTo?: string): Promise<AuthResult> {
      const client = await getClient();
      if (!client) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      const targetRedirect =
        redirectTo ?? (typeof window !== 'undefined' ? window.location.origin : undefined);
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: targetRedirect ? { redirectTo: targetRedirect } : undefined,
      });
      if (error) {
        return { ok: false, error: mapAuthErrorMessage(error.message) };
      }
      return { ok: true, user: null };
    },

    async signInWithEmail(rawEmail: string, password: string): Promise<AuthResult> {
      if (!isConfigured()) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      const validated = validateEmailPasswordInput(rawEmail, password, 'signin');
      if (!validated.ok) {
        return validated;
      }
      const client = await getClient();
      if (!client) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      const { data, error } = await client.auth.signInWithPassword({
        email: validated.email,
        password: validated.password,
      });
      if (error) {
        return { ok: false, error: mapAuthErrorMessage(error.message) };
      }
      return { ok: true, user: mapSupabaseUser(data.user) };
    },

    async signUpWithEmail(rawEmail: string, password: string): Promise<AuthResult> {
      if (!isConfigured()) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      const validated = validateEmailPasswordInput(rawEmail, password, 'signup');
      if (!validated.ok) {
        return validated;
      }
      const client = await getClient();
      if (!client) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      const { data, error } = await client.auth.signUp({
        email: validated.email,
        password: validated.password,
      });
      if (error) {
        return { ok: false, error: mapAuthErrorMessage(error.message) };
      }
      if (!data.session) {
        return {
          ok: true,
          user: null,
          needsEmailConfirmation: true,
          message: 'Đã gửi email xác nhận. Vui lòng kiểm tra hộp thư để hoàn tất đăng ký.',
        };
      }
      return { ok: true, user: mapSupabaseUser(data.user) };
    },

    async signOut(): Promise<AuthResult> {
      const client = await getClient();
      if (!client) {
        return { ok: true, user: null };
      }
      const { error } = await client.auth.signOut();
      if (error) {
        return { ok: false, error: mapAuthErrorMessage(error.message) };
      }
      return { ok: true, user: null };
    },
  };
}

let defaultAuthAdapter: AuthAdapter | null = null;

export function getDefaultSupabaseAuthAdapter(): AuthAdapter {
  if (!defaultAuthAdapter) {
    defaultAuthAdapter = createSupabaseAuthAdapter();
  }
  return defaultAuthAdapter;
}
