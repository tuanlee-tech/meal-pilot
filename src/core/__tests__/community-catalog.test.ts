import { describe, expect, it } from 'vitest';
import type { CatalogIngredient, FoodItem } from '../../types/domain';
import {
  buildCommunityFoodPayload,
  dequeueCommunityFoodOp,
  enqueueCommunityFoodArchive,
  enqueueCommunityFoodPublish,
  enqueueCommunityProfileSync,
  generateCommunityId,
  getContributorInitial,
  markCommunityProfileSynced,
  readPendingCommunityQueue,
  resolveEffectivePublicProfile,
  validateCommunityDisplayName,
  writePendingCommunityQueue,
  type CommunityQueueStorageLike,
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
      expect(queue).toEqual({ profilePending: false, foodOps: [] });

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
      expect(afterDequeue).toEqual({ profilePending: false, foodOps: [] });
    });
  });
});
