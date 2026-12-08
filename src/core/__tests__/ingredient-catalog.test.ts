import { describe, expect, it } from 'vitest';
import defaultFoodDb from '../../data/food-database.json';
import type { FoodItem } from '../../types/domain';
import {
  buildDefaultIngredientCatalog,
  computeIngredientNutritionForAmount,
  filterCatalogIngredients,
  formatIngredientRefLabel,
  getIngredientMarketUnitLabel,
  getIngredientReferenceAmount,
  migrateLegacyIngredientData,
  normalizeNutritionToRef,
  validateCatalogIngredientDraft,
} from '../ingredient-catalog';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

describe('ingredient-catalog (TDD — Kho nguyên liệu dùng chung)', () => {
  it('xác định referenceAmount chuẩn (100 cho g/ml, 1 cho piece) và quy đổi dinh dưỡng', () => {
    expect(getIngredientReferenceAmount('g')).toBe(100);
    expect(getIngredientReferenceAmount('ml')).toBe(100);
    expect(getIngredientReferenceAmount('piece')).toBe(1);

    expect(formatIngredientRefLabel('g')).toBe('100g');
    expect(formatIngredientRefLabel('ml')).toBe('100ml');
    expect(formatIngredientRefLabel('piece')).toBe('1 đơn vị');

    expect(getIngredientMarketUnitLabel('g')).toBe('kg');
    expect(getIngredientMarketUnitLabel('ml')).toBe('lít');
    expect(getIngredientMarketUnitLabel('piece', 'egg')).toBe('quả');
    expect(getIngredientMarketUnitLabel('piece', 'other')).toBe('đơn vị');

    // 150g ức gà có 173 kcal, 34.5g đạm, 0g tinh bột, 2.3g béo -> 100g = 115 kcal, 23g P, 0g C, 1.5g F
    const per100 = normalizeNutritionToRef({
      amount: 150,
      unit: 'g',
      calories: 173,
      proteinGrams: 34.5,
      carbsGrams: 0,
      fatGrams: 2.3,
    });
    expect(per100).toEqual({
      referenceAmount: 100,
      caloriesPerRef: 115,
      proteinPerRef: 23,
      carbsPerRef: 0,
      fatPerRef: 1.5,
    });

    // Tính ngược cho 200g
    const sampleIng: import('../../types/domain').CatalogIngredient = {
      id: 'ing_chicken_breast',
      name: 'Ức gà',
      unit: 'g',
      referenceAmount: 100,
      caloriesPerRef: 115,
      proteinPerRef: 23,
      carbsPerRef: 0,
      fatPerRef: 1.5,
      unitCategory: 'protein_meat',
      groceryCategory: 'meat_seafood',
      pricePerUnitVnd: 110,
      scalable: true,
      origin: 'default',
    };
    const computed = computeIngredientNutritionForAmount(sampleIng, 200);
    expect(computed).toEqual({
      calories: 230,
      proteinGrams: 46,
      carbsGrams: 0,
      fatGrams: 3,
    });
  });

  it('khởi tạo đủ 69 nguyên liệu gốc từ food-database.json với mốc chuẩn và cờ scalable', () => {
    const catalog = buildDefaultIngredientCatalog(DEFAULT_FOODS);
    expect(catalog).toHaveLength(69);

    const chicken = catalog.find((i) => i.id === 'ing_chicken_breast')!;
    expect(chicken).toBeDefined();
    expect(chicken.origin).toBe('default');
    expect(chicken.referenceAmount).toBe(100);
    expect(chicken.caloriesPerRef).toBe(115);
    expect(chicken.proteinPerRef).toBe(23);
    expect(chicken.scalable).toBe(true);

    const egg = catalog.find((i) => i.id === 'ing_egg');
    if (egg) {
      expect(egg.unit).toBe('piece');
      expect(egg.referenceAmount).toBe(1);
    }
  });

  it('validateCatalogIngredientDraft kiểm tra hợp lệ, tự gán referenceAmount và tránh trùng id', () => {
    const invalidName = validateCatalogIngredientDraft({
      name: '   ',
      unit: 'g',
      caloriesPerRef: 100,
      proteinPerRef: 10,
      carbsPerRef: 0,
      fatPerRef: 2,
      unitCategory: 'protein_meat',
      groceryCategory: 'meat_seafood',
      pricePerUnitVnd: 100,
    });
    expect(invalidName.ok).toBe(false);

    const valid = validateCatalogIngredientDraft(
      {
        name: 'Cá hồi Na Uy',
        unit: 'g',
        caloriesPerRef: 208,
        proteinPerRef: 20.4,
        carbsPerRef: 0,
        fatPerRef: 13.4,
        unitCategory: 'protein_meat',
        groceryCategory: 'meat_seafood',
        pricePerUnitVnd: 450,
        imageUrl: 'media:ing:ing_custom_ca_hoi_na_uy_g',
      },
      { existingIds: ['ing_custom_ca_hoi_na_uy_g'] },
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.ingredient.id).not.toBe('ing_custom_ca_hoi_na_uy_g');
      expect(valid.ingredient.id.startsWith('ing_custom_ca_hoi_na_uy_g')).toBe(true);
      expect(valid.ingredient.referenceAmount).toBe(100);
      expect(valid.ingredient.origin).toBe('custom');
      expect(valid.ingredient.scalable).toBe(true);
      expect(valid.ingredient.imageUrl).toBe('media:ing:ing_custom_ca_hoi_na_uy_g');
    }
  });

  it('migrateLegacyIngredientData áp dụng customPrices, trích xuất nguyên liệu customFoods và chuyển manualGroceryItems sang extraGroceryItems', () => {
    const migrated = migrateLegacyIngredientData({
      defaultFoods: DEFAULT_FOODS,
      customPrices: { ing_chicken_breast: 145 },
      customFoods: [
        {
          id: 'custom_salad',
          name: 'Salad bơ',
          mealTypes: ['lunch'],
          cookingStyles: ['quick_10m'],
          isDryForLunch: false,
          baseCalories: 240,
          baseProtein: 4,
          baseCarbs: 12,
          baseFat: 20,
          prepNote: '',
          ingredients: [
            {
              ingredientId: 'ing_custom_bo_sap_g',
              name: 'Bơ sáp',
              baseAmount: 150,
              unit: 'g',
              unitCategory: 'veggie',
              groceryCategory: 'veggies_mushrooms',
              pricePerUnitVnd: 60,
              calories: 240,
              proteinGrams: 3,
              carbsGrams: 12,
              fatGrams: 21,
            },
          ],
        },
      ],
      manualGroceryItems: [
        {
          id: 'manual_1',
          name: 'Nước tương Tamari',
          category: 'sauces_spices',
          costVnd: 45000,
          batch: 1,
          checked: true,
        },
      ],
    });

    expect(migrated.ingredientCatalog.length).toBe(71);
    const chicken = migrated.ingredientCatalog.find((i) => i.id === 'ing_chicken_breast')!;
    expect(chicken.pricePerUnitVnd).toBe(145);

    const avocado = migrated.ingredientCatalog.find((i) => i.id === 'ing_custom_bo_sap_g')!;
    expect(avocado.origin).toBe('custom');
    expect(avocado.caloriesPerRef).toBe(160);
    expect(avocado.fatPerRef).toBe(14);

    expect(migrated.extraGroceryItems).toHaveLength(1);
    expect(migrated.extraGroceryItems[0]).toMatchObject({
      id: 'manual_1',
      amount: 1,
      batch: 1,
      checked: true,
    });
    expect(migrated.manualGroceryItems).toEqual([]);
  });

  it('filterCatalogIngredients tìm kiếm tiếng Việt không dấu và lọc theo nhóm đi chợ / nguồn', () => {
    const catalog = buildDefaultIngredientCatalog(DEFAULT_FOODS);
    const chickenMatches = filterCatalogIngredients(catalog, { query: 'uc ga' });
    expect(chickenMatches.some((i) => i.id === 'ing_chicken_breast')).toBe(true);

    const seafood = filterCatalogIngredients(catalog, { category: 'meat_seafood' });
    expect(seafood.every((i) => i.groceryCategory === 'meat_seafood')).toBe(true);
    expect(seafood.length).toBeGreaterThan(0);
  });

  it('migrateLegacyIngredientData tự sinh nguyên liệu tổng hợp cho Món của tôi cũ chưa có nguyên liệu chi tiết', () => {
    const migrated = migrateLegacyIngredientData({
      defaultFoods: DEFAULT_FOODS,
      customFoods: [
        {
          id: 'custom_legacy_no_ing',
          name: 'Cơm tấm sườn bì cũ',
          mealTypes: ['lunch'],
          cookingStyles: ['vietnamese_trad'],
          isDryForLunch: true,
          baseCalories: 620,
          baseProtein: 34.5,
          baseCarbs: 72,
          baseFat: 20.5,
          prepNote: '',
          ingredients: [],
        },
      ],
    });

    expect(migrated.customFoods).toHaveLength(1);
    const migratedDish = migrated.customFoods[0];
    expect(migratedDish.ingredients).toHaveLength(1);
    expect(migratedDish.ingredients[0].ingredientId).toBe('ing_legacy_custom_legacy_no_ing');
    expect(migratedDish.baseCalories).toBe(620);
    expect(migratedDish.baseProtein).toBe(34.5);

    const syntheticIng = migrated.ingredientCatalog.find(
      (i) => i.id === 'ing_legacy_custom_legacy_no_ing',
    );
    expect(syntheticIng).toBeDefined();
    expect(syntheticIng?.caloriesPerRef).toBe(620);
    expect(syntheticIng?.proteinPerRef).toBe(34.5);
  });

  it('cả 69 nguyên liệu gốc đều có imageUrl /ingredients/*.webp và backfill an toàn cho catalog cũ', () => {
    const catalog = buildDefaultIngredientCatalog(DEFAULT_FOODS);
    expect(catalog).toHaveLength(69);
    for (const ing of catalog) {
      expect(ing.imageUrl).toBe(`/ingredients/${ing.id}.webp`);
    }

    const migrated = migrateLegacyIngredientData({
      defaultFoods: DEFAULT_FOODS,
      existingCatalog: [
        {
          id: 'ing_chicken_breast',
          name: 'Ức gà phi lê (sống)',
          unit: 'g',
          referenceAmount: 100,
          caloriesPerRef: 115,
          proteinPerRef: 23,
          carbsPerRef: 0,
          fatPerRef: 1.5,
          unitCategory: 'protein_meat',
          groceryCategory: 'meat_seafood',
          pricePerUnitVnd: 110,
          scalable: true,
          origin: 'default',
        },
        {
          id: 'ing_egg',
          name: 'Trứng gà nguyên quả',
          unit: 'piece',
          referenceAmount: 1,
          caloriesPerRef: 72,
          proteinPerRef: 6.3,
          carbsPerRef: 0.4,
          fatPerRef: 4.8,
          unitCategory: 'egg',
          groceryCategory: 'eggs_dairy_tofu',
          pricePerUnitVnd: 3500,
          scalable: true,
          imageUrl: 'media:ing:ing_egg',
          origin: 'default',
        },
      ],
    });

    const backfilledChicken = migrated.ingredientCatalog.find((i) => i.id === 'ing_chicken_breast')!;
    expect(backfilledChicken.imageUrl).toBe('/ingredients/ing_chicken_breast.webp');

    const customEgg = migrated.ingredientCatalog.find((i) => i.id === 'ing_egg')!;
    expect(customEgg.imageUrl).toBe('media:ing:ing_egg');
  });
});
