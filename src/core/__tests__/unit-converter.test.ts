import { describe, expect, it } from 'vitest';
import { NUTRITION_CONSTANTS, UNIT_CONSTANTS } from '../../config/constants';
import {
  buildIngredientBreakdownRow,
  formatFriendlyUnit,
  formatMacroGrams,
  roundMacroToTenth,
  scalePortionByCalories,
} from '../unit-converter';

describe('unit-converter (TC-06 .. TC-09)', () => {
  it('TC-06: co giãn khẩu phần thịt theo targetCalories, làm tròn bội số MEAT_ROUND_STEP_G và khóa sàn MIN_MEAT_GRAMS', () => {
    const baseMeat = 160;
    const scaledUp = scalePortionByCalories(
      baseMeat,
      'protein_meat',
      NUTRITION_CONSTANTS.REFERENCE_BASE_CALORIES * 1.25,
    );
    expect(scaledUp % UNIT_CONSTANTS.MEAT_ROUND_STEP_G).toBe(0);
    expect(scaledUp).toBe(200);

    const scaledFloor = scalePortionByCalories(
      60,
      'protein_meat',
      NUTRITION_CONSTANTS.MIN_SAFE_CALORIES * 0.5,
    );
    expect(scaledFloor).toBe(UNIT_CONSTANTS.MIN_MEAT_GRAMS);
  });

  it('TC-07: quy đổi thịt/cá sang đơn vị lòng bàn tay chuẩn xác (120g = 1 lòng bàn tay)', () => {
    const onePalm = formatFriendlyUnit(UNIT_CONSTANTS.PALM_GRAMS_EQUIVALENT, 'protein_meat');
    const oneAndHalfPalm = formatFriendlyUnit(
      UNIT_CONSTANTS.PALM_GRAMS_EQUIVALENT * 1.5,
      'protein_meat',
    );

    expect(onePalm).toContain('1 lòng bàn tay');
    expect(onePalm).toContain(`${UNIT_CONSTANTS.PALM_GRAMS_EQUIVALENT}g`);
    expect(oneAndHalfPalm).toContain('1.5 lòng bàn tay');
    expect(oneAndHalfPalm).toContain('180g');
  });

  it('TC-08: quy đổi cơm sang chén lưng cơm / chén cơm dựa trên RICE_BOWL_GRAMS_EQUIVALENT', () => {
    const halfFullBowl = formatFriendlyUnit(120, 'carb_rice');
    const fullBowl = formatFriendlyUnit(UNIT_CONSTANTS.RICE_BOWL_GRAMS_EQUIVALENT, 'carb_rice');
    const oneAndHalfBowls = formatFriendlyUnit(
      UNIT_CONSTANTS.RICE_BOWL_GRAMS_EQUIVALENT * 1.5,
      'carb_rice',
    );

    expect(halfFullBowl).toContain('chén lưng cơm');
    expect(halfFullBowl).toContain('120g');
    expect(fullBowl).toContain('1 chén cơm');
    expect(oneAndHalfBowls).toContain('1.5 chén cơm');
  });

  it('TC-09: quy đổi trứng nguyên lòng đỏ và dầu ăn theo bước FAT_SPOON_STEP_ML', () => {
    const eggText = formatFriendlyUnit(2, 'egg');
    const oilText = formatFriendlyUnit(UNIT_CONSTANTS.FAT_SPOON_STEP_ML * 2, 'fat_oil');
    const scaledOil = scalePortionByCalories(
      UNIT_CONSTANTS.FAT_SPOON_STEP_ML,
      'fat_oil',
      NUTRITION_CONSTANTS.REFERENCE_BASE_CALORIES * 1.8,
    );

    expect(eggText).toContain('2 quả trứng nguyên lòng đỏ');
    expect(oilText).toContain('2 thìa cà phê dầu');
    expect(oilText).toContain(`${UNIT_CONSTANTS.FAT_SPOON_STEP_ML * 2}ml`);
    expect(scaledOil % UNIT_CONSTANTS.FAT_SPOON_STEP_ML).toBe(0);
    expect(scaledOil).toBeGreaterThanOrEqual(UNIT_CONSTANTS.FAT_SPOON_STEP_ML);
  });

  it('làm tròn và định dạng macro chính xác tới 1 chữ số thập phân (tránh nhiễu float IEEE-754)', () => {
    expect(UNIT_CONSTANTS.MACRO_DECIMAL_FACTOR).toBe(10);
    expect(roundMacroToTenth(39.0 + 47.2 + 35.7)).toBe(121.9);
    expect(roundMacroToTenth(4.94)).toBe(4.9);
    expect(roundMacroToTenth(4.95)).toBe(5);
    expect(formatMacroGrams(39)).toBe('39.0');
    expect(formatMacroGrams(47.24)).toBe('47.2');
    expect(formatMacroGrams(4.95)).toBe('5.0');
  });

  it('xây dựng dữ liệu bảng Định lượng & Macro nguyên liệu và khử lặp đơn vị trùng nhau', () => {
    const shrimpRow = buildIngredientBreakdownRow({
      ingredientId: 'ing_shrimp',
      name: 'Tôm thẻ bóc vỏ (sống)',
      portionNote: '~10-12 con vừa',
      baseAmount: 120,
      scaledAmount: 120,
      unit: 'g',
      unitCategory: 'protein_meat',
      groceryCategory: 'meat_seafood',
      pricePerUnitVnd: 180,
      friendlyDisplay: '1 lòng bàn tay (120g)',
      calories: 102,
      proteinGrams: 24,
      carbsGrams: 0,
      fatGrams: 0.6,
    });
    expect(shrimpRow).toEqual({
      ingredientId: 'ing_shrimp',
      name: 'Tôm thẻ bóc vỏ (sống)',
      amountLabel: '120g',
      portionLabel: '~10-12 con vừa',
      macros: {
        calories: 102,
        proteinText: '24.0g',
        carbsText: '0.0g',
        fatText: '0.6g',
        isProteinZero: false,
        isCarbsZero: true,
        isFatZero: false,
      },
    });

    const quailEggsRow = buildIngredientBreakdownRow({
      ingredientId: 'ing_quail_egg',
      name: 'Trứng cút luộc',
      portionNote: '5 quả',
      baseAmount: 5,
      scaledAmount: 5,
      unit: 'piece',
      unitCategory: 'egg',
      groceryCategory: 'meat_seafood',
      pricePerUnitVnd: 1200,
      friendlyDisplay: '5 quả trứng nguyên lòng đỏ',
      calories: 80,
      proteinGrams: 6.5,
      carbsGrams: 0.2,
      fatGrams: 5.5,
    });
    expect(quailEggsRow.amountLabel).toBe('5 quả');
    expect(quailEggsRow.portionLabel).toBeNull();

    const sauceRow = buildIngredientBreakdownRow({
      ingredientId: 'ing_teriyaki',
      name: 'Sốt Teriyaki',
      portionNote: '20 ml',
      baseAmount: 20,
      scaledAmount: 20,
      unit: 'ml',
      unitCategory: 'other',
      groceryCategory: 'sauces_spices',
      pricePerUnitVnd: 150,
      friendlyDisplay: '20g',
      calories: 26,
      proteinGrams: 1,
      carbsGrams: 5.5,
      fatGrams: 0,
    });
    expect(sauceRow.amountLabel).toBe('20ml');
    expect(sauceRow.portionLabel).toBeNull();

    const snackPotatoRow = buildIngredientBreakdownRow({
      ingredientId: 'ing_sweet_potato',
      name: 'Khoai lang luộc',
      baseAmount: 130,
      scaledAmount: 130,
      unit: 'g',
      unitCategory: 'other',
      groceryCategory: 'carbs_snacks',
      pricePerUnitVnd: 30,
      friendlyDisplay: '130g',
    });
    expect(snackPotatoRow.amountLabel).toBe('130g');
    expect(snackPotatoRow.portionLabel).toBeNull();
    expect(snackPotatoRow.macros).toBeNull();

    const customChickenRow = buildIngredientBreakdownRow({
      ingredientId: 'ing_custom_chicken',
      name: 'Ức gà tự chọn',
      baseAmount: 180,
      scaledAmount: 180,
      unit: 'g',
      unitCategory: 'protein_meat',
      groceryCategory: 'meat_seafood',
      pricePerUnitVnd: 110,
      friendlyDisplay: '1.5 lòng bàn tay (180g)',
    });
    expect(customChickenRow.portionLabel).toBe('1.5 lòng bàn tay (180g)');
    expect(customChickenRow.macros).toBeNull();
  });
});
