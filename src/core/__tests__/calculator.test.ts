import { describe, expect, it } from 'vitest';
import { NUTRITION_CONSTANTS } from '../../config/constants';
import type { BodyProfileInput } from '../../types/domain';
import {
  calculateGanpuleBmr,
  calculateKatchMcArdleBmr,
  calculateMacroCalorieSplit,
  calculateNutritionPlan,
  calculateWeightMilestones,
  clampUnitRatio,
  classifyBmi,
  recalculateOnMilestoneCheck,
} from '../calculator';

describe('calculator (TC-01 .. TC-05)', () => {
  it('TC-01: tính chuẩn LBM, BMR, PAL, TDEE và Macro cho hồ sơ tiêu chuẩn 79kg (cut)', () => {
    const profile: BodyProfileInput = {
      weightKg: 79,
      bodyFatPct: 29.5,
      dailySteps: 7000,
      workoutsPerWeek: 3,
      goal: 'cut',
      targetWeightKg: 65,
    };

    const result = calculateNutritionPlan(profile);

    const expectedLbm = Math.round(79 * (1 - 29.5 / 100) * 10) / 10;
    const expectedBmr = Math.round(370 + 21.6 * expectedLbm);
    const expectedPal = Number(
      (
        NUTRITION_CONSTANTS.PAL_BASE +
        (7000 / 10000) * NUTRITION_CONSTANTS.PAL_MAX_STEPS_BONUS +
        (3 / 5) * NUTRITION_CONSTANTS.PAL_MAX_WORKOUT_BONUS
      ).toFixed(3),
    );
    const expectedTdee = Math.round(expectedBmr * expectedPal);
    const expectedCalories = expectedTdee - NUTRITION_CONSTANTS.DEFAULT_DEFICIT_KCAL;
    const expectedProtein = Math.round(expectedLbm * NUTRITION_CONSTANTS.PROTEIN_PER_KG_LBM);
    const expectedFat = Math.round(
      (expectedCalories * NUTRITION_CONSTANTS.FAT_CALORIE_RATIO) / 9,
    );
    const expectedCarbs = Math.round(
      (expectedCalories - expectedProtein * 4 - expectedFat * 9) / 4,
    );

    expect(result.lbmKg).toBe(expectedLbm);
    expect(result.bmr).toBe(expectedBmr);
    expect(result.pal).toBeCloseTo(expectedPal, 3);
    expect(result.tdee).toBe(expectedTdee);
    expect(result.targetCalories).toBe(expectedCalories);
    expect(result.proteinGrams).toBe(expectedProtein);
    expect(result.fatGrams).toBe(expectedFat);
    expect(result.carbsGrams).toBe(expectedCarbs);
  });

  it('TC-02: khóa sàn calo an toàn MIN_SAFE_CALORIES và sàn chất béo MIN_FAT_GRAMS', () => {
    const lightweightCutProfile: BodyProfileInput = {
      weightKg: 44,
      bodyFatPct: 22,
      dailySteps: 1000,
      workoutsPerWeek: 0,
      goal: 'cut',
    };

    const result = calculateNutritionPlan(lightweightCutProfile);

    expect(result.targetCalories).toBe(NUTRITION_CONSTANTS.MIN_SAFE_CALORIES);
    expect(result.fatGrams).toBeGreaterThanOrEqual(NUTRITION_CONSTANTS.MIN_FAT_GRAMS);
    expect(result.carbsGrams).toBeGreaterThanOrEqual(0);
  });

  it('TC-03: chặn biên tỷ lệ mỡ cơ thể trong khoảng [MIN_BODY_FAT_PCT, MAX_BODY_FAT_PCT]', () => {
    const tooLean = calculateNutritionPlan({
      weightKg: 70,
      bodyFatPct: 2,
      dailySteps: 5000,
      workoutsPerWeek: 2,
      goal: 'maintain',
    });

    const tooHighBf = calculateNutritionPlan({
      weightKg: 110,
      bodyFatPct: 72,
      dailySteps: 3000,
      workoutsPerWeek: 1,
      goal: 'cut',
    });

    expect(tooLean.clampedBodyFatPct).toBe(NUTRITION_CONSTANTS.MIN_BODY_FAT_PCT);
    expect(tooHighBf.clampedBodyFatPct).toBe(NUTRITION_CONSTANTS.MAX_BODY_FAT_PCT);
  });

  it('TC-04: chia 3 cột mốc giảm cân đều nhau từ 79kg về 65kg và đánh dấu mốc đã đạt', () => {
    const milestones = calculateWeightMilestones(79, 65, 74);

    expect(milestones).toHaveLength(3);
    expect(milestones[0]).toEqual({ stage: 1, targetKg: 74.3, reached: true });
    expect(milestones[1]).toEqual({ stage: 2, targetKg: 69.7, reached: false });
    expect(milestones[2]).toEqual({ stage: 3, targetKg: 65, reached: false });
  });

  it('TC-05: tự động cập nhật lại TDEE và khẩu phần calo khi người dùng chạm cột mốc cân nặng mới', () => {
    const startPlan = calculateNutritionPlan({
      weightKg: 79,
      bodyFatPct: 29.5,
      dailySteps: 7000,
      workoutsPerWeek: 3,
      goal: 'cut',
    });

    const checkResult = recalculateOnMilestoneCheck(
      {
        weightKg: 74,
        bodyFatPct: 27.5,
        dailySteps: 7000,
        workoutsPerWeek: 3,
        goal: 'cut',
        targetWeightKg: 65,
      },
      79,
      65,
    );

    expect(checkResult.milestoneReached?.stage).toBe(1);
    expect(checkResult.updatedPlan.tdee).toBeLessThan(startPlan.tdee);
    expect(checkResult.updatedPlan.targetCalories).toBeLessThan(startPlan.targetCalories);
  });

  it('TC-06: ước tính Body Fat từ BMI, tuổi và giới tính khi bodyFatPct = 0', () => {
    const malePlan = calculateNutritionPlan({
      sex: 'male',
      ageYears: 28,
      heightCm: 172,
      weightKg: 75,
      bodyFatPct: 0,
      dailySteps: 7000,
      workoutsPerWeek: 3,
      goal: 'cut',
    });

    const femalePlan = calculateNutritionPlan({
      sex: 'female',
      ageYears: 28,
      heightCm: 172,
      weightKg: 75,
      bodyFatPct: 0,
      dailySteps: 7000,
      workoutsPerWeek: 3,
      goal: 'cut',
    });

    expect(malePlan.bodyFatEstimated).toBe(true);
    expect(femalePlan.bodyFatEstimated).toBe(true);
    expect(malePlan.bmi).toBe(25.4);
    expect(femalePlan.clampedBodyFatPct).toBeGreaterThan(malePlan.clampedBodyFatPct);
    expect(femalePlan.tdee).toBeLessThan(malePlan.tdee);
  });

  it('TC-07: áp dụng deltaCalories, khóa sàn 1200 kcal và cập nhật LBM/Đạm theo referenceWeightKg/referenceBodyFatPct', () => {
    const profile: BodyProfileInput = {
      sex: 'male',
      ageYears: 28,
      heightCm: 172,
      weightKg: 79,
      bodyFatPct: 29.5,
      dailySteps: 7000,
      workoutsPerWeek: 3,
      goal: 'cut',
      targetWeightKg: 65,
    };

    const basePlan = calculateNutritionPlan(profile);
    const adjustedPlan = calculateNutritionPlan(profile, {
      deltaCalories: -200,
      lastRecalibratedAt: '2026-12-08',
      referenceWeightKg: 75,
      referenceBodyFatPct: 25,
    });

    expect(adjustedPlan.targetCalories).toBe(basePlan.targetCalories - 200);
    expect(adjustedPlan.tdee).toBe(basePlan.tdee);
    expect(adjustedPlan.lbmKg).toBe(56.3);
    expect(adjustedPlan.proteinGrams).toBe(Math.round(56.3 * NUTRITION_CONSTANTS.PROTEIN_PER_KG_LBM));

    const flooredPlan = calculateNutritionPlan(profile, {
      deltaCalories: -2000,
      lastRecalibratedAt: '2026-12-08',
      referenceWeightKg: 75,
      referenceBodyFatPct: 25,
    });
    expect(flooredPlan.targetCalories).toBe(NUTRITION_CONSTANTS.MIN_SAFE_CALORIES);
  });
});

