// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { AUTH_CONSTANTS } from '../../config/constants';
import type {
  CommunityCatalogAdapter,
  CommunityFoodItem,
  CommunityFoodPayload,
  CommunityIngredientItem,
  CommunityIngredientPayload,
  PublicProfile,
} from '../../core/community-catalog';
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

function createInMemoryCommunityAdapter(options?: { isOnline?: () => boolean }) {
  const profiles = new Map<string, PublicProfile>();
  const foods = new Map<
    string,
    {
      communityId: string;
      ownerId: string;
      status: 'active' | 'archived' | 'hidden' | 'removed';
      latestVersion: number;
      updatedAt: string;
    }
  >();
  const versions = new Map<string, CommunityFoodPayload>();
  const publicImages = new Map<string, Blob>();
  const reports = new Map<string, Set<string>>();
  let seq = 0;

  const adapter: CommunityCatalogAdapter = {
    isConfigured: () => true,
    getPublicProfile: vi.fn(async (userId: string) => ({
      ok: true as const,
      profile: profiles.get(userId) ?? null,
    })),
    upsertPublicProfile: vi.fn(async (userId: string, profile: PublicProfile) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      profiles.set(userId, profile);
      return { ok: true as const, profile };
    }),
    publishCommunityFood: vi.fn(async ({ communityId, ownerId, payload }) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const existing = foods.get(communityId);
      const nextVersion = existing ? existing.latestVersion + 1 : 1;
      const updatedAt = `2026-12-09T12:00:0${seq++}.000Z`;
      foods.set(communityId, {
        communityId,
        ownerId,
        status: 'active',
        latestVersion: nextVersion,
        updatedAt,
      });
      versions.set(`${communityId}::${nextVersion}`, payload);
      return { ok: true as const, communityId, version: nextVersion, updatedAt };
    }),
    archiveCommunityFood: vi.fn(async ({ communityId, ownerId }) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const existing = foods.get(communityId);
      const updatedAt = `2026-12-09T12:05:0${seq++}.000Z`;
      if (existing && existing.ownerId === ownerId) {
        foods.set(communityId, { ...existing, status: 'archived', updatedAt });
      }
      return { ok: true as const, communityId, updatedAt };
    }),
    listCommunityFoods: vi.fn(async () => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const items: CommunityFoodItem[] = [];
      for (const row of foods.values()) {
        if (row.status !== 'active') continue;
        const payload = versions.get(`${row.communityId}::${row.latestVersion}`);
        if (!payload) continue;
        const profile = profiles.get(row.ownerId);
        items.push({
          communityId: row.communityId,
          ownerId: row.ownerId,
          status: row.status,
          latestVersion: row.latestVersion,
          contributorName: profile?.displayName ?? 'Người đóng góp',
          ...(profile?.avatarUrl ? { contributorAvatarUrl: profile.avatarUrl } : {}),
          updatedAt: row.updatedAt,
          payload,
        });
      }
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return { ok: true as const, items };
    }),
    getCommunityFoodVersion: vi.fn(async ({ communityId, version }) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const payload = versions.get(`${communityId}::${version}`);
      return {
        ok: true as const,
        item: payload ? { communityId, version, payload } : null,
      };
    }),
    getCommunityFoodStatuses: vi.fn(async (communityIds: readonly string[]) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const statuses: Record<
        string,
        {
          communityId: string;
          status: 'active' | 'archived' | 'hidden' | 'removed';
          latestVersion: number;
          updatedAt: string;
        }
      > = {};
      for (const id of communityIds) {
        const row = foods.get(id);
        if (row) {
          statuses[id] = {
            communityId: row.communityId,
            status: row.status,
            latestVersion: row.latestVersion,
            updatedAt: row.updatedAt,
          };
        }
      }
      return { ok: true as const, statuses };
    }),
    uploadCommunityFoodImage: vi.fn(async ({ ownerId, communityId, blob, version }) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const suffix = typeof version === 'number' && version >= 1 ? `-v${version}` : '';
      const path = `${ownerId}/${communityId}${suffix}.webp`;
      publicImages.set(path, blob);
      return {
        ok: true as const,
        path,
        publicUrl: `https://cdn.example.test/storage/v1/object/public/community-images/${path}`,
      };
    }),
    publishCommunityIngredient: vi.fn(async ({ communityId, ownerId, payload }) => ({
      ok: true as const,
      communityId,
      ownerId,
      version: 1,
      updatedAt: '2026-12-09T12:00:00.000Z',
      payload,
    })),
    archiveCommunityIngredient: vi.fn(async ({ communityId }) => ({
      ok: true as const,
      communityId,
      updatedAt: '2026-12-09T12:05:00.000Z',
    })),
    listCommunityIngredients: vi.fn(async () => ({
      ok: true as const,
      items: [] as CommunityIngredientItem[],
    })),
    getCommunityIngredientVersion: vi.fn(async () => ({
      ok: true as const,
      item: null as {
        communityId: string;
        version: number;
        payload: CommunityIngredientPayload;
      } | null,
    })),
    getCommunityIngredientStatuses: vi.fn(async () => ({
      ok: true as const,
      statuses: {},
    })),
    uploadCommunityIngredientImage: vi.fn(async ({ ownerId, communityId, version }) => ({
      ok: true as const,
      path: `${ownerId}/ing-${communityId}-v${version ?? 1}.webp`,
      publicUrl: `https://cdn.example.test/storage/v1/object/public/community-images/${ownerId}/ing-${communityId}-v${version ?? 1}.webp`,
    })),
    reportCommunityItem: vi.fn(async ({ targetType, targetId, reporterId }) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const key = `${targetType}::${targetId}`;
      const set = reports.get(key) ?? new Set<string>();
      if (set.has(reporterId)) {
        return { ok: true as const, alreadyReported: true };
      }
      set.add(reporterId);
      reports.set(key, set);
      if (targetType === 'food' && set.size >= 3) {
        const existing = foods.get(targetId);
        if (existing && existing.status === 'active') {
          foods.set(targetId, {
            ...existing,
            status: 'hidden',
            updatedAt: `2026-12-09T12:15:0${seq++}.000Z`,
          });
        }
      }
      return { ok: true as const };
    }),
    listMyCommunityReports: vi.fn(async ({ reporterId, targetType }) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const targetIds: string[] = [];
      for (const [key, set] of reports.entries()) {
        if (key.startsWith(`${targetType}::`) && set.has(reporterId)) {
          targetIds.push(key.slice(`${targetType}::`.length));
        }
      }
      return { ok: true as const, targetIds };
    }),
  };

  return { adapter, profiles, foods, versions, publicImages, reports };
}

async function openCustomFoodsSubpage(container: HTMLElement) {
  const walletTab = container.querySelector('a[data-tab="#view-wallet"]');
  expect(walletTab).not.toBeNull();
  fireEvent.click(walletTab!);

  const customFoodsLink = container.querySelector('a.item-link[href="/custom-foods/"]');
  expect(customFoodsLink).not.toBeNull();
  fireEvent.click(customFoodsLink!);

  const addBtns = await screen.findAllByRole('button', { name: /Thêm món mới/i }, { timeout: 4000 });
  return addBtns[0];
}

