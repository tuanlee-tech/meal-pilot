import { describe, expect, it } from 'vitest';
import { NUTRITION_CONSTANTS, RECALIBRATION_CONSTANTS } from '../../config/constants';
import type { BaselineCheckpoint, BodyProfileInput, MetabolicAdjustment } from '../../types/domain';
import {
  computeMetabolicRecalibration,
  createDefaultMetabolicAdjustment,
  evaluateRecalibrationEligibility,
  formatCalorieDelta,
} from '../recalibration';

const BASE_PROFILE: BodyProfileInput = {
  sex: 'male',
  ageYears: 28,
  heightCm: 172,
  weightKg: 80,
  bodyFatPct: 25,
  dailySteps: 7000,
  workoutsPerWeek: 3,
  goal: 'cut',
  targetWeightKg: 70,
};

const BASE_CHECKPOINT: BaselineCheckpoint = {
  weightKg: 80,
  bodyFatPct: 25,
  capturedAt: '2026-12-01',
  targetWeightKg: 70,
};

describe('recalibration eligibility (7-day cycle & >= 3 weigh-ins)', () => {
  it('trả về NO_CHECKPOINT khi chưa chốt Mốc khởi điểm', () => {
    const res = evaluateRecalibrationEligibility({
      baselineCheckpoint: null,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics: [
        { date: '2026-12-06', weightKg: 79.4 },
        { date: '2026-12-07', weightKg: 79.2 },
        { date: '2026-12-08', weightKg: 79.1 },
      ],
      currentDate: '2026-12-08',
    });

    expect(res.eligible).toBe(false);
    expect(res.reason).toBe('NO_CHECKPOINT');
    expect(res.daysRemaining).toBe(RECALIBRATION_CONSTANTS.MIN_CYCLE_DAYS);
    expect(res.weighInsRemaining).toBe(RECALIBRATION_CONSTANTS.MIN_WEIGH_INS_IN_WINDOW);
  });

  it('khóa nút khi chưa đủ 7 ngày kể từ Mốc khởi điểm dù đã cân >= 3 lần', () => {
    const res = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics: [
        { date: '2026-12-02', weightKg: 79.6 },
        { date: '2026-12-04', weightKg: 79.4 },
        { date: '2026-12-06', weightKg: 79.2 },
      ],
      currentDate: '2026-12-06',
    });

    expect(res.eligible).toBe(false);
    expect(res.reason).toBe('LOCKED');
    expect(res.daysElapsed).toBe(5);
    expect(res.daysRemaining).toBe(2);
    expect(res.weighInsCount).toBe(3);
    expect(res.weighInsRemaining).toBe(0);
  });

  it('khóa nút khi đủ >= 7 ngày nhưng dưới 3 lần cân trong cửa sổ 7 ngày gần nhất', () => {
    const res = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics: [
        { date: '2026-12-01', weightKg: 80 }, // ngày anchor không tính vào chu kỳ mới
        { date: '2026-12-05', weightKg: 79.5 },
        { date: '2026-12-08', weightKg: 79.1 },
      ],
      currentDate: '2026-12-08',
    });

    expect(res.eligible).toBe(false);
    expect(res.reason).toBe('LOCKED');
    expect(res.daysElapsed).toBe(7);
    expect(res.daysRemaining).toBe(0);
    expect(res.weighInsCount).toBe(2);
    expect(res.weighInsRemaining).toBe(1);
  });

  it('mở khóa khi đủ >= 7 ngày và >= 3 lần cân trong 7 ngày gần nhất, tính trung bình trượt và tốc độ tuần', () => {
    const res = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics: [
        { date: '2026-12-05', weightKg: 79.2, bodyFatPct: 24.5 },
        { date: '2026-12-07', weightKg: 79.0, bodyFatPct: 24.3 },
        { date: '2026-12-08', weightKg: 78.8, bodyFatPct: 24.1 },
      ],
      currentDate: '2026-12-08',
    });

    expect(res.eligible).toBe(true);
    expect(res.reason).toBe('READY');
    expect(res.daysRemaining).toBe(0);
    expect(res.weighInsRemaining).toBe(0);
    expect(res.rollingAvgWeightKg).toBe(79.0);
    expect(res.rollingAvgBodyFatPct).toBe(24.3);
    expect(res.weeklyRatePct).toBe(-1.25);
  });

  it('khóa lại sau khi đã hiệu chỉnh và chỉ đếm lần cân mới sau lastRecalibratedAt', () => {
    const adj: MetabolicAdjustment = {
      deltaCalories: 150,
      lastRecalibratedAt: '2026-12-08',
      referenceWeightKg: 79.0,
      referenceBodyFatPct: 24.3,
    };

    const res = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: adj,
      metrics: [
        { date: '2026-12-05', weightKg: 79.2 },
        { date: '2026-12-07', weightKg: 79.0 },
        { date: '2026-12-08', weightKg: 78.8 },
        { date: '2026-12-10', weightKg: 78.5 },
      ],
      currentDate: '2026-12-10',
    });

    expect(res.eligible).toBe(false);
    expect(res.daysElapsed).toBe(2);
    expect(res.daysRemaining).toBe(5);
    expect(res.weighInsCount).toBe(1);
    expect(res.weighInsRemaining).toBe(2);
  });

  it('gộp nhiều bản ghi cân trùng trong cùng một ngày thành 1 lần cân duy nhất (lấy bản ghi mới nhất trong ngày)', () => {
    const res = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics: [
        { date: '2026-12-08', weightKg: 79.6, bodyFatPct: 25.0 },
        { date: '2026-12-08', weightKg: 79.4, bodyFatPct: 24.8 },
        { date: '2026-12-08', weightKg: 79.2, bodyFatPct: 24.6 },
      ],
      currentDate: '2026-12-08',
    });

    expect(res.eligible).toBe(false);
    expect(res.reason).toBe('LOCKED');
    expect(res.weighInsCount).toBe(1);
    expect(res.weighInsRemaining).toBe(2);
    expect(res.rollingAvgWeightKg).toBe(79.2);
    expect(res.rollingAvgBodyFatPct).toBe(24.6);
  });

  it('formatCalorieDelta định dạng nhất quán dấu cộng/trừ và trạng thái giữ nguyên calo', () => {
    expect(formatCalorieDelta(150)).toBe('+150 kcal');
    expect(formatCalorieDelta(-200)).toBe('-200 kcal');
    expect(formatCalorieDelta(0)).toBe('giữ nguyên calo');
    expect(formatCalorieDelta(0, 'Giữ nguyên calo')).toBe('Giữ nguyên calo');
  });
});

