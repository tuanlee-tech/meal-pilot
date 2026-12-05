import { NUTRITION_CONSTANTS } from '../config/constants';
import type {
  BiologicalSex,
  BodyProfileInput,
  MilestoneCheckResult,
  NutritionPlanResult,
  WeightMilestone,
} from '../types/domain';

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Chuẩn hóa tỷ lệ [0, 1] an toàn cho thanh tiến độ khi tổng <= 0 hoặc không hữu hạn.
 */
export function clampUnitRatio(value: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(value)) {
    return 0;
  }
  return clamp(value / total, 0, 1);
}

/**
 * Ước tính tỷ lệ mỡ cơ thể (%) theo công thức Deurenberg dựa trên BMI, tuổi và giới tính
 * khi người dùng chưa đo trực tiếp Body Fat.
 */
export function estimateBodyFatFromBmi(
  bmi: number,
  ageYears: number,
  sex: BiologicalSex,
): number {
  const sexFactor = sex === 'male' ? 1 : 0;
  return round1(1.2 * bmi + 0.23 * ageYears - 10.8 * sexFactor - 5.4);
}

/**
 * Tính toán BMI, BMR (Katch-McArdle), PAL, TDEE, Calo mục tiêu (khóa sàn an toàn)
 * và phân bổ Macro chuẩn sinh học từ hồ sơ cơ thể.
 */
export function calculateNutritionPlan(profile: BodyProfileInput): NutritionPlanResult {
  const sex = profile.sex ?? NUTRITION_CONSTANTS.DEFAULT_SEX;
  const ageYears = clamp(profile.ageYears ?? NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS, 14, 90);
  const heightCm = clamp(profile.heightCm ?? NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM, 120, 230);

  const bmi = round1(profile.weightKg / Math.pow(heightCm / 100, 2));
  const bodyFatEstimated = !(profile.bodyFatPct > 0);
  const rawBodyFatPct = bodyFatEstimated
    ? estimateBodyFatFromBmi(bmi, ageYears, sex)
    : profile.bodyFatPct;

  const clampedBodyFatPct = clamp(
    rawBodyFatPct,
    NUTRITION_CONSTANTS.MIN_BODY_FAT_PCT,
    NUTRITION_CONSTANTS.MAX_BODY_FAT_PCT,
  );
  const lbmKg = round1(profile.weightKg * (1 - clampedBodyFatPct / 100));
  const bmr = Math.round(370 + 21.6 * lbmKg);

  const stepsBonus = Math.min(
    NUTRITION_CONSTANTS.PAL_MAX_STEPS_BONUS,
    Math.max(0, (profile.dailySteps / 10000) * NUTRITION_CONSTANTS.PAL_MAX_STEPS_BONUS),
  );
  const workoutBonus = Math.min(
    NUTRITION_CONSTANTS.PAL_MAX_WORKOUT_BONUS,
    Math.max(0, (profile.workoutsPerWeek / 5) * NUTRITION_CONSTANTS.PAL_MAX_WORKOUT_BONUS),
  );
  const pal = Number((NUTRITION_CONSTANTS.PAL_BASE + stepsBonus + workoutBonus).toFixed(3));

  const tdee = Math.round(bmr * pal);
  const rawCalories =
    profile.goal === 'cut'
      ? tdee - NUTRITION_CONSTANTS.DEFAULT_DEFICIT_KCAL
      : profile.goal === 'bulk'
        ? tdee + NUTRITION_CONSTANTS.DEFAULT_BULK_SURPLUS_KCAL
        : tdee;

  const targetCalories = Math.max(NUTRITION_CONSTANTS.MIN_SAFE_CALORIES, rawCalories);
  const proteinGrams = Math.round(lbmKg * NUTRITION_CONSTANTS.PROTEIN_PER_KG_LBM);
  const fatGrams = Math.max(
    NUTRITION_CONSTANTS.MIN_FAT_GRAMS,
    Math.round((targetCalories * NUTRITION_CONSTANTS.FAT_CALORIE_RATIO) / 9),
  );
  const carbsGrams = Math.max(
    0,
    Math.round((targetCalories - proteinGrams * 4 - fatGrams * 9) / 4),
  );

  return {
    bmi,
    bodyFatEstimated,
    clampedBodyFatPct,
    lbmKg,
    bmr,
    pal,
    tdee,
    targetCalories,
    proteinGrams,
    fatGrams,
    carbsGrams,
  };
}

/**
 * Chia lộ trình cân nặng thành 3 cột mốc đều nhau và đánh dấu mốc đã đạt.
 */
export function calculateWeightMilestones(
  startWeightKg: number,
  targetWeightKg: number,
  currentWeightKg: number,
): WeightMilestone[] {
  const isLossGoal = targetWeightKg <= startWeightKg;
  const step = (targetWeightKg - startWeightKg) / 3;
  const stages: Array<1 | 2 | 3> = [1, 2, 3];

  return stages.map((stage) => {
    const targetKg = stage === 3 ? round1(targetWeightKg) : round1(startWeightKg + step * stage);
    const reached = isLossGoal ? currentWeightKg <= targetKg : currentWeightKg >= targetKg;
    return { stage, targetKg, reached };
  });
}

/**
 * Kiểm tra chạm cột mốc cân nặng mới và tự động tính lại khẩu phần TDEE/Macro.
 */
export function recalculateOnMilestoneCheck(
  profile: BodyProfileInput,
  startWeightKg: number,
  targetWeightKg: number,
): MilestoneCheckResult {
  const milestones = calculateWeightMilestones(startWeightKg, targetWeightKg, profile.weightKg);
  const milestoneReached = [...milestones].reverse().find((m) => m.reached) ?? null;
  const updatedPlan = calculateNutritionPlan(profile);

  return {
    milestoneReached,
    updatedPlan,
  };
}
