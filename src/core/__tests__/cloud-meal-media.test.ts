import { describe, expect, it, vi } from 'vitest';
import bucketMigrationSql from '../../../supabase/migrations/20261207_create_meal_images_bucket.sql?raw';
import { createDefaultAppState } from '../../storage/app-storage';
import {
  buildCloudIngredientMediaRef,
  buildCloudMealMediaRef,
  buildIngredientImageStoragePath,
  buildMealImageStoragePath,
  CLOUD_MEAL_MEDIA_CONSTANTS,
  collectCloudIngredientMediaPaths,
  collectCloudMealMediaPaths,
  collectLocalOnlyIngredientMediaIds,
  collectLocalOnlyMealMediaFoodIds,
  dequeueMediaDelete,
  dequeueMediaUpload,
  enqueueMediaDelete,
  enqueueMediaUpload,
  isCloudIngredientMediaRef,
  isCloudMealMediaRef,
  isLocalOnlyIngredientMediaRef,
  isLocalOnlyMealMediaRef,
  isStorageNotFoundError,
  parseCloudIngredientMediaRef,
  parseCloudMealMediaRef,
  readPendingMealMediaQueue,
  resolveMediaQueueStorageKey,
  rewriteStateIngredientMediaRefs,
  rewriteStateMealMediaRefs,
  writePendingMealMediaQueue,
} from '../cloud-meal-media';

