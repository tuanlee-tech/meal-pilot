import { NUTRITION_CONSTANTS } from '../config/constants';
import type {
  BiologicalSex,
  BmiCategory,
  BodyProfileInput,
  MacroCalorieSplit,
  MetabolicAdjustment,
  MilestoneCheckResult,
  NutritionPlanResult,
  WeightMilestone,
} from '../types/domain';

export const BMI_CATEGORY_LABELS: Record<BmiCategory, string> = {
  underweight: 'Thiếu cân',
  normal: 'Bình thường',
  overweight: 'Thừa cân',
  obese: 'Béo phì',
};

export function classifyBmi(bmi: number): BmiCategory {
  if (bmi < NUTRITION_CONSTANTS.BMI_UNDERWEIGHT_MAX) return 'underweight';
  if (bmi < NUTRITION_CONSTANTS.BMI_NORMAL_MAX) return 'normal';
  if (bmi < NUTRITION_CONSTANTS.BMI_OVERWEIGHT_MAX) return 'overweight';
  return 'obese';
}

export function calculateGanpuleBmr(
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: BiologicalSex,
): number {
  const sexFactor =
    sex === 'male'
      ? NUTRITION_CONSTANTS.GANPULE_SEX_MALE
      : NUTRITION_CONSTANTS.GANPULE_SEX_FEMALE;
  const mjPerDay =
    NUTRITION_CONSTANTS.GANPULE_INTERCEPT +
    NUTRITION_CONSTANTS.GANPULE_WEIGHT_COEFF * weightKg +
    NUTRITION_CONSTANTS.GANPULE_HEIGHT_COEFF * heightCm -
    NUTRITION_CONSTANTS.GANPULE_AGE_COEFF * ageYears -
    sexFactor;
  return Math.max(0, Math.round((mjPerDay * 1000) / NUTRITION_CONSTANTS.MJ_TO_KCAL_DIVISOR));
}

export function calculateKatchMcArdleBmr(lbmKg: number): number {
  return Math.max(
    0,
    Math.round(
      NUTRITION_CONSTANTS.KATCH_MCARDLE_BASE +
        NUTRITION_CONSTANTS.KATCH_MCARDLE_LBM_COEFF * lbmKg,
    ),
  );
}

