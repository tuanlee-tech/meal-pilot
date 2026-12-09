import { AUTH_CONSTANTS } from '../config/constants';
import { ENV, isSupabaseConfigured } from '../config/env';
import {
  isPasswordRecoveryCallback,
  mapAuthErrorMessage,
  parseAuthCallbackError,
  validateEmailInput,
  validateEmailPasswordInput,
  type AuthAdapter,
  type AuthProvider,
  type AuthResult,
  type AuthUser,
} from '../core/auth-scope';

export interface SupabaseRawUser {
  id: string;
  email?: string | null;
  identities?: Array<{ id?: string; provider?: string }> | null;
  user_metadata?: {
    full_name?: string;
    name?: string;
    avatar_url?: string;
    picture?: string;
  } | null;
  app_metadata?: {
    provider?: string;
    providers?: string[];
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
      options?: { emailRedirectTo?: string };
    }) => Promise<{
      data: { user: SupabaseRawUser | null; session: { user: SupabaseRawUser } | null };
      error: { message: string } | null;
    }>;
    resend?: (params: {
      type: 'signup';
      email: string;
      options?: { emailRedirectTo?: string };
    }) => Promise<{ error: { message: string } | null }>;
    resetPasswordForEmail?: (
      email: string,
      options?: { redirectTo?: string },
    ) => Promise<{ error: { message: string } | null }>;
    updateUser?: (attributes: { password: string }) => Promise<{
      data: { user: SupabaseRawUser | null };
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
  const providerSet = new Set<AuthProvider>();
  if (provider) providerSet.add(provider);
  for (const p of raw.app_metadata?.providers ?? []) {
    if (p === 'google' || p === 'email') providerSet.add(p);
  }
  for (const ident of raw.identities ?? []) {
    if (ident?.provider === 'google' || ident?.provider === 'email') {
      providerSet.add(ident.provider);
    }
  }
  const providers = Array.from(providerSet);
  const displayName = raw.user_metadata?.full_name || raw.user_metadata?.name || undefined;
  const avatarUrl = raw.user_metadata?.avatar_url || raw.user_metadata?.picture || undefined;
  return {
    id: raw.id,
    email: raw.email ?? '',
    displayName,
    ...(avatarUrl ? { avatarUrl } : {}),
    provider,
    ...(providers.length > 0 ? { providers } : {}),
  };
}

import { getSharedSupabaseClient } from './supabase-client';

async function defaultSupabaseClientFactory(
  url: string,
  anonKey: string,
): Promise<SupabaseClientLike> {
  return (await getSharedSupabaseClient(url, anonKey)) as SupabaseClientLike;
}

function resolveRedirectUrl(redirectTo?: string): string | undefined {
  if (redirectTo) return redirectTo;
  if (typeof window === 'undefined' || !window.location?.origin) return undefined;
  const origin = window.location.origin.replace(/\/+$/, '');
  return `${origin}/`;
}

function extractThrownErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  return mapAuthErrorMessage(raw);
}