describe('Community Sharing Ticket 01 (UI Integration)', () => {
  beforeEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(createMemoryAsyncAdapter());
    useAppStore.getState().setCloudSyncRuntimeOptions({ isOnline: () => true });
    useAppStore.setState({
      communityFoods: [],
      communityStatus: 'idle',
      communityLoading: false,
      communityFoodCache: {},
      communityFoodRefs: [],
    });
  });

  afterEach(async () => {
    await flushPendingAppState();
    useAppStore.getState().setCommunityCatalogAdapter(undefined);
    useAppStore.getState().setCloudSyncRuntimeOptions(undefined);
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(undefined);
    cleanup();
  });

  it('Chế độ Khách thấy ô tích chia sẻ bị vô hiệu kèm gợi ý đăng nhập; món mặc định không có ô tích chia sẻ', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: AUTH_CONSTANTS.GUEST_SCOPE,
      authUser: null,
      toast: null,
    });

    const { container } = render(<App />);
    const addBtn = await openCustomFoodsSubpage(container);

    // Mở form Thêm món mới ở Chế độ Khách
    fireEvent.click(addBtn);
    const shareSwitch = await screen.findByRole('switch', { name: /Chia sẻ cho cộng đồng/i });
    expect(shareSwitch).toBeDisabled();
    expect(shareSwitch).not.toBeChecked();
    expect(screen.getByText(/Đăng nhập tài khoản để chia sẻ món ăn với cộng đồng/i)).toBeInTheDocument();

    // Đóng sheet, mở sửa món mặc định -> không hiển thị ô tích chia sẻ
    fireEvent.click(screen.getByRole('button', { name: /Đóng biểu mẫu món ăn/i }));
    fireEvent.click(screen.getByText('Viên Ức Gà Khoai Tây'));
    await screen.findByRole('button', { name: /Lưu món ăn/i });
    expect(screen.queryByRole('switch', { name: /Chia sẻ cho cộng đồng/i })).not.toBeInTheDocument();
  });

  it('Tài khoản Email lần đầu chia sẻ được nhắc Tên hiển thị cộng đồng, nhúng bản sao nguyên liệu, và hiện trong mục Cộng đồng với nhãn Của bạn', async () => {
    const { adapter, foods, versions } = createInMemoryCommunityAdapter();
    useAppStore.getState().setCommunityCatalogAdapter(adapter);

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-email-1',
      authUser: { id: 'usr-email-1', email: 'secret@example.com', provider: 'email' },
      toast: null,
    });

    const { container } = render(<App />);
    const addBtn = await openCustomFoodsSubpage(container);
    fireEvent.click(addBtn);

    fireEvent.input(document.getElementById('custom-food-name') as HTMLInputElement, {
      target: { value: 'Ức gà áp chảo cộng đồng' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Chọn nguyên liệu Ức gà phi lê/i }));

    // Bật chia sẻ -> mở hộp thoại Tên hiển thị cộng đồng
    const shareSwitch = screen.getByRole('switch', { name: /Chia sẻ cho cộng đồng/i });
    fireEvent.click(shareSwitch);

    const displayNameInput = await screen.findByPlaceholderText('VD: Bếp Nhà Minh');
    // Thử nhập email -> báo lỗi và giữ nguyên hộp thoại
    fireEvent.change(displayNameInput, { target: { value: 'secret@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận tên hiển thị/i }));
    expect(await screen.findByText(/Vui lòng đặt tên hiển thị thay vì địa chỉ email/i)).toBeInTheDocument();

    // Nhập tên hợp lệ -> đóng hộp thoại và bật chia sẻ
    fireEvent.change(displayNameInput, { target: { value: 'Bếp Nhà Tuấn' } });
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận tên hiển thị/i }));

    await waitFor(() => {
      expect(screen.getByRole('switch', { name: /Chia sẻ cho cộng đồng/i })).toBeChecked();
    });

    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      expect(foods.size).toBe(1);
    });
    const [publishedFood] = Array.from(foods.values());
    expect(publishedFood.status).toBe('active');
    expect(publishedFood.latestVersion).toBe(1);
    const savedPayload = versions.get(`${publishedFood.communityId}::1`);
    expect(savedPayload?.ingredients).toHaveLength(1);

    // Chuyển sang tab Cộng đồng -> thấy món của mình kèm nhãn "Của bạn" và "bởi Bếp Nhà Tuấn", không lộ email
    fireEvent.click(screen.getByRole('tab', { name: /^Cộng đồng$/i }));
    expect(await screen.findByText('Ức gà áp chảo cộng đồng')).toBeInTheDocument();
    expect(screen.getByText('Của bạn')).toBeInTheDocument();
    expect(screen.getByText('bởi Bếp Nhà Tuấn')).toBeInTheDocument();
    const customFoodsPage = container.querySelector('.page[data-name="custom-foods"]') as HTMLElement;
    expect(customFoodsPage.textContent ?? '').not.toContain('secret@example.com');
  });

  it('Tài khoản Google tự lấy tên và avatar khi chia sẻ lần đầu mà không cần nhập lại, không lộ email', async () => {
    const { adapter } = createInMemoryCommunityAdapter();
    useAppStore.getState().setCommunityCatalogAdapter(adapter);

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-google-1',
      authUser: {
        id: 'usr-google-1',
        email: 'minhanh@gmail.com',
        displayName: 'Minh Anh',
        avatarUrl: 'https://lh3.googleusercontent.com/a/minhanh.jpg',
        provider: 'google',
      },
      toast: null,
    });

    const { container } = render(<App />);
    const addBtn = await openCustomFoodsSubpage(container);
    fireEvent.click(addBtn);

    fireEvent.input(document.getElementById('custom-food-name') as HTMLInputElement, {
      target: { value: 'Salad ức gà Google' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Chọn nguyên liệu Ức gà phi lê/i }));

    const shareSwitch = screen.getByRole('switch', { name: /Chia sẻ cho cộng đồng/i });
    fireEvent.click(shareSwitch);

    // Bật ngay không hiện hộp thoại nhập tên
    expect(screen.queryByLabelText('Tên hiển thị cộng đồng')).not.toBeInTheDocument();
    expect(shareSwitch).toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      expect(adapter.publishCommunityFood).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole('tab', { name: /^Cộng đồng$/i }));
    expect(await screen.findByText('Salad ức gà Google')).toBeInTheDocument();
    expect(screen.getByText('bởi Minh Anh')).toBeInTheDocument();
    const avatarImg = container.querySelector('img.fm-contributor-avatar') as HTMLImageElement;
    expect(avatarImg).not.toBeNull();
    expect(avatarImg.getAttribute('src')).toBe('https://lh3.googleusercontent.com/a/minhanh.jpg');
    const customFoodsPage = container.querySelector('.page[data-name="custom-foods"]') as HTMLElement;
    expect(customFoodsPage.textContent ?? '').not.toContain('minhanh@gmail.com');
  });

  it('Kiểm tra tổng calo > 0 khi chia sẻ, tăng version khi sửa và lưu trữ ẩn khi tắt chia sẻ hoặc xóa món', async () => {
    const { adapter, foods } = createInMemoryCommunityAdapter();
    useAppStore.getState().setCommunityCatalogAdapter(adapter);

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    fresh.ingredientCatalog = [
      {
        id: 'ing_zero_cal',
        name: 'Nước lọc',
        unit: 'ml',
        referenceAmount: 100,
        caloriesPerRef: 0,
        proteinPerRef: 0,
        carbsPerRef: 0,
        fatPerRef: 0,
        unitCategory: 'other',
        groceryCategory: 'sauces_spices',
        pricePerUnitVnd: 0,
        scalable: false,
        origin: 'custom',
      },
      ...fresh.ingredientCatalog,
    ];

    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-2',
      authUser: {
        id: 'usr-2',
        email: 'u2@example.com',
        displayName: 'Lan Anh',
        provider: 'google',
      },
      toast: null,
    });

    const { container } = render(<App />);
    const addBtn = await openCustomFoodsSubpage(container);
    fireEvent.click(addBtn);

    fireEvent.input(document.getElementById('custom-food-name') as HTMLInputElement, {
      target: { value: 'Nước lọc 0 calo' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Chọn nguyên liệu Nước lọc/i }));
    fireEvent.click(screen.getByRole('switch', { name: /Chia sẻ cho cộng đồng/i }));
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    expect(
      await screen.findByText(/Món chia sẻ cho cộng đồng cần có tổng năng lượng lớn hơn 0 kcal/i),
    ).toBeInTheDocument();
    expect(foods.size).toBe(0);

    // Đổi sang nguyên liệu có calo và lưu -> v1
    fireEvent.click(screen.getByRole('button', { name: /Chọn nguyên liệu Ức gà phi lê/i }));
    fireEvent.input(document.getElementById('custom-food-name') as HTMLInputElement, {
      target: { value: 'Ức gà luộc' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      expect(foods.size).toBe(1);
    });
    const [rowV1] = Array.from(foods.values());
    expect(rowV1.latestVersion).toBe(1);

    // Sửa món đang chia sẻ -> tăng lên v2
    fireEvent.click(await screen.findByText('Ức gà luộc'));
    expect(await screen.findByRole('switch', { name: /Chia sẻ cho cộng đồng/i })).toBeChecked();
    fireEvent.input(document.getElementById('custom-food-name') as HTMLInputElement, {
      target: { value: 'Ức gà luộc v2' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      const [rowV2] = Array.from(foods.values());
      expect(rowV2.latestVersion).toBe(2);
    });

    // Tắt chia sẻ -> chuyển sang archived
    fireEvent.click(await screen.findByText('Ức gà luộc v2'));
    fireEvent.click(await screen.findByRole('switch', { name: /Chia sẻ cho cộng đồng/i }));
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      const [rowArchived] = Array.from(foods.values());
      expect(rowArchived.status).toBe('archived');
    });

    // Bật chia sẻ lại rồi Xóa món -> chuyển sang archived
    fireEvent.click(await screen.findByText('Ức gà luộc v2'));
    fireEvent.click(await screen.findByRole('switch', { name: /Chia sẻ cho cộng đồng/i }));
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));
    await waitFor(() => {
      const [rowReactivated] = Array.from(foods.values());
      expect(rowReactivated.status).toBe('active');
    });

    fireEvent.click(await screen.findByText('Ức gà luộc v2'));
    fireEvent.click(await screen.findByRole('button', { name: /Xóa món ăn này/i }));
    const deleteConfirmBtns = await screen.findAllByText('Xóa món');
    fireEvent.click(deleteConfirmBtns[deleteConfirmBtns.length - 1]);

    await waitFor(() => {
      const [rowDeleted] = Array.from(foods.values());
      expect(rowDeleted.status).toBe('archived');
    });
  });

  it('Xếp hàng khi offline và tự động đồng bộ lên Cộng đồng khi có mạng trở lại', async () => {
    let online = false;
    const { adapter, foods } = createInMemoryCommunityAdapter({ isOnline: () => online });
    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    useAppStore.getState().setCloudSyncRuntimeOptions({ isOnline: () => online });

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-off',
      authUser: {
        id: 'usr-off',
        email: 'off@example.com',
        displayName: 'Hải Đăng',
        provider: 'google',
      },
      toast: null,
    });

    const { container } = render(<App />);
    const addBtn = await openCustomFoodsSubpage(container);
    fireEvent.click(addBtn);

    fireEvent.input(document.getElementById('custom-food-name') as HTMLInputElement, {
      target: { value: 'Món xếp hàng offline' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Chọn nguyên liệu Ức gà phi lê/i }));
    fireEvent.click(screen.getByRole('switch', { name: /Chia sẻ cho cộng đồng/i }));
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      expect(useAppStore.getState().customFoods).toHaveLength(1);
    });
    expect(foods.size).toBe(0);

    // Có mạng trở lại -> tự đồng bộ hàng đợi
    online = true;
    await act(async () => {
      useAppStore.getState().handleNetworkStatusChange(true);
    });

    await waitFor(() => {
      expect(foods.size).toBe(1);
    });
  });
});

