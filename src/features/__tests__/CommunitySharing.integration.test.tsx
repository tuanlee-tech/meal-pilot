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
  };

  return { adapter, profiles, foods, versions };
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
