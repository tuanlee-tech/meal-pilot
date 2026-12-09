import { describe, expect, it } from 'vitest';
import type { CatalogIngredient, FoodItem } from '../../types/domain';
import {
  attachPublicImageToCommunityPayload,
  buildCommunityFoodImageStoragePath,
  buildCommunityFoodLocalId,
  buildCommunityFoodPayload,
  buildForkedCommunityFood,
  buildUpdatedCommunityFoodCacheEntry,
  canReportCommunityItem,
  computeCommunityFoodNutritionDiff,
  createCachedCommunityFood,
  createCommunityFoodReference,
  dequeueCommunityFoodOp,
  enqueueCommunityFoodArchive,
  enqueueCommunityFoodPublish,
  enqueueCommunityProfileSync,
  filterAndSortCommunityFoods,
  findMissingCommunityFoodRefs,
  generateCommunityId,
  getCheckableCommunityFoodRefs,
  getContributorInitial,
  hasAddedCommunityFood,
  isCommunityFoodLocalId,
  markCommunityFoodRefsRemoved,
  markCommunityProfileSynced,
  materializeCommunityFoodItem,
  normalizeCommunityReportReason,
  readCommunityFoodCache,
  readPendingCommunityQueue,
  resolveAddedCommunityFoodItems,
  resolveCommunityFoodCacheStorageKey,
  resolveCommunityFoodLifecycleStatus,
  resolveEffectivePublicProfile,
  validateCommunityDisplayName,
  writeCommunityFoodCache,
  writePendingCommunityQueue,
  type CommunityFoodItem,
  type CommunityQueueStorageLike,
  attachPublicImageToCommunityIngredientPayload,
  buildCommunityIngredientImageStoragePath,
  buildCommunityIngredientLocalId,
  buildCommunityIngredientPayload,
  buildEffectiveIngredientCatalog,
  buildForkedCommunityIngredient,
  computeCommunityIngredientNutritionDiff,
  createCachedCommunityIngredient,
  createCommunityIngredientReference,
  dequeueCommunityIngredientOp,
  enqueueCommunityIngredientArchive,
  enqueueCommunityIngredientPublish,
  filterAndSortCommunityIngredients,
  findMissingCommunityIngredientRefs,
  getCheckableCommunityIngredientRefs,
  hasAddedCommunityIngredient,
  isCommunityIngredientLocalId,
  markCommunityIngredientRefsRemoved,
  materializeCommunityIngredientItem,
  readCommunityIngredientCache,
  resolveAddedCommunityIngredientItems,
  resolveCommunityIngredientLifecycleStatus,
  writeCommunityIngredientCache,
  type CommunityIngredientItem,
  type CommunityIngredientPayload,
} from '../community-catalog';

function createMemoryQueueStorage(): CommunityQueueStorageLike {
  const backing: Record<string, string> = {};
  return {
    getItem: async (key) => backing[key] ?? null,
    setItem: async (key, value) => {
      backing[key] = value;
    },
  };
}

