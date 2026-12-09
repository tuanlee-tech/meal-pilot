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
    resendSignupConfirmation: vi.fn(async (): Promise<AuthResult> => {
      if (!configured) {
        return { ok: false, error: AUTH_CONSTANTS.UNCONFIGURED_MESSAGE };
      }
      return {
        ok: true,
        user: null,
        needsEmailConfirmation: true,
        message: AUTH_CONSTANTS.EMAIL_CONFIRMATION_RESENT_MESSAGE,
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

  it('hỗ trợ gửi form Đăng ký bằng Email (kể cả autofill onChange), xóa mật khẩu khi chờ xác nhận và báo lỗi khi email trùng', async () => {
    const mockAdapter = createMockAuthAdapter(true);
    useAppStore.getState().setAuthAdapter(mockAdapter);

    const { container } = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Đăng nhập với Google \/ Email/i }));
    await screen.findByRole('button', { name: /Tiếp tục với Google/i });

    fireEvent.click(screen.getByRole('tab', { name: /Đăng ký/i }));

    const emailInput = container.querySelector('#auth-email-input') as HTMLInputElement;
    const passwordInput = container.querySelector('#auth-password-input') as HTMLInputElement;

    fireEvent.change(emailInput, { target: { value: 'newuser@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'secret123' } });

    const form = container.querySelector('.fm-auth-sheet form') as HTMLFormElement;
    expect(form).not.toBeNull();
    fireEvent.submit(form);

    expect(await screen.findByText(/Đã gửi email xác nhận tới newuser@example.com/i)).toBeInTheDocument();
    expect(passwordInput.value).toBe('');

    // Trường hợp email trùng
    mockAdapter.signUpWithEmail = vi.fn(async (): Promise<AuthResult> => ({
      ok: false,
      error: AUTH_CONSTANTS.EMAIL_ALREADY_REGISTERED_MESSAGE,
      alreadyRegistered: true,
    }));
    mockAdapter.sendPasswordResetEmail = vi.fn(async (): Promise<AuthResult> => ({
      ok: true,
      user: null,
      message: AUTH_CONSTANTS.PASSWORD_RESET_SENT_MESSAGE,
    }));
    fireEvent.change(passwordInput, { target: { value: 'secret123' } });
    fireEvent.submit(form);

    expect(await screen.findByText(AUTH_CONSTANTS.EMAIL_ALREADY_REGISTERED_MESSAGE)).toBeInTheDocument();
    const dupResetBtn = await screen.findByRole('button', { name: /Đặt mật khẩu cho email này/i });
    fireEvent.click(dupResetBtn);
    expect(await screen.findByText(AUTH_CONSTANTS.PASSWORD_RESET_SENT_MESSAGE)).toBeInTheDocument();
    expect(mockAdapter.sendPasswordResetEmail).toHaveBeenCalledWith('newuser@example.com', undefined);
  });

  it('hiển thị nút Gửi lại email xác nhận kèm bộ đếm chờ 60s sau đăng ký và cho phép gửi lại khi đăng nhập báo chưa xác nhận', async () => {
    const mockAdapter = createMockAuthAdapter(true);
    mockAdapter.signInWithEmail = vi.fn(async (): Promise<AuthResult> => ({
      ok: false,
      error: 'Vui lòng mở hộp thư để xác nhận email trước khi đăng nhập.',
      needsEmailConfirmation: true,
    }));
    useAppStore.getState().setAuthAdapter(mockAdapter);

    const { container } = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Đăng nhập với Google \/ Email/i }));
    await screen.findByRole('button', { name: /Tiếp tục với Google/i });

    // 1. Đăng ký -> hiện nút gửi lại đang đếm ngược 60s + nút chuyển sang Đăng nhập
    fireEvent.click(screen.getByRole('tab', { name: /Đăng ký/i }));
    const emailInput = container.querySelector('#auth-email-input') as HTMLInputElement;
    const passwordInput = container.querySelector('#auth-password-input') as HTMLInputElement;
    fireEvent.change(emailInput, { target: { value: 'pending@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'secret123' } });
    fireEvent.submit(container.querySelector('.fm-auth-sheet form') as HTMLFormElement);

    const resendCooldownBtn = await screen.findByRole('button', {
      name: /Gửi lại email xác nhận \(60s\)/i,
    });
    expect(resendCooldownBtn).toBeDisabled();

    const switchBtn = screen.getByRole('button', {
      name: /Đã xác nhận\? Chuyển sang Đăng nhập/i,
    });
    fireEvent.click(switchBtn);
    expect(container.querySelector('.fm-auth-sheet [data-auth-submit="true"]')).toHaveTextContent(
      /Đăng nhập bằng Email/i,
    );

    // 2. Đóng và mở lại ở chế độ Đăng nhập với email chưa xác nhận -> nút gửi lại khả dụng
    fireEvent.click(screen.getByRole('button', { name: /Đóng đăng nhập/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Đăng nhập với Google \/ Email/i }));
    await screen.findByRole('button', { name: /Tiếp tục với Google/i });

    fireEvent.change(container.querySelector('#auth-email-input') as HTMLInputElement, {
      target: { value: 'pending@example.com' },
    });
    fireEvent.change(container.querySelector('#auth-password-input') as HTMLInputElement, {
      target: { value: 'secret123' },
    });
    fireEvent.submit(container.querySelector('.fm-auth-sheet form') as HTMLFormElement);

    expect(
      await screen.findByText(/Vui lòng mở hộp thư để xác nhận email trước khi đăng nhập/i),
    ).toBeInTheDocument();

    const resendBtn = await screen.findByRole('button', { name: /^Gửi lại email xác nhận$/i });
    expect(resendBtn).not.toBeDisabled();
    fireEvent.click(resendBtn);

    expect(
      await screen.findByText(AUTH_CONSTANTS.EMAIL_CONFIRMATION_RESENT_MESSAGE),
    ).toBeInTheDocument();
    expect(mockAdapter.resendSignupConfirmation).toHaveBeenCalledWith(
      'pending@example.com',
      undefined,
    );
    expect(container.textContent ?? '').not.toMatch(/[•·→↗✓]/);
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

  it('cho phép tài khoản Google đặt mật khẩu mới trong tab Tài khoản và cập nhật sang Đổi mật khẩu', async () => {
    const mockAdapter = createMockAuthAdapter(true);
    mockAdapter.updatePassword = vi.fn(async (): Promise<AuthResult> => ({
      ok: true,
      user: {
        id: 'usr-google-88',
        email: 'googleuser@example.com',
        provider: 'google',
        providers: ['google', 'email'],
      },
      message: AUTH_CONSTANTS.PASSWORD_UPDATED_MESSAGE,
    }));
    useAppStore.getState().setAuthAdapter(mockAdapter);

    const state = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    state.onboardingCompleted = true;
    useAppStore.setState({
      ...state,
      hydrated: true,
      authScope: 'user:usr-google-88',
      authUser: {
        id: 'usr-google-88',
        email: 'googleuser@example.com',
        provider: 'google',
        providers: ['google'],
      },
      authConfigured: true,
      authInitialized: true,
    });

    const { container } = render(<App />);

    const walletTab = container.querySelector('a[data-tab="#view-wallet"]');
    expect(walletTab).not.toBeNull();
    fireEvent.click(walletTab!);

    const setPasswordItem = await screen.findByText('Đặt mật khẩu đăng nhập');
    fireEvent.click(setPasswordItem);

    await waitFor(() => {
      expect(container.querySelector('#auth-new-password-input')).not.toBeNull();
    });
    const newPwInput = container.querySelector('#auth-new-password-input') as HTMLInputElement;
    const confirmPwInput = container.querySelector('#auth-confirm-password-input') as HTMLInputElement;

    fireEvent.change(newPwInput, { target: { value: 'secret123' } });
    fireEvent.change(confirmPwInput, { target: { value: 'khacnhau' } });
    fireEvent.submit(container.querySelector('.fm-password-sheet form') as HTMLFormElement);

    expect(await screen.findByText(AUTH_CONSTANTS.PASSWORD_MISMATCH_MESSAGE)).toBeInTheDocument();

    fireEvent.change(confirmPwInput, { target: { value: 'secret123' } });
    fireEvent.submit(container.querySelector('.fm-password-sheet form') as HTMLFormElement);

    await waitFor(() => {
      expect(mockAdapter.updatePassword).toHaveBeenCalledWith('secret123');
      expect(useAppStore.getState().authUser?.providers).toEqual(['google', 'email']);
    });
    expect(container.textContent ?? '').not.toMatch(/[•·→↗✓]/);
  });

  it('tự động mở màn hình Đặt mật khẩu mới toàn màn hình (không lộ Trang chủ) khi nhận sự kiện PASSWORD_RECOVERY', async () => {
    const reactiveAdapter: AuthAdapter = {
      ...createMockAuthAdapter(true),
      onPasswordRecovery: (cb) => {
        cb();
        return () => {};
      },
      updatePassword: vi.fn(async (): Promise<AuthResult> => ({
        ok: true,
        user: {
          id: 'usr-rec-1',
          email: 'rec@example.com',
          provider: 'email',
          providers: ['email'],
        },
        message: AUTH_CONSTANTS.PASSWORD_UPDATED_MESSAGE,
      })),
    };
    useAppStore.getState().setAuthAdapter(reactiveAdapter);
    const state = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    state.onboardingCompleted = true;
    useAppStore.setState({
      ...state,
      hydrated: false,
      authInitialized: false,
      passwordRecoveryPending: false,
    });

    const { container } = render(<App />);
    await waitFor(() => expect(useAppStore.getState().hydrated).toBe(true));

    expect(await screen.findByTestId('password-recovery-screen')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Đặt mật khẩu mới' })).toBeInTheDocument();
    expect(container.querySelector('#view-dashboard')).toBeNull();
    expect(container.querySelector('.fm-dock')).toBeNull();

    const newPw = container.querySelector('#auth-new-password-input') as HTMLInputElement;
    const confirmPw = container.querySelector('#auth-confirm-password-input') as HTMLInputElement;
    fireEvent.change(newPw, { target: { value: 'secret123' } });
    fireEvent.change(confirmPw, { target: { value: 'secret123' } });
    fireEvent.submit(container.querySelector('[data-testid="password-recovery-screen"] form') as HTMLFormElement);

    await waitFor(() => {
      expect(reactiveAdapter.updatePassword).toHaveBeenCalledWith('secret123');
      expect(useAppStore.getState().passwordRecoveryPending).toBe(false);
    });
    expect(screen.queryByTestId('password-recovery-screen')).toBeNull();
  });

  it('tự động đóng AuthSheetModal và chuyển sang màn hình Đặt mật khẩu mới khi passwordRecoveryPending bật', async () => {
    const { container } = render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Đăng nhập với Google \/ Email/i }));
    await screen.findByRole('button', { name: /Tiếp tục với Google/i });
    expect(container.querySelector('.fm-auth-sheet')).not.toBeNull();

    useAppStore.setState({ passwordRecoveryPending: true });

    await waitFor(() => {
      expect(screen.queryByTestId('password-recovery-screen')).not.toBeNull();
    });
    expect(container.querySelector('#view-dashboard')).toBeNull();
  });
});