export function createSupabaseAuthAdapter(options?: SupabaseAuthAdapterOptions): AuthAdapter {
  const url = (options?.url ?? ENV.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = (options?.anonKey ?? ENV.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const clientFactory = options?.clientFactory ?? defaultSupabaseClientFactory;

  let cachedClientPromise: Promise<SupabaseClientLike> | null = null;
  let pendingRecovery =
    typeof window !== 'undefined' &&
    isPasswordRecoveryCallback(window.location.search, window.location.hash);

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
      if (
        typeof window !== 'undefined' &&
        isPasswordRecoveryCallback(window.location.search, window.location.hash)
      ) {
        pendingRecovery = true;
      }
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

    onPasswordRecovery(listener) {
      if (!isConfigured()) {
        return () => {};
      }
      if (
        pendingRecovery ||
        (typeof window !== 'undefined' &&
          isPasswordRecoveryCallback(window.location.search, window.location.hash))
      ) {
        pendingRecovery = false;
        listener();
      }
      let active = true;
      let unsubscribeFn: (() => void) | null = null;

      void getClient().then((client) => {
        if (!active || !client) return;
        const { data } = client.auth.onAuthStateChange((event) => {
          if (event === 'PASSWORD_RECOVERY') {
            pendingRecovery = false;
            listener();
          }
        });
        unsubscribeFn = () => data.subscription.unsubscribe();
      });

      return () => {
        active = false;
        unsubscribeFn?.();
      };
    },

    async signInWithGoogle(redirectTo?: string): Promise<AuthResult> {
      try {
        const client = await getClient();
        if (!client) {
          return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
        }
        const targetRedirect = resolveRedirectUrl(redirectTo);
        const { error } = await client.auth.signInWithOAuth({
          provider: 'google',
          options: targetRedirect ? { redirectTo: targetRedirect } : undefined,
        });
        if (error) {
          return { ok: false, error: mapAuthErrorMessage(error.message) };
        }
        return { ok: true, user: null };
      } catch (err) {
        return { ok: false, error: extractThrownErrorMessage(err) };
      }
    },

    async signInWithEmail(rawEmail: string, password: string): Promise<AuthResult> {
      if (!isConfigured()) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      const validated = validateEmailPasswordInput(rawEmail, password, 'signin');
      if (!validated.ok) {
        return validated;
      }
      try {
        const client = await getClient();
        if (!client) {
          return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
        }
        const { data, error } = await client.auth.signInWithPassword({
          email: validated.email,
          password: validated.password,
        });
        if (error) {
          const needsEmailConfirmation = error.message
            .toLowerCase()
            .includes('email not confirmed');
          return {
            ok: false,
            error: mapAuthErrorMessage(error.message),
            ...(needsEmailConfirmation ? { needsEmailConfirmation: true } : {}),
          };
        }
        return { ok: true, user: mapSupabaseUser(data.user) };
      } catch (err) {
        return { ok: false, error: extractThrownErrorMessage(err) };
      }
    },

    async signUpWithEmail(
      rawEmail: string,
      password: string,
      redirectTo?: string,
    ): Promise<AuthResult> {
      if (!isConfigured()) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      const validated = validateEmailPasswordInput(rawEmail, password, 'signup');
      if (!validated.ok) {
        return validated;
      }
      try {
        const client = await getClient();
        if (!client) {
          return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
        }
        const targetRedirect = resolveRedirectUrl(redirectTo);
        const { data, error } = await client.auth.signUp({
          email: validated.email,
          password: validated.password,
          ...(targetRedirect ? { options: { emailRedirectTo: targetRedirect } } : {}),
        });
        if (error) {
          const lowerErr = error.message.toLowerCase();
          const alreadyRegistered =
            lowerErr.includes('user already registered') ||
            lowerErr.includes('already been registered') ||
            lowerErr.includes('email_exists');
          return {
            ok: false,
            error: mapAuthErrorMessage(error.message),
            ...(alreadyRegistered ? { alreadyRegistered: true } : {}),
          };
        }
        if (
          !data.session &&
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          return {
            ok: false,
            error: AUTH_CONSTANTS.EMAIL_ALREADY_REGISTERED_MESSAGE,
            alreadyRegistered: true,
          };
        }
        if (!data.session) {
          return {
            ok: true,
            user: null,
            needsEmailConfirmation: true,
            message: AUTH_CONSTANTS.EMAIL_CONFIRMATION_SENT_MESSAGE,
          };
        }
        return { ok: true, user: mapSupabaseUser(data.user) };
      } catch (err) {
        return { ok: false, error: extractThrownErrorMessage(err) };
      }
    },

    async resendSignupConfirmation(
      rawEmail: string,
      redirectTo?: string,
    ): Promise<AuthResult> {
      if (!isConfigured()) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      const validated = validateEmailInput(rawEmail);
      if (!validated.ok) {
        return validated;
      }
      try {
        const client = await getClient();
        if (!client?.auth.resend) {
          return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
        }
        const targetRedirect = resolveRedirectUrl(redirectTo);
        const { error } = await client.auth.resend({
          type: 'signup',
          email: validated.email,
          ...(targetRedirect ? { options: { emailRedirectTo: targetRedirect } } : {}),
        });
        if (error) {
          return { ok: false, error: mapAuthErrorMessage(error.message) };
        }
        return {
          ok: true,
          user: null,
          needsEmailConfirmation: true,
          message: AUTH_CONSTANTS.EMAIL_CONFIRMATION_RESENT_MESSAGE,
        };
      } catch (err) {
        return { ok: false, error: extractThrownErrorMessage(err) };
      }
    },

    async sendPasswordResetEmail(
      rawEmail: string,
      redirectTo?: string,
    ): Promise<AuthResult> {
      if (!isConfigured()) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      const validated = validateEmailInput(rawEmail);
      if (!validated.ok) {
        return validated;
      }
      try {
        const client = await getClient();
        if (!client?.auth.resetPasswordForEmail) {
          return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
        }
        const targetRedirect = resolveRedirectUrl(redirectTo);
        const { error } = await client.auth.resetPasswordForEmail(
          validated.email,
          targetRedirect ? { redirectTo: targetRedirect } : undefined,
        );
        if (error) {
          return { ok: false, error: mapAuthErrorMessage(error.message) };
        }
        return {
          ok: true,
          user: null,
          message: AUTH_CONSTANTS.PASSWORD_RESET_SENT_MESSAGE,
        };
      } catch (err) {
        return { ok: false, error: extractThrownErrorMessage(err) };
      }
    },

    async updatePassword(newPassword: string): Promise<AuthResult> {
      if (!isConfigured()) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      if (!newPassword || newPassword.length < AUTH_CONSTANTS.MIN_PASSWORD_LENGTH) {
        return {
          ok: false,
          error: `Mật khẩu cần tối thiểu ${AUTH_CONSTANTS.MIN_PASSWORD_LENGTH} ký tự.`,
        };
      }
      try {
        const client = await getClient();
        if (!client?.auth.updateUser) {
          return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
        }
        const { data, error } = await client.auth.updateUser({
          password: newPassword,
        });
        if (error) {
          return { ok: false, error: mapAuthErrorMessage(error.message) };
        }
        return {
          ok: true,
          user: mapSupabaseUser(data.user),
          message: AUTH_CONSTANTS.PASSWORD_UPDATED_MESSAGE,
        };
      } catch (err) {
        return { ok: false, error: extractThrownErrorMessage(err) };
      }
    },

    consumeAuthCallbackError(): string | null {
      if (typeof window === 'undefined') {
        return null;
      }
      const parsed = parseAuthCallbackError(window.location.search, window.location.hash);
      if (!parsed) {
        return null;
      }
      const url = new URL(window.location.href);
      url.searchParams.delete('error');
      url.searchParams.delete('error_code');
      url.searchParams.delete('error_description');
      const hashParams = new URLSearchParams(
        url.hash.startsWith('#') ? url.hash.slice(1) : url.hash,
      );
      if (hashParams.has('error') || hashParams.has('error_code') || hashParams.has('error_description')) {
        url.hash = '';
      }
      const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(null, '', cleanUrl || '/');
      return parsed;
    },

    async signOut(): Promise<AuthResult> {
      try {
        const client = await getClient();
        if (!client) {
          return { ok: true, user: null };
        }
        const { error } = await client.auth.signOut();
        if (error) {
          return { ok: false, error: mapAuthErrorMessage(error.message) };
        }
        return { ok: true, user: null };
      } catch (err) {
        return { ok: false, error: extractThrownErrorMessage(err) };
      }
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