describe('computeMetabolicRecalibration (Cut / Maintain / Bulk & 1200 kcal floor)', () => {
  it('Giảm mỡ giảm quá nhanh (> 0.8%/tuần): cộng bù 100-300 kcal để giữ cơ và cập nhật LBM/Đạm', () => {
    const metrics = [
      { date: '2026-12-05', weightKg: 78.7, bodyFatPct: 24.0 },
      { date: '2026-12-07', weightKg: 78.5, bodyFatPct: 24.0 },
      { date: '2026-12-08', weightKg: 78.3, bodyFatPct: 24.0 },
    ];
    const eligibility = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics,
      currentDate: '2026-12-08',
    });

    const result = computeMetabolicRecalibration({
      profile: BASE_PROFILE,
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      eligibility,
      currentDate: '2026-12-08',
    });

    expect(result.direction).toBe('increase');
    expect(result.stepCalories).toBeGreaterThanOrEqual(100);
    expect(result.stepCalories).toBeLessThanOrEqual(300);
    expect(result.nextAdjustment.deltaCalories).toBe(result.stepCalories);
    expect(result.nextAdjustment.lastRecalibratedAt).toBe('2026-12-08');
    expect(result.nextAdjustment.referenceWeightKg).toBe(78.5);
    expect(result.nextPlan.lbmKg).toBe(59.7);
    expect(result.nextPlan.proteinGrams).toBe(Math.round(59.7 * NUTRITION_CONSTANTS.PROTEIN_PER_KG_LBM));
  });

  it('Giảm mỡ chững hoặc tăng cân (< 0.5%/tuần hoặc dương): trừ 100-300 kcal', () => {
    const metrics = [
      { date: '2026-12-05', weightKg: 80.2 },
      { date: '2026-12-07', weightKg: 80.3 },
      { date: '2026-12-08', weightKg: 80.1 },
    ];
    const eligibility = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics,
      currentDate: '2026-12-08',
    });

    const result = computeMetabolicRecalibration({
      profile: BASE_PROFILE,
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      eligibility,
      currentDate: '2026-12-08',
    });

    expect(result.direction).toBe('decrease');
    expect(result.stepCalories).toBeLessThanOrEqual(-100);
    expect(result.stepCalories).toBeGreaterThanOrEqual(-300);
    expect(result.nextAdjustment.deltaCalories).toBe(result.stepCalories);
  });

  it('Giảm mỡ đúng dải 0.5-0.8%/tuần: giữ nguyên calo (on_track)', () => {
    const metrics = [
      { date: '2026-12-05', weightKg: 79.5 },
      { date: '2026-12-07', weightKg: 79.5 },
      { date: '2026-12-08', weightKg: 79.5 },
    ];
    const eligibility = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics,
      currentDate: '2026-12-08',
    });

    const result = computeMetabolicRecalibration({
      profile: BASE_PROFILE,
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      eligibility,
      currentDate: '2026-12-08',
    });

    expect(result.direction).toBe('on_track');
    expect(result.stepCalories).toBe(0);
  });

  it('Giữ cân (±0.2%/tuần): giảm ngoài biên -> cộng bù; tăng ngoài biên -> giảm trừ', () => {
    const maintainProfile: BodyProfileInput = { ...BASE_PROFILE, goal: 'maintain', targetWeightKg: 80 };
    const losingMetrics = [
      { date: '2026-12-05', weightKg: 79.2 },
      { date: '2026-12-07', weightKg: 79.2 },
      { date: '2026-12-08', weightKg: 79.2 },
    ];
    const eligLose = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics: losingMetrics,
      currentDate: '2026-12-08',
    });
    const resLose = computeMetabolicRecalibration({
      profile: maintainProfile,
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      eligibility: eligLose,
      currentDate: '2026-12-08',
    });
    expect(resLose.direction).toBe('increase');
    expect(resLose.stepCalories).toBeGreaterThanOrEqual(100);
    expect(resLose.stepCalories).toBeLessThanOrEqual(300);

    const gainingMetrics = [
      { date: '2026-12-05', weightKg: 80.6 },
      { date: '2026-12-07', weightKg: 80.6 },
      { date: '2026-12-08', weightKg: 80.6 },
    ];
    const eligGain = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics: gainingMetrics,
      currentDate: '2026-12-08',
    });
    const resGain = computeMetabolicRecalibration({
      profile: maintainProfile,
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      eligibility: eligGain,
      currentDate: '2026-12-08',
    });
    expect(resGain.direction).toBe('decrease');
    expect(resGain.stepCalories).toBeLessThanOrEqual(-100);
    expect(resGain.stepCalories).toBeGreaterThanOrEqual(-300);
  });

  it('Tăng cơ (+0.25% đến +0.4%/tuần): tăng chậm -> cộng bù; tăng nhanh -> giảm trừ; đúng dải -> on_track', () => {
    const bulkProfile: BodyProfileInput = { ...BASE_PROFILE, goal: 'bulk', targetWeightKg: 85 };

    const slowElig = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics: [
        { date: '2026-12-05', weightKg: 79.9 },
        { date: '2026-12-07', weightKg: 79.9 },
        { date: '2026-12-08', weightKg: 79.9 },
      ],
      currentDate: '2026-12-08',
    });
    const resSlow = computeMetabolicRecalibration({
      profile: bulkProfile,
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      eligibility: slowElig,
      currentDate: '2026-12-08',
    });
    expect(resSlow.direction).toBe('increase');
    expect(resSlow.stepCalories).toBeGreaterThanOrEqual(100);
    expect(resSlow.stepCalories).toBeLessThanOrEqual(300);

    const fastElig = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics: [
        { date: '2026-12-05', weightKg: 81.2 },
        { date: '2026-12-07', weightKg: 81.2 },
        { date: '2026-12-08', weightKg: 81.2 },
      ],
      currentDate: '2026-12-08',
    });
    const resFast = computeMetabolicRecalibration({
      profile: bulkProfile,
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      eligibility: fastElig,
      currentDate: '2026-12-08',
    });
    expect(resFast.direction).toBe('decrease');
    expect(resFast.stepCalories).toBeLessThanOrEqual(-100);
    expect(resFast.stepCalories).toBeGreaterThanOrEqual(-300);

    const trackElig = evaluateRecalibrationEligibility({
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics: [
        { date: '2026-12-05', weightKg: 80.25 },
        { date: '2026-12-07', weightKg: 80.25 },
        { date: '2026-12-08', weightKg: 80.25 },
      ],
      currentDate: '2026-12-08',
    });
    const resTrack = computeMetabolicRecalibration({
      profile: bulkProfile,
      baselineCheckpoint: BASE_CHECKPOINT,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      eligibility: trackElig,
      currentDate: '2026-12-08',
    });
    expect(resTrack.direction).toBe('on_track');
    expect(resTrack.stepCalories).toBe(0);
  });

  it('khóa sàn 1200 kcal và không tích lũy nợ calo âm vượt sàn', () => {
    const lightProfile: BodyProfileInput = {
      sex: 'female',
      ageYears: 30,
      heightCm: 155,
      weightKg: 48,
      bodyFatPct: 24,
      dailySteps: 2000,
      workoutsPerWeek: 1,
      goal: 'cut',
      targetWeightKg: 45,
    };
    const lightCheckpoint: BaselineCheckpoint = {
      weightKg: 48,
      bodyFatPct: 24,
      capturedAt: '2026-12-01',
      targetWeightKg: 45,
    };
    const elig = evaluateRecalibrationEligibility({
      baselineCheckpoint: lightCheckpoint,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      metrics: [
        { date: '2026-12-05', weightKg: 48.2 },
        { date: '2026-12-07', weightKg: 48.3 },
        { date: '2026-12-08', weightKg: 48.4 },
      ],
      currentDate: '2026-12-08',
    });

    const result = computeMetabolicRecalibration({
      profile: lightProfile,
      baselineCheckpoint: lightCheckpoint,
      metabolicAdjustment: createDefaultMetabolicAdjustment(),
      eligibility: elig,
      currentDate: '2026-12-08',
    });

    expect(result.nextPlan.targetCalories).toBe(NUTRITION_CONSTANTS.MIN_SAFE_CALORIES);
    expect(result.hitCalorieFloor).toBe(true);
    // Không tích lũy nợ âm sâu hơn mức cần thiết để chạm sàn 1200
    expect(result.nextAdjustment.deltaCalories).toBeGreaterThanOrEqual(-500);
  });
});
