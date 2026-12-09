// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { AUTH_CONSTANTS } from '../../config/constants';
import type { AuthAdapter, AuthResult, AuthUser } from '../../core/auth-scope';
import type { CloudSyncAdapter } from '../../core/cloud-sync';
import {
  createDefaultAppState,
  flushPendingAppState,
  hydratePersistedAppState,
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

describe('Tour làm quen 4 bước (Welcome Tour) Integration', () => {
  beforeEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(createMemoryAsyncAdapter());
    useAppStore.getState().setAuthAdapter(undefined);
    useAppStore.getState().setCloudSyncAdapter(undefined);
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      toast: null,
      welcomeTourReplayOpen: false,
    });
  });

  afterEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(undefined);
    useAppStore.getState().setAuthAdapter(undefined);
    useAppStore.getState().setCloudSyncAdapter(undefined);
    cleanup();
  });

  it('tự động hiện bước 1/4 sau khi hoàn tất Onboarding, đi qua 4 bước không chuyển tab và lưu khi bấm Xong', async () => {
    const { container } = render(<App />);

    // Hoàn tất Onboarding 3 bước
    fireEvent.click(await screen.findByRole('button', { name: /Dùng ngay không cần đăng nhập/i }));
    await screen.findByRole('heading', { name: /Hồ sơ cơ thể/i });
    fireEvent.click(screen.getByRole('button', { name: /Tiếp tục/i }));
    await screen.findByRole('heading', { name: /^Cấu trúc bữa ăn$/i });
    fireEvent.click(screen.getByRole('button', { name: /Tạo thực đơn & Bắt đầu/i }));

    // Bước 1/4: Hôm nay
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Hôm nay');
    expect(dialog).toHaveTextContent('1/4');
    expect(container.querySelector('.fm-toast-pill')).toBeNull();
    expect(container.querySelector('a[data-tab="#view-dashboard"]')).toHaveAttribute(
      'data-tour-target',
      'true',
    );
    expect(container.querySelector('a[data-tab="#view-dashboard"]')).toHaveClass('is-active');

    // Bước 2/4: Thực đơn (không chuyển tab)
    fireEvent.click(screen.getByRole('button', { name: /^Tiếp$/i }));
    expect(dialog).toHaveTextContent('Thực đơn');
    expect(dialog).toHaveTextContent('2/4');
    expect(container.querySelector('a[data-tab="#view-mealplan"]')).toHaveAttribute(
      'data-tour-target',
      'true',
    );
    expect(container.querySelector('a[data-tab="#view-dashboard"]')).toHaveClass('is-active');

    // Bước 3/4: Mua sắm (không chuyển tab)
    fireEvent.click(screen.getByRole('button', { name: /^Tiếp$/i }));
    expect(dialog).toHaveTextContent('Mua sắm');
    expect(dialog).toHaveTextContent('3/4');
    expect(container.querySelector('a[data-tab="#view-grocery"]')).toHaveAttribute(
      'data-tour-target',
      'true',
    );
    expect(container.querySelector('a[data-tab="#view-dashboard"]')).toHaveClass('is-active');

    // Bước 4/4: Tài khoản, nút đổi thành Xong
    fireEvent.click(screen.getByRole('button', { name: /^Tiếp$/i }));
    expect(dialog).toHaveTextContent('Tài khoản');
    expect(dialog).toHaveTextContent('4/4');
    expect(container.querySelector('a[data-tab="#view-wallet"]')).toHaveAttribute(
      'data-tour-target',
      'true',
    );
    expect(container.querySelector('a[data-tab="#view-dashboard"]')).toHaveClass('is-active');
    expect(container.textContent ?? '').not.toMatch(/[•·→↗✓]/);

    // Bấm Xong -> đóng tour và lưu trạng thái đã xem
    fireEvent.click(screen.getByRole('button', { name: /^Xong$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(useAppStore.getState().welcomeTourCompleted).toBe(true);

    // Render lại không tự hiện tour nữa
    cleanup();
    render(<App />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('bấm Bỏ qua hoặc chạm ra ngoài backdrop đều đóng tour và đánh dấu đã xem', async () => {
    useAppStore.setState({ onboardingCompleted: true, welcomeTourCompleted: false });
    const { unmount } = render(<App />);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Bỏ qua$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(useAppStore.getState().welcomeTourCompleted).toBe(true);

    unmount();
    useAppStore.setState({ onboardingCompleted: true, welcomeTourCompleted: false });
    render(<App />);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('welcome-tour-backdrop'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(useAppStore.getState().welcomeTourCompleted).toBe(true);
  });

  it('không tự động hiện tour cho người dùng cũ hydrate từ dữ liệu thiếu cờ tour', () => {
    const legacyRaw = {
      ...createDefaultAppState(new Date('2026-12-09T00:00:00.000Z')),
      onboardingCompleted: true,
    } as Record<string, unknown>;
    delete legacyRaw.welcomeTourCompleted;

    const hydrated = hydratePersistedAppState(legacyRaw)!;
    useAppStore.setState({ ...hydrated, hydrated: true, toast: null });

    render(<App />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('mở lại Tour làm quen từ bước 1/4 khi bấm Xem lại hướng dẫn trong tab Tài khoản', async () => {
    useAppStore.setState({ onboardingCompleted: true, welcomeTourCompleted: true });
    const { container } = render(<App />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(container.querySelector('a[data-tab="#view-wallet"]')!);
    const replayBtn = await screen.findByText('Xem lại hướng dẫn');
    fireEvent.click(replayBtn);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Hôm nay');
    expect(dialog).toHaveTextContent('1/4');
    expect(container.querySelector('a[data-tab="#view-dashboard"]')).toHaveAttribute(
      'data-tour-target',
      'true',
    );
    expect(container.querySelector('a[data-tab="#view-wallet"]')).toHaveClass('is-active');

    fireEvent.click(screen.getByRole('button', { name: /^Bỏ qua$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(useAppStore.getState().welcomeTourCompleted).toBe(true);
  });

  it('giữ nguyên trạng thái đã xem tour khi gộp dữ liệu Khách lên Tài khoản người dùng', async () => {
    const mockUser: AuthUser = { id: 'usr-tour-1', email: 'tour@mealpilot.vn', provider: 'email' };
    const pushSnapshotSpy = vi.fn(async () => ({ ok: true as const, updatedAt: '2026-12-09T10:00:00.000Z' }));
    const mockAuth: AuthAdapter = {
      isConfigured: () => true,
      getSession: async () => null,
      onAuthStateChange: () => () => {},
      signInWithGoogle: async () => ({ ok: true, user: null }),
      signInWithEmail: async () => ({ ok: true, user: mockUser }),
      signUpWithEmail: async () => ({ ok: true, user: null }),
      resendSignupConfirmation: async () => ({ ok: true, user: null }),
      signOut: async () => ({ ok: true, user: null }),
    };
    const mockCloud: CloudSyncAdapter = {
      isConfigured: () => true,
      pullSnapshot: async () => ({ ok: true, snapshot: null }),
      pushSnapshot: pushSnapshotSpy,
    };

    useAppStore.getState().setAuthAdapter(mockAuth);
    useAppStore.getState().setCloudSyncAdapter(mockCloud);
    useAppStore.setState({
      onboardingCompleted: true,
      welcomeTourCompleted: false,
      authConfigured: true,
      authInitialized: true,
    });

    useAppStore.getState().dismissWelcomeTour();
    await flushPendingAppState();

    await useAppStore.getState().signInWithEmail('tour@mealpilot.vn', 'secret123');
    expect(useAppStore.getState().welcomeTourCompleted).toBe(true);
    expect(pushSnapshotSpy).toHaveBeenCalled();

    render(<App />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
