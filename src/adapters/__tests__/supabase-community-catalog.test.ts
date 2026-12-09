import { describe, expect, it, vi } from 'vitest';
import { CLOUD_SYNC_CONSTANTS, COMMUNITY_CATALOG_CONSTANTS } from '../../config/constants';
import {
  createSupabaseCommunityCatalogAdapter,
  type SupabaseCommunityClientLike,
} from '../supabase-community-catalog';

const SAMPLE_PAYLOAD = {
  name: 'Ức gà áp chảo',
  baseCalories: 230,
  baseProtein: 46,
  baseCarbs: 0,
  baseFat: 3,
  prepNote: 'Áp chảo 5 phút',
  ingredients: [
    {
      ingredientId: 'ing_chicken_breast',
      name: 'Ức gà phi lê',
      baseAmount: 200,
      unit: 'g' as const,
      unitCategory: 'protein_meat' as const,
      groceryCategory: 'meat_seafood' as const,
      pricePerUnitVnd: 120,
      calories: 230,
      proteinGrams: 46,
      carbsGrams: 0,
      fatGrams: 3,
    },
  ],
};

describe('supabase-community-catalog adapter', () => {
  it('trả về unconfigured và không gọi clientFactory khi chưa cấu hình env', async () => {
    const clientFactory = vi.fn();
    const adapter = createSupabaseCommunityCatalogAdapter({
      url: '',
      anonKey: '',
      clientFactory,
    });

    expect(adapter.isConfigured()).toBe(false);
    expect(await adapter.getPublicProfile('u1')).toEqual({
      ok: false,
      reason: 'unconfigured',
      error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
    });
    expect(await adapter.listCommunityFoods()).toEqual({
      ok: false,
      reason: 'unconfigured',
      error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
    });
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it('trả về offline khi thiết bị ngoại tuyến và không gọi clientFactory', async () => {
    const clientFactory = vi.fn();
    const adapter = createSupabaseCommunityCatalogAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => false,
      clientFactory,
    });

    expect(await adapter.upsertPublicProfile('u1', { displayName: 'Minh Anh' })).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
    });
    expect(
      await adapter.publishCommunityFood({
        communityId: 'comm-1',
        ownerId: 'u1',
        payload: SAMPLE_PAYLOAD,
      }),
    ).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
    });
    expect(clientFactory).not.toHaveBeenCalled();
  });

  it('đọc và ghi public_profiles, từ chối tên chứa email trước khi gọi Supabase', async () => {
    const maybeSingle = vi.fn().mockResolvedValueOnce({
      data: {
        user_id: 'u1',
        display_name: 'Minh Anh',
        avatar_url: 'https://example.com/a.jpg',
      },
      error: null,
    });
    const eq = vi.fn(() => ({ maybeSingle }));
    const select = vi.fn(() => ({ eq }));
    const upsertSingle = vi.fn().mockResolvedValueOnce({
      data: {
        user_id: 'u1',
        display_name: 'Bếp Nhà Minh',
        avatar_url: null,
      },
      error: null,
    });
    const upsertSelect = vi.fn(() => ({ single: upsertSingle }));
    const upsert = vi.fn(() => ({ select: upsertSelect }));

    const mockClient = {
      from: vi.fn((table: string) => {
        expect(table).toBe(COMMUNITY_CATALOG_CONSTANTS.PROFILES_TABLE);
        return { select, upsert };
      }),
    } as unknown as SupabaseCommunityClientLike;

    const adapter = createSupabaseCommunityCatalogAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => true,
      clientFactory: async () => mockClient,
    });

    const fetched = await adapter.getPublicProfile('u1');
    expect(fetched).toEqual({
      ok: true,
      profile: { displayName: 'Minh Anh', avatarUrl: 'https://example.com/a.jpg' },
    });

    const badUpsert = await adapter.upsertPublicProfile('u1', { displayName: 'bad@email.com' });
    expect(badUpsert).toEqual({
      ok: false,
      reason: 'error',
      error: 'Vui lòng đặt tên hiển thị thay vì địa chỉ email',
    });
    expect(upsert).not.toHaveBeenCalled();

    const okUpsert = await adapter.upsertPublicProfile('u1', { displayName: 'Bếp Nhà Minh' });
    expect(okUpsert).toEqual({
      ok: true,
      profile: { displayName: 'Bếp Nhà Minh' },
    });
  });

  it('publishCommunityFood tạo mới v1, tăng lên v2 khi cập nhật, archiveCommunityFood đổi status sang archived và listCommunityFoods gộp profile + version', async () => {
    const foodsRows = new Map<
      string,
      { id: string; owner_id: string; status: string; latest_version: number; updated_at: string }
    >();
    const versionRows: Array<{ community_id: string; version: number; payload: unknown }> = [];
    const profileRows = new Map<
      string,
      { user_id: string; display_name: string; avatar_url: string | null }
    >([
      ['u1', { user_id: 'u1', display_name: 'Minh Anh', avatar_url: 'https://example.com/a.jpg' }],
    ]);

    const mockClient: SupabaseCommunityClientLike = {
      from: (table: string) => {
        if (table === COMMUNITY_CATALOG_CONSTANTS.FOODS_TABLE) {
          return {
            select: () => ({
              eq: (col: string, val: string) => {
                if (col === 'id') {
                  return {
                    maybeSingle: async () => ({
                      data: foodsRows.get(val) ?? null,
                      error: null,
                    }),
                  };
                }
                return {
                  order: () => ({
                    limit: async () => ({
                      data: Array.from(foodsRows.values()).filter((r) => r.status === val),
                      error: null,
                    }),
                  }),
                };
              },
            }),
            insert: (row: {
              id: string;
              owner_id: string;
              status: string;
              latest_version: number;
              updated_at: string;
            }) => ({
              select: () => ({
                single: async () => {
                  foodsRows.set(row.id, row);
                  return { data: row, error: null };
                },
              }),
            }),
            update: (patch: Record<string, unknown>) => ({
              eq: (_col1: string, idVal: string) => ({
                eq: (_col2: string, _ownerVal: string) => ({
                  select: () => ({
                    single: async () => {
                      const existing = foodsRows.get(idVal);
                      if (!existing) return { data: null, error: { message: 'Not found' } };
                      const next = { ...existing, ...patch } as typeof existing;
                      foodsRows.set(idVal, next);
                      return { data: next, error: null };
                    },
                  }),
                }),
              }),
            }),
          } as unknown as ReturnType<SupabaseCommunityClientLike['from']>;
        }

        if (table === COMMUNITY_CATALOG_CONSTANTS.FOOD_VERSIONS_TABLE) {
          return {
            insert: async (row: { community_id: string; version: number; payload: unknown }) => {
              versionRows.push(row);
              return { error: null };
            },
            select: () => ({
              in: async (_col: string, ids: string[]) => ({
                data: versionRows.filter((v) => ids.includes(v.community_id)),
                error: null,
              }),
            }),
          } as unknown as ReturnType<SupabaseCommunityClientLike['from']>;
        }

        return {
          select: () => ({
            in: async (_col: string, ids: string[]) => ({
              data: ids.map((id) => profileRows.get(id)).filter(Boolean),
              error: null,
            }),
          }),
        } as unknown as ReturnType<SupabaseCommunityClientLike['from']>;
      },
    };

    const adapter = createSupabaseCommunityCatalogAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => true,
      clientFactory: async () => mockClient,
    });

    const v1 = await adapter.publishCommunityFood({
      communityId: 'comm-1',
      ownerId: 'u1',
      payload: SAMPLE_PAYLOAD,
    });
    expect(v1).toMatchObject({ ok: true, communityId: 'comm-1', version: 1 });

    const v2 = await adapter.publishCommunityFood({
      communityId: 'comm-1',
      ownerId: 'u1',
      payload: { ...SAMPLE_PAYLOAD, name: 'Ức gà áp chảo v2' },
    });
    expect(v2).toMatchObject({ ok: true, communityId: 'comm-1', version: 2 });

    const listed = await adapter.listCommunityFoods();
    expect(listed.ok).toBe(true);
    if (listed.ok) {
      expect(listed.items).toHaveLength(1);
      expect(listed.items[0].latestVersion).toBe(2);
      expect(listed.items[0].payload.name).toBe('Ức gà áp chảo v2');
      expect(listed.items[0].contributorName).toBe('Minh Anh');
      expect(listed.items[0].contributorAvatarUrl).toBe('https://example.com/a.jpg');
    }

    const archived = await adapter.archiveCommunityFood({
      communityId: 'comm-1',
      ownerId: 'u1',
    });
    expect(archived.ok).toBe(true);

    const listedAfterArchive = await adapter.listCommunityFoods();
    expect(listedAfterArchive).toEqual({ ok: true, items: [] });
  });

  it('getCommunityFoodVersion trả về đúng phiên bản đã ghim kể cả khi có v2 hoặc món đã archived, và xử lý offline/unconfigured', async () => {
    const unconfigured = createSupabaseCommunityCatalogAdapter({ url: '', anonKey: '' });
    expect(await unconfigured.getCommunityFoodVersion({ communityId: 'comm-1', version: 1 })).toEqual({
      ok: false,
      reason: 'unconfigured',
      error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
    });

    const offline = createSupabaseCommunityCatalogAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => false,
    });
    expect(await offline.getCommunityFoodVersion({ communityId: 'comm-1', version: 1 })).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
    });

    const versionRows = [
      { community_id: 'comm-1', version: 1, payload: SAMPLE_PAYLOAD },
      { community_id: 'comm-1', version: 2, payload: { ...SAMPLE_PAYLOAD, name: 'Ức gà v2' } },
    ];

    const mockClient: SupabaseCommunityClientLike = {
      from: () =>
        ({
          select: () => ({
            eq: (_col1: string, idVal: string) => ({
              eq: (_col2: string, verVal: number) => ({
                maybeSingle: async () => ({
                  data:
                    versionRows.find((r) => r.community_id === idVal && r.version === verVal) ??
                    null,
                  error: null,
                }),
              }),
            }),
          }),
        }) as unknown as ReturnType<SupabaseCommunityClientLike['from']>,
    };

    const adapter = createSupabaseCommunityCatalogAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => true,
      clientFactory: async () => mockClient,
    });

    const v1 = await adapter.getCommunityFoodVersion({ communityId: 'comm-1', version: 1 });
    expect(v1).toEqual({
      ok: true,
      item: { communityId: 'comm-1', version: 1, payload: SAMPLE_PAYLOAD },
    });

    const missing = await adapter.getCommunityFoodVersion({ communityId: 'comm-1', version: 99 });
    expect(missing).toEqual({ ok: true, item: null });
  });

  it('getCommunityFoodStatuses trả về trạng thái mới nhất hàng loạt, bỏ qua ID không tồn tại và không gọi client khi danh sách rỗng/offline/unconfigured', async () => {
    const clientFactorySpy = vi.fn();
    const unconfigured = createSupabaseCommunityCatalogAdapter({
      url: '',
      anonKey: '',
      clientFactory: clientFactorySpy,
    });
    expect(await unconfigured.getCommunityFoodStatuses(['comm-1'])).toEqual({
      ok: false,
      reason: 'unconfigured',
      error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
    });

    const offline = createSupabaseCommunityCatalogAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => false,
      clientFactory: clientFactorySpy,
    });
    expect(await offline.getCommunityFoodStatuses(['comm-1'])).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
    });
    expect(await offline.getCommunityFoodStatuses([])).toEqual({ ok: true, statuses: {} });
    expect(clientFactorySpy).not.toHaveBeenCalled();

    const rows = [
      {
        id: 'comm-1',
        status: 'active',
        latest_version: 3,
        updated_at: '2026-12-09T10:00:00.000Z',
      },
      {
        id: 'comm-2',
        status: 'archived',
        latest_version: 2,
        updated_at: '2026-12-09T11:00:00.000Z',
      },
    ];

    const inFn = vi.fn(async (_col: string, ids: string[]) => ({
      data: rows.filter((r) => ids.includes(r.id)),
      error: null,
    }));
    const mockClient: SupabaseCommunityClientLike = {
      from: () =>
        ({
          select: () => ({
            in: inFn,
          }),
        }) as unknown as ReturnType<SupabaseCommunityClientLike['from']>,
    };

    const adapter = createSupabaseCommunityCatalogAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => true,
      clientFactory: async () => mockClient,
    });

    const res = await adapter.getCommunityFoodStatuses(['comm-1', 'comm-2', 'comm-1', 'comm-missing']);
    expect(inFn).toHaveBeenCalledWith('id', ['comm-1', 'comm-2', 'comm-missing']);
    expect(res).toEqual({
      ok: true,
      statuses: {
        'comm-1': {
          communityId: 'comm-1',
          status: 'active',
          latestVersion: 3,
          updatedAt: '2026-12-09T10:00:00.000Z',
        },
        'comm-2': {
          communityId: 'comm-2',
          status: 'archived',
          latestVersion: 2,
          updatedAt: '2026-12-09T11:00:00.000Z',
        },
      },
    });
  });

  it('uploadCommunityFoodImage tải ảnh lên bucket công khai community-images và trả về publicUrl, không chạm meal-images', async () => {
    const clientFactorySpy = vi.fn();
    const unconfigured = createSupabaseCommunityCatalogAdapter({
      url: '',
      anonKey: '',
      clientFactory: clientFactorySpy,
    });
    const blob = new Blob(['webp-data'], { type: 'image/webp' });
    expect(
      await unconfigured.uploadCommunityFoodImage({
        ownerId: 'u1',
        communityId: 'comm-1',
        blob,
        version: 1,
      }),
    ).toEqual({
      ok: false,
      reason: 'unconfigured',
      error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
    });

    const offline = createSupabaseCommunityCatalogAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => false,
      clientFactory: clientFactorySpy,
    });
    expect(
      await offline.uploadCommunityFoodImage({
        ownerId: 'u1',
        communityId: 'comm-1',
        blob,
        version: 1,
      }),
    ).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
    });
    expect(clientFactorySpy).not.toHaveBeenCalled();

    const upload = vi
      .fn()
      .mockResolvedValueOnce({ data: { path: 'u1/comm-1-v2.webp' }, error: null })
      .mockRejectedValueOnce(new Error('Failed to fetch'));
    const getPublicUrl = vi.fn((path: string) => ({
      data: {
        publicUrl: `https://example.supabase.co/storage/v1/object/public/community-images/${path}`,
      },
    }));
    const storageFrom = vi.fn(() => ({ upload, getPublicUrl }));
    const mockClient: SupabaseCommunityClientLike = {
      from: vi.fn() as unknown as SupabaseCommunityClientLike['from'],
      storage: { from: storageFrom },
    };

    const adapter = createSupabaseCommunityCatalogAdapter({
      url: 'https://example.supabase.co',
      anonKey: 'anon-key',
      isOnline: () => true,
      clientFactory: async () => mockClient,
    });

    const okRes = await adapter.uploadCommunityFoodImage({
      ownerId: 'u1',
      communityId: 'comm-1',
      blob,
      version: 2,
    });
    expect(storageFrom).toHaveBeenCalledWith('community-images');
    expect(storageFrom).not.toHaveBeenCalledWith('meal-images');
    expect(upload).toHaveBeenCalledWith('u1/comm-1-v2.webp', blob, {
      contentType: 'image/webp',
      cacheControl: '3600',
      upsert: true,
    });
    expect(okRes).toEqual({
      ok: true,
      path: 'u1/comm-1-v2.webp',
      publicUrl:
        'https://example.supabase.co/storage/v1/object/public/community-images/u1/comm-1-v2.webp',
    });

    const netErr = await adapter.uploadCommunityFoodImage({
      ownerId: 'u1',
      communityId: 'comm-1',
      blob,
      version: 2,
    });
    expect(netErr).toEqual({
      ok: false,
      reason: 'offline',
      error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
    });
  });

  describe('Nguyên liệu cộng đồng (Ticket 05)', () => {
    const SAMPLE_ING_PAYLOAD = {
      name: 'Cá hồi Na Uy',
      unit: 'g' as const,
      referenceAmount: 100 as const,
      caloriesPerRef: 208,
      proteinPerRef: 20,
      carbsPerRef: 0,
      fatPerRef: 13,
      unitCategory: 'protein_meat' as const,
      groceryCategory: 'meat_seafood' as const,
      pricePerUnitVnd: 450,
      scalable: true,
    };

    it('trả về unconfigured và offline cho các thao tác nguyên liệu khi chưa cấu hình hoặc ngoại tuyến', async () => {
      const unconfigured = createSupabaseCommunityCatalogAdapter({ url: '', anonKey: '' });
      expect(await unconfigured.listCommunityIngredients()).toEqual({
        ok: false,
        reason: 'unconfigured',
        error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
      });

      const offline = createSupabaseCommunityCatalogAdapter({
        url: 'https://example.supabase.co',
        anonKey: 'anon-key',
        isOnline: () => false,
      });
      expect(
        await offline.publishCommunityIngredient({
          communityId: 'ci-1',
          ownerId: 'u1',
          payload: SAMPLE_ING_PAYLOAD,
        }),
      ).toEqual({
        ok: false,
        reason: 'offline',
        error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
      });
      expect(await offline.getCommunityIngredientStatuses(['ci-1'])).toEqual({
        ok: false,
        reason: 'offline',
        error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
      });
    });

    it('publishCommunityIngredient, archiveCommunityIngredient, listCommunityIngredients, getCommunityIngredientVersion, getCommunityIngredientStatuses và uploadCommunityIngredientImage hoạt động đúng', async () => {
      const mockClient = {
        storage: {
          from: vi.fn((bucket: string) => {
            expect(bucket).toBe(COMMUNITY_CATALOG_CONSTANTS.IMAGES_BUCKET_NAME);
            return {
              upload: vi.fn().mockResolvedValueOnce({
                data: { path: 'u1/ing-ci-1-v1.webp' },
                error: null,
              }),
              getPublicUrl: vi.fn((path: string) => ({
                data: {
                  publicUrl: `https://example.supabase.co/storage/v1/object/public/community-images/${path}`,
                },
              })),
            };
          }),
        },
        from: vi.fn((table: string) => {
          if (table === COMMUNITY_CATALOG_CONSTANTS.INGREDIENTS_TABLE) {
            return {
              select: vi.fn((cols: string) => {
                if (cols === 'id, status, latest_version, updated_at') {
                  return {
                    in: vi.fn().mockResolvedValueOnce({
                      data: [
                        {
                          id: 'ci-1',
                          status: 'active',
                          latest_version: 2,
                          updated_at: '2026-12-09T10:00:00.000Z',
                        },
                      ],
                      error: null,
                    }),
                  };
                }
                return {
                  eq: vi.fn((col: string) => {
                    if (col === 'id') {
                      return {
                        maybeSingle: vi.fn().mockResolvedValueOnce({ data: null, error: null }),
                      };
                    }
                    return {
                      order: vi.fn(() => ({
                        limit: vi.fn().mockResolvedValueOnce({
                          data: [
                            {
                              id: 'ci-1',
                              owner_id: 'u1',
                              status: 'active',
                              latest_version: 1,
                              updated_at: '2026-12-09T10:00:00.000Z',
                            },
                          ],
                          error: null,
                        }),
                      })),
                    };
                  }),
                };
              }),
              insert: vi.fn(() => ({
                select: vi.fn(() => ({
                  single: vi.fn().mockResolvedValueOnce({
                    data: { id: 'ci-1', latest_version: 1, updated_at: '2026-12-09T10:00:00.000Z' },
                    error: null,
                  }),
                })),
              })),
              update: vi.fn(() => ({
                eq: vi.fn(() => ({
                  eq: vi.fn(() => ({
                    select: vi.fn(() => ({
                      single: vi.fn().mockResolvedValueOnce({
                        data: { id: 'ci-1', updated_at: '2026-12-09T10:05:00.000Z' },
                        error: null,
                      }),
                    })),
                  })),
                })),
              })),
            };
          }
          if (table === COMMUNITY_CATALOG_CONSTANTS.INGREDIENT_VERSIONS_TABLE) {
            return {
              insert: vi.fn().mockResolvedValueOnce({ error: null }),
              select: vi.fn(() => ({
                in: vi.fn().mockResolvedValueOnce({
                  data: [{ community_id: 'ci-1', version: 1, payload: SAMPLE_ING_PAYLOAD }],
                  error: null,
                }),
                eq: vi.fn(() => ({
                  eq: vi.fn(() => ({
                    maybeSingle: vi.fn().mockResolvedValueOnce({
                      data: { community_id: 'ci-1', version: 1, payload: SAMPLE_ING_PAYLOAD },
                      error: null,
                    }),
                  })),
                })),
              })),
            };
          }
          return {
            select: vi.fn(() => ({
              in: vi.fn().mockResolvedValueOnce({
                data: [{ user_id: 'u1', display_name: 'Minh Anh', avatar_url: null }],
                error: null,
              }),
            })),
          };
        }),
      } as unknown as SupabaseCommunityClientLike;

      const adapter = createSupabaseCommunityCatalogAdapter({
        url: 'https://example.supabase.co',
        anonKey: 'anon-key',
        isOnline: () => true,
        clientFactory: async () => mockClient,
      });

      const pubRes = await adapter.publishCommunityIngredient({
        communityId: 'ci-1',
        ownerId: 'u1',
        payload: SAMPLE_ING_PAYLOAD,
      });
      expect(pubRes).toMatchObject({ ok: true, communityId: 'ci-1', version: 1 });

      const listRes = await adapter.listCommunityIngredients();
      expect(listRes.ok).toBe(true);
      if (listRes.ok) {
        expect(listRes.items).toHaveLength(1);
        expect(listRes.items[0].payload.name).toBe('Cá hồi Na Uy');
        expect(listRes.items[0].contributorName).toBe('Minh Anh');
      }

      const verRes = await adapter.getCommunityIngredientVersion({
        communityId: 'ci-1',
        version: 1,
      });
      expect(verRes.ok).toBe(true);
      if (verRes.ok) {
        expect(verRes.item?.payload.caloriesPerRef).toBe(208);
      }

      const statusesRes = await adapter.getCommunityIngredientStatuses(['ci-1']);
      expect(statusesRes.ok).toBe(true);
      if (statusesRes.ok) {
        expect(statusesRes.statuses['ci-1']?.latestVersion).toBe(2);
      }

      const archRes = await adapter.archiveCommunityIngredient({
        communityId: 'ci-1',
        ownerId: 'u1',
      });
      expect(archRes.ok).toBe(true);

      const uploadRes = await adapter.uploadCommunityIngredientImage({
        ownerId: 'u1',
        communityId: 'ci-1',
        blob: new Blob(['webp'], { type: 'image/webp' }),
        version: 1,
      });
      expect(uploadRes).toEqual({
        ok: true,
        path: 'u1/ing-ci-1-v1.webp',
        publicUrl:
          'https://example.supabase.co/storage/v1/object/public/community-images/u1/ing-ci-1-v1.webp',
      });
    });
  });

  describe('Báo cáo nội dung cộng đồng (Ticket 06)', () => {
    it('trả về unconfigured hoặc offline khi chưa cấu hình hoặc ngoại tuyến', async () => {
      const clientFactory = vi.fn();
      const unconfigured = createSupabaseCommunityCatalogAdapter({
        url: '',
        anonKey: '',
        clientFactory,
      });
      expect(
        await unconfigured.reportCommunityItem({
          targetType: 'food',
          targetId: 'comm-1',
          reporterId: 'u2',
        }),
      ).toEqual({
        ok: false,
        reason: 'unconfigured',
        error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
      });
      expect(
        await unconfigured.listMyCommunityReports({
          reporterId: 'u2',
          targetType: 'food',
        }),
      ).toEqual({
        ok: false,
        reason: 'unconfigured',
        error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
      });

      const offline = createSupabaseCommunityCatalogAdapter({
        url: 'https://example.supabase.co',
        anonKey: 'anon-key',
        isOnline: () => false,
        clientFactory,
      });
      expect(
        await offline.reportCommunityItem({
          targetType: 'ingredient',
          targetId: 'ci-1',
          reporterId: 'u2',
        }),
      ).toEqual({
        ok: false,
        reason: 'offline',
        error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
      });
      expect(
        await offline.listMyCommunityReports({
          reporterId: 'u2',
          targetType: 'ingredient',
        }),
      ).toEqual({
        ok: false,
        reason: 'offline',
        error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE,
      });
      expect(clientFactory).not.toHaveBeenCalled();
    });

    it('reportCommunityItem ghi báo cáo, xử lý trùng lặp (23505) và listMyCommunityReports trả về danh sách đã báo cáo', async () => {
      const reportRows: Array<{
        target_type: string;
        target_id: string;
        reporter_id: string;
        reason: string | null;
      }> = [];

      const mockClient: SupabaseCommunityClientLike = {
        from: (table: string) => {
          expect(table).toBe(COMMUNITY_CATALOG_CONSTANTS.REPORTS_TABLE);
          return {
            insert: async (row: {
              target_type: string;
              target_id: string;
              reporter_id: string;
              reason: string | null;
            }) => {
              const dup = reportRows.some(
                (r) =>
                  r.target_type === row.target_type &&
                  r.target_id === row.target_id &&
                  r.reporter_id === row.reporter_id,
              );
              if (dup) {
                return {
                  error: {
                    code: '23505',
                    message: 'duplicate key value violates unique constraint',
                  },
                };
              }
              reportRows.push(row);
              return { error: null };
            },
            select: () => ({
              eq: (col1: string, val1: string) => ({
                eq: async (col2: string, val2: string) => {
                  const matched = reportRows.filter((r) => {
                    const m1 = col1 === 'reporter_id' ? r.reporter_id === val1 : r.target_type === val1;
                    const m2 = col2 === 'target_type' ? r.target_type === val2 : r.reporter_id === val2;
                    return m1 && m2;
                  });
                  return {
                    data: matched.map((r) => ({ target_id: r.target_id })),
                    error: null,
                  };
                },
              }),
            }),
          } as unknown as ReturnType<SupabaseCommunityClientLike['from']>;
        },
      };

      const adapter = createSupabaseCommunityCatalogAdapter({
        url: 'https://example.supabase.co',
        anonKey: 'anon-key',
        isOnline: () => true,
        clientFactory: async () => mockClient,
      });

      const first = await adapter.reportCommunityItem({
        targetType: 'food',
        targetId: 'comm-1',
        reporterId: 'u2',
        reason: '  Thông tin   sai lệch  ',
      });
      expect(first).toEqual({ ok: true });
      expect(reportRows[0]).toEqual({
        target_type: 'food',
        target_id: 'comm-1',
        reporter_id: 'u2',
        reason: 'Thông tin sai lệch',
      });

      const duplicate = await adapter.reportCommunityItem({
        targetType: 'food',
        targetId: 'comm-1',
        reporterId: 'u2',
        reason: 'Báo cáo lại',
      });
      expect(duplicate).toEqual({ ok: true, alreadyReported: true });

      const listed = await adapter.listMyCommunityReports({
        reporterId: 'u2',
        targetType: 'food',
      });
      expect(listed).toEqual({ ok: true, targetIds: ['comm-1'] });
    });
  });
});