describe('Community Sharing Ticket 02 (UI & Sync Integration)', () => {
  beforeEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(createMemoryAsyncAdapter());
    useAppStore.getState().setCloudSyncRuntimeOptions({ isOnline: () => true });
    useAppStore.setState({
      communityFoods: [],
      communityStatus: 'idle',
      communityLoading: false,
      communityFoodCache: {},
      communityFoodRefs: [],
    });
  });

  afterEach(async () => {
    await flushPendingAppState();
    useAppStore.getState().setCommunityCatalogAdapter(undefined);
    useAppStore.getState().setCloudSyncAdapter(undefined);
    useAppStore.getState().setAuthAdapter(undefined);
    useAppStore.getState().setCloudSyncRuntimeOptions(undefined);
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(undefined);
    cleanup();
  });

  it('duyệt mục Cộng đồng sắp xếp Mới nhất, tìm kiếm bỏ dấu tiếng Việt, không có tương tác xã hội hay ký tự nhiễu', async () => {
    const { adapter, profiles, foods, versions } = createInMemoryCommunityAdapter();
    profiles.set('author-1', { displayName: 'Bếp Nhà Minh' });
    profiles.set('usr-viewer', { displayName: 'Bếp Của Tôi' });

    foods.set('c-old', {
      communityId: 'c-old',
      ownerId: 'author-1',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-08T08:00:00.000Z',
    });
    versions.set('c-old::1', {
      name: 'Ức gà luộc gừng',
      baseCalories: 260,
      baseProtein: 42,
      baseCarbs: 2,
      baseFat: 5,
      prepNote: 'Luộc 10 phút',
      ingredients: [
        {
          ingredientId: 'ing_chicken_breast',
          name: 'Ức gà phi lê',
          baseAmount: 200,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 120,
          calories: 260,
          proteinGrams: 42,
          carbsGrams: 2,
          fatGrams: 5,
          scalable: true,
        },
      ],
    });

    foods.set('c-new', {
      communityId: 'c-new',
      ownerId: 'author-1',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-09T11:00:00.000Z',
    });
    versions.set('c-new::1', {
      name: 'Bò sốt tiêu đen',
      baseCalories: 430,
      baseProtein: 36,
      baseCarbs: 15,
      baseFat: 22,
      prepNote: 'Áp chảo 4 phút',
      ingredients: [
        {
          ingredientId: 'ing_beef',
          name: 'Thịt bò thăn',
          baseAmount: 180,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 280,
          calories: 430,
          proteinGrams: 36,
          carbsGrams: 15,
          fatGrams: 22,
          scalable: true,
        },
      ],
    });

    foods.set('c-mine', {
      communityId: 'c-mine',
      ownerId: 'usr-viewer',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-09T09:00:00.000Z',
    });
    versions.set('c-mine::1', {
      name: 'Trứng hấp nấm',
      baseCalories: 190,
      baseProtein: 16,
      baseCarbs: 4,
      baseFat: 12,
      prepNote: 'Hấp 8 phút',
      ingredients: [
        {
          ingredientId: 'ing_egg',
          name: 'Trứng gà',
          baseAmount: 2,
          unit: 'piece',
          unitCategory: 'egg',
          groceryCategory: 'eggs_dairy_tofu',
          pricePerUnitVnd: 4000,
          calories: 190,
          proteinGrams: 16,
          carbsGrams: 4,
          fatGrams: 12,
          scalable: true,
        },
      ],
    });

    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-viewer',
      authUser: { id: 'usr-viewer', email: 'viewer@example.com', provider: 'email' },
      toast: null,
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    fireEvent.click(screen.getByRole('tab', { name: /^Cộng đồng$/i }));
    expect(await screen.findByText('Bò sốt tiêu đen')).toBeInTheDocument();
    expect(screen.getByText('Trứng hấp nấm')).toBeInTheDocument();
    expect(screen.getByText('Ức gà luộc gừng')).toBeInTheDocument();

    // Kiểm tra thứ tự Mới nhất trước: Bò sốt tiêu đen -> Trứng hấp nấm -> Ức gà luộc gừng
    const pageText = (container.querySelector('.page[data-name="custom-foods"]') as HTMLElement)
      .textContent ?? '';
    expect(pageText.indexOf('Bò sốt tiêu đen')).toBeLessThan(pageText.indexOf('Trứng hấp nấm'));
    expect(pageText.indexOf('Trứng hấp nấm')).toBeLessThan(pageText.indexOf('Ức gà luộc gừng'));
    expect(pageText).not.toMatch(/[•·→↗✓]/);
    expect(pageText).not.toMatch(/lượt thích|bình luận|lượt thêm/i);

    // Tìm kiếm bỏ dấu tiếng Việt
    const searchInput = screen.getByLabelText('Tìm món trong Cộng đồng');
    fireEvent.change(searchInput, { target: { value: 'bo sot tieu' } });
    expect(screen.getByText('Bò sốt tiêu đen')).toBeInTheDocument();
    expect(screen.queryByText('Ức gà luộc gừng')).not.toBeInTheDocument();
  });

  it('thêm Món cộng đồng vào Kho món, chống thêm trùng, cho phép trùng tên mặc định, hiện bởi <tên> và dùng được trong Thực đơn tuần', async () => {
    const { adapter, profiles, foods, versions } = createInMemoryCommunityAdapter();
    profiles.set('author-2', { displayName: 'Chef Lan' });

    foods.set('c-dup-default', {
      communityId: 'c-dup-default',
      ownerId: 'author-2',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-09T11:00:00.000Z',
    });
    versions.set('c-dup-default::1', {
      name: 'Viên Ức Gà Khoai Tây', // Trùng tên với món mặc định
      baseCalories: 490,
      baseProtein: 45,
      baseCarbs: 38,
      baseFat: 14,
      prepNote: 'Nướng nồi chiên không dầu',
      ingredients: [
        {
          ingredientId: 'ing_chicken_breast',
          name: 'Ức gà phi lê',
          baseAmount: 220,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 120,
          calories: 490,
          proteinGrams: 45,
          carbsGrams: 38,
          fatGrams: 14,
          scalable: true,
        },
      ],
    });

    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-add-1',
      authUser: { id: 'usr-add-1', email: 'add1@example.com', provider: 'email' },
      toast: null,
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    fireEvent.click(screen.getByRole('tab', { name: /^Cộng đồng$/i }));
    const addBtn = await screen.findByRole('button', {
      name: /Thêm vào Kho món: Viên Ức Gà Khoai Tây/i,
    });
    fireEvent.click(addBtn);

    const addedBtn = await screen.findByRole('button', {
      name: /Đã có trong kho: Viên Ức Gà Khoai Tây/i,
    });
    expect(addedBtn).toBeDisabled();

    // Quay lại Kho cá nhân -> thấy món cộng đồng kèm "bởi Chef Lan" và vẫn giữ món mặc định
    fireEvent.click(screen.getByRole('tab', { name: /^Kho cá nhân$/i }));
    expect(await screen.findByText('bởi Chef Lan')).toBeInTheDocument();
    expect(screen.getAllByText('Viên Ức Gà Khoai Tây').length).toBeGreaterThanOrEqual(2);

    // Đưa vào Thực đơn tuần & bộ sinh thực đơn tự động
    act(() => {
      useAppStore.getState().addMealSlotFood(0, 'lunch', 'comm_c-dup-default');
    });
    expect(
      useAppStore.getState().days[0].meals.some((m) => m.foodId === 'comm_c-dup-default'),
    ).toBe(true);

    // Loại hết món mặc định để kiểm tra bộ sinh thực đơn tự động dùng được món cộng đồng
    const defaultIds = fresh.days.flatMap((d) => d.meals.map((m) => m.foodId));
    act(() => {
      useAppStore.setState({ excludedFoodIds: Array.from(new Set(defaultIds)) });
      useAppStore.getState().regenerateMealPlan();
    });
    expect(
      useAppStore.getState().days[0].meals.some((m) => m.foodId === 'comm_c-dup-default'),
    ).toBe(true);
  });

  it('cloud snapshot chỉ chứa tham chiếu, không chứa payload đầy đủ; thiết bị mới tự tải đúng phiên bản đã ghim', async () => {
    const { adapter, profiles, foods, versions } = createInMemoryCommunityAdapter();
    profiles.set('author-3', { displayName: 'Bếp Nam' });
    foods.set('c-pin', {
      communityId: 'c-pin',
      ownerId: 'author-3',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-09T10:00:00.000Z',
    });
    versions.set('c-pin::1', {
      name: 'Cá hồi áp chảo v1',
      baseCalories: 350,
      baseProtein: 32,
      baseCarbs: 5,
      baseFat: 22,
      prepNote: 'UNIQUE_SECRET_PREP_NOTE_V1',
      ingredients: [
        {
          ingredientId: 'ing_custom_salmon_secret',
          name: 'Cá hồi Na Uy bí mật',
          baseAmount: 160,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 450,
          calories: 350,
          proteinGrams: 32,
          carbsGrams: 5,
          fatGrams: 22,
          scalable: true,
        },
      ],
    });

    const pushedSnapshots: unknown[] = [];
    let cloudRow: { state: ReturnType<typeof createDefaultAppState>; updatedAt: string } | null = null;
    const mockCloudAdapter = {
      isConfigured: () => true,
      pullSnapshot: vi.fn(async () => ({
        ok: true as const,
        snapshot: cloudRow,
      })),
      pushSnapshot: vi.fn(async (_userId: string, state: ReturnType<typeof createDefaultAppState>) => {
        pushedSnapshots.push(state);
        cloudRow = { state, updatedAt: '2026-12-09T12:00:00.000Z' };
        return { ok: true as const, updatedAt: '2026-12-09T12:00:00.000Z' };
      }),
    };

    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    useAppStore.getState().setCloudSyncAdapter(mockCloudAdapter);
    useAppStore.getState().setCloudSyncRuntimeOptions({ debounceMs: 10, isOnline: () => true });

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-pin-1',
      authUser: { id: 'usr-pin-1', email: 'pin1@example.com', provider: 'email' },
      toast: null,
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    fireEvent.click(screen.getByRole('tab', { name: /^Cộng đồng$/i }));
    fireEvent.click(
      await screen.findByRole('button', { name: /Thêm vào Kho món: Cá hồi áp chảo v1/i }),
    );

    await act(async () => {
      await useAppStore.getState().syncNow({ silent: true });
    });

    expect(pushedSnapshots.length).toBeGreaterThanOrEqual(1);
    const lastSnapshot = pushedSnapshots[pushedSnapshots.length - 1] as Record<string, unknown>;
    const serialized = JSON.stringify(lastSnapshot);
    expect(serialized).not.toContain('UNIQUE_SECRET_PREP_NOTE_V1');
    expect(serialized).not.toContain('Cá hồi Na Uy bí mật');
    expect((lastSnapshot.communityFoodRefs as Array<{ communityId: string; pinnedVersion: number }>)).toEqual([
      expect.objectContaining({
        communityId: 'c-pin',
        pinnedVersion: 1,
        contributorName: 'Bếp Nam',
      }),
    ]);

    // Tác giả cập nhật lên v2 và sau đó gỡ khỏi Cộng đồng -> thiết bị mới vẫn tải đúng v1
    versions.set('c-pin::2', {
      ...versions.get('c-pin::1')!,
      name: 'Cá hồi áp chảo v2',
      baseCalories: 500,
    });
    foods.set('c-pin', {
      communityId: 'c-pin',
      ownerId: 'author-3',
      status: 'archived',
      latestVersion: 2,
      updatedAt: '2026-12-09T12:30:00.000Z',
    });

    cleanup();
    // Giả lập thiết bị mới: storage rỗng, đăng nhập lại cùng user
    setActiveAsyncStorageAdapter(createMemoryAsyncAdapter());
    useAppStore.setState({
      ...createDefaultAppState(new Date('2026-12-09T00:00:00.000Z')),
      hydrated: false,
      authScope: AUTH_CONSTANTS.GUEST_SCOPE,
      authUser: null,
      communityFoodCache: {},
    });
    useAppStore.getState().setAuthAdapter({
      isConfigured: () => true,
      getSession: async () => ({ id: 'usr-pin-1', email: 'pin1@example.com', provider: 'email' }),
      onAuthStateChange: () => () => {},
      signInWithGoogle: async () => ({ ok: true, user: null }),
      signInWithEmail: async () => ({ ok: true, user: null }),
      signUpWithEmail: async () => ({ ok: true, user: null }),
      signOut: async () => ({ ok: true, user: null }),
    });

    await act(async () => {
      await useAppStore.getState().initAuthAndHydrate();
    });

    await waitFor(() => {
      expect(useAppStore.getState().communityFoodCache['c-pin']?.pinnedVersion).toBe(1);
    });
    expect(useAppStore.getState().communityFoodCache['c-pin']?.payload.name).toBe('Cá hồi áp chảo v1');
  });

  it('dùng được món đã thêm khi offline; mục Cộng đồng hiện trạng thái trống thân thiện khi không có mạng', async () => {
    let online = true;
    const { adapter, profiles, foods, versions } = createInMemoryCommunityAdapter({
      isOnline: () => online,
    });
    profiles.set('author-4', { displayName: 'Bếp An' });
    foods.set('c-off', {
      communityId: 'c-off',
      ownerId: 'author-4',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-09T10:00:00.000Z',
    });
    versions.set('c-off::1', {
      name: 'Phở cuốn ức gà',
      baseCalories: 310,
      baseProtein: 28,
      baseCarbs: 32,
      baseFat: 7,
      prepNote: 'Cuốn bánh phở tươi',
      ingredients: [
        {
          ingredientId: 'ing_chicken_breast',
          name: 'Ức gà phi lê',
          baseAmount: 150,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 120,
          calories: 310,
          proteinGrams: 28,
          carbsGrams: 32,
          fatGrams: 7,
          scalable: true,
        },
      ],
    });

    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    useAppStore.getState().setCloudSyncRuntimeOptions({ isOnline: () => online });

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-off-browse',
      authUser: { id: 'usr-off-browse', email: 'offbrowse@example.com', provider: 'email' },
      toast: null,
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    fireEvent.click(screen.getByRole('tab', { name: /^Cộng đồng$/i }));
    fireEvent.click(
      await screen.findByRole('button', { name: /Thêm vào Kho món: Phở cuốn ức gà/i }),
    );
    await flushPendingAppState();

    // Chuyển sang offline
    online = false;
    act(() => {
      useAppStore.getState().handleNetworkStatusChange(false);
    });

    expect(await screen.findByText('Không có kết nối mạng')).toBeInTheDocument();
    const offlinePageText =
      (container.querySelector('.page[data-name="custom-foods"]') as HTMLElement).textContent ?? '';
    expect(offlinePageText).not.toMatch(/Supabase|bucket|JSON|phiên bản|IndexedDB|cache/i);

    // Món đã thêm vẫn dùng bình thường ở Kho cá nhân khi offline
    fireEvent.click(screen.getByRole('tab', { name: /^Kho cá nhân$/i }));
    expect(await screen.findByText('Phở cuốn ức gà')).toBeInTheDocument();
    expect(screen.getByText('bởi Bếp An')).toBeInTheDocument();
  });

  it('hiển thị trạng thái lỗi thân thiện kèm nút Thử tải lại khi listCommunityFoods trả về error', async () => {
    const { adapter } = createInMemoryCommunityAdapter();
    vi.spyOn(adapter, 'listCommunityFoods').mockResolvedValue({
      ok: false,
      reason: 'error',
      error: 'PGRST205 relation public.community_foods does not exist',
    });

    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-err',
      authUser: { id: 'usr-err', email: 'err@example.com', provider: 'email' },
      toast: null,
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    fireEvent.click(screen.getByRole('tab', { name: /^Cộng đồng$/i }));
    expect(await screen.findByText('Không thể tải danh sách Cộng đồng')).toBeInTheDocument();
    expect(
      screen.queryByText('Chưa có món ăn nào được chia sẻ trong Cộng đồng.'),
    ).not.toBeInTheDocument();

    const pageText =
      (container.querySelector('.page[data-name="custom-foods"]') as HTMLElement).textContent ?? '';
    expect(pageText).not.toMatch(/Supabase|PGRST|JSON|phiên bản|IndexedDB/i);

    const retryBtn = screen.getByRole('button', { name: /Thử tải lại/i });
    fireEvent.click(retryBtn);
    await waitFor(() => {
      expect(adapter.listCommunityFoods).toHaveBeenCalledTimes(2);
    });
  });

  it('tự động tải lại mục Cộng đồng khi vừa đăng nhập từ Chế độ Khách đang mở sẵn tab Cộng đồng', async () => {
    const { adapter, profiles, foods, versions } = createInMemoryCommunityAdapter();
    profiles.set('acc-a', { displayName: 'Bếp Acc A' });
    foods.set('c-from-a', {
      communityId: 'c-from-a',
      ownerId: 'acc-a',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-09T10:00:00.000Z',
    });
    versions.set('c-from-a::1', {
      name: 'Món của Acc A',
      baseCalories: 320,
      baseProtein: 30,
      baseCarbs: 20,
      baseFat: 10,
      prepNote: 'Nấu nhanh',
      ingredients: [
        {
          ingredientId: 'ing_chicken_breast',
          name: 'Ức gà phi lê',
          baseAmount: 150,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 120,
          calories: 320,
          proteinGrams: 30,
          carbsGrams: 20,
          fatGrams: 10,
          scalable: true,
        },
      ],
    });

    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    // Pre-seed acc-b with onboardingCompleted=true so switching to acc-b stays on main tabs
    const { saveAppStateAsync } = await import('../../storage/app-storage');
    await saveAppStateAsync({ ...fresh, onboardingCompleted: true }, undefined, 'user:acc-b');

    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: AUTH_CONSTANTS.GUEST_SCOPE,
      authUser: null,
      toast: null,
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    fireEvent.click(screen.getByRole('tab', { name: /^Cộng đồng$/i }));
    expect(await screen.findByText('Đăng nhập để duyệt Cộng đồng')).toBeInTheDocument();

    // Đăng nhập sang Acc B trong khi đang ở sẵn tab Cộng đồng
    await act(async () => {
      await useAppStore.getState().switchAuthSession({
        id: 'acc-b',
        email: 'accb@example.com',
        provider: 'email',
      });
    });

    expect(await screen.findByText('Món của Acc A')).toBeInTheDocument();
  });

  it('hiển thị toast lỗi khi đồng bộ Cộng đồng thất bại và xả hàng đợi Cộng đồng trước khi signOut', async () => {
    const { adapter } = createInMemoryCommunityAdapter();
    vi.spyOn(adapter, 'publishCommunityFood').mockResolvedValue({
      ok: false,
      reason: 'error',
      error: 'PGRST205 relation public.community_foods does not exist',
    });

    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    useAppStore.getState().setAuthAdapter({
      isConfigured: () => true,
      getSession: async () => null,
      onAuthStateChange: () => () => {},
      signInWithGoogle: async () => ({ ok: true, user: null }),
      signInWithEmail: async () => ({ ok: true, user: null }),
      signUpWithEmail: async () => ({ ok: true, user: null }),
      signOut: vi.fn(async () => ({ ok: true as const, user: null })),
    });

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-a',
      authUser: { id: 'usr-a', email: 'a@example.com', displayName: 'Acc A', provider: 'google' },
      toast: null,
    });

    act(() => {
      useAppStore.getState().addCustomFood({
        name: 'Món test lỗi sync',
        ingredients: [{ ingredientId: 'ing_chicken_breast', baseAmount: 150 }],
        shareToCommunity: true,
      });
    });

    await waitFor(() => {
      expect(useAppStore.getState().toast?.tone).toBe('error');
    });
    expect(useAppStore.getState().toast?.text).toContain('Chưa thể đồng bộ món lên Cộng đồng');

    // signOut cũng gọi lại drain trước khi đăng xuất
    const callsBeforeSignOut = (adapter.publishCommunityFood as ReturnType<typeof vi.fn>).mock.calls.length;
    await act(async () => {
      await useAppStore.getState().signOut();
    });
    expect((adapter.publishCommunityFood as ReturnType<typeof vi.fn>).mock.calls.length).toBeGreaterThan(
      callsBeforeSignOut,
    );
  });
});

