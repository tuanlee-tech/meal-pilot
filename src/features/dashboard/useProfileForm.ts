import { useEffect, useMemo, useState } from 'react';
import { NUTRITION_CONSTANTS } from '../../config/constants';
import {
  BMI_CATEGORY_LABELS,
  calculateMacroCalorieSplit,
  calculateNutritionPlan,
  clamp,
} from '../../core/calculator';
import { formatCalorieDelta } from '../../core/recalibration';
import type {
  BaselineCheckpoint,
  BiologicalSex,
  BodyProfileInput,
  GoalType,
  MetabolicAdjustment,
  RecalibrationComputationResult,
} from '../../types/domain';

export interface UseProfileFormParams {
  opened?: boolean;
  profile: BodyProfileInput;
  baselineCheckpoint: BaselineCheckpoint | null;
  metabolicAdjustment: MetabolicAdjustment;
  recalibrationPreview: RecalibrationComputationResult | null;
  onSave: (nextProfile: BodyProfileInput) => void;
}

export function useProfileForm({
  opened = true,
  profile,
  baselineCheckpoint,
  metabolicAdjustment,
  recalibrationPreview,
  onSave,
}: UseProfileFormParams) {
  const [sex, setSex] = useState<BiologicalSex>(profile.sex ?? NUTRITION_CONSTANTS.DEFAULT_SEX);
  const [ageYears, setAgeYears] = useState(
    String(profile.ageYears ?? NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS),
  );
  const [heightCm, setHeightCm] = useState(
    String(profile.heightCm ?? NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM),
  );
  const [weightKg, setWeightKg] = useState(String(profile.weightKg));
  const [targetWeightKg, setTargetWeightKg] = useState(
    String(profile.targetWeightKg ?? NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG),
  );
  const [bodyFatPct, setBodyFatPct] = useState(String(profile.bodyFatPct || ''));
  const [dailySteps, setDailySteps] = useState(String(profile.dailySteps));
  const [workoutsPerWeek, setWorkoutsPerWeek] = useState(profile.workoutsPerWeek);
  const [goal, setGoal] = useState<GoalType>(profile.goal);

  const checkpointLocked = baselineCheckpoint !== null;
  const checkpointCapturedAt = baselineCheckpoint?.capturedAt ?? null;
  const checkpointWeightKg = baselineCheckpoint?.weightKg ?? null;
  const checkpointBodyFatPct = baselineCheckpoint?.bodyFatPct ?? null;

  useEffect(() => {
    if (opened || !checkpointLocked) {
      setSex(profile.sex ?? NUTRITION_CONSTANTS.DEFAULT_SEX);
      setAgeYears(String(profile.ageYears ?? NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS));
      setHeightCm(String(profile.heightCm ?? NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM));
      setWeightKg(String(checkpointWeightKg ?? profile.weightKg));
      setTargetWeightKg(
        String(profile.targetWeightKg ?? NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG),
      );
      const sourceBf = checkpointBodyFatPct ?? profile.bodyFatPct;
      setBodyFatPct(sourceBf > 0 ? String(sourceBf) : '');
      setDailySteps(String(profile.dailySteps));
      setWorkoutsPerWeek(profile.workoutsPerWeek);
      setGoal(profile.goal);
    }
  }, [
    opened,
    profile,
    checkpointLocked,
    checkpointCapturedAt,
    checkpointWeightKg,
    checkpointBodyFatPct,
  ]);

  const parsedBodyFat = baselineCheckpoint
    ? baselineCheckpoint.bodyFatPct
    : Math.max(0, Number(bodyFatPct) || 0);
  const effectiveWeightKg = baselineCheckpoint
    ? baselineCheckpoint.weightKg
    : Number(weightKg) || profile.weightKg;

  const previewPlan = useMemo(
    () =>
      calculateNutritionPlan(
        {
          sex,
          ageYears: Number(ageYears) || NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS,
          heightCm: Number(heightCm) || NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM,
          weightKg: effectiveWeightKg,
          bodyFatPct: parsedBodyFat,
          dailySteps: Number(dailySteps) || 0,
          workoutsPerWeek,
          goal,
          targetWeightKg:
            Number(targetWeightKg) || NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG,
        },
        metabolicAdjustment,
      ),
    [
      sex,
      ageYears,
      heightCm,
      effectiveWeightKg,
      parsedBodyFat,
      dailySteps,
      workoutsPerWeek,
      goal,
      targetWeightKg,
      metabolicAdjustment,
    ],
  );

  const submitProfile = () => {
    onSave({
      sex,
      ageYears: clamp(
        Number(ageYears) || NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS,
        NUTRITION_CONSTANTS.MIN_AGE_YEARS,
        NUTRITION_CONSTANTS.MAX_AGE_YEARS,
      ),
      heightCm: clamp(
        Number(heightCm) || NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM,
        NUTRITION_CONSTANTS.MIN_HEIGHT_CM,
        NUTRITION_CONSTANTS.MAX_HEIGHT_CM,
      ),
      weightKg: effectiveWeightKg,
      bodyFatPct: parsedBodyFat,
      dailySteps: Math.max(0, Number(dailySteps) || 0),
      workoutsPerWeek,
      goal,
      targetWeightKg:
        Number(targetWeightKg) || NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG,
    });
  };

  const isCheckpointLocked = baselineCheckpoint !== null;
  const deltaBadge =
    metabolicAdjustment.deltaCalories !== 0
      ? `${formatCalorieDelta(metabolicAdjustment.deltaCalories)} hiệu chỉnh`
      : null;

  const rateText =
    recalibrationPreview !== null
      ? `${recalibrationPreview.weeklyRatePct > 0 ? '+' : ''}${recalibrationPreview.weeklyRatePct}%/tuần`
      : '';

  const projectedStepText =
    recalibrationPreview !== null
      ? formatCalorieDelta(recalibrationPreview.stepCalories, 'Giữ nguyên calo')
      : '';

  const isAtCalorieFloor = previewPlan.targetCalories === NUTRITION_CONSTANTS.MIN_SAFE_CALORIES;
  const macroSplit = useMemo(
    () =>
      calculateMacroCalorieSplit(
        previewPlan.proteinGrams,
        previewPlan.carbsGrams,
        previewPlan.fatGrams,
      ),
    [previewPlan],
  );
  const bmiCategoryLabel = BMI_CATEGORY_LABELS[previewPlan.bmiCategory];
  const selectDailyStepPreset = (steps: number) => setDailySteps(String(steps));

  return {
    sex,
    setSex,
    ageYears,
    setAgeYears,
    heightCm,
    setHeightCm,
    weightKg,
    setWeightKg,
    targetWeightKg,
    setTargetWeightKg,
    bodyFatPct,
    setBodyFatPct,
    dailySteps,
    setDailySteps,
    selectDailyStepPreset,
    workoutsPerWeek,
    setWorkoutsPerWeek,
    goal,
    setGoal,
    previewPlan,
    macroSplit,
    bmiCategoryLabel,
    isCheckpointLocked,
    isAtCalorieFloor,
    deltaBadge,
    rateText,
    projectedStepText,
    submitProfile,
  };
}
