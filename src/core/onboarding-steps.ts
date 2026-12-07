import { NUTRITION_CONSTANTS } from '../config/constants';
import type { BodyProfileInput } from '../types/domain';

export type OnboardingStep = 1 | 2 | 3;

export type ValidateOnboardingProfileResult =
  | { ok: true }
  | { ok: false; error: string };

/**
 * Kiểm tra hợp lệ thông số Hồ sơ cơ thể ở Bước 2 của Luồng khởi tạo ban đầu.
 */
export function validateOnboardingProfileStep(
  profile: BodyProfileInput,
): ValidateOnboardingProfileResult {
  const age = profile.ageYears ?? NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS;
  if (
    !Number.isFinite(age) ||
    age < NUTRITION_CONSTANTS.MIN_AGE_YEARS ||
    age > NUTRITION_CONSTANTS.MAX_AGE_YEARS
  ) {
    return {
      ok: false,
      error: `Tuổi phải từ ${NUTRITION_CONSTANTS.MIN_AGE_YEARS} đến ${NUTRITION_CONSTANTS.MAX_AGE_YEARS} năm.`,
    };
  }

  const height = profile.heightCm ?? NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM;
  if (
    !Number.isFinite(height) ||
    height < NUTRITION_CONSTANTS.MIN_HEIGHT_CM ||
    height > NUTRITION_CONSTANTS.MAX_HEIGHT_CM
  ) {
    return {
      ok: false,
      error: `Chiều cao phải từ ${NUTRITION_CONSTANTS.MIN_HEIGHT_CM} đến ${NUTRITION_CONSTANTS.MAX_HEIGHT_CM} cm.`,
    };
  }

  if (!Number.isFinite(profile.weightKg) || profile.weightKg < 30 || profile.weightKg > 250) {
    return { ok: false, error: 'Cân nặng hiện tại phải từ 30 đến 250 kg.' };
  }

  const targetWeight = profile.targetWeightKg ?? NUTRITION_CONSTANTS.DEFAULT_TARGET_WEIGHT_KG;
  if (!Number.isFinite(targetWeight) || targetWeight < 30 || targetWeight > 250) {
    return { ok: false, error: 'Cân nặng mục tiêu phải từ 30 đến 250 kg.' };
  }

  if (!Number.isFinite(profile.bodyFatPct) || profile.bodyFatPct < 0 || profile.bodyFatPct > 65) {
    return { ok: false, error: 'Tỷ lệ mỡ cơ thể phải từ 0 đến 65%.' };
  }

  return { ok: true };
}

export function nextOnboardingStep(step: OnboardingStep): OnboardingStep {
  return step < 3 ? ((step + 1) as OnboardingStep) : 3;
}

export function prevOnboardingStep(step: OnboardingStep): OnboardingStep {
  return step > 1 ? ((step - 1) as OnboardingStep) : 1;
}