describe('cloud-meal-media (pure helpers & Storage RLS SQL)', () => {
  it('dựng và phân tích đường dẫn Storage <userId>/<foodId>.webp và khóa media:<userId>/<foodId>.webp', () => {
    expect(buildMealImageStoragePath('user-123', 'custom_pho')).toBe('user-123/custom_pho.webp');
    expect(buildCloudMealMediaRef('user-123', 'custom_pho')).toBe(
      'media:user-123/custom_pho.webp',
    );

    expect(parseCloudMealMediaRef('media:user-123/custom_pho.webp')).toEqual({
      userId: 'user-123',
      foodId: 'custom_pho',
      storagePath: 'user-123/custom_pho.webp',
    });

    expect(isCloudMealMediaRef('media:user-123/custom_pho.webp')).toBe(true);
    expect(isLocalOnlyMealMediaRef('media:user-123/custom_pho.webp')).toBe(false);

    expect(parseCloudMealMediaRef('media:custom_pho')).toBeNull();
    expect(isCloudMealMediaRef('media:custom_pho')).toBe(false);
    expect(isLocalOnlyMealMediaRef('media:custom_pho')).toBe(true);

    expect(parseCloudMealMediaRef('/meals/a-160w.webp')).toBeNull();
    expect(parseCloudMealMediaRef('https://cdn.example.com/a.webp')).toBeNull();
    expect(parseCloudMealMediaRef(undefined)).toBeNull();
    expect(parseCloudMealMediaRef('media:../evil/custom_1.webp')).toBeNull();
    expect(parseCloudMealMediaRef('media:user-1/sub/custom_1.webp')).toBeNull();

    expect(() => buildMealImageStoragePath('', 'custom_1')).toThrow();
    expect(() => buildMealImageStoragePath('user/1', 'custom_1')).toThrow();
    expect(() => buildMealImageStoragePath('user-1', '../custom_1')).toThrow();
  });

  it('thu thập local-only foodIds, cloud paths và rewriteStateMealMediaRefs bất biến', () => {
    const state = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    state.customFoods = [
      {
        id: 'custom_1',
        name: 'Cơm gà',
        mealTypes: ['lunch'],
        cookingStyles: ['quick_10m'],
        isDryForLunch: true,
        baseCalories: 500,
        baseProtein: 40,
        baseCarbs: 50,
        baseFat: 12,
        ingredients: [],
        prepNote: '',
        imageUrl: 'media:custom_1',
      },
    ];
    state.defaultFoodOverrides = {
      food_bf_banh_cuon_ga: {
        id: 'food_bf_banh_cuon_ga',
        name: 'Bánh cuốn gà',
        mealTypes: ['breakfast'],
        cookingStyles: ['vietnamese_trad'],
        isDryForLunch: false,
        baseCalories: 400,
        baseProtein: 25,
        baseCarbs: 48,
        baseFat: 10,
        ingredients: [],
        prepNote: '',
        imageUrl: 'media:u-9/food_bf_banh_cuon_ga.webp',
      },
    };
    state.days[0].meals[0] = {
      ...state.days[0].meals[0],
      foodId: 'custom_1',
      imageUrl: 'media:custom_1',
      isEmpty: false,
    };

    expect(collectLocalOnlyMealMediaFoodIds(state)).toEqual(['custom_1']);
    expect(collectCloudMealMediaPaths(state)).toEqual(['u-9/food_bf_banh_cuon_ga.webp']);

    const rewritten = rewriteStateMealMediaRefs(state, {
      'media:custom_1': 'media:u-1/custom_1.webp',
    });
    expect(rewritten.customFoods[0].imageUrl).toBe('media:u-1/custom_1.webp');
    expect(rewritten.days[0].meals[0].imageUrl).toBe('media:u-1/custom_1.webp');
    expect(state.customFoods[0].imageUrl).toBe('media:custom_1');
  });

  it('quản lý hàng đợi upload/delete offline theo scope và khử trùng lặp hợp lý', async () => {
    const backing = new Map<string, string>();
    const storage = {
      getItem: vi.fn(async (k: string) => backing.get(k) ?? null),
      setItem: vi.fn(async (k: string, v: string) => {
        backing.set(k, v);
      }),
    };

    expect(resolveMediaQueueStorageKey('user:u-1')).toBe(
      `${CLOUD_MEAL_MEDIA_CONSTANTS.QUEUE_KEY_PREFIX}user:u-1`,
    );

    let queue = await readPendingMealMediaQueue(storage, 'user:u-1');
    expect(queue).toEqual({ uploads: [], deletes: [] });

    queue = enqueueMediaDelete(queue, 'u-1/custom_1.webp');
    expect(queue).toEqual({ uploads: [], deletes: ['u-1/custom_1.webp'] });

    // Upload lại chính foodId đó -> gỡ khỏi deletes
    queue = enqueueMediaUpload(queue, 'custom_1', 'u-1');
    expect(queue).toEqual({ uploads: ['custom_1'], deletes: [] });

    // Xóa offline khi chưa kịp upload -> gỡ khỏi uploads và thêm vào deletes
    queue = enqueueMediaDelete(queue, 'u-1/custom_1.webp', 'custom_1');
    expect(queue).toEqual({ uploads: [], deletes: ['u-1/custom_1.webp'] });

    await writePendingMealMediaQueue(storage, 'user:u-1', queue);
    const reloaded = await readPendingMealMediaQueue(storage, 'user:u-1');
    expect(reloaded).toEqual({ uploads: [], deletes: ['u-1/custom_1.webp'] });

    expect(dequeueMediaDelete(reloaded, 'u-1/custom_1.webp')).toEqual({
      uploads: [],
      deletes: [],
    });
    expect(dequeueMediaUpload({ uploads: ['a', 'b'], deletes: [] }, 'a')).toEqual({
      uploads: ['b'],
      deletes: [],
    });
  });

  it('nhận diện lỗi not_found của Storage', () => {
    expect(isStorageNotFoundError('Object not found', 404)).toBe(true);
    expect(isStorageNotFoundError('The resource was not found')).toBe(true);
    expect(isStorageNotFoundError('Failed to fetch', 0)).toBe(false);
  });

  it('file migration SQL tạo bucket riêng tư meal-images và 4 policy RLS theo auth.uid()::text', () => {
    expect(bucketMigrationSql).toContain("values ('meal-images', 'meal-images', false, 524288, array['image/webp'])");
    expect(bucketMigrationSql).toContain('on storage.objects');
    expect(bucketMigrationSql).toContain('meal_images_select_own');
    expect(bucketMigrationSql).toContain('meal_images_insert_own');
    expect(bucketMigrationSql).toContain('meal_images_update_own');
    expect(bucketMigrationSql).toContain('meal_images_delete_own');
    expect(bucketMigrationSql).toContain('(storage.foldername(name))[1] = auth.uid()::text');
  });

  it('hỗ trợ khóa ảnh nguyên liệu media:ing:<id> và media:ing:<userId>/<id>.webp mà không lẫn với ảnh món ăn', () => {
    expect(buildIngredientImageStoragePath('u-1', 'ing_bo_sap')).toBe('u-1/ing--ing_bo_sap.webp');
    expect(buildCloudIngredientMediaRef('u-1', 'ing_bo_sap')).toBe(
      'media:ing:u-1/ing_bo_sap.webp',
    );
    expect(parseCloudIngredientMediaRef('media:ing:u-1/ing_bo_sap.webp')).toEqual({
      userId: 'u-1',
      ingredientId: 'ing_bo_sap',
      mediaId: 'ing--ing_bo_sap',
      storagePath: 'u-1/ing--ing_bo_sap.webp',
    });
    expect(isCloudIngredientMediaRef('media:ing:u-1/ing_bo_sap.webp')).toBe(true);
    expect(isLocalOnlyIngredientMediaRef('media:ing:ing_bo_sap')).toBe(true);
    expect(isLocalOnlyIngredientMediaRef('media:ing:u-1/ing_bo_sap.webp')).toBe(false);

    // Không bị nhầm sang ảnh món ăn
    expect(parseCloudMealMediaRef('media:ing:u-1/ing_bo_sap.webp')).toBeNull();
    expect(isLocalOnlyMealMediaRef('media:ing:ing_bo_sap')).toBe(false);

    const state = createDefaultAppState(new Date('2026-12-08T00:00:00.000Z'));
    state.ingredientCatalog = [
      ...state.ingredientCatalog,
      {
        id: 'ing_bo_sap',
        name: 'Bơ sáp',
        unit: 'g',
        referenceAmount: 100,
        caloriesPerRef: 160,
        proteinPerRef: 2,
        carbsPerRef: 8.5,
        fatPerRef: 14.7,
        unitCategory: 'veggie',
        groceryCategory: 'veggies_mushrooms',
        pricePerUnitVnd: 60,
        scalable: false,
        imageUrl: 'media:ing:ing_bo_sap',
        origin: 'custom',
      },
      {
        id: 'ing_ca_hoi',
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
        imageUrl: 'media:ing:u-1/ing_ca_hoi.webp',
        origin: 'custom',
      },
    ];

    expect(collectLocalOnlyIngredientMediaIds(state)).toEqual(['ing_bo_sap']);
    expect(collectCloudIngredientMediaPaths(state)).toEqual(['u-1/ing--ing_ca_hoi.webp']);

    const rewritten = rewriteStateIngredientMediaRefs(state, {
      'media:ing:ing_bo_sap': 'media:ing:u-1/ing_bo_sap.webp',
    });
    expect(rewritten.ingredientCatalog.find((i) => i.id === 'ing_bo_sap')?.imageUrl).toBe(
      'media:ing:u-1/ing_bo_sap.webp',
    );
  });
});