describe('Community Sharing Ticket 03 (Lifecycle: Update, Fork, Removed)', () => {
  beforeEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(createMemoryAsyncAdapter());
    useAppStore.getState().setCloudSyncRuntimeOptions({ isOnline: () => true });
    useAppStore.setState({
      communityFoods: [],
      communityStatus: 'idle',
      communityLoading: false,
      communityFoodCache: {},
      communityFoodRefs: [],
      communityFoodStatuses: {},
    });
  });

  afterEach(async () => {
    await flushPendingAppState();
    useAppStore.getState().setCommunityCatalogAdapter(undefined);
    useAppStore.getState().setCloudSyncAdapter(undefined);
    useAppStore.getState().setAuthAdapter(undefined);
    useAppStore.getState().setCloudSyncRuntimeOptions(undefined);
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(undefined);
    cleanup();
  });

  it('hiển thị đèn Có bản cập nhật, mở màn đối chiếu calo/macro, cho phép Giữ bản hiện tại hoặc Cập nhật và chỉ tính lại bữa chưa ăn', async () => {
    const { adapter, profiles, foods, versions } = createInMemoryCommunityAdapter();
    profiles.set('author-u', { displayName: 'Bếp Nhà Minh' });
    foods.set('c-upd', {
      communityId: 'c-upd',
      ownerId: 'author-u',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-09T09:00:00.000Z',
    });
    versions.set('c-upd::1', {
      name: 'Ức gà áp chảo',
      baseCalories: 260,
      baseProtein: 40,
      baseCarbs: 2,
      baseFat: 8,
      prepNote: 'Bản đầu',
      ingredients: [
        {
          ingredientId: 'ing_chicken_breast',
          name: 'Ức gà phi lê',
          baseAmount: 150,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 120,
          calories: 260,
          proteinGrams: 40,
          carbsGrams: 2,
          fatGrams: 8,
          scalable: true,
        },
      ],
    });

    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-upd-1',
      authUser: { id: 'usr-upd-1', email: 'upd@example.com', provider: 'email' },
      toast: null,
    });

    // Thêm món v1 vào Kho món và đưa vào Thứ 2 (đã ăn) + Thứ 3 (chưa ăn)
    act(() => {
      useAppStore.getState().addCommunityFoodToPool({
        communityId: 'c-upd',
        ownerId: 'author-u',
        status: 'active',
        latestVersion: 1,
        contributorName: 'Bếp Nhà Minh',
        updatedAt: '2026-12-09T09:00:00.000Z',
        payload: versions.get('c-upd::1')!,
      });
      useAppStore.getState().addMealSlotFood(0, 'lunch', 'comm_c-upd');
      useAppStore.getState().addMealSlotFood(1, 'lunch', 'comm_c-upd');
    });

    // Đánh dấu bữa Thứ 2 đã ăn
    const day0LunchIdx = useAppStore.getState().days[0].meals.findIndex(
      (m) => m.foodId === 'comm_c-upd',
    );
    expect(day0LunchIdx).toBeGreaterThanOrEqual(0);
    act(() => {
      useAppStore.getState().toggleMealEaten(0, day0LunchIdx);
    });
    const eatenMealSnapshot = useAppStore
      .getState()
      .days[0].meals.find((m) => m.foodId === 'comm_c-upd')!;

    // Tác giả đăng v2 với tên và dinh dưỡng mới
    foods.set('c-upd', {
      communityId: 'c-upd',
      ownerId: 'author-u',
      status: 'active',
      latestVersion: 2,
      updatedAt: '2026-12-09T12:00:00.000Z',
    });
    versions.set('c-upd::2', {
      name: 'Ức gà áp chảo mật ong',
      baseCalories: 360,
      baseProtein: 44,
      baseCarbs: 18,
      baseFat: 10,
      prepNote: 'Thêm mật ong',
      ingredients: [
        {
          ingredientId: 'ing_chicken_breast',
          name: 'Ức gà phi lê',
          baseAmount: 200,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 120,
          calories: 360,
          proteinGrams: 44,
          carbsGrams: 18,
          fatGrams: 10,
          scalable: true,
        },
      ],
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    // Hiện chấm + chữ "Có bản cập nhật"
    const updatePill = await screen.findByRole('button', {
      name: /Có bản cập nhật: Ức gà áp chảo/i,
    });
    expect(updatePill).toBeInTheDocument();

    // Bấm mở màn đối chiếu
    fireEvent.click(updatePill);
    expect(await screen.findByLabelText('Đối chiếu dinh dưỡng')).toBeInTheDocument();

    const sheetEl = document.querySelector('.fm-community-update-sheet') as HTMLElement;
    const sheetText = sheetEl?.textContent ?? '';
    expect(sheetText).toContain('260 kcal');
    expect(sheetText).toContain('360 kcal');
    expect(sheetText).not.toMatch(/[•·→↗✓]/);
    expect(sheetText).not.toMatch(/Supabase|bucket|JSON|phiên bản|IndexedDB/i);

    // Chọn "Giữ bản hiện tại" -> giữ nguyên pinnedVersion = 1
    fireEvent.click(screen.getByRole('button', { name: /^Giữ bản hiện tại$/i }));
    expect(useAppStore.getState().communityFoodRefs[0].pinnedVersion).toBe(1);

    // Mở lại và chọn "Cập nhật" -> nâng pinnedVersion = 2, tính lại bữa chưa ăn, giữ nguyên bữa đã ăn
    fireEvent.click(screen.getByRole('button', { name: /Có bản cập nhật: Ức gà áp chảo/i }));
    await screen.findByLabelText('Đối chiếu dinh dưỡng');
    fireEvent.click(screen.getByRole('button', { name: /^Cập nhật$/i }));

    await waitFor(() => {
      expect(useAppStore.getState().communityFoodRefs[0].pinnedVersion).toBe(2);
    });
    expect(
      screen.queryByRole('button', { name: /Có bản cập nhật/i }),
    ).not.toBeInTheDocument();

    const day0After = useAppStore.getState().days[0].meals.find((m) => m.foodId === 'comm_c-upd');
    const day1After = useAppStore.getState().days[1].meals.find((m) => m.foodId === 'comm_c-upd');
    expect(day0After?.name).toBe(eatenMealSnapshot.name);
    expect(day0After?.calories).toBe(eatenMealSnapshot.calories);
    expect(day1After?.name).toBe('Ức gà áp chảo mật ong');
  });

  it('tự chỉnh sửa Món cộng đồng tạo Bản tách nhánh độc lập, giữ dòng dựa trên món của <tên> và ngừng kiểm tra cập nhật', async () => {
    const { adapter, profiles, foods, versions } = createInMemoryCommunityAdapter();
    profiles.set('author-f', { displayName: 'Chef Lan' });
    foods.set('c-fork', {
      communityId: 'c-fork',
      ownerId: 'author-f',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-09T09:00:00.000Z',
    });
    versions.set('c-fork::1', {
      name: 'Cá hồi sốt bơ tỏi',
      baseCalories: 380,
      baseProtein: 32,
      baseCarbs: 6,
      baseFat: 24,
      prepNote: 'Áp chảo',
      ingredients: [
        {
          // Nguyên liệu riêng tư của tác giả chưa có trong ingredientCatalog người nhận
          ingredientId: 'ing_custom_author_salmon',
          name: 'Cá hồi phi lê Na Uy',
          baseAmount: 180,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 450,
          calories: 380,
          proteinGrams: 32,
          carbsGrams: 6,
          fatGrams: 24,
          scalable: true,
        },
      ],
    });

    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-fork-1',
      authUser: { id: 'usr-fork-1', email: 'fork@example.com', provider: 'email' },
      toast: null,
    });

    act(() => {
      useAppStore.getState().addCommunityFoodToPool({
        communityId: 'c-fork',
        ownerId: 'author-f',
        status: 'active',
        latestVersion: 1,
        contributorName: 'Chef Lan',
        updatedAt: '2026-12-09T09:00:00.000Z',
        payload: versions.get('c-fork::1')!,
      });
      useAppStore.getState().addMealSlotFood(1, 'dinner', 'comm_c-fork');
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    // Mở chi tiết món cộng đồng -> bấm "Chỉnh sửa thành bản riêng"
    fireEvent.click(await screen.findByText('Cá hồi sốt bơ tỏi'));
    fireEvent.click(await screen.findByRole('button', { name: /Chỉnh sửa thành bản riêng/i }));

    const nameInput = document.getElementById('custom-food-name') as HTMLInputElement;
    expect(nameInput).not.toBeNull();
    fireEvent.input(nameInput, { target: { value: 'Cá hồi nhà làm' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu thành bản riêng/i }));

    expect(await screen.findByText('Cá hồi nhà làm')).toBeInTheDocument();
    expect(screen.getByText('dựa trên món của Chef Lan')).toBeInTheDocument();
    expect(useAppStore.getState().customFoods[0].forkedFrom?.contributorName).toBe('Chef Lan');
    expect(useAppStore.getState().communityFoodRefs[0].forked).toBe(true);

    // Bữa chưa ăn trong tuần chuyển sang bản tách nhánh mới
    const forkedId = useAppStore.getState().customFoods[0].id;
    expect(useAppStore.getState().days[1].meals.some((m) => m.foodId === forkedId)).toBe(true);

    // Tác giả đăng v2 -> checkCommunityFoodUpdates không kiểm tra món đã tách nhánh và không hiện đèn cập nhật
    foods.set('c-fork', {
      communityId: 'c-fork',
      ownerId: 'author-f',
      status: 'active',
      latestVersion: 2,
      updatedAt: '2026-12-09T13:00:00.000Z',
    });
    (adapter.getCommunityFoodStatuses as ReturnType<typeof vi.fn>).mockClear();
    await act(async () => {
      await useAppStore.getState().checkCommunityFoodUpdates();
    });
    expect(adapter.getCommunityFoodStatuses).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Có bản cập nhật/i })).not.toBeInTheDocument();
  });

  it('hiện nhãn Tác giả đã gỡ khi bản gốc bị tắt chia sẻ hoặc xóa, và không báo cập nhật nữa', async () => {
    const { adapter, profiles, foods, versions } = createInMemoryCommunityAdapter();
    profiles.set('author-r', { displayName: 'Bếp An' });
    foods.set('c-rem', {
      communityId: 'c-rem',
      ownerId: 'author-r',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-09T09:00:00.000Z',
    });
    versions.set('c-rem::1', {
      name: 'Salad gà nướng',
      baseCalories: 280,
      baseProtein: 30,
      baseCarbs: 12,
      baseFat: 11,
      prepNote: 'Trộn sốt mè',
      ingredients: [
        {
          ingredientId: 'ing_chicken_breast',
          name: 'Ức gà phi lê',
          baseAmount: 150,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 120,
          calories: 280,
          proteinGrams: 30,
          carbsGrams: 12,
          fatGrams: 11,
          scalable: true,
        },
      ],
    });

    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-rem-1',
      authUser: { id: 'usr-rem-1', email: 'rem@example.com', provider: 'email' },
      toast: null,
    });

    act(() => {
      useAppStore.getState().addCommunityFoodToPool({
        communityId: 'c-rem',
        ownerId: 'author-r',
        status: 'active',
        latestVersion: 1,
        contributorName: 'Bếp An',
        updatedAt: '2026-12-09T09:00:00.000Z',
        payload: versions.get('c-rem::1')!,
      });
    });

    // Tác giả tắt chia sẻ (archived) dù latestVersion = 2
    foods.set('c-rem', {
      communityId: 'c-rem',
      ownerId: 'author-r',
      status: 'archived',
      latestVersion: 2,
      updatedAt: '2026-12-09T12:00:00.000Z',
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    expect(await screen.findByText('Tác giả đã gỡ')).toBeInTheDocument();
    expect(screen.getByText('Salad gà nướng')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Có bản cập nhật/i })).not.toBeInTheDocument();
    expect(useAppStore.getState().communityFoodRefs[0].removed).toBe(true);
  });

  it('Ticket 04: sao chép ảnh tùy chỉnh sang vùng công khai khi đăng/cập nhật Món cộng đồng và hiển thị cho người khác', async () => {
    const {
      createLocalMealMediaStore,
      setActiveLocalMealMediaStore,
    } = await import('../../storage/meal-media-storage');
    const mediaMap = new Map<string, Blob>();
    setActiveLocalMealMediaStore(
      createLocalMealMediaStore({
        idb: {
          get: async (k) => mediaMap.get(k),
          set: async (k, v) => {
            mediaMap.set(k, v);
          },
          del: async (k) => {
            mediaMap.delete(k);
          },
          clear: async () => {
            mediaMap.clear();
          },
        },
        hasIndexedDb: true,
        urlHost: {
          createObjectURL: (b) => `blob:test/${b.size}`,
          revokeObjectURL: () => {},
        },
      }),
    );

    const { adapter, versions, publicImages } = createInMemoryCommunityAdapter();
    useAppStore.getState().setCommunityCatalogAdapter(adapter);

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:author-img-1',
      authUser: {
        id: 'author-img-1',
        email: 'author@example.com',
        displayName: 'Bếp Minh',
        avatarUrl: 'https://cdn.example.test/avatars/minh.jpg',
        provider: 'google',
      },
      publicProfile: {
        displayName: 'Bếp Minh',
        avatarUrl: 'https://cdn.example.test/avatars/minh.jpg',
      },
      toast: null,
    });

    const addRes = useAppStore.getState().addCustomFood(
      {
        name: 'Cơm gà áp chảo',
        prepNote: 'Áp chảo 6 phút',
        ingredients: [{ ingredientId: 'ing_chicken_breast', baseAmount: 180 }],
        shareToCommunity: true,
      },
      { deferCommunitySync: true },
    );
    expect(addRes.ok).toBe(true);
    if (!addRes.ok) return;

    const dishBlob = new Blob(['dish-webp-1'], { type: 'image/webp' });
    await useAppStore
      .getState()
      .setFoodCustomImage(addRes.item.id, dishBlob, { silent: true, communitySync: 'flush' });

    await waitFor(() => {
      expect(adapter.publishCommunityFood).toHaveBeenCalledTimes(1);
    });
    expect(adapter.uploadCommunityFoodImage).toHaveBeenCalledTimes(1);

    const publishedMeta = useAppStore.getState().publishedCommunityFoods[addRes.item.id];
    expect(publishedMeta).toBeDefined();
    const v1Payload = versions.get(`${publishedMeta.communityId}::1`);
    expect(v1Payload?.imageUrl).toBe(
      `https://cdn.example.test/storage/v1/object/public/community-images/author-img-1/${publishedMeta.communityId}-v1.webp`,
    );
    expect(publicImages.has(`author-img-1/${publishedMeta.communityId}-v1.webp`)).toBe(true);

    // Cập nhật ảnh mới -> tăng version lên v2 với URL công khai mới
    const dishBlob2 = new Blob(['dish-webp-2-updated'], { type: 'image/webp' });
    await useAppStore
      .getState()
      .setFoodCustomImage(addRes.item.id, dishBlob2, { silent: true });

    await waitFor(() => {
      expect(adapter.publishCommunityFood).toHaveBeenCalledTimes(2);
    });
    const v2Payload = versions.get(`${publishedMeta.communityId}::2`);
    expect(v2Payload?.imageUrl).toBe(
      `https://cdn.example.test/storage/v1/object/public/community-images/author-img-1/${publishedMeta.communityId}-v2.webp`,
    );

    // Đăng thêm món không có ảnh để kiểm tra hiển thị an toàn
    useAppStore.getState().addCustomFood({
      name: 'Trứng luộc đơn giản',
      prepNote: '',
      ingredients: [{ ingredientId: 'ing_egg', baseAmount: 2 }],
      shareToCommunity: true,
    });
    await waitFor(() => {
      expect(adapter.publishCommunityFood).toHaveBeenCalledTimes(3);
    });

    // Chuyển sang người dùng khác (không có quyền vào media riêng tư của tác giả)
    mediaMap.clear();
    const viewerFresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...viewerFresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:viewer-img-2',
      authUser: {
        id: 'viewer-img-2',
        email: 'viewer@example.com',
        provider: 'email',
      },
      toast: null,
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    fireEvent.click(await screen.findByRole('tab', { name: 'Cộng đồng' }));
    const dishImg = (await screen.findByAltText('Cơm gà áp chảo')) as HTMLImageElement;
    expect(dishImg.src).toContain(
      `https://cdn.example.test/storage/v1/object/public/community-images/author-img-1/${publishedMeta.communityId}-v2.webp`,
    );
    expect(screen.getByText('Trứng luộc đơn giản')).toBeInTheDocument();

    // Thêm món có ảnh về Kho món cá nhân
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào Kho món: Cơm gà áp chảo' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Kho cá nhân' }));

    const personalDishImg = (await screen.findByAltText('Cơm gà áp chảo')) as HTMLImageElement;
    expect(personalDishImg.src).toContain('community-images');

    // Mở chi tiết món cộng đồng -> thấy ảnh món ăn; khi ảnh lỗi sẽ fallback sạch sẽ
    fireEvent.click(personalDishImg);
    expect(await screen.findByText('Chi tiết món cộng đồng')).toBeInTheDocument();
    fireEvent.error(personalDishImg);

    setActiveLocalMealMediaStore(undefined);
  });

  it('Ticket 04: resetFoodImage trên món đang chia sẻ đăng phiên bản mới không có ảnh và hỗ trợ chia sẻ ảnh khi offline rồi đồng bộ lại', async () => {
    const {
      createLocalMealMediaStore,
      setActiveLocalMealMediaStore,
    } = await import('../../storage/meal-media-storage');
    const mediaMap = new Map<string, Blob>();
    setActiveLocalMealMediaStore(
      createLocalMealMediaStore({
        idb: {
          get: async (k) => mediaMap.get(k),
          set: async (k, v) => {
            mediaMap.set(k, v);
          },
          del: async (k) => {
            mediaMap.delete(k);
          },
          clear: async () => {
            mediaMap.clear();
          },
        },
        hasIndexedDb: true,
        urlHost: {
          createObjectURL: (b) => `blob:test/${b.size}`,
          revokeObjectURL: () => {},
        },
      }),
    );

    let online = false;
    const { adapter, versions } = createInMemoryCommunityAdapter({ isOnline: () => online });
    useAppStore.getState().setCommunityCatalogAdapter(adapter);
    const onLineSpy = vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);

    try {
      const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
      useAppStore.setState({
        ...fresh,
        hydrated: true,
        onboardingCompleted: true,
        authScope: 'user:author-offline-1',
        authUser: {
          id: 'author-offline-1',
          email: 'offline@example.com',
          displayName: 'Bếp Offline',
          provider: 'google',
        },
        publicProfile: { displayName: 'Bếp Offline' },
        toast: null,
      });

      const addRes = useAppStore.getState().addCustomFood(
        {
          name: 'Bún bò offline',
          prepNote: '',
          ingredients: [{ ingredientId: 'ing_chicken_breast', baseAmount: 150 }],
          shareToCommunity: true,
        },
        { deferCommunitySync: true },
      );
      expect(addRes.ok).toBe(true);
      if (!addRes.ok) return;

      const blob = new Blob(['offline-webp'], { type: 'image/webp' });
      await useAppStore
        .getState()
        .setFoodCustomImage(addRes.item.id, blob, { silent: true, communitySync: 'flush' });

      expect(adapter.uploadCommunityFoodImage).not.toHaveBeenCalled();

      render(<App />);

      // Có mạng trở lại -> xả hàng đợi, sao chép ảnh sang community-images và publish v1
      online = true;
      window.dispatchEvent(new Event('online'));

      await waitFor(() => {
        expect(adapter.publishCommunityFood).toHaveBeenCalledTimes(1);
      });
      const meta = useAppStore.getState().publishedCommunityFoods[addRes.item.id];
      expect(versions.get(`${meta.communityId}::1`)?.imageUrl).toContain('community-images');

      // Xóa ảnh -> publish v2 không còn imageUrl
      await useAppStore.getState().resetFoodImage(addRes.item.id, { silent: true });
      await waitFor(() => {
        expect(adapter.publishCommunityFood).toHaveBeenCalledTimes(2);
      });
      expect(versions.get(`${meta.communityId}::2`)?.imageUrl).toBeUndefined();
    } finally {
      onLineSpy.mockRestore();
      setActiveLocalMealMediaStore(undefined);
    }
  });
});

