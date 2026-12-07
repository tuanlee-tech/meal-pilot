import { describe, expect, it } from 'vitest';
import { CUSTOM_FOOD_CONSTANTS } from '../../config/constants';
import { createBackupPayload, parseBackupPayload } from '../backup';
import {
  mergeFoodPool,
  validateCustomFoodInput,
  validateCustomIngredientDraft,
  validateFoodOverrideInput,
  type CustomFoodDraft,
  type CustomIngredientDraft,
} from '../custom-food';
import defaultFoodDb from '../../data/food-database.json';
import { createDefaultAppState, hydratePersistedAppState } from '../../storage/app-storage';
import type { FoodItem } from '../../types/domain';

function makeValidDraft(overrides: Partial<CustomFoodDraft> = {}): CustomFoodDraft {
  return {
    name: 'Ức gà áp chảo nhà làm',
    mealTypes: ['lunch', 'dinner'],
    cookingStyles: ['quick_10m'],
    isDryForLunch: true,
    baseCalories: 420,
    baseProtein: 45.24,
    baseCarbs: 12.36,
    baseFat: 18.14,
    prepNote: 'Áp chảo 5 phút mỗi mặt với ít dầu ô liu.',
    ...overrides,
  };
}

describe('custom-food core module', () => {
  it('validates a valid custom food draft, rounds macros to 0.1g, and assigns custom_ id prefix', () => {
    const result = validateCustomFoodInput(makeValidDraft(), () => 'abc123');
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.item.id).toBe(`${CUSTOM_FOOD_CONSTANTS.ID_PREFIX}abc123`);
    expect(result.item.name).toBe('Ức gà áp chảo nhà làm');
    expect(result.item.mealTypes).toEqual(['lunch', 'dinner']);
    expect(result.item.cookingStyles).toEqual(['quick_10m']);
    expect(result.item.isDryForLunch).toBe(true);
    expect(result.item.baseCalories).toBe(420);
    expect(result.item.baseProtein).toBe(45.2);
    expect(result.item.baseCarbs).toBe(12.4);
    expect(result.item.baseFat).toBe(18.1);
    expect(result.item.ingredients).toEqual([]);
  });

  it('rejects empty or whitespace-only name and names exceeding 80 characters', () => {
    const emptyRes = validateCustomFoodInput(makeValidDraft({ name: '   ' }));
    expect(emptyRes.ok).toBe(false);

    const tooLongRes = validateCustomFoodInput(
      makeValidDraft({ name: 'a'.repeat(CUSTOM_FOOD_CONSTANTS.MAX_NAME_LENGTH + 1) }),
    );
    expect(tooLongRes.ok).toBe(false);

    const maxOkRes = validateCustomFoodInput(
      makeValidDraft({ name: `  ${'a'.repeat(CUSTOM_FOOD_CONSTANTS.MAX_NAME_LENGTH)}  ` }),
    );
    expect(maxOkRes.ok).toBe(true);
  });

  it('rejects empty mealTypes list', () => {
    const res = validateCustomFoodInput(makeValidDraft({ mealTypes: [] }));
    expect(res.ok).toBe(false);
  });

  it('rejects calories outside 50..2000 or non-finite values, and accepts boundaries 50 and 2000', () => {
    expect(validateCustomFoodInput(makeValidDraft({ baseCalories: 49 })).ok).toBe(false);
    expect(validateCustomFoodInput(makeValidDraft({ baseCalories: 2001 })).ok).toBe(false);
    expect(validateCustomFoodInput(makeValidDraft({ baseCalories: Number.NaN })).ok).toBe(false);
    expect(validateCustomFoodInput(makeValidDraft({ baseCalories: Number.POSITIVE_INFINITY })).ok).toBe(false);

    expect(validateCustomFoodInput(makeValidDraft({ baseCalories: 50 })).ok).toBe(true);
    expect(validateCustomFoodInput(makeValidDraft({ baseCalories: 2000 })).ok).toBe(true);
  });

  it('rejects negative or non-finite macros and allows 0g macros', () => {
    expect(validateCustomFoodInput(makeValidDraft({ baseProtein: -0.1 })).ok).toBe(false);
    expect(validateCustomFoodInput(makeValidDraft({ baseCarbs: -1 })).ok).toBe(false);
    expect(validateCustomFoodInput(makeValidDraft({ baseFat: Number.NaN })).ok).toBe(false);

    const zeroMacros = validateCustomFoodInput(
      makeValidDraft({ baseProtein: 0, baseCarbs: 0, baseFat: 0 }),
    );
    expect(zeroMacros.ok).toBe(true);
  });

  it('preserves 1-decimal precision for P/C/F (e.g. 39.5, 47.2, 4.9)', () => {
    const res = validateCustomFoodInput(
      makeValidDraft({ baseProtein: 39.5, baseCarbs: 47.2, baseFat: 4.9 }),
      () => 'dec_1',
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.item.baseProtein).toBe(39.5);
    expect(res.item.baseCarbs).toBe(47.2);
    expect(res.item.baseFat).toBe(4.9);
  });

  it('saves valid multi-platform recipe bookmark URLs normalized (Facebook Reel, TikTok, YouTube, web)', () => {
    const urls = [
      '  https://www.facebook.com/reel/123456789012345  ',
      'https://www.tiktok.com/@chef/video/7123456789',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'http://cookpad.com/vn/cong-thuc/123',
    ];
    for (const rawUrl of urls) {
      const res = validateCustomFoodInput(makeValidDraft({ videoUrl: rawUrl }), () => 'url_1');
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      expect(res.item.videoUrl).toBe(new URL(rawUrl.trim()).toString());
    }
  });

  it('treats omitted or blank videoUrl as undefined', () => {
    const omittedRes = validateCustomFoodInput(makeValidDraft({ videoUrl: undefined }), () => 'blank_1');
    expect(omittedRes.ok).toBe(true);
    if (omittedRes.ok) {
      expect(omittedRes.item.videoUrl).toBeUndefined();
    }

    const blankRes = validateCustomFoodInput(makeValidDraft({ videoUrl: '   ' }), () => 'blank_2');
    expect(blankRes.ok).toBe(true);
    if (blankRes.ok) {
      expect(blankRes.item.videoUrl).toBeUndefined();
    }
  });

  it('rejects invalid or unsafe videoUrl values (not-a-url, javascript:, ftp:)', () => {
    const invalidUrls = ['not-a-url', 'javascript:alert(1)', 'ftp://example.com/recipe'];
    for (const badUrl of invalidUrls) {
      const res = validateCustomFoodInput(makeValidDraft({ videoUrl: badUrl }));
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.length).toBeGreaterThan(0);
      }
    }
  });

  it('merges customFoods before defaultFoods when non-empty and returns copy of defaultFoods when empty', () => {
    const defaultFoods: FoodItem[] = [
      {
        id: 'default_1',
        name: 'Phở gà',
        mealTypes: ['breakfast'],
        cookingStyles: ['vietnamese_trad'],
        isDryForLunch: false,
        baseCalories: 400,
        baseProtein: 30,
        baseCarbs: 50,
        baseFat: 8,
        prepNote: '',
        ingredients: [],
      },
    ];
    const customFoods: FoodItem[] = [
      {
        id: `${CUSTOM_FOOD_CONSTANTS.ID_PREFIX}1`,
        name: 'Trứng ốp la',
        mealTypes: ['breakfast'],
        cookingStyles: ['quick_10m'],
        isDryForLunch: false,
        baseCalories: 250,
        baseProtein: 18,
        baseCarbs: 2,
        baseFat: 18,
        prepNote: '',
        ingredients: [],
      },
    ];

    expect(mergeFoodPool(defaultFoods, [])).toEqual(defaultFoods);
    expect(mergeFoodPool(defaultFoods, [])).not.toBe(defaultFoods);

    const merged = mergeFoodPool(defaultFoods, customFoods);
    expect(merged).toHaveLength(2);
    expect(merged[0].id).toBe(`${CUSTOM_FOOD_CONSTANTS.ID_PREFIX}1`);
    expect(merged[1].id).toBe('default_1');
  });

  it('validates 0..n ingredients: rejects empty/too-long name, baseAmount <= 0, pricePerUnitVnd < 0, and non-finite numbers', () => {
    const baseIng: CustomIngredientDraft = {
      name: 'Ức gà tự chọn',
      baseAmount: 180,
      unit: 'g',
      unitCategory: 'protein_meat',
      groceryCategory: 'meat_seafood',
      pricePerUnitVnd: 110,
    };

    expect(
      validateCustomFoodInput(makeValidDraft({ ingredients: [{ ...baseIng, name: '   ' }] })).ok,
    ).toBe(false);

    expect(
      validateCustomFoodInput(
        makeValidDraft({
          ingredients: [
            { ...baseIng, name: 'a'.repeat(CUSTOM_FOOD_CONSTANTS.MAX_INGREDIENT_NAME_LENGTH + 1) },
          ],
        }),
      ).ok,
    ).toBe(false);

    expect(
      validateCustomFoodInput(makeValidDraft({ ingredients: [{ ...baseIng, baseAmount: 0 }] })).ok,
    ).toBe(false);
    expect(
      validateCustomFoodInput(makeValidDraft({ ingredients: [{ ...baseIng, baseAmount: -10 }] })).ok,
    ).toBe(false);
    expect(
      validateCustomFoodInput(
        makeValidDraft({ ingredients: [{ ...baseIng, baseAmount: Number.NaN }] }),
      ).ok,
    ).toBe(false);

    expect(
      validateCustomFoodInput(
        makeValidDraft({ ingredients: [{ ...baseIng, pricePerUnitVnd: -1 }] }),
      ).ok,
    ).toBe(false);
    expect(
      validateCustomFoodInput(
        makeValidDraft({ ingredients: [{ ...baseIng, pricePerUnitVnd: Number.POSITIVE_INFINITY }] }),
      ).ok,
    ).toBe(false);

    // 0 VNĐ is allowed
    const zeroPriceRes = validateCustomFoodInput(
      makeValidDraft({ ingredients: [{ ...baseIng, pricePerUnitVnd: 0 }] }),
      () => 'ing_zero_price',
    );
    expect(zeroPriceRes.ok).toBe(true);
    if (zeroPriceRes.ok) {
      expect(zeroPriceRes.item.ingredients).toHaveLength(1);
      expect(zeroPriceRes.item.ingredients[0].pricePerUnitVnd).toBe(0);
    }
  });

  it('assigns deterministic canonical ingredientId: reuses defaultFoodDb id on exact normalized name + unit match, otherwise uses ing_custom_<slug>_<unit>', () => {
    const res1 = validateCustomFoodInput(
      makeValidDraft({
        ingredients: [
          {
            name: '  ức gà phi lê (sống) ',
            baseAmount: 150,
            unit: 'g',
            unitCategory: 'protein_meat',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 110,
          },
          {
            name: 'Ức gà nhà mua',
            baseAmount: 180,
            unit: 'g',
            unitCategory: 'protein_meat',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 120,
          },
          {
            name: 'Ức gà nhà mua',
            baseAmount: 2,
            unit: 'piece',
            unitCategory: 'other',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 25000,
          },
        ],
      }),
      () => 'canon_1',
    );
    expect(res1.ok).toBe(true);
    if (!res1.ok) return;

    // Exact match with defaultFoodDb ("Ức gà phi lê (sống)", unit 'g') -> reuses 'ing_chicken_breast'
    expect(res1.item.ingredients[0].ingredientId).toBe('ing_chicken_breast');
    expect(res1.item.ingredients[0].name).toBe('ức gà phi lê (sống)');

    // Custom ingredient gets deterministic prefix + slug + unit
    expect(
      res1.item.ingredients[1].ingredientId.startsWith(CUSTOM_FOOD_CONSTANTS.INGREDIENT_ID_PREFIX),
    ).toBe(true);
    expect(res1.item.ingredients[1].ingredientId.endsWith('_g')).toBe(true);

    // Same name with different unit ('piece') must NOT collide with '_g'
    expect(res1.item.ingredients[2].ingredientId).not.toBe(res1.item.ingredients[1].ingredientId);
    expect(res1.item.ingredients[2].ingredientId.endsWith('_piece')).toBe(true);

    // Another dish with the same custom ingredient ("ức gà nhà mua", 'g') gets the exact same ingredientId
    const res2 = validateCustomFoodInput(
      makeValidDraft({
        ingredients: [
          {
            name: 'ức gà nhà mua',
            baseAmount: 200,
            unit: 'g',
            unitCategory: 'protein_meat',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 120,
          },
        ],
      }),
      () => 'canon_2',
    );
    expect(res2.ok).toBe(true);
    if (!res2.ok) return;
    expect(res2.item.ingredients[0].ingredientId).toBe(res1.item.ingredients[1].ingredientId);

    // Duplicate ingredients resolving to the same canonical id within one dish are rejected
    const dupRes = validateCustomFoodInput(
      makeValidDraft({
        ingredients: [
          {
            name: 'Ức gà nhà mua',
            baseAmount: 100,
            unit: 'g',
            unitCategory: 'protein_meat',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 120,
          },
          {
            name: 'ức gà nhà mua',
            baseAmount: 50,
            unit: 'g',
            unitCategory: 'protein_meat',
            groceryCategory: 'meat_seafood',
            pricePerUnitVnd: 120,
          },
        ],
      }),
    );
    expect(dupRes.ok).toBe(false);
  });
});

