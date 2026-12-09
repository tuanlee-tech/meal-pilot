// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  const ingredients = new Map<
    string,
    {
      communityId: string;
      ownerId: string;
      status: 'active' | 'archived' | 'hidden' | 'removed';
      latestVersion: number;
      updatedAt: string;
    }
  >();
  const ingredientVersions = new Map<string, CommunityIngredientPayload>();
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
    publishCommunityFood: vi.fn(async ({ communityId }) => ({
      ok: true as const,
      communityId,
      version: 1,
      updatedAt: '2026-12-09T12:00:00.000Z',
    })),
    archiveCommunityFood: vi.fn(async ({ communityId }) => ({
      ok: true as const,
      communityId,
      updatedAt: '2026-12-09T12:05:00.000Z',
    })),
    listCommunityFoods: vi.fn(async () => ({
      ok: true as const,
      items: [] as CommunityFoodItem[],
    })),
    getCommunityFoodVersion: vi.fn(async () => ({
      ok: true as const,
      item: null as { communityId: string; version: number; payload: CommunityFoodPayload } | null,
    })),
    getCommunityFoodStatuses: vi.fn(async () => ({
      ok: true as const,
      statuses: {},
    })),
    uploadCommunityFoodImage: vi.fn(async ({ ownerId, communityId, version }) => ({
      ok: true as const,
      path: `${ownerId}/${communityId}-v${version ?? 1}.webp`,
      publicUrl: `https://cdn.example.test/storage/v1/object/public/community-images/${ownerId}/${communityId}-v${version ?? 1}.webp`,
    })),
    publishCommunityIngredient: vi.fn(async ({ communityId, ownerId, payload }) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const existing = ingredients.get(communityId);
      const nextVersion = existing ? existing.latestVersion + 1 : 1;
      const updatedAt = `2026-12-09T13:00:0${seq++}.000Z`;
      ingredients.set(communityId, {
        communityId,
        ownerId,
        status: 'active',
        latestVersion: nextVersion,
        updatedAt,
      });
      ingredientVersions.set(`${communityId}::${nextVersion}`, payload);
      return { ok: true as const, communityId, version: nextVersion, updatedAt };
    }),
    archiveCommunityIngredient: vi.fn(async ({ communityId, ownerId }) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const existing = ingredients.get(communityId);
      const updatedAt = `2026-12-09T13:05:0${seq++}.000Z`;
      if (existing && existing.ownerId === ownerId) {
        ingredients.set(communityId, { ...existing, status: 'archived', updatedAt });
      }
      return { ok: true as const, communityId, updatedAt };
    }),
    listCommunityIngredients: vi.fn(async () => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const items: CommunityIngredientItem[] = [];
      for (const row of ingredients.values()) {
        if (row.status !== 'active') continue;
        const payload = ingredientVersions.get(`${row.communityId}::${row.latestVersion}`);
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
    getCommunityIngredientVersion: vi.fn(async ({ communityId, version }) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const payload = ingredientVersions.get(`${communityId}::${version}`);
      if (!payload) return { ok: true as const, item: null };
      return {
        ok: true as const,
        item: { communityId, version, payload },
      };
    }),
    getCommunityIngredientStatuses: vi.fn(async (communityIds: readonly string[]) => {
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
        const row = ingredients.get(id);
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
    uploadCommunityIngredientImage: vi.fn(async ({ ownerId, communityId, blob, version }) => {
      if (options?.isOnline && !options.isOnline()) {
        return { ok: false as const, reason: 'offline' as const, error: 'offline' };
      }
      const suffix = typeof version === 'number' && version >= 1 ? `-v${version}` : '';
      const path = `${ownerId}/ing-${communityId}${suffix}.webp`;
      publicImages.set(path, blob);
      return {
        ok: true as const,
        path,
        publicUrl: `https://cdn.example.test/storage/v1/object/public/community-images/${path}`,
      };
    }),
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
      if (targetType === 'ingredient' && set.size >= 3) {
        const existing = ingredients.get(targetId);
        if (existing && existing.status === 'active') {
          ingredients.set(targetId, {
            ...existing,
            status: 'hidden',
            updatedAt: `2026-12-09T13:15:0${seq++}.000Z`,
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

  return { adapter, profiles, ingredients, ingredientVersions, publicImages, reports };
}

async function openGroceryCatalog(container: HTMLElement) {
  const groceryTab = container.querySelector('a[data-tab="#view-grocery"]');
  expect(groceryTab).not.toBeNull();
  fireEvent.click(groceryTab!);

  const catalogTab = await screen.findByRole('tab', { name: /Kho nguyên liệu/i });
  fireEvent.click(catalogTab);
  await screen.findByPlaceholderText(/Tìm nguyên liệu theo tên/i);
}

describe('Community Ingredients — Nguyên liệu cộng đồng (Ticket 05)', () => {
  beforeEach(() => {
    const storage = createMemoryAsyncAdapter();
    setActiveAsyncStorageAdapter(storage);
    setActiveStorageScope(AUTH_CONSTANTS.GUEST_SCOPE);
    useAppStore.getState().setStorageAdapter(storage);
    useAppStore.setState({
      communityIngredientCache: {},
      communityIngredientRefs: [],
      publishedCommunityIngredients: {},
      communityIngredients: [],
      communityIngredientsStatus: 'idle',
      communityIngredientStatuses: {},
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

  it('Chế độ Khách ẩn ô tích chia sẻ kèm gợi ý đăng nhập và nhắc đăng nhập ở mục Cộng đồng', async () => {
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
    await openGroceryCatalog(container);

    fireEvent.click(screen.getByRole('button', { name: /Thêm nguyên liệu/i }));
    await screen.findByRole('button', { name: /Lưu nguyên liệu/i });
    expect(screen.queryByRole('switch', { name: /Chia sẻ cho cộng đồng/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Chế độ Khách chưa thể chia sẻ lên cộng đồng/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Đóng thêm nguyên liệu/i }));
    fireEvent.click(screen.getByRole('tab', { name: /^Cộng đồng$/i }));
    expect(await screen.findByText(/Đăng nhập để duyệt Cộng đồng/i)).toBeInTheDocument();
  });

  it('Tài khoản Email chia sẻ lần đầu được nhắc tên hiển thị, chặn > 900 kcal/100g, và hiện trong mục Cộng đồng với nhãn Của bạn', async () => {
    const { adapter, ingredients } = createInMemoryCommunityAdapter();
    useAppStore.getState().setCommunityCatalogAdapter(adapter);

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-ing-1',
      authUser: { id: 'usr-ing-1', email: 'private@example.com', provider: 'email' },
      toast: null,
    });

    const { container } = render(<App />);
    await openGroceryCatalog(container);

    fireEvent.click(screen.getByRole('button', { name: /Thêm nguyên liệu/i }));
    const nameInput = await screen.findByPlaceholderText(/Cá hồi Na Uy/i);
    fireEvent.input(nameInput, { target: { value: 'Mỡ heo nguyên chất' } });

    const calInput = screen.getAllByPlaceholderText('0', { exact: true })[0];
    fireEvent.change(calInput, { target: { value: '905' } });

    const shareSwitch = screen.getByRole('switch', { name: /Chia sẻ cho cộng đồng/i });
    expect(shareSwitch).not.toBeChecked();
    fireEvent.click(shareSwitch);

    const displayNameInput = await screen.findByPlaceholderText('VD: Bếp Nhà Minh');
    fireEvent.change(displayNameInput, { target: { value: 'Bếp Nhà An' } });
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận tên hiển thị/i }));

    await waitFor(() => {
      expect(screen.getByRole('switch', { name: /Chia sẻ cho cộng đồng/i })).toBeChecked();
    });

    fireEvent.click(screen.getByRole('button', { name: /Lưu nguyên liệu/i }));
    expect(await screen.findByText(/không được vượt quá 900 kcal\/100g/i)).toBeInTheDocument();
    expect(ingredients.size).toBe(0);

    fireEvent.input(nameInput, { target: { value: 'Bơ sáp Đắk Lắk' } });
    fireEvent.change(calInput, { target: { value: '160' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu nguyên liệu/i }));

    await waitFor(() => {
      expect(ingredients.size).toBe(1);
    });

    fireEvent.click(screen.getByRole('tab', { name: /^Cộng đồng$/i }));
    expect(await screen.findByText('Bơ sáp Đắk Lắk')).toBeInTheDocument();
    expect(screen.getByText('Của bạn')).toBeInTheDocument();
    expect(screen.getByText('bởi Bếp Nhà An')).toBeInTheDocument();
    expect(container.textContent ?? '').not.toContain('private@example.com');
  });

  it('Duyệt, tìm kiếm bỏ dấu, thêm Nguyên liệu cộng đồng (chống thêm trùng) và chỉ hiện trong ô chọn nguyên liệu khi tạo Món ăn sau khi đã thêm', async () => {
    const { adapter, profiles, ingredients, ingredientVersions } = createInMemoryCommunityAdapter();
    profiles.set('author-1', { displayName: 'Chị Lan' });
    ingredients.set('ci-bo-sap', {
      communityId: 'ci-bo-sap',
      ownerId: 'author-1',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-09T11:00:00.000Z',
    });
    ingredientVersions.set('ci-bo-sap::1', {
      name: 'Bơ sáp Đắk Lắk',
      unit: 'g',
      referenceAmount: 100,
      caloriesPerRef: 160,
      proteinPerRef: 2,
      carbsPerRef: 8.5,
      fatPerRef: 14.7,
      unitCategory: 'fat_oil',
      groceryCategory: 'veggies_mushrooms',
      pricePerUnitVnd: 60,
      scalable: false,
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

    // 1. Trước khi thêm: vào Kho món -> Thêm món mới -> ô chọn nguyên liệu KHÔNG có "Bơ sáp Đắk Lắk"
    fireEvent.click(container.querySelector('a[data-tab="#view-wallet"]')!);
    fireEvent.click(container.querySelector('a.item-link[href="/custom-foods/"]')!);
    const addDishBtn = (await screen.findAllByRole('button', { name: /Thêm món mới/i }))[0];
    fireEvent.click(addDishBtn);
    await screen.findByLabelText(/Tìm nguyên liệu từ Kho nguyên liệu/i);
    expect(screen.queryByRole('button', { name: /Chọn nguyên liệu Bơ sáp Đắk Lắk/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Đóng biểu mẫu món ăn/i }));

    // 2. Sang Tab Mua sắm -> Kho nguyên liệu -> Cộng đồng -> tìm bỏ dấu và thêm về kho
    await openGroceryCatalog(container);
    const groceryPage = container.querySelector('.page[data-name="grocery"]') as HTMLElement;
    const communityTab = Array.from(groceryPage.querySelectorAll('[role="tab"]')).find((el) =>
      /Cộng đồng/i.test(el.textContent ?? ''),
    ) as HTMLElement;
    fireEvent.click(communityTab);
    expect(await screen.findByText('Bơ sáp Đắk Lắk')).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Tìm nguyên liệu trong Cộng đồng/i);
    fireEvent.change(searchInput, { target: { value: 'bo sap' } });
    expect(screen.getByText('Bơ sáp Đắk Lắk')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Thêm vào Kho nguyên liệu: Bơ sáp Đắk Lắk/i }));
    expect(
      await screen.findByRole('button', { name: /Đã có trong kho: Bơ sáp Đắk Lắk/i }),
    ).toBeDisabled();

    // 3. Quay lại Kho cá nhân -> thấy nguyên liệu kèm "bởi Chị Lan"
    const personalTab = Array.from(groceryPage.querySelectorAll('[role="tab"]')).find((el) =>
      /Kho cá nhân/i.test(el.textContent ?? ''),
    ) as HTMLElement;
    fireEvent.click(personalTab);
    expect(await screen.findByText('bởi Chị Lan')).toBeInTheDocument();

    // 4. Quay lại Kho món -> Thêm món mới -> ô chọn nguyên liệu ĐÃ CÓ "Bơ sáp Đắk Lắk"
    fireEvent.click(container.querySelector('a[data-tab="#view-wallet"]')!);
    fireEvent.click(container.querySelector('a.item-link[href="/custom-foods/"]')!);
    const addDishBtn2 = (await screen.findAllByRole('button', { name: /Thêm món mới/i }))[0];
    fireEvent.click(addDishBtn2);
    const pickBoSap = await screen.findByRole('button', {
      name: /Chọn nguyên liệu Bơ sáp Đắk Lắk/i,
    });
    fireEvent.click(pickBoSap);
    expect(screen.getAllByText(/160 kcal/i).length).toBeGreaterThan(0);
  });

  it('Đèn Có bản cập nhật, Cập nhật tính lại món phụ thuộc, Bản tách nhánh khi tự sửa và nhãn Tác giả đã gỡ', async () => {
    const { adapter, profiles, ingredients, ingredientVersions } = createInMemoryCommunityAdapter();
    profiles.set('author-2', { displayName: 'Bếp Xanh' });
    ingredients.set('ci-upd', {
      communityId: 'ci-upd',
      ownerId: 'author-2',
      status: 'active',
      latestVersion: 1,
      updatedAt: '2026-12-09T10:00:00.000Z',
    });
    ingredientVersions.set('ci-upd::1', {
      name: 'Yến mạch hữu cơ',
      unit: 'g',
      referenceAmount: 100,
      caloriesPerRef: 370,
      proteinPerRef: 13,
      carbsPerRef: 66,
      fatPerRef: 6,
      unitCategory: 'carb_rice',
      groceryCategory: 'carbs_snacks',
      pricePerUnitVnd: 90,
      scalable: true,
    });
    useAppStore.getState().setCommunityCatalogAdapter(adapter);

    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      onboardingCompleted: true,
      authScope: 'user:usr-life',
      authUser: { id: 'usr-life', email: 'life@example.com', provider: 'email' },
      toast: null,
    });

    // Thêm nguyên liệu v1 vào kho
    useAppStore.getState().addCommunityIngredientToCatalog({
      communityId: 'ci-upd',
      ownerId: 'author-2',
      status: 'active',
      latestVersion: 1,
      contributorName: 'Bếp Xanh',
      updatedAt: '2026-12-09T10:00:00.000Z',
      payload: ingredientVersions.get('ci-upd::1')!,
    });

    // Tác giả xuất bản v2
    await adapter.publishCommunityIngredient({
      communityId: 'ci-upd',
      ownerId: 'author-2',
      payload: {
        ...ingredientVersions.get('ci-upd::1')!,
        caloriesPerRef: 390,
        proteinPerRef: 15,
      },
    });

    const { container } = render(<App />);
    await openGroceryCatalog(container);

    // Thấy đèn "Có bản cập nhật"
    const updatePill = await screen.findByRole('button', {
      name: /Có bản cập nhật: Yến mạch hữu cơ/i,
    });
    fireEvent.click(updatePill);

    expect(await screen.findByText('390 kcal')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Cập nhật$/i }));

    await waitFor(() => {
      expect(useAppStore.getState().communityIngredientRefs[0].pinnedVersion).toBe(2);
    });

    // Tác giả gỡ nguyên liệu -> thấy nhãn "Tác giả đã gỡ"
    await adapter.archiveCommunityIngredient({ communityId: 'ci-upd', ownerId: 'author-2' });
    await useAppStore.getState().checkCommunityIngredientUpdates();
    expect(await screen.findByText('Tác giả đã gỡ')).toBeInTheDocument();

    // Người dùng tự sửa -> tách thành Bản tách nhánh
    fireEvent.click(screen.getByRole('button', { name: /Sửa nguyên liệu Yến mạch hữu cơ/i }));
    expect(await screen.findByText(/tạo bản riêng trong Kho nguyên liệu/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Lưu thành bản riêng/i }));

    await waitFor(() => {
      expect(useAppStore.getState().communityIngredientRefs[0].forked).toBe(true);
    });
    expect(await screen.findByText('dựa trên nguyên liệu của Bếp Xanh')).toBeInTheDocument();
  });

  it('báo cáo Nguyên liệu cộng đồng, tự ẩn sau 3 báo cáo và hiện "Tác giả đã gỡ" khi status = removed (Ticket 06)', async () => {
    const { adapter, profiles, ingredients } = createInMemoryCommunityAdapter();
    profiles.set('author-ing', { displayName: 'Chợ Quê' });
    profiles.set('user-3', { displayName: 'Tuấn Lê' });

    await adapter.publishCommunityIngredient({
      communityId: 'ci-bad-1',
      ownerId: 'author-ing',
      payload: {
        name: 'Bột protein nghi vấn',
        unit: 'g',
        referenceAmount: 100,
        caloriesPerRef: 380,
        proteinPerRef: 80,
        carbsPerRef: 5,
        fatPerRef: 3,
        unitCategory: 'protein_meat',
        groceryCategory: 'eggs_dairy_tofu',
        pricePerUnitVnd: 500,
        scalable: true,
      },
    });

    await adapter.reportCommunityItem({
      targetType: 'ingredient',
      targetId: 'ci-bad-1',
      reporterId: 'r-1',
    });
    await adapter.reportCommunityItem({
      targetType: 'ingredient',
      targetId: 'ci-bad-1',
      reporterId: 'r-2',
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
        displayName: 'Tuấn Lê',
        provider: 'email',
      },
      publicProfile: { displayName: 'Tuấn Lê' },
      reportedCommunityIngredientIds: [],
    });
    useAppStore.getState().setCommunityCatalogAdapter(adapter);

    const { container } = render(<App />);
    await openGroceryCatalog(container);

    fireEvent.click(await screen.findByRole('tab', { name: /Cộng đồng/i }, { timeout: 4000 }));
    expect(await screen.findByText('Bột protein nghi vấn', {}, { timeout: 4000 })).toBeInTheDocument();

    // Thêm về Kho nguyên liệu trước khi báo cáo
    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào Kho nguyên liệu: Bột protein nghi vấn' }));
    expect(
      await screen.findByRole('button', { name: 'Đã có trong kho: Bột protein nghi vấn' }),
    ).toBeDisabled();

    // Báo cáo lần thứ 3 -> tự ẩn khỏi mục Cộng đồng
    fireEvent.click(screen.getByRole('button', { name: 'Báo cáo: Bột protein nghi vấn' }));
    expect(await screen.findByText('Báo cáo nguyên liệu cộng đồng')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Gửi báo cáo$/i }));

    await waitFor(() => {
      expect(ingredients.get('ci-bad-1')?.status).toBe('hidden');
      expect(screen.queryByText('Bột protein nghi vấn')).toBeNull();
    });

    // Kho cá nhân vẫn giữ nguyên sử dụng bình thường
    fireEvent.click(screen.getByRole('tab', { name: /Kho cá nhân/i }));
    expect(await screen.findByText('Bột protein nghi vấn')).toBeInTheDocument();
    expect(screen.queryByText('Tác giả đã gỡ')).toBeNull();

    // Quản trị viên xác nhận vi phạm -> status = 'removed'
    const row = ingredients.get('ci-bad-1')!;
    ingredients.set('ci-bad-1', { ...row, status: 'removed' });
    await useAppStore.getState().checkCommunityIngredientUpdates();

    expect(await screen.findByText('Tác giả đã gỡ')).toBeInTheDocument();
  });
});