describe('Community Reporting & Auto-Hide Ticket 06 (UI Integration)', () => {
  beforeEach(async () => {
    await flushPendingAppState();
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    setActiveAsyncStorageAdapter(createMemoryAsyncAdapter());
    useAppStore.getState().setCloudSyncRuntimeOptions({ isOnline: () => true });
    useAppStore.setState({
      communityFoods: [],
      communityStatus: 'idle',
      communityLoading: false,
      communityFoodRefs: [],
      communityFoodCache: {},
      communityFoodStatuses: {},
      publishedCommunityFoods: {},
      reportedCommunityFoodIds: [],
      publicProfile: null,
      toast: null,
    });
  });

  afterEach(async () => {
    await flushPendingAppState();
    useAppStore.getState().setCommunityCatalogAdapter(undefined);
    useAppStore.getState().setCloudSyncRuntimeOptions(undefined);
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    cleanup();
  });

  it('hiển thị nút Báo cáo trên món của người khác (không hiện trên món của bạn), gửi báo cáo thành công và chặn báo cáo trùng', async () => {
    const { adapter, profiles } = createInMemoryCommunityAdapter();
    profiles.set('author-other', { displayName: 'Bếp Cô Ba' });
    profiles.set('user-viewer', { displayName: 'Tuấn Lê' });

    await adapter.publishCommunityFood({
      communityId: 'comm-other-1',
      ownerId: 'author-other',
      payload: {
        name: 'Bún cá cay',
        baseCalories: 420,
        baseProtein: 28,
        baseCarbs: 52,
        baseFat: 9,
        prepNote: 'Nấu nước dùng cá',
        ingredients: [
          {
            ingredientId: 'ing_chicken_breast',
            name: 'Ức gà phi lê',
            baseAmount: 150,
            unit: 'g',
            unitCategory: 'protein_meat',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 120,
            calories: 200,
            proteinGrams: 30,
            carbsGrams: 0,
            fatGrams: 3,
          },
        ],
      },
    });
    await adapter.publishCommunityFood({
      communityId: 'comm-mine-1',
      ownerId: 'user-viewer',
      payload: {
        name: 'Cơm gà của tôi',
        baseCalories: 500,
        baseProtein: 38,
        baseCarbs: 58,
        baseFat: 10,
        prepNote: 'Luộc gà',
        ingredients: [
          {
            ingredientId: 'ing_chicken_breast',
            name: 'Ức gà phi lê',
            baseAmount: 180,
            unit: 'g',
            unitCategory: 'protein_meat',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 120,
            calories: 250,
            proteinGrams: 35,
            carbsGrams: 0,
            fatGrams: 4,
          },
        ],
      },
    });

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:user-viewer',
      authUser: {
        id: 'user-viewer',
        email: 'viewer@example.com',
        displayName: 'Tuấn Lê',
        provider: 'email',
      },
      publicProfile: { displayName: 'Tuấn Lê' },
    });
    useAppStore.getState().setCommunityCatalogAdapter(adapter);

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    fireEvent.click(await screen.findByRole('tab', { name: /Cộng đồng/i }));
    expect(await screen.findByText('Bún cá cay')).toBeInTheDocument();
    expect(await screen.findByText('Cơm gà của tôi')).toBeInTheDocument();

    // Món của mình không có nút Báo cáo
    expect(screen.queryByRole('button', { name: 'Báo cáo: Cơm gà của tôi' })).toBeNull();

    // Món của người khác có nút Báo cáo
    const reportBtn = await screen.findByRole('button', { name: 'Báo cáo: Bún cá cay' });
    fireEvent.click(reportBtn);

    expect(await screen.findByText('Báo cáo món cộng đồng')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Gửi báo cáo$/i }));

    await waitFor(() => {
      expect(adapter.reportCommunityItem).toHaveBeenCalledWith({
        targetType: 'food',
        targetId: 'comm-other-1',
        reporterId: 'user-viewer',
        reason: 'Thông tin dinh dưỡng sai lệch',
      });
    });

    // Nút đổi sang "Đã báo cáo" và bị vô hiệu hóa
    const reportedBtn = await screen.findByRole('button', { name: 'Đã báo cáo: Bún cá cay' });
    expect(reportedBtn).toBeDisabled();
  });

  it('tự ẩn món khỏi Cộng đồng khi đạt 3 báo cáo từ 3 tài khoản khác nhau, nhưng người đã thêm vẫn dùng bình thường và chỉ thấy "Tác giả đã gỡ" khi status = removed', async () => {
    const { adapter, profiles, foods } = createInMemoryCommunityAdapter();
    profiles.set('author-x', { displayName: 'Bếp Lạ' });
    profiles.set('user-3', { displayName: 'Người Dùng 3' });

    await adapter.publishCommunityFood({
      communityId: 'comm-bad-food',
      ownerId: 'author-x',
      payload: {
        name: 'Món nghi vấn calo',
        baseCalories: 350,
        baseProtein: 25,
        baseCarbs: 40,
        baseFat: 8,
        prepNote: 'Trộn đều',
        ingredients: [
          {
            ingredientId: 'ing_chicken_breast',
            name: 'Ức gà phi lê',
            baseAmount: 150,
            unit: 'g',
            unitCategory: 'protein_meat',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 120,
            calories: 200,
            proteinGrams: 30,
            carbsGrams: 0,
            fatGrams: 3,
          },
        ],
      },
    });

    // 2 tài khoản khác đã báo cáo trước đó
    await adapter.reportCommunityItem({
      targetType: 'food',
      targetId: 'comm-bad-food',
      reporterId: 'reporter-1',
      reason: 'Thông tin dinh dưỡng sai lệch',
    });
    await adapter.reportCommunityItem({
      targetType: 'food',
      targetId: 'comm-bad-food',
      reporterId: 'reporter-2',
      reason: 'Nội dung không phù hợp',
    });

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:user-3',
      authUser: {
        id: 'user-3',
        email: 'u3@example.com',
        displayName: 'Người Dùng 3',
        provider: 'email',
      },
      publicProfile: { displayName: 'Người Dùng 3' },
    });
    useAppStore.getState().setCommunityCatalogAdapter(adapter);

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    fireEvent.click(await screen.findByRole('tab', { name: /Cộng đồng/i }));
    expect(await screen.findByText('Món nghi vấn calo')).toBeInTheDocument();

    // Người dùng 3 thêm món về Kho món trước khi báo cáo
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào Kho món: Món nghi vấn calo' }));
    expect(await screen.findByRole('button', { name: 'Đã có trong kho: Món nghi vấn calo' })).toBeDisabled();

    // Người dùng 3 gửi báo cáo thứ 3 -> món tự ẩn khỏi mục Cộng đồng
    fireEvent.click(screen.getByRole('button', { name: 'Báo cáo: Món nghi vấn calo' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Gửi báo cáo$/i }));

    await waitFor(() => {
      expect(foods.get('comm-bad-food')?.status).toBe('hidden');
      expect(screen.queryByText('Món nghi vấn calo')).toBeNull();
    });

    // Quay lại Kho cá nhân -> món vẫn dùng bình thường, chưa hiện "Tác giả đã gỡ"
    fireEvent.click(screen.getByRole('tab', { name: /Kho cá nhân/i }));
    expect(await screen.findByText('Món nghi vấn calo')).toBeInTheDocument();
    expect(screen.queryByText('Tác giả đã gỡ')).toBeNull();

    // Quản trị viên xác nhận vi phạm trên dashboard -> chuyển sang 'removed'
    const currentRow = foods.get('comm-bad-food')!;
    foods.set('comm-bad-food', { ...currentRow, status: 'removed' });
    await act(async () => {
      await useAppStore.getState().checkCommunityFoodUpdates();
    });

    expect(await screen.findByText('Tác giả đã gỡ')).toBeInTheDocument();
  });
});
