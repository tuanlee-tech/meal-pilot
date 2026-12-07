// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import type { CloudSyncAdapter } from '../../core/cloud-sync';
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

describe('CloudSyncStatus UI trong thẻ Tài khoản người dùng', () => {
  beforeEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope('user:usr-sync-ui');
    setActiveAsyncStorageAdapter(createMemoryAsyncAdapter());

    const pushSnapshot = vi.fn(async () => ({
      ok: true as const,
      updatedAt: '2026-12-07T15:30:00.000Z',
    }));
    const mockCloud: CloudSyncAdapter = {
      isConfigured: () => true,
      pullSnapshot: async () => ({ ok: true, snapshot: null }),
      pushSnapshot,
    };
    useAppStore.getState().setCloudSyncAdapter(mockCloud);
    useAppStore.getState().setCloudSyncRuntimeOptions({ debounceMs: 50, isOnline: () => true });

    const fresh = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    fresh.onboardingCompleted = true;
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      toast: null,
      authScope: 'user:usr-sync-ui',
      authUser: { id: 'usr-sync-ui', email: 'sync-ui@example.com', provider: 'email' },
      authConfigured: true,
      authInitialized: true,
      authBusy: false,
      syncStatus: 'synced',
      lastSyncedAt: '2026-12-07T15:20:00.000Z',
      syncError: null,
      syncPending: false,
    });
  });

  afterEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope('guest');
    setActiveAsyncStorageAdapter(undefined);
    useAppStore.getState().setCloudSyncAdapter(undefined);
    useAppStore.getState().setCloudSyncRuntimeOptions(undefined);
    cleanup();
  });

  it('hiển thị Đã đồng bộ, Đang đồng bộ, Ngoại tuyến và nút Đồng bộ ngay gọn gàng', async () => {
    const { container } = render(<App />);

    const walletTab = container.querySelector('a[data-tab="#view-wallet"]');
    expect(walletTab).not.toBeNull();
    fireEvent.click(walletTab!);

    expect(await screen.findByText('Đã đồng bộ')).toBeInTheDocument();
    const syncNowBtn = screen.getByRole('button', { name: /Đồng bộ ngay/i });
    expect(syncNowBtn).toBeEnabled();

    useAppStore.setState({ syncStatus: 'syncing' });
    expect(await screen.findByText('Đang đồng bộ')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đồng bộ ngay/i })).toBeDisabled();

    useAppStore.setState({ syncStatus: 'offline', syncPending: true });
    expect(await screen.findByText('Ngoại tuyến')).toBeInTheDocument();
    expect(screen.getByText(/tự đồng bộ khi có mạng/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Đồng bộ ngay/i }));
    await waitFor(() => {
      expect(useAppStore.getState().syncStatus).toBe('synced');
    });
    expect(await screen.findByText('Đã đồng bộ')).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(/[•·→↗✓]/);
  });
});
