import { describe, expect, it } from 'vitest';
import { NUTRITION_CONSTANTS, UNIT_CONSTANTS } from '../../config/constants';
import {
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
});
