import { useMemo, useState } from 'react';
import { NUTRITION_CONSTANTS } from '../../config/constants';
import {
  BMI_CATEGORY_LABELS,
  calculateMacroCalorieSplit,
  calculateNutritionPlan,
  clamp,
} from '../../core/calculator';
import {
  nextOnboardingStep,
  prevOnboardingStep,
  validateOnboardingProfileStep,
  type OnboardingStep,
} from '../../core/onboarding-steps';
import { useAppStore } from '../../store/useAppStore';
import type {
  BiologicalSex,
  BodyProfileInput,
  CookingStyleFilter,
  GoalType,
  MealStructure,
} from '../../types/domain';

export function useOnboarding() {
  const initialProfile = useAppStore((s) => s.profile);
  const initialStructure = useAppStore((s) => s.mealStructure);
  const initialStyle = useAppStore((s) => s.cookingStyle);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const showToast = useAppStore((s) => s.showToast);
  const authUser = useAppStore((s) => s.authUser);

  const [step, setStep] = useState<OnboardingStep>(1);
  const [sex, setSex] = useState<BiologicalSex>(
    initialProfile.sex ?? NUTRITION_CONSTANTS.DEFAULT_SEX,
  );
  const [ageYears, setAgeYears] = useState(
    String(initialProfile.ageYears ?? NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS),
  );
  const [heightCm, setHeightCm] = useState(
    String(initialProfile.heightCm ?? NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM),
  );
  const [weightKg, setWeightKg] = useState(String(initialProfile.weightKg));
  const [targetWeightKg, setTargetWeightKg] = useState(
    String(initialProfile.targetWeightKg ?? NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG),
  );
  const [bodyFatPct, setBodyFatPct] = useState(
    initialProfile.bodyFatPct > 0 ? String(initialProfile.bodyFatPct) : '',
  );
  const [dailySteps, setDailySteps] = useState(String(initialProfile.dailySteps));
  const [workoutsPerWeek, setWorkoutsPerWeek] = useState(initialProfile.workoutsPerWeek);
  const [goal, setGoal] = useState<GoalType>(initialProfile.goal);

  const [mealStructure, setMealStructure] = useState<MealStructure>(initialStructure);
  const [cookingStyle, setCookingStyle] = useState<CookingStyleFilter>(initialStyle);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const draftProfile: BodyProfileInput = useMemo(
    () => ({
      sex,
      ageYears: Number(ageYears),
      heightCm: Number(heightCm),
      weightKg: Number(weightKg),
      bodyFatPct: bodyFatPct.trim() === '' ? 0 : Number(bodyFatPct),
      dailySteps: Math.max(0, Number(dailySteps) || 0),
      workoutsPerWeek,
      goal,
      targetWeightKg: Number(targetWeightKg),
    }),
    [sex, ageYears, heightCm, weightKg, bodyFatPct, dailySteps, workoutsPerWeek, goal, targetWeightKg],
  );

  const previewPlan = useMemo(
    () =>
      calculateNutritionPlan({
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
        weightKg:
          Number.isFinite(Number(weightKg)) && Number(weightKg) > 0
            ? Number(weightKg)
            : NUTRITION_CONSTANTS.DEFAULT_START_WEIGHT_KG,
        bodyFatPct: Math.max(0, Number(bodyFatPct) || 0),
        dailySteps: Math.max(0, Number(dailySteps) || 0),
        workoutsPerWeek,
        goal,
        targetWeightKg:
          Number.isFinite(Number(targetWeightKg)) && Number(targetWeightKg) > 0
            ? Number(targetWeightKg)
            : NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG,
      }),
    [sex, ageYears, heightCm, weightKg, bodyFatPct, dailySteps, workoutsPerWeek, goal, targetWeightKg],
  );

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

  const goNextFromStep1 = () => {
    setErrorMessage(null);
    setStep(2);
  };

  const goNextFromStep2 = () => {
    const validated = validateOnboardingProfileStep(draftProfile);
    if (!validated.ok) {
      setErrorMessage(validated.error);
      return;
    }
    setErrorMessage(null);
    setStep((prev) => nextOnboardingStep(prev));
  };

  const goBack = () => {
    setErrorMessage(null);
    setStep((prev) => prevOnboardingStep(prev));
  };

  const finishOnboarding = () => {
    const validated = validateOnboardingProfileStep(draftProfile);
    if (!validated.ok) {
      setErrorMessage(validated.error);
      setStep(2);
      return;
    }
    completeOnboarding({
      profile: draftProfile,
      mealStructure,
      cookingStyle,
    });
  };

  const notifyAuthPending = () => {
    showToast('Đăng nhập Google & Email sẽ được kết nối ở bước tiếp theo. Bạn có thể dùng Chế độ Khách ngay!', 'info');
  };

  return {
    step,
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
    mealStructure,
    setMealStructure,
    cookingStyle,
    setCookingStyle,
    previewPlan,
    macroSplit,
    bmiCategoryLabel,
    errorMessage,
    goNextFromStep1,
    goNextFromStep2,
    goBack,
    finishOnboarding,
    notifyAuthPending,
    authUser,
  };
}