describe('community-catalog core', () => {
  describe('Hồ sơ công khai (Public Profile)', () => {
    it('kiểm tra hợp lệ Tên hiển thị cộng đồng và từ chối chuỗi rỗng, quá dài hoặc chứa email', () => {
      expect(validateCommunityDisplayName('   ')).toEqual({
        ok: false,
        error: 'Vui lòng nhập Tên hiển thị cộng đồng',
      });
      expect(validateCommunityDisplayName('tuan@example.com')).toEqual({
        ok: false,
        error: 'Vui lòng đặt tên hiển thị thay vì địa chỉ email',
      });
      expect(validateCommunityDisplayName('a'.repeat(51))).toEqual({
        ok: false,
        error: 'Tên hiển thị cộng đồng tối đa 50 ký tự',
      });
      expect(validateCommunityDisplayName('  Minh   Anh  ')).toEqual({
        ok: true,
        displayName: 'Minh Anh',
      });
    });

    it('tự lấy tên và avatar từ tài khoản Google nhưng không bao giờ dùng email làm tên hiển thị', () => {
      expect(resolveEffectivePublicProfile(null, null)).toBeNull();

      // Email user chưa đặt tên -> null
      expect(
        resolveEffectivePublicProfile(null, {
          id: 'u1',
          email: 'user@example.com',
          provider: 'email',
        }),
      ).toBeNull();

      // Google user có sẵn tên & avatar -> tự lấy
      expect(
        resolveEffectivePublicProfile(null, {
          id: 'u2',
          email: 'minhanh@gmail.com',
          displayName: 'Minh Anh',
          avatarUrl: 'https://lh3.googleusercontent.com/a/avatar.jpg',
          provider: 'google',
        }),
      ).toEqual({
        displayName: 'Minh Anh',
        avatarUrl: 'https://lh3.googleusercontent.com/a/avatar.jpg',
      });

      // Google user nhưng displayName bị đặt là email -> không lộ email
      expect(
        resolveEffectivePublicProfile(null, {
          id: 'u3',
          email: 'hidden@gmail.com',
          displayName: 'hidden@gmail.com',
          provider: 'google',
        }),
      ).toBeNull();

      // Đã có persistedProfile -> ưu tiên persistedProfile và fallback avatarUrl từ authUser nếu thiếu
      expect(
        resolveEffectivePublicProfile(
          { displayName: 'Bếp Nhà Tuan' },
          {
            id: 'u2',
            email: 'tuan@gmail.com',
            avatarUrl: 'https://lh3.googleusercontent.com/a/avatar.jpg',
            provider: 'google',
          },
        ),
      ).toEqual({
        displayName: 'Bếp Nhà Tuan',
        avatarUrl: 'https://lh3.googleusercontent.com/a/avatar.jpg',
      });
    });

    it('lấy chữ cái đầu cho avatar fallback', () => {
      expect(getContributorInitial('Minh Anh')).toBe('M');
      expect(getContributorInitial('  tuan')).toBe('T');
      expect(getContributorInitial('')).toBe('N');
    });
  });

  describe('Đóng gói & kiểm tra hợp lệ Món ăn chia sẻ', () => {
    const privateCatalog: CatalogIngredient[] = [
      {
        id: 'ing_custom_ca_hoi',
        name: 'Cá hồi Na Uy',
        unit: 'g',
        referenceAmount: 100,
        caloriesPerRef: 200,
        proteinPerRef: 20,
        carbsPerRef: 0,
        fatPerRef: 13,
        unitCategory: 'protein_meat',
        groceryCategory: 'meat_seafood',
        pricePerUnitVnd: 450,
        scalable: true,
        imageUrl: 'media:ing:u1/ing_custom_ca_hoi.webp',
        origin: 'custom',
      },
    ];

    const validFood: FoodItem = {
      id: 'custom_1',
      name: 'Cá hồi áp chảo',
      mealTypes: [],
      cookingStyles: [],
      isDryForLunch: false,
      baseCalories: 300,
      baseProtein: 30,
      baseCarbs: 0,
      baseFat: 19.5,
      prepNote: 'Áp chảo 4 phút mỗi mặt',
      imageUrl: 'media:u1/custom_1.webp',
      videoUrl: 'https://www.youtube.com/watch?v=abc',
      ingredients: [
        {
          ingredientId: 'ing_custom_ca_hoi',
          name: 'Cá hồi Na Uy',
          baseAmount: 150,
          unit: 'g',
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 450,
          scalable: true,
          imageUrl: 'media:ing:u1/ing_custom_ca_hoi.webp',
        },
      ],
    };

    it('từ chối món thiếu tên, thiếu nguyên liệu hoặc tổng calo <= 0', () => {
      expect(buildCommunityFoodPayload({ ...validFood, name: '   ' })).toEqual({
        ok: false,
        error: 'Vui lòng nhập tên món ăn',
      });

      expect(buildCommunityFoodPayload({ ...validFood, ingredients: [] })).toEqual({
        ok: false,
        error: 'Món chia sẻ cho cộng đồng cần có ít nhất 1 nguyên liệu',
      });

      const zeroCalFood: FoodItem = {
        ...validFood,
        baseCalories: 0,
        ingredients: [
          {
            ingredientId: 'ing_water',
            name: 'Nước lọc',
            baseAmount: 200,
            unit: 'ml',
            unitCategory: 'other',
            groceryCategory: 'sauces_spices',
            pricePerUnitVnd: 0,
            calories: 0,
            proteinGrams: 0,
            carbsGrams: 0,
            fatGrams: 0,
          },
        ],
      };
      expect(buildCommunityFoodPayload(zeroCalFood)).toEqual({
        ok: false,
        error: 'Món chia sẻ cho cộng đồng cần có tổng năng lượng lớn hơn 0 kcal',
      });
    });

    it('nhúng bản sao nguyên liệu đầy đủ, tính đúng tổng calo/macro và gỡ bỏ đường dẫn media riêng tư', () => {
      const result = buildCommunityFoodPayload(validFood, privateCatalog);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.payload.name).toBe('Cá hồi áp chảo');
      expect(result.payload.baseCalories).toBe(300);
      expect(result.payload.baseProtein).toBe(30);
      expect(result.payload.baseFat).toBe(19.5);
      expect(result.payload.imageUrl).toBeUndefined();
      expect(result.payload.videoUrl).toBe('https://www.youtube.com/watch?v=abc');
      expect(result.payload.ingredients).toHaveLength(1);
      expect(result.payload.ingredients[0]).toMatchObject({
        ingredientId: 'ing_custom_ca_hoi',
        name: 'Cá hồi Na Uy',
        baseAmount: 150,
        calories: 300,
        proteinGrams: 30,
        fatGrams: 19.5,
      });
      expect(result.payload.ingredients[0].imageUrl).toBeUndefined();

      // Đảm bảo bản sao độc lập, không làm biến đổi catalog gốc
      result.payload.ingredients[0].name = 'Đã sửa';
      expect(privateCatalog[0].name).toBe('Cá hồi Na Uy');
    });
  });

  describe('UUID & Hàng đợi đồng bộ offline', () => {
    it('tạo UUID v4 hợp lệ', () => {
      const id = generateCommunityId();
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    });

    it('xếp hàng, gộp thao tác theo communityId và giải phóng hàng đợi chính xác', async () => {
      const storage = createMemoryQueueStorage();
      let queue = await readPendingCommunityQueue(storage, 'user:u1');
      expect(queue).toEqual({ profilePending: false, foodOps: [], ingredientOps: [] });

      queue = enqueueCommunityProfileSync(queue);
      expect(queue.profilePending).toBe(true);

      const samplePayload = {
        name: 'Món test',
        baseCalories: 200,
        baseProtein: 20,
        baseCarbs: 10,
        baseFat: 5,
        prepNote: '',
        ingredients: [
          {
            ingredientId: 'ing_1',
            name: 'Ức gà',
            baseAmount: 100,
            unit: 'g' as const,
            unitCategory: 'protein_meat' as const,
            groceryCategory: 'meat_seafood' as const,
            pricePerUnitVnd: 100,
            calories: 200,
          },
        ],
      };

      queue = enqueueCommunityFoodPublish(queue, {
        foodId: 'custom_1',
        communityId: 'comm-1',
        payload: samplePayload,
        queuedAt: '2026-12-09T00:00:00.000Z',
      });
      expect(queue.foodOps).toHaveLength(1);

      // Ghi đè publish bằng archive cùng communityId -> chỉ giữ 1 op mới nhất
      queue = enqueueCommunityFoodArchive(queue, {
        foodId: 'custom_1',
        communityId: 'comm-1',
        queuedAt: '2026-12-09T00:01:00.000Z',
      });
      expect(queue.foodOps).toHaveLength(1);
      expect(queue.foodOps[0].kind).toBe('archive');

      await writePendingCommunityQueue(storage, 'user:u1', queue);
      const reloaded = await readPendingCommunityQueue(storage, 'user:u1');
      expect(reloaded).toEqual(queue);

      const afterDequeue = dequeueCommunityFoodOp(
        markCommunityProfileSynced(reloaded),
        'comm-1',
      );
      expect(afterDequeue).toEqual({ profilePending: false, foodOps: [], ingredientOps: [] });
    });
  });

  describe('Tham chiếu cố định phiên bản, cache cục bộ & tìm kiếm Cộng đồng (Ticket 02)', () => {
    const sampleCommunityItem: CommunityFoodItem = {
      communityId: 'comm-uuid-1',
      ownerId: 'owner-1',
      status: 'active',
      latestVersion: 2,
      contributorName: 'Bếp Nhà Minh',
      contributorAvatarUrl: 'https://example.com/minh.jpg',
      updatedAt: '2026-12-09T10:00:00.000Z',
      payload: {
        name: 'Bò sốt tiêu đen',
        baseCalories: 420,
        baseProtein: 38,
        baseCarbs: 18,
        baseFat: 21,
        prepNote: 'Áp chảo lửa lớn 3 phút',
        videoUrl: 'https://youtube.com/watch?v=bo123',
        ingredients: [
          {
            ingredientId: 'ing_beef',
            name: 'Thịt bò thăn',
            baseAmount: 180,
            unit: 'g',
            unitCategory: 'protein_meat',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 280,
            calories: 420,
            proteinGrams: 38,
            carbsGrams: 18,
            fatGrams: 21,
            scalable: true,
          },
        ],
      },
    };

    it('tạo và nhận diện ID cục bộ comm_<communityId>', () => {
      expect(buildCommunityFoodLocalId('abc-123')).toBe('comm_abc-123');
      expect(isCommunityFoodLocalId('comm_abc-123')).toBe(true);
      expect(isCommunityFoodLocalId('custom_123')).toBe(false);
    });

    it('createCommunityFoodReference chỉ lưu tham chiếu cố định phiên bản và ảnh chụp tác giả, không lưu payload', () => {
      const ref = createCommunityFoodReference(sampleCommunityItem, '2026-12-09T11:00:00.000Z');
      expect(ref).toEqual({
        communityId: 'comm-uuid-1',
        pinnedVersion: 2,
        contributorName: 'Bếp Nhà Minh',
        contributorAvatarUrl: 'https://example.com/minh.jpg',
        addedAt: '2026-12-09T11:00:00.000Z',
      });
      expect((ref as unknown as Record<string, unknown>).payload).toBeUndefined();
      expect((ref as unknown as Record<string, unknown>).ingredients).toBeUndefined();
    });

    it('createCachedCommunityFood sao chép sâu payload và materializeCommunityFoodItem tạo FoodItem đúng phiên bản', () => {
      const cached = createCachedCommunityFood(sampleCommunityItem, '2026-12-09T11:00:00.000Z');
      cached.payload.ingredients[0].name = 'Thịt bò đã sửa';
      expect(sampleCommunityItem.payload.ingredients[0].name).toBe('Thịt bò thăn');

      const freshCached = createCachedCommunityFood(sampleCommunityItem, '2026-12-09T11:00:00.000Z');
      const ref = createCommunityFoodReference(sampleCommunityItem, '2026-12-09T11:00:00.000Z');
      const food = materializeCommunityFoodItem(ref, freshCached);

      expect(food.id).toBe('comm_comm-uuid-1');
      expect(food.name).toBe('Bò sốt tiêu đen');
      expect(food.baseCalories).toBe(420);
      expect(food.baseProtein).toBe(38);
      expect(food.prepNote).toBe('Áp chảo lửa lớn 3 phút');
      expect(food.videoUrl).toBe('https://youtube.com/watch?v=bo123');
      expect(food.ingredients).toHaveLength(1);
      expect(food.ingredients[0].name).toBe('Thịt bò thăn');
    });

    it('resolveAddedCommunityFoodItems, findMissingCommunityFoodRefs và hasAddedCommunityFood hoạt động chính xác', () => {
      const ref1 = createCommunityFoodReference(sampleCommunityItem, '2026-12-09T11:00:00.000Z');
      const ref2 = {
        communityId: 'comm-uuid-2',
        pinnedVersion: 3,
        contributorName: 'Lan Anh',
        addedAt: '2026-12-09T11:05:00.000Z',
      };
      const cache = {
        'comm-uuid-1': createCachedCommunityFood(sampleCommunityItem, '2026-12-09T11:00:00.000Z'),
        'comm-uuid-2': {
          ...createCachedCommunityFood(
            { ...sampleCommunityItem, communityId: 'comm-uuid-2', latestVersion: 1 },
            '2026-12-09T10:00:00.000Z',
          ),
          pinnedVersion: 1, // Lệch phiên bản đã ghim (3)
        },
      };

      const resolved = resolveAddedCommunityFoodItems([ref1, ref2], cache);
      expect(resolved).toHaveLength(1);
      expect(resolved[0].id).toBe('comm_comm-uuid-1');

      const missing = findMissingCommunityFoodRefs([ref1, ref2], cache);
      expect(missing).toEqual([ref2]);

      expect(hasAddedCommunityFood([ref1, ref2], 'comm-uuid-1')).toBe(true);
      expect(hasAddedCommunityFood([ref1, ref2], 'comm-uuid-999')).toBe(false);
    });

    it('filterAndSortCommunityFoods sắp xếp Mới nhất trước và tìm kiếm bỏ dấu tiếng Việt', () => {
      const older: CommunityFoodItem = {
        ...sampleCommunityItem,
        communityId: 'older',
        updatedAt: '2026-12-08T08:00:00.000Z',
        payload: { ...sampleCommunityItem.payload, name: 'Ức gà luộc' },
      };
      const newer: CommunityFoodItem = {
        ...sampleCommunityItem,
        communityId: 'newer',
        updatedAt: '2026-12-09T12:00:00.000Z',
        payload: { ...sampleCommunityItem.payload, name: 'Bò sốt tiêu đen' },
      };

      const sorted = filterAndSortCommunityFoods([older, newer], '');
      expect(sorted.map((i) => i.communityId)).toEqual(['newer', 'older']);

      const searched = filterAndSortCommunityFoods([older, newer], 'bo sot tieu');
      expect(searched.map((i) => i.communityId)).toEqual(['newer']);
    });

    it('đọc/ghi cache cục bộ theo scope và chịu lỗi JSON hỏng', async () => {
      const storage = createMemoryQueueStorage();
      const key = resolveCommunityFoodCacheStorageKey('user:u1');
      expect(key).toBe('fitmacro_community_food_cache_v1:user:u1');

      const cached = createCachedCommunityFood(sampleCommunityItem, '2026-12-09T11:00:00.000Z');
      await writeCommunityFoodCache(storage, 'user:u1', { 'comm-uuid-1': cached });

      const reloaded = await readCommunityFoodCache(storage, 'user:u1');
      expect(reloaded['comm-uuid-1']?.pinnedVersion).toBe(2);

      await storage.setItem(key, '{bad-json');
      expect(await readCommunityFoodCache(storage, 'user:u1')).toEqual({});
    });
  });

  describe('Vòng đời tham chiếu, đối chiếu dinh dưỡng & tách nhánh (Ticket 03)', () => {
    const baseRef = {
      communityId: 'comm-1',
      pinnedVersion: 1,
      contributorName: 'Bếp Nhà Minh',
      contributorAvatarUrl: 'https://example.com/minh.jpg',
      addedAt: '2026-12-09T10:00:00.000Z',
    };

    it('resolveCommunityFoodLifecycleStatus phân định đúng 4 trạng thái latest | update-available | forked | removed', () => {
      expect(resolveCommunityFoodLifecycleStatus(baseRef, undefined)).toBe('latest');
      expect(
        resolveCommunityFoodLifecycleStatus(baseRef, {
          communityId: 'comm-1',
          status: 'active',
          latestVersion: 1,
          updatedAt: '2026-12-09T10:00:00.000Z',
        }),
      ).toBe('latest');

      expect(
        resolveCommunityFoodLifecycleStatus(baseRef, {
          communityId: 'comm-1',
          status: 'active',
          latestVersion: 2,
          updatedAt: '2026-12-09T11:00:00.000Z',
        }),
      ).toBe('update-available');

      // Món bị ẩn tạm (hidden) vẫn giữ latest, không báo gỡ hay cập nhật
      expect(
        resolveCommunityFoodLifecycleStatus(baseRef, {
          communityId: 'comm-1',
          status: 'hidden',
          latestVersion: 2,
          updatedAt: '2026-12-09T11:00:00.000Z',
        }),
      ).toBe('latest');

      // Món đã archived/removed/null -> removed (ưu tiên hơn latestVersion > pinnedVersion)
      expect(
        resolveCommunityFoodLifecycleStatus(baseRef, {
          communityId: 'comm-1',
          status: 'archived',
          latestVersion: 2,
          updatedAt: '2026-12-09T11:00:00.000Z',
        }),
      ).toBe('removed');
      expect(
        resolveCommunityFoodLifecycleStatus(baseRef, {
          communityId: 'comm-1',
          status: 'removed',
          latestVersion: 2,
          updatedAt: '2026-12-09T11:00:00.000Z',
        }),
      ).toBe('removed');
      expect(resolveCommunityFoodLifecycleStatus(baseRef, null)).toBe('removed');
      expect(resolveCommunityFoodLifecycleStatus({ ...baseRef, removed: true }, undefined)).toBe(
        'removed',
      );

      // Forked luôn thắng mọi trạng thái remote
      expect(
        resolveCommunityFoodLifecycleStatus(
          { ...baseRef, forked: true, forkedFoodId: 'custom_fork_1' },
          {
            communityId: 'comm-1',
            status: 'archived',
            latestVersion: 5,
            updatedAt: '2026-12-09T11:00:00.000Z',
          },
        ),
      ).toBe('forked');
    });

    it('getCheckableCommunityFoodRefs lọc bỏ món đã forked và removed; markCommunityFoodRefsRemoved chỉ đánh dấu đúng món đã gỡ', () => {
      const refs = [
        baseRef,
        { ...baseRef, communityId: 'comm-forked', forked: true, forkedFoodId: 'custom_1' },
        { ...baseRef, communityId: 'comm-removed', removed: true },
        { ...baseRef, communityId: 'comm-missing' },
      ];

      expect(getCheckableCommunityFoodRefs(refs).map((r) => r.communityId)).toEqual([
        'comm-1',
        'comm-missing',
      ]);

      const marked = markCommunityFoodRefsRemoved(refs, ['comm-1', 'comm-missing'], {
        'comm-1': {
          communityId: 'comm-1',
          status: 'archived',
          latestVersion: 2,
          updatedAt: '2026-12-09T12:00:00.000Z',
        },
        'comm-missing': null,
      });
      expect(marked.changed).toBe(true);
      expect(marked.refs.find((r) => r.communityId === 'comm-1')?.removed).toBe(true);
      expect(marked.refs.find((r) => r.communityId === 'comm-missing')?.removed).toBe(true);
      expect(marked.refs.find((r) => r.communityId === 'comm-forked')?.removed).toBeUndefined();
    });

    it('computeCommunityFoodNutritionDiff tính đúng chênh lệch calo/macro và làm tròn thập phân', () => {
      const before = {
        name: 'Ức gà luộc',
        baseCalories: 250,
        baseProtein: 40.2,
        baseCarbs: 5.5,
        baseFat: 4.1,
        prepNote: '',
        ingredients: [],
      };
      const after = {
        name: 'Ức gà áp chảo',
        baseCalories: 310,
        baseProtein: 42.5,
        baseCarbs: 4.2,
        baseFat: 8.4,
        prepNote: '',
        ingredients: [],
      };

      const diff = computeCommunityFoodNutritionDiff(before, after);
      expect(diff.nameChanged).toBe(true);
      expect(diff.calories).toEqual({ before: 250, after: 310, delta: 60 });
      expect(diff.protein).toEqual({ before: 40.2, after: 42.5, delta: 2.3 });
      expect(diff.carbs).toEqual({ before: 5.5, after: 4.2, delta: -1.3 });
      expect(diff.fat).toEqual({ before: 4.1, after: 8.4, delta: 4.3 });
    });

    it('buildForkedCommunityFood gắn forkedFrom và resolveAddedCommunityFoodItems/findMissingCommunityFoodRefs bỏ qua ref đã forked', () => {
      const customFood: FoodItem = {
        id: 'custom_fork_1',
        name: 'Món đã tách nhánh',
        mealTypes: [],
        cookingStyles: [],
        isDryForLunch: false,
        baseCalories: 350,
        baseProtein: 30,
        baseCarbs: 20,
        baseFat: 10,
        prepNote: '',
        ingredients: [],
      };

      const { forkedFood, forkedRef } = buildForkedCommunityFood(
        { ...baseRef, removed: true },
        customFood,
      );
      expect(forkedFood.forkedFrom).toEqual({
        communityId: 'comm-1',
        contributorName: 'Bếp Nhà Minh',
        contributorAvatarUrl: 'https://example.com/minh.jpg',
      });
      expect(forkedRef.forked).toBe(true);
      expect(forkedRef.forkedFoodId).toBe('custom_fork_1');
      expect(forkedRef.removed).toBeUndefined();

      const cached = buildUpdatedCommunityFoodCacheEntry('comm-1', 2, {
        name: 'Bản v2',
        baseCalories: 300,
        baseProtein: 25,
        baseCarbs: 20,
        baseFat: 10,
        prepNote: '',
        ingredients: [],
      });
      expect(cached.pinnedVersion).toBe(2);

      // Forked ref không còn được materialize thành comm_ hay tìm lại trên thiết bị mới
      expect(resolveAddedCommunityFoodItems([forkedRef], { 'comm-1': cached })).toEqual([]);
      expect(findMissingCommunityFoodRefs([forkedRef], {})).toEqual([]);
    });
  });

  describe('Ảnh công khai cho Món cộng đồng (Ticket 04)', () => {
    it('buildCommunityFoodImageStoragePath tạo đường dẫn an toàn và từ chối segment nguy hiểm', () => {
      expect(buildCommunityFoodImageStoragePath('user-1', 'comm-1')).toBe('user-1/comm-1.webp');
      expect(buildCommunityFoodImageStoragePath('user-1', 'comm-1', 2)).toBe(
        'user-1/comm-1-v2.webp',
      );
      expect(() => buildCommunityFoodImageStoragePath('', 'comm-1')).toThrow();
      expect(() => buildCommunityFoodImageStoragePath('..', 'comm-1')).toThrow();
      expect(() => buildCommunityFoodImageStoragePath('u/1', 'comm-1')).toThrow();
      expect(() => buildCommunityFoodImageStoragePath('u1', 'a\\b')).toThrow();
    });

    it('attachPublicImageToCommunityPayload chỉ gắn URL công khai hợp lệ và bỏ qua media riêng tư hoặc blob:', () => {
      const basePayload = {
        name: 'Phở gà',
        baseCalories: 420,
        baseProtein: 32,
        baseCarbs: 52,
        baseFat: 9,
        prepNote: 'Nấu nước dùng trong',
        ingredients: [],
      };

      const withPublic = attachPublicImageToCommunityPayload(
        basePayload,
        'https://cdn.example.test/storage/v1/object/public/community-images/u1/comm-1-v1.webp',
      );
      expect(withPublic.imageUrl).toBe(
        'https://cdn.example.test/storage/v1/object/public/community-images/u1/comm-1-v1.webp',
      );
      expect(basePayload).not.toHaveProperty('imageUrl');

      expect(
        attachPublicImageToCommunityPayload(basePayload, 'media:u1/custom_1.webp').imageUrl,
      ).toBeUndefined();
      expect(
        attachPublicImageToCommunityPayload(basePayload, 'blob:https://app.local/123').imageUrl,
      ).toBeUndefined();
      expect(attachPublicImageToCommunityPayload(basePayload, '   ').imageUrl).toBeUndefined();
    });

    it('hàng đợi offline lưu và khôi phục sourceImageRef hợp lệ khi enqueue publish', async () => {
      const storage = createMemoryQueueStorage();
      const payload = {
        name: 'Bún chả',
        baseCalories: 500,
        baseProtein: 28,
        baseCarbs: 55,
        baseFat: 18,
        prepNote: '',
        ingredients: [],
      };
      let queue = await readPendingCommunityQueue(storage, 'user:u1');
      queue = enqueueCommunityFoodPublish(queue, {
        foodId: 'custom_1',
        communityId: 'comm-1',
        payload,
        sourceImageRef: 'media:u1/custom_1.webp',
        queuedAt: '2026-12-09T10:00:00.000Z',
      });
      await writePendingCommunityQueue(storage, 'user:u1', queue);

      const loaded = await readPendingCommunityQueue(storage, 'user:u1');
      expect(loaded.foodOps).toHaveLength(1);
      expect(loaded.foodOps[0]).toMatchObject({
        kind: 'publish',
        foodId: 'custom_1',
        communityId: 'comm-1',
        sourceImageRef: 'media:u1/custom_1.webp',
      });
    });
  });

  describe('Nguyên liệu cộng đồng (Ticket 05)', () => {
    const sampleIngredient: CatalogIngredient = {
      id: 'ing_custom_salmon',
      name: 'Cá hồi Na Uy',
      unit: 'g',
      referenceAmount: 100,
      caloriesPerRef: 208,
      proteinPerRef: 20,
      carbsPerRef: 0,
      fatPerRef: 13,
      unitCategory: 'protein_meat',
      groceryCategory: 'meat_seafood',
      pricePerUnitVnd: 450,
      scalable: true,
      imageUrl: 'media:ing:ing_custom_salmon',
      origin: 'custom',
    };

    it('buildCommunityIngredientPayload từ chối nguyên liệu > 900 kcal/100g hoặc 100ml và dọn ref ảnh cục bộ', () => {
      const tooHigh = buildCommunityIngredientPayload({
        ...sampleIngredient,
        caloriesPerRef: 901,
      });
      expect(tooHigh.ok).toBe(false);
      if (!tooHigh.ok) {
        expect(tooHigh.error).toContain('900');
      }

      const tooHighMl = buildCommunityIngredientPayload({
        ...sampleIngredient,
        unit: 'ml',
        caloriesPerRef: 950,
      });
      expect(tooHighMl.ok).toBe(false);

      const okRes = buildCommunityIngredientPayload({
        ...sampleIngredient,
        caloriesPerRef: 900,
      });
      expect(okRes.ok).toBe(true);
      if (okRes.ok) {
        expect(okRes.payload.name).toBe('Cá hồi Na Uy');
        expect(okRes.payload.caloriesPerRef).toBe(900);
        expect(okRes.payload.imageUrl).toBeUndefined();
      }
    });

    it('buildCommunityIngredientImageStoragePath và attachPublicImageToCommunityIngredientPayload hoạt động an toàn', () => {
      expect(buildCommunityIngredientImageStoragePath('user-1', 'comm-ing-1', 2)).toBe(
        'user-1/ing-comm-ing-1-v2.webp',
      );
      expect(() => buildCommunityIngredientImageStoragePath('../bad', 'comm-1')).toThrow();

      const basePayload: CommunityIngredientPayload = {
        name: 'Cá hồi Na Uy',
        unit: 'g',
        referenceAmount: 100,
        caloriesPerRef: 208,
        proteinPerRef: 20,
        carbsPerRef: 0,
        fatPerRef: 13,
        unitCategory: 'protein_meat',
        groceryCategory: 'meat_seafood',
        pricePerUnitVnd: 450,
        scalable: true,
      };
      const withImg = attachPublicImageToCommunityIngredientPayload(
        basePayload,
        'https://cdn.example.com/ing.webp',
      );
      expect(withImg.imageUrl).toBe('https://cdn.example.com/ing.webp');
      const stripped = attachPublicImageToCommunityIngredientPayload(withImg, 'blob:local');
      expect(stripped.imageUrl).toBeUndefined();
    });

    it('tham chiếu cố định phiên bản, gộp vào Kho nguyên liệu hiệu lực, lọc/sắp xếp và lưu cache cục bộ', async () => {
      const item: CommunityIngredientItem = {
        communityId: 'ci-1',
        ownerId: 'u2',
        status: 'active',
        latestVersion: 2,
        contributorName: 'Minh Anh',
        contributorAvatarUrl: 'https://example.com/a.jpg',
        updatedAt: '2026-12-09T10:00:00.000Z',
        payload: {
          name: 'Cá hồi Na Uy',
          unit: 'g',
          referenceAmount: 100,
          caloriesPerRef: 208,
          proteinPerRef: 20,
          carbsPerRef: 0,
          fatPerRef: 13,
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 450,
          scalable: true,
          imageUrl: 'https://cdn.example.com/salmon.webp',
        },
      };
      const ref = createCommunityIngredientReference(item, '2026-12-09T10:05:00.000Z');
      const cached = createCachedCommunityIngredient(item, '2026-12-09T10:05:00.000Z');

      expect(isCommunityIngredientLocalId(buildCommunityIngredientLocalId('ci-1'))).toBe(true);
      expect(hasAddedCommunityIngredient([ref], 'ci-1')).toBe(true);
      expect(findMissingCommunityIngredientRefs([ref], {})).toHaveLength(1);
      expect(findMissingCommunityIngredientRefs([ref], { 'ci-1': cached })).toHaveLength(0);

      const materialized = materializeCommunityIngredientItem(ref, cached);
      expect(materialized.id).toBe('comm_ing_ci-1');
      expect(materialized.origin).toBe('community');
      expect(resolveAddedCommunityIngredientItems([ref], { 'ci-1': cached })).toHaveLength(1);

      const effective = buildEffectiveIngredientCatalog([sampleIngredient], [ref], { 'ci-1': cached });
      expect(effective.map((i) => i.id)).toEqual(['comm_ing_ci-1', 'ing_custom_salmon']);

      const sorted = filterAndSortCommunityIngredients(
        [
          { ...item, communityId: 'ci-old', updatedAt: '2026-12-08T10:00:00.000Z' },
          item,
        ],
        'ca hoi',
      );
      expect(sorted.map((i) => i.communityId)).toEqual(['ci-1', 'ci-old']);

      const backing: Record<string, string> = {};
      const storage = {
        getItem: async (k: string) => backing[k] ?? null,
        setItem: async (k: string, v: string) => {
          backing[k] = v;
        },
      };
      await writeCommunityIngredientCache(storage, 'user:u1', { 'ci-1': cached });
      const loaded = await readCommunityIngredientCache(storage, 'user:u1');
      expect(loaded['ci-1']?.payload.name).toBe('Cá hồi Na Uy');
    });

    it('vòng đời update-available, removed, nutrition diff và fork-on-edit cho Nguyên liệu cộng đồng', () => {
      const ref = {
        communityId: 'ci-life',
        pinnedVersion: 1,
        contributorName: 'Bếp Nhà Minh',
        addedAt: '2026-12-09T09:00:00.000Z',
      };
      expect(getCheckableCommunityIngredientRefs([ref, { ...ref, communityId: 'ci-f', forked: true }])).toHaveLength(1);
      expect(
        resolveCommunityIngredientLifecycleStatus(ref, {
          communityId: 'ci-life',
          status: 'active',
          latestVersion: 2,
          updatedAt: '2026-12-09T10:00:00.000Z',
        }),
      ).toBe('update-available');
      expect(
        resolveCommunityIngredientLifecycleStatus(ref, {
          communityId: 'ci-life',
          status: 'archived',
          latestVersion: 1,
          updatedAt: '2026-12-09T10:00:00.000Z',
        }),
      ).toBe('removed');

      const marked = markCommunityIngredientRefsRemoved([ref], ['ci-life'], { 'ci-life': null });
      expect(marked.changed).toBe(true);
      expect(marked.refs[0].removed).toBe(true);

      const diff = computeCommunityIngredientNutritionDiff(
        {
          name: 'Cá hồi',
          caloriesPerRef: 200,
          proteinPerRef: 20,
          carbsPerRef: 0,
          fatPerRef: 12,
        },
        {
          name: 'Cá hồi Na Uy',
          caloriesPerRef: 220,
          proteinPerRef: 21.5,
          carbsPerRef: 0,
          fatPerRef: 14,
        },
      );
      expect(diff.nameChanged).toBe(true);
      expect(diff.calories.delta).toBe(20);
      expect(diff.protein.delta).toBe(1.5);

      const { forkedIngredient, forkedRef } = buildForkedCommunityIngredient(ref, sampleIngredient);
      expect(forkedIngredient.forkedFrom).toEqual({
        communityId: 'ci-life',
        contributorName: 'Bếp Nhà Minh',
      });
      expect(forkedRef.forked).toBe(true);
      expect(forkedRef.forkedIngredientId).toBe(sampleIngredient.id);
    });

    it('hàng đợi offline hỗ trợ publish/archive/dequeue nguyên liệu cộng đồng', async () => {
      const backing: Record<string, string> = {};
      const storage = {
        getItem: async (k: string) => backing[k] ?? null,
        setItem: async (k: string, v: string) => {
          backing[k] = v;
        },
      };
      let queue = await readPendingCommunityQueue(storage, 'user:u1');
      expect(queue.ingredientOps).toEqual([]);

      queue = enqueueCommunityIngredientPublish(queue, {
        ingredientId: 'ing_custom_salmon',
        communityId: 'ci-q1',
        payload: {
          name: 'Cá hồi',
          unit: 'g',
          referenceAmount: 100,
          caloriesPerRef: 208,
          proteinPerRef: 20,
          carbsPerRef: 0,
          fatPerRef: 13,
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 450,
          scalable: true,
        },
        sourceImageRef: 'media:ing:ing_custom_salmon',
      });
      await writePendingCommunityQueue(storage, 'user:u1', queue);
      let loaded = await readPendingCommunityQueue(storage, 'user:u1');
      expect(loaded.ingredientOps).toHaveLength(1);

      loaded = enqueueCommunityIngredientArchive(loaded, {
        ingredientId: 'ing_custom_salmon',
        communityId: 'ci-q1',
      });
      expect(loaded.ingredientOps).toHaveLength(1);
      expect(loaded.ingredientOps[0].kind).toBe('archive');

      loaded = dequeueCommunityIngredientOp(loaded, 'ci-q1');
      expect(loaded.ingredientOps).toHaveLength(0);
    });
  });

  describe('Báo cáo nội dung cộng đồng (Ticket 06)', () => {
    it('normalizeCommunityReportReason chuẩn hóa khoảng trắng, bỏ rỗng và giới hạn độ dài tối đa', () => {
      expect(normalizeCommunityReportReason(undefined)).toBeUndefined();
      expect(normalizeCommunityReportReason('   \n\t  ')).toBeUndefined();
      expect(normalizeCommunityReportReason('  Thông   tin   sai  ')).toBe('Thông tin sai');
      const longReason = 'a'.repeat(250);
      expect(normalizeCommunityReportReason(longReason)?.length).toBe(200);
    });

    it('canReportCommunityItem kiểm tra đúng điều kiện khách, tự báo cáo, báo cáo trùng và hợp lệ', () => {
      expect(
        canReportCommunityItem({
          currentUserId: null,
          ownerId: 'u2',
          targetId: 'comm-1',
          reportedIds: [],
        }),
      ).toEqual({ allowed: false, reason: 'guest' });

      expect(
        canReportCommunityItem({
          currentUserId: 'u1',
          ownerId: 'u1',
          targetId: 'comm-1',
          reportedIds: [],
        }),
      ).toEqual({ allowed: false, reason: 'own' });

      expect(
        canReportCommunityItem({
          currentUserId: 'u1',
          ownerId: 'u2',
          targetId: 'comm-1',
          reportedIds: ['comm-1'],
        }),
      ).toEqual({ allowed: false, reason: 'already-reported' });

      expect(
        canReportCommunityItem({
          currentUserId: 'u1',
          ownerId: 'u2',
          targetId: 'comm-1',
          reportedIds: ['comm-2'],
        }),
      ).toEqual({ allowed: true });
    });

    it('Nguyên liệu bị tự ẩn (hidden) giữ nguyên sử dụng bình thường, chỉ chuyển sang removed khi quản trị viên xác nhận vi phạm', () => {
      const ref = {
        communityId: 'ci-1',
        pinnedVersion: 1,
        contributorName: 'Minh Anh',
        addedAt: '2026-12-09T09:00:00.000Z',
      };
      expect(
        resolveCommunityIngredientLifecycleStatus(ref, {
          communityId: 'ci-1',
          status: 'hidden',
          latestVersion: 1,
          updatedAt: '2026-12-09T10:00:00.000Z',
        }),
      ).toBe('latest');

      const markedHidden = markCommunityIngredientRefsRemoved([ref], ['ci-1'], {
        'ci-1': {
          communityId: 'ci-1',
          status: 'hidden',
          latestVersion: 1,
          updatedAt: '2026-12-09T10:00:00.000Z',
        },
      });
      expect(markedHidden.changed).toBe(false);
      expect(markedHidden.refs[0].removed).toBeUndefined();

      const markedRemoved = markCommunityIngredientRefsRemoved([ref], ['ci-1'], {
        'ci-1': {
          communityId: 'ci-1',
          status: 'removed',
          latestVersion: 1,
          updatedAt: '2026-12-09T11:00:00.000Z',
        },
      });
      expect(markedRemoved.changed).toBe(true);
      expect(markedRemoved.refs[0].removed).toBe(true);
      expect(resolveCommunityIngredientLifecycleStatus(markedRemoved.refs[0])).toBe('removed');
    });
  });
});
