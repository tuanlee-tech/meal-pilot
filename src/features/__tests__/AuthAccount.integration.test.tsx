// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { AUTH_CONSTANTS } from '../../config/constants';
import type { AuthAdapter, AuthResult, AuthUser } from '../../core/auth-scope';
import {
  createDefaultAppState,
  flushPendingAppState,
  setActiveAsyncStorageAdapter,
  setActiveStorageScope,
  type AsyncStorageAdapter,
} from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

function createMemoryAsyncAdapter(): AsyncStorageAdapter {
  const backing: Record<string, string> = {};
  return {
    getItem: async (key) => backing[key] ?? null,
    setItem: async (key, value) => {
      backing[key] = value;
    },
  };
}

function createMockAuthAdapter(configured = true): AuthAdapter {
  let currentUser: AuthUser | null = null;
  return {
    isConfigured: () => configured,
    getSession: async () => currentUser,
    onAuthStateChange: () => () => {},
    signInWithGoogle: vi.fn(async (): Promise<AuthResult> =>
      configured
        ? { ok: true, user: null }
        : { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE },
    ),
    signInWithEmail: vi.fn(async (email: string): Promise<AuthResult> => {
      if (!configured) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      currentUser = { id: 'usr-email-99', email, provider: 'email' };
      return { ok: true, user: currentUser };
    }),
    signUpWithEmail: vi.fn(async (email: string): Promise<AuthResult> => {
      if (!configured) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      return {
        ok: true,
        user: null,
        needsEmailConfirmation: true,
        message: `Đã gửi email xác nhận tới ${email}.`,
      };
    }),
    signOut: vi.fn(async (): Promise<AuthResult> => {
      currentUser = null;
      return { ok: true, user: null };
    }),
  };
}

describe('AuthSheetModal & Thẻ Tài khoản người dùng (Google & Email)', () => {
  beforeEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(createMemoryAsyncAdapter());
    useAppStore.getState().setAuthAdapter(createMockAuthAdapter(true));
    const fresh = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      toast: null,
      authScope: AUTH_CONSTANTS.GUEST_SCOPE,
      authUser: null,
      authConfigured: true,
      authInitialized: true,
      authBusy: false,
    });
  });

  afterEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(undefined);
    useAppStore.getState().setAuthAdapter(undefined);
    cleanup();
  });

  it('nối nút đăng nhập ở Bước 1 Onboarding với AuthSheetModal (Google & Email)', async () => {
    const { container } = render(<App />);

    const authBtn = await screen.findByRole('button', { name: /Đăng nhập với Google \/ Email/i });
    fireEvent.click(authBtn);

    expect(await screen.findByRole('button', { name: /Tiếp tục với Google/i })).toBeInTheDocument();
    expect(container.querySelector('.framework7-root .fm-auth-sheet')).not.toBeNull();
    expect(container.textContent ?? '').not.toMatch(/[•·→↗✓]/);
  });

  it('hiển thị thẻ Tài khoản người dùng trong tab Tài khoản, đăng nhập Email, cô lập dữ liệu và đăng xuất về Khách', async () => {
    const memoryAdapter = createMemoryAsyncAdapter();
    const returningUserState = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    returningUserState.onboardingCompleted = true;
    returningUserState.baselineCheckpoint = {
      weightKg: 64,
      bodyFatPct: 20,
      capturedAt: '2026-12-02',
      targetWeightKg: 60,
    };
    await memoryAdapter.setItem(
      'fitmacro_pwa_state_v1:user:usr-email-99',
      JSON.stringify(returningUserState),
    );
    setActiveAsyncStorageAdapter(memoryAdapter);

    const guestState = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    guestState.onboardingCompleted = true;
    guestState.baselineCheckpoint = {
      weightKg: 85,
      bodyFatPct: 24,
      capturedAt: '2026-12-01',
      targetWeightKg: 72,
    };
    await memoryAdapter.setItem('fitmacro_pwa_state_v1', JSON.stringify(guestState));
    useAppStore.setState({ ...guestState, hydrated: true, toast: null });

    const { container } = render(<App />);

    const walletTab = container.querySelector('a[data-tab="#view-wallet"]');
    expect(walletTab).not.toBeNull();
    fireEvent.click(walletTab!);

    expect(await screen.findByText('Tài khoản người dùng')).toBeInTheDocument();
    expect(screen.getByText('Chế độ Khách')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Đăng nhập$/i }));

    await screen.findByRole('button', { name: /Tiếp tục với Google/i });
    const emailInput = container.querySelector('#auth-email-input') as HTMLInputElement;
    const passwordInput = container.querySelector('#auth-password-input') as HTMLInputElement;
    expect(emailInput).not.toBeNull();
    expect(passwordInput).not.toBeNull();

    fireEvent.input(emailInput, { target: { value: 'tuan@example.com' } });
    fireEvent.input(passwordInput, { target: { value: 'secret123' } });

    const submitBtn = container.querySelector('.fm-auth-sheet [data-auth-submit="true"]') as HTMLElement;
    expect(submitBtn).not.toBeNull();
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(useAppStore.getState().authScope).toBe('user:usr-email-99');
    });
    expect(useAppStore.getState().baselineCheckpoint?.weightKg).toBe(64);
    expect(await screen.findByText('tuan@example.com')).toBeInTheDocument();
    expect(screen.queryByText(/Dữ liệu tách biệt/i)).not.toBeInTheDocument();

    // Đăng xuất quay lại Chế độ Khách với đúng dữ liệu 85kg
    const signOutBtn = await screen.findByRole('button', { name: /Đăng xuất/i });
    fireEvent.click(signOutBtn);

    await waitFor(() => {
      expect(useAppStore.getState().authScope).toBe('guest');
    });
    expect(useAppStore.getState().baselineCheckpoint?.weightKg).toBe(85);
    expect(container.textContent ?? '').not.toMatch(/[•·→↗✓]/);
  });

  it('hỗ trợ chuyển tab Đăng ký Email và hiển thị thông báo rõ ràng khi chưa cấu hình Supabase', async () => {
    useAppStore.getState().setAuthAdapter(createMockAuthAdapter(false));
    useAppStore.setState({ authConfigured: false });

    const { container } = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Đăng nhập với Google \/ Email/i }));

    expect(await screen.findByText(AUTH_CONSTANTS.UNCONFIGURED_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText(/VITE_SUPABASE_URL/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Đăng ký/i }));
    expect(container.querySelector('.fm-auth-sheet [data-auth-submit="true"]')).toHaveTextContent(/Đăng ký/i);
  });

  it('giữ nguyên subscription onAuthStateChange sau khi hydrated chuyển sang true', async () => {
    let authListener: ((user: AuthUser | null) => void) | undefined;
    const reactiveAdapter: AuthAdapter = {
      ...createMockAuthAdapter(true),
      onAuthStateChange: (cb) => {
        authListener = cb;
        return () => {
          authListener = undefined;
        };
      },
    };
    useAppStore.getState().setAuthAdapter(reactiveAdapter);
    useAppStore.setState({
      ...createDefaultAppState(new Date('2026-12-07T00:00:00.000Z')),
      hydrated: false,
      authInitialized: false,
    });

    render(<App />);
    await waitFor(() => expect(useAppStore.getState().hydrated).toBe(true));
    expect(authListener).not.toBeNull();

    authListener?.({ id: 'usr-oauth-callback', email: 'oauth@example.com', provider: 'google' });
    await waitFor(() => {
      expect(useAppStore.getState().authScope).toBe('user:usr-oauth-callback');
    });
  });
});
