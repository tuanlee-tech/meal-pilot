import { NUTRITION_CONSTANTS, RECALIBRATION_CONSTANTS } from '../config/constants';
import type {
  BaselineCheckpoint,
  BodyProfileInput,
  GoalType,
  MetabolicAdjustment,
  RecalibrationComputationResult,
  RecalibrationDirection,
  RecalibrationEligibility,
  RecalibrationMetricSample,
} from '../types/domain';
import { calculateBaseRawCalories, calculateNutritionPlan, clamp, round1 } from './calculator';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DATE_PREFIX_PATTERN = /^(\d{4})-(\d{2})-(\d{2})/;

const GOAL_WEEKLY_RATE_BANDS: Record<GoalType, { minRatePct: number; maxRatePct: number }> = {
  cut: {
    minRatePct: -RECALIBRATION_CONSTANTS.CUT_MAX_WEEKLY_LOSS_PCT,
    maxRatePct: -RECALIBRATION_CONSTANTS.CUT_MIN_WEEKLY_LOSS_PCT,
  },
  maintain: {
    minRatePct: -RECALIBRATION_CONSTANTS.MAINTAIN_TOLERANCE_WEEKLY_PCT,
    maxRatePct: RECALIBRATION_CONSTANTS.MAINTAIN_TOLERANCE_WEEKLY_PCT,
  },
  bulk: {
    minRatePct: RECALIBRATION_CONSTANTS.BULK_MIN_WEEKLY_GAIN_PCT,
    maxRatePct: RECALIBRATION_CONSTANTS.BULK_MAX_WEEKLY_GAIN_PCT,
  },
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function parseCalendarDayUtcMs(isoDate: string): number | null {
  const match = ISO_DATE_PREFIX_PATTERN.exec(isoDate.trim());
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/**
 * Tạo giá trị mặc định cho bộ hiệu chỉnh sinh học khi mới khởi tạo hoặc đặt lại checkpoint.
 */
export function createDefaultMetabolicAdjustment(): MetabolicAdjustment {
  return {
    deltaCalories: 0,
    lastRecalibratedAt: null,
    referenceWeightKg: null,
    referenceBodyFatPct: null,
  };
}

/**
 * Định dạng độ lệch calo có dấu (`+150 kcal`, `-200 kcal`, hoặc nhãn giữ nguyên khi `0`).
 */
export function formatCalorieDelta(kcal: number, zeroLabel = 'giữ nguyên calo'): string {
  if (kcal > 0) return `+${kcal} kcal`;
  if (kcal < 0) return `${kcal} kcal`;
  return zeroLabel;
}

/**
 * Trả về ngày hiện tại theo múi giờ cục bộ ở định dạng `YYYY-MM-DD`.
 */
export function getLocalIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Kiểm tra điều kiện mở khóa Hiệu chỉnh sinh học (>= 7 ngày từ mốc gốc/lần hiệu chỉnh trước
 * và >= 3 bản ghi cân nặng trong cửa sổ 7 ngày gần nhất), đồng thời tính trung bình trượt.
 */
export function evaluateRecalibrationEligibility(params: {
  baselineCheckpoint: BaselineCheckpoint | null;
  metabolicAdjustment: MetabolicAdjustment;
  metrics: readonly RecalibrationMetricSample[];
  currentDate: string;
}): RecalibrationEligibility {
  const { baselineCheckpoint, metabolicAdjustment, metrics, currentDate } = params;

  if (!baselineCheckpoint) {
    return {
      eligible: false,
      reason: 'NO_CHECKPOINT',
      anchorDate: null,
      daysElapsed: 0,
      daysRemaining: RECALIBRATION_CONSTANTS.MIN_CYCLE_DAYS,
      weighInsCount: 0,
      weighInsRemaining: RECALIBRATION_CONSTANTS.MIN_WEIGH_INS_IN_WINDOW,
      rollingAvgWeightKg: null,
      rollingAvgBodyFatPct: null,
      previousReferenceWeightKg: null,
      weeklyRatePct: null,
    };
  }

  const anchorDate = metabolicAdjustment.lastRecalibratedAt ?? baselineCheckpoint.capturedAt;
  const anchorMs = parseCalendarDayUtcMs(anchorDate) ?? 0;
  const currentMs = parseCalendarDayUtcMs(currentDate) ?? anchorMs;

  const daysElapsed = Math.max(0, Math.floor((currentMs - anchorMs) / MS_PER_DAY));
  const daysRemaining = Math.max(0, RECALIBRATION_CONSTANTS.MIN_CYCLE_DAYS - daysElapsed);

  const windowStartMs = Math.max(
    currentMs - (RECALIBRATION_CONSTANTS.ROLLING_WINDOW_DAYS - 1) * MS_PER_DAY,
    anchorMs + MS_PER_DAY,
  );

  const latestSampleByDayMs = new Map<number, RecalibrationMetricSample>();
  for (const sample of metrics) {
    const sampleMs = parseCalendarDayUtcMs(sample.date);
    if (sampleMs !== null && sampleMs >= windowStartMs && sampleMs <= currentMs) {
      latestSampleByDayMs.set(sampleMs, sample);
    }
  }
  const recentMetrics = Array.from(latestSampleByDayMs.entries())
    .sort(([dayA], [dayB]) => dayA - dayB)
    .map(([, sample]) => sample);

  const weighInsCount = recentMetrics.length;
  const weighInsRemaining = Math.max(
    0,
    RECALIBRATION_CONSTANTS.MIN_WEIGH_INS_IN_WINDOW - weighInsCount,
  );
  const previousReferenceWeightKg =
    metabolicAdjustment.referenceWeightKg ?? baselineCheckpoint.weightKg;

  let rollingAvgWeightKg: number | null = null;
  let rollingAvgBodyFatPct: number | null = null;
  let weeklyRatePct: number | null = null;

  if (recentMetrics.length > 0 && previousReferenceWeightKg > 0) {
    const weightSum = recentMetrics.reduce((sum, item) => sum + item.weightKg, 0);
    rollingAvgWeightKg = round1(weightSum / recentMetrics.length);

    const validBfSamples = recentMetrics.filter(
      (item): item is RecalibrationMetricSample & { bodyFatPct: number } =>
        typeof item.bodyFatPct === 'number' && item.bodyFatPct > 0,
    );
    rollingAvgBodyFatPct =
      validBfSamples.length > 0
        ? round1(
            validBfSamples.reduce((sum, item) => sum + item.bodyFatPct, 0) / validBfSamples.length,
          )
        : (metabolicAdjustment.referenceBodyFatPct ?? baselineCheckpoint.bodyFatPct);

    const weeksElapsed = Math.max(1, daysElapsed / RECALIBRATION_CONSTANTS.MIN_CYCLE_DAYS);
    weeklyRatePct = round2(
      (((rollingAvgWeightKg - previousReferenceWeightKg) / previousReferenceWeightKg) * 100) /
        weeksElapsed,
    );
  }

  const eligible = daysRemaining === 0 && weighInsRemaining === 0;
  return {
    eligible,
    reason: eligible ? 'READY' : 'LOCKED',
    anchorDate,
    daysElapsed,
    daysRemaining,
    weighInsCount,
    weighInsRemaining,
    rollingAvgWeightKg,
    rollingAvgBodyFatPct,
    previousReferenceWeightKg,
    weeklyRatePct,
  };
}

/**
 * Tính mức bù/trừ calo (100-300 kcal/lần), giữ khóa sàn 1200 kcal và cập nhật LBM/Đạm mới
 * khi đối chiếu tốc độ thay đổi cân nặng trung bình trượt với mục tiêu chiến lược.
 */
export function computeMetabolicRecalibration(params: {
  profile: BodyProfileInput;
  baselineCheckpoint: BaselineCheckpoint;
  metabolicAdjustment: MetabolicAdjustment;
  eligibility: RecalibrationEligibility;
  currentDate: string;
}): RecalibrationComputationResult {
  const { profile, baselineCheckpoint, metabolicAdjustment, eligibility, currentDate } = params;

  const rollingAvgWeightKg =
    eligibility.rollingAvgWeightKg ??
    metabolicAdjustment.referenceWeightKg ??
    baselineCheckpoint.weightKg;
  const rollingAvgBodyFatPct =
    eligibility.rollingAvgBodyFatPct ??
    metabolicAdjustment.referenceBodyFatPct ??
    baselineCheckpoint.bodyFatPct;
  const previousReferenceWeightKg =
    eligibility.previousReferenceWeightKg ?? baselineCheckpoint.weightKg;
  const weeklyRatePct = eligibility.weeklyRatePct ?? 0;

  const band = GOAL_WEEKLY_RATE_BANDS[profile.goal];
  let direction: RecalibrationDirection = 'on_track';
  let gapPct = 0;

  if (weeklyRatePct < band.minRatePct) {
    direction = 'increase';
    gapPct = band.minRatePct - weeklyRatePct;
  } else if (weeklyRatePct > band.maxRatePct) {
    direction = 'decrease';
    gapPct = weeklyRatePct - band.maxRatePct;
  }

  let stepCalories = 0;
  if (direction !== 'on_track') {
    const rawStep =
      (gapPct / 100) *
      previousReferenceWeightKg *
      (RECALIBRATION_CONSTANTS.KCAL_PER_KG_BODY_WEIGHT / 7) *
      RECALIBRATION_CONSTANTS.DAMPING_FACTOR;
    const roundedMagnitude =
      Math.round(rawStep / RECALIBRATION_CONSTANTS.ADJUSTMENT_ROUND_STEP_KCAL) *
      RECALIBRATION_CONSTANTS.ADJUSTMENT_ROUND_STEP_KCAL;
    const clampedMagnitude = clamp(
      roundedMagnitude,
      RECALIBRATION_CONSTANTS.MIN_ADJUSTMENT_STEP_KCAL,
      RECALIBRATION_CONSTANTS.MAX_ADJUSTMENT_STEP_KCAL,
    );
    stepCalories = direction === 'increase' ? clampedMagnitude : -clampedMagnitude;
  }

  const baseRawCalories = calculateBaseRawCalories(profile);
  const uncappedDelta = metabolicAdjustment.deltaCalories + stepCalories;
  let nextDeltaCalories = uncappedDelta;

  if (stepCalories < 0) {
    const minAllowedDelta = Math.min(
      metabolicAdjustment.deltaCalories,
      NUTRITION_CONSTANTS.MIN_SAFE_CALORIES - baseRawCalories,
    );
    nextDeltaCalories = Math.max(minAllowedDelta, uncappedDelta);
  }

  const nextAdjustment: MetabolicAdjustment = {
    deltaCalories: nextDeltaCalories,
    lastRecalibratedAt: currentDate.slice(0, 10),
    referenceWeightKg: rollingAvgWeightKg,
    referenceBodyFatPct: rollingAvgBodyFatPct,
  };

  const nextPlan = calculateNutritionPlan(profile, nextAdjustment);
  const hitCalorieFloor =
    nextPlan.targetCalories === NUTRITION_CONSTANTS.MIN_SAFE_CALORIES &&
    baseRawCalories + uncappedDelta <= NUTRITION_CONSTANTS.MIN_SAFE_CALORIES;

  return {
    direction,
    stepCalories,
    weeklyRatePct,
    rollingAvgWeightKg,
    rollingAvgBodyFatPct,
    hitCalorieFloor,
    nextAdjustment,
    nextPlan,
  };
}