export function calculateMacroCalorieSplit(
  proteinGrams: number,
  carbsGrams: number,
  fatGrams: number,
): MacroCalorieSplit {
  const proteinKcal = Math.max(0, proteinGrams) * 4;
  const carbsKcal = Math.max(0, carbsGrams) * 4;
  const fatKcal = Math.max(0, fatGrams) * 9;
  const totalKcal = proteinKcal + carbsKcal + fatKcal;
  if (totalKcal <= 0) {
    return { proteinPct: 0, carbsPct: 0, fatPct: 0 };
  }
  const proteinPct = Math.round((proteinKcal / totalKcal) * 100);
  const fatPct = Math.round((fatKcal / totalKcal) * 100);
  const carbsPct = Math.max(0, 100 - proteinPct - fatPct);
  return { proteinPct, carbsPct, fatPct };
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function clamp(value: number, min: number, max: number): number {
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

interface BodyCompositionMetrics {
  bmi: number;
  bodyFatEstimated: boolean;
  clampedBodyFatPct: number;
  lbmKg: number;
}

function computeBodyComposition(
  weightKg: number,
  bodyFatPct: number,
  ageYears: number,
  heightCm: number,
  sex: BiologicalSex,
): BodyCompositionMetrics {
  const bmi = round1(weightKg / Math.pow(heightCm / 100, 2));
  const bodyFatEstimated = !(bodyFatPct > 0);
  const rawBodyFatPct = bodyFatEstimated
    ? estimateBodyFatFromBmi(bmi, ageYears, sex)
    : bodyFatPct;

  const clampedBodyFatPct = clamp(
    rawBodyFatPct,
    NUTRITION_CONSTANTS.MIN_BODY_FAT_PCT,
    NUTRITION_CONSTANTS.MAX_BODY_FAT_PCT,
  );
  const lbmKg = round1(weightKg * (1 - clampedBodyFatPct / 100));

  return {
    bmi,
    bodyFatEstimated,
    clampedBodyFatPct,
    lbmKg,
  };
}

function computeBaseEnergyMetrics(profile: BodyProfileInput) {
  const sex = profile.sex ?? NUTRITION_CONSTANTS.DEFAULT_SEX;
  const ageYears = clamp(
    profile.ageYears ?? NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS,
    NUTRITION_CONSTANTS.MIN_AGE_YEARS,
    NUTRITION_CONSTANTS.MAX_AGE_YEARS,
  );
  const heightCm = clamp(
    profile.heightCm ?? NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM,
    NUTRITION_CONSTANTS.MIN_HEIGHT_CM,
    NUTRITION_CONSTANTS.MAX_HEIGHT_CM,
  );

  const baseComposition = computeBodyComposition(
    profile.weightKg,
    profile.bodyFatPct,
    ageYears,
    heightCm,
    sex,
  );
  const bmr = baseComposition.bodyFatEstimated
    ? calculateGanpuleBmr(profile.weightKg, heightCm, ageYears, sex)
    : calculateKatchMcArdleBmr(baseComposition.lbmKg);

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
  const rawBaseCalories =
    profile.goal === 'cut'
      ? tdee - NUTRITION_CONSTANTS.DEFAULT_DEFICIT_KCAL
      : profile.goal === 'bulk'
        ? tdee + NUTRITION_CONSTANTS.DEFAULT_BULK_SURPLUS_KCAL
        : tdee;

  return {
    sex,
    ageYears,
    heightCm,
    baseComposition,
    bmr,
    pal,
    tdee,
    rawBaseCalories,
  };
}

/**
 * Tính calo mục tiêu thô (chưa kẹp sàn an toàn và chưa cộng delta hiệu chỉnh) từ hồ sơ gốc.
 */
export function calculateBaseRawCalories(profile: BodyProfileInput): number {
  return computeBaseEnergyMetrics(profile).rawBaseCalories;
}

/**
 * Tính toán BMI, BMR (Katch-McArdle), PAL, TDEE, Calo mục tiêu (khóa sàn an toàn)
 * và phân bổ Macro chuẩn sinh học từ hồ sơ cơ thể (có thể kèm bộ hiệu chỉnh sinh học).
 */
export function calculateNutritionPlan(
  profile: BodyProfileInput,
  metabolicAdjustment?: MetabolicAdjustment | null,
): NutritionPlanResult {
  const { sex, ageYears, heightCm, baseComposition, bmr, pal, tdee, rawBaseCalories } =
    computeBaseEnergyMetrics(profile);

  const refWeightKg = metabolicAdjustment?.referenceWeightKg ?? profile.weightKg;
  const refBodyFatPct = metabolicAdjustment?.referenceBodyFatPct ?? profile.bodyFatPct;
  const effectiveComposition =
    refWeightKg === profile.weightKg && refBodyFatPct === profile.bodyFatPct
      ? baseComposition
      : computeBodyComposition(refWeightKg, refBodyFatPct, ageYears, heightCm, sex);

  const deltaCalories = metabolicAdjustment?.deltaCalories ?? 0;
  const targetCalories = Math.max(
    NUTRITION_CONSTANTS.MIN_SAFE_CALORIES,
    rawBaseCalories + deltaCalories,
  );
  const proteinGrams = Math.round(
    effectiveComposition.lbmKg * NUTRITION_CONSTANTS.PROTEIN_PER_KG_LBM,
  );
  const fatGrams = Math.max(
    NUTRITION_CONSTANTS.MIN_FAT_GRAMS,
    Math.round((targetCalories * NUTRITION_CONSTANTS.FAT_CALORIE_RATIO) / 9),
  );
  const carbsGrams = Math.max(
    0,
    Math.round((targetCalories - proteinGrams * 4 - fatGrams * 9) / 4),
  );

  return {
    bmi: effectiveComposition.bmi,
    bmiCategory: classifyBmi(effectiveComposition.bmi),
    bodyFatEstimated: effectiveComposition.bodyFatEstimated,
    clampedBodyFatPct: effectiveComposition.clampedBodyFatPct,
    lbmKg: effectiveComposition.lbmKg,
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