describe('customFoods storage hydration and backup round-trip', () => {
  it('hydrates legacy state without customFoods as empty array', () => {
    const defaultState = createDefaultAppState(new Date('2026-04-01T00:00:00.000Z'));
    const { customFoods: _omitted, ...legacyWithoutCustomFoods } = defaultState;

    const hydrated = hydratePersistedAppState(legacyWithoutCustomFoods);
    expect(hydrated).not.toBeNull();
    expect(hydrated?.customFoods).toEqual([]);
  });

  it('preserves customFoods across backup export and restore parse round-trip', () => {
    const validated = validateCustomFoodInput(makeValidDraft(), () => 'roundtrip_1');
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    const state = createDefaultAppState(new Date('2026-04-01T00:00:00.000Z'));
    state.customFoods = [validated.item];

    const payload = createBackupPayload(state, '2026-04-01T10:00:00.000Z');
    const parsed = parseBackupPayload(payload.json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.state.customFoods).toHaveLength(1);
    expect(parsed.state.customFoods[0]).toEqual(validated.item);
  });
});

describe('Wave 4a: extended ingredient fields and validateFoodOverrideInput', () => {
  it('preserves optional scalable, ingredientId, portionNote, calories, and macro fields on ingredient drafts', () => {
    const res = validateCustomIngredientDraft({
      ingredientId: 'ing_chicken_breast',
      name: 'Ức gà phi lê (sống)',
      portionNote: '~1,2 lòng bàn tay',
      baseAmount: 150,
      unit: 'g',
      unitCategory: 'protein_meat',
      groceryCategory: 'meat_seafood',
      pricePerUnitVnd: 110,
      calories: 173.4,
      proteinGrams: 34.54,
      carbsGrams: 0,
      fatGrams: 2.34,
      scalable: false,
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.ingredient).toEqual({
      ingredientId: 'ing_chicken_breast',
      name: 'Ức gà phi lê (sống)',
      portionNote: '~1,2 lòng bàn tay',
      baseAmount: 150,
      unit: 'g',
      unitCategory: 'protein_meat',
      groceryCategory: 'meat_seafood',
      pricePerUnitVnd: 110,
      calories: 173,
      proteinGrams: 34.5,
      carbsGrams: 0,
      fatGrams: 2.3,
      scalable: false,
    });
  });

  it('rejects negative or non-finite per-ingredient calories and macros', () => {
    const base: CustomIngredientDraft = {
      name: 'Ức gà',
      baseAmount: 100,
      unit: 'g',
      unitCategory: 'protein_meat',
      groceryCategory: 'meat_seafood',
      pricePerUnitVnd: 110,
    };

    expect(validateCustomIngredientDraft({ ...base, calories: -1 }).ok).toBe(false);
    expect(validateCustomIngredientDraft({ ...base, calories: Number.NaN }).ok).toBe(false);
    expect(validateCustomIngredientDraft({ ...base, proteinGrams: -0.1 }).ok).toBe(false);
    expect(validateCustomIngredientDraft({ ...base, carbsGrams: Number.POSITIVE_INFINITY }).ok).toBe(
      false,
    );
    expect(validateCustomIngredientDraft({ ...base, fatGrams: -5 }).ok).toBe(false);
  });

  it('validateFoodOverrideInput preserves baseFood.id, baseFood.imageUrl, and ingredient macros while allowing scalable override', () => {
    const baseFood = (defaultFoodDb as FoodItem[]).find(
      (f) => f.id === 'food_bf_mandu_kim_chi',
    )!;
    expect(baseFood).toBeDefined();
    expect(baseFood.imageUrl).toBeTruthy();

    const res = validateFoodOverrideInput(baseFood, {
      name: 'Mandu Kim Chi (Đậu hũ co giãn)',
      mealTypes: ['breakfast', 'dinner'],
      cookingStyles: ['quick_10m'],
      isDryForLunch: false,
      baseCalories: baseFood.baseCalories,
      baseProtein: baseFood.baseProtein,
      baseCarbs: baseFood.baseCarbs,
      baseFat: baseFood.baseFat,
      prepNote: 'Hấp 8 phút',
      videoUrl: baseFood.videoUrl,
      ingredients: baseFood.ingredients.map((ing) => ({
        ingredientId: ing.ingredientId,
        name: ing.name,
        portionNote: ing.portionNote,
        baseAmount: ing.baseAmount,
        unit: ing.unit,
        unitCategory: ing.unitCategory,
        groceryCategory: ing.groceryCategory,
        pricePerUnitVnd: ing.pricePerUnitVnd,
        calories: ing.calories,
        proteinGrams: ing.proteinGrams,
        carbsGrams: ing.carbsGrams,
        fatGrams: ing.fatGrams,
        scalable: ing.ingredientId === 'ing_silken_tofu',
      })),
    });

    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.item.id).toBe(baseFood.id);
    expect(res.item.imageUrl).toBe(baseFood.imageUrl);
    expect(res.item.name).toBe('Mandu Kim Chi (Đậu hũ co giãn)');
    expect(res.item.mealTypes).toEqual(['breakfast', 'dinner']);
    const tofu = res.item.ingredients.find((i) => i.ingredientId === 'ing_silken_tofu');
    expect(tofu?.scalable).toBe(true);
    expect(tofu?.calories).toBe(66);
    expect(tofu?.proteinGrams).toBe(6);
  });

  it('validateFoodOverrideInput preserves baseFood.ingredients when draft.ingredients is omitted and fills matching base macros if omitted on draft ingredient', () => {
    const baseFood = (defaultFoodDb as FoodItem[])[0];

    const omittedRes = validateFoodOverrideInput(baseFood, {
      name: `${baseFood.name} (sửa tên)`,
      mealTypes: baseFood.mealTypes,
      cookingStyles: baseFood.cookingStyles,
      isDryForLunch: baseFood.isDryForLunch,
      baseCalories: baseFood.baseCalories,
      baseProtein: baseFood.baseProtein,
      baseCarbs: baseFood.baseCarbs,
      baseFat: baseFood.baseFat,
      prepNote: baseFood.prepNote,
    });
    expect(omittedRes.ok).toBe(true);
    if (omittedRes.ok) {
      expect(omittedRes.item.id).toBe(baseFood.id);
      expect(omittedRes.item.ingredients).toEqual(baseFood.ingredients);
    }

    // Draft ingredients without explicit calories inherit matching baseFood ingredient macros
    const inheritedRes = validateFoodOverrideInput(baseFood, {
      name: `${baseFood.name} (khóa co giãn gà)`,
      mealTypes: baseFood.mealTypes,
      baseCalories: baseFood.baseCalories,
      baseProtein: baseFood.baseProtein,
      baseCarbs: baseFood.baseCarbs,
      baseFat: baseFood.baseFat,
      ingredients: baseFood.ingredients.map((ing) => ({
        ingredientId: ing.ingredientId,
        name: ing.name,
        baseAmount: ing.baseAmount,
        unit: ing.unit,
        unitCategory: ing.unitCategory,
        groceryCategory: ing.groceryCategory,
        pricePerUnitVnd: ing.pricePerUnitVnd,
        scalable: false,
      })),
    });
    expect(inheritedRes.ok).toBe(true);
    if (inheritedRes.ok) {
      expect(inheritedRes.item.ingredients[0].calories).toBe(baseFood.ingredients[0].calories);
      expect(inheritedRes.item.ingredients[0].proteinGrams).toBe(
        baseFood.ingredients[0].proteinGrams,
      );
      expect(inheritedRes.item.ingredients[0].scalable).toBe(false);
    }
  });

  it('validateFoodOverrideInput preserves custom imageUrl when omitted and overrides when provided', () => {
    const baseFood = (defaultFoodDb as FoodItem[])[0];
    const withCustomImg: FoodItem = { ...baseFood, imageUrl: `media:${baseFood.id}` };

    const kept = validateFoodOverrideInput(withCustomImg, {
      name: `${baseFood.name} (đổi tên)`,
      mealTypes: baseFood.mealTypes,
      baseCalories: baseFood.baseCalories,
      baseProtein: baseFood.baseProtein,
      baseCarbs: baseFood.baseCarbs,
      baseFat: baseFood.baseFat,
    });
    expect(kept.ok).toBe(true);
    if (kept.ok) {
      expect(kept.item.imageUrl).toBe(`media:${baseFood.id}`);
    }

    const cleared = validateFoodOverrideInput(withCustomImg, {
      name: baseFood.name,
      mealTypes: baseFood.mealTypes,
      baseCalories: baseFood.baseCalories,
      baseProtein: baseFood.baseProtein,
      baseCarbs: baseFood.baseCarbs,
      baseFat: baseFood.baseFat,
      imageUrl: null,
    });
    expect(cleared.ok).toBe(true);
    if (cleared.ok) {
      expect(cleared.item.imageUrl).toBeUndefined();
    }
  });
});