describe('clampUnitRatio', () => {
  it('returns 0 for non-positive or non-finite total', () => {
    expect(clampUnitRatio(50, 0)).toBe(0);
    expect(clampUnitRatio(50, -3)).toBe(0);
    expect(clampUnitRatio(50, NaN)).toBe(0);
    expect(clampUnitRatio(50, Infinity)).toBe(0);
  });

  it('clamps ratio into [0, 1]', () => {
    expect(clampUnitRatio(30, 100)).toBe(0.3);
    expect(clampUnitRatio(150, 100)).toBe(1);
    expect(clampUnitRatio(-10, 100)).toBe(0);
  });
});

describe('Ganpule (2007) / Katch-McArdle auto-switch & BMI classification', () => {
  it('tính BMR theo Ganpule et al. (2007) khi bodyFatPct === 0 cho Nam và Nữ', () => {
    expect(calculateGanpuleBmr(70, 172, 28, 'male')).toBe(1572);
    expect(calculateGanpuleBmr(55, 160, 28, 'female')).toBe(1202);

    const malePlan = calculateNutritionPlan({
      sex: 'male',
      ageYears: 28,
      heightCm: 172,
      weightKg: 70,
      bodyFatPct: 0,
      dailySteps: 7000,
      workoutsPerWeek: 3,
      goal: 'maintain',
    });
    expect(malePlan.bodyFatEstimated).toBe(true);
    expect(malePlan.bmr).toBe(1572);

    const femalePlan = calculateNutritionPlan({
      sex: 'female',
      ageYears: 28,
      heightCm: 160,
      weightKg: 55,
      bodyFatPct: 0,
      dailySteps: 7000,
      workoutsPerWeek: 3,
      goal: 'maintain',
    });
    expect(femalePlan.bodyFatEstimated).toBe(true);
    expect(femalePlan.bmr).toBe(1202);
  });

  it('tự động chuyển sang Katch-McArdle khi bodyFatPct > 0', () => {
    const plan = calculateNutritionPlan({
      sex: 'male',
      ageYears: 28,
      heightCm: 172,
      weightKg: 70,
      bodyFatPct: 18,
      dailySteps: 7000,
      workoutsPerWeek: 3,
      goal: 'maintain',
    });

    expect(plan.bodyFatEstimated).toBe(false);
    expect(plan.bmr).toBe(calculateKatchMcArdleBmr(plan.lbmKg));
    expect(plan.bmr).toBe(Math.round(370 + 21.6 * plan.lbmKg));
    expect(plan.bmr).not.toBe(1572);
  });

  it('phân loại BMI theo ngưỡng 18.5 / 23.0 / 25.0 và cập nhật theo referenceWeightKg', () => {
    expect(classifyBmi(18.4)).toBe('underweight');
    expect(classifyBmi(18.5)).toBe('normal');
    expect(classifyBmi(22.9)).toBe('normal');
    expect(classifyBmi(23.0)).toBe('overweight');
    expect(classifyBmi(24.9)).toBe('overweight');
    expect(classifyBmi(25.0)).toBe('obese');

    const baseProfile: BodyProfileInput = {
      sex: 'male',
      ageYears: 28,
      heightCm: 170,
      weightKg: 74,
      bodyFatPct: 0,
      dailySteps: 7000,
      workoutsPerWeek: 3,
      goal: 'cut',
    };
    expect(calculateNutritionPlan(baseProfile).bmiCategory).toBe('obese');

    const adjustedPlan = calculateNutritionPlan(baseProfile, {
      deltaCalories: -100,
      lastRecalibratedAt: '2026-12-08',
      referenceWeightKg: 65,
      referenceBodyFatPct: 0,
    });
    expect(adjustedPlan.bmi).toBe(22.5);
    expect(adjustedPlan.bmiCategory).toBe('normal');
  });

  it('giữ khóa sàn an toàn 1200 kcal trên nhánh Ganpule (bodyFatPct === 0) kể cả khi có delta âm', () => {
    const lightFemale: BodyProfileInput = {
      sex: 'female',
      ageYears: 30,
      heightCm: 155,
      weightKg: 44,
      bodyFatPct: 0,
      dailySteps: 1000,
      workoutsPerWeek: 0,
      goal: 'cut',
    };

    expect(calculateNutritionPlan(lightFemale).targetCalories).toBe(
      NUTRITION_CONSTANTS.MIN_SAFE_CALORIES,
    );
    expect(
      calculateNutritionPlan(lightFemale, {
        deltaCalories: -300,
        lastRecalibratedAt: '2026-12-08',
        referenceWeightKg: 44,
        referenceBodyFatPct: 0,
      }).targetCalories,
    ).toBe(NUTRITION_CONSTANTS.MIN_SAFE_CALORIES);
  });

  it('calculateMacroCalorieSplit tính tỷ lệ % năng lượng Đạm/Tinh bột/Béo chuẩn xác', () => {
    const split = calculateMacroCalorieSplit(150, 200, 60);
    expect(split.proteinPct + split.carbsPct + split.fatPct).toBe(100);
    expect(split.proteinPct).toBe(31);
    expect(split.fatPct).toBe(28);
    expect(split.carbsPct).toBe(41);

    expect(calculateMacroCalorieSplit(0, 0, 0)).toEqual({
      proteinPct: 0,
      carbsPct: 0,
      fatPct: 0,
    });
  });
});
