import { NUTRITION_CONSTANTS, UNIT_CONSTANTS } from '../config/constants';
import type { IngredientUnitCategory } from '../types/domain';

function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/**
 * Làm tròn chỉ số macro tới 1 chữ số thập phân để khớp bảng chuẩn và tránh sai số float IEEE-754.
 */
export function roundMacroToTenth(value: number): number {
  return Math.round(value * UNIT_CONSTANTS.MACRO_DECIMAL_FACTOR) / UNIT_CONSTANTS.MACRO_DECIMAL_FACTOR;
}

/**
 * Định dạng chỉ số macro (gram) cố định 1 chữ số thập phân (ví dụ "39.0", "47.2").
 */
export function formatMacroGrams(value: number): string {
  return roundMacroToTenth(value).toFixed(1);
}

/**
 * Định dạng khối lượng/số lượng nguyên liệu kèm đơn vị chuẩn (`g`, `ml`, `quả`).
 */
export function formatIngredientAmount(amount: number, unit: 'g' | 'ml' | 'piece'): string {
  return `${amount}${unit === 'piece' ? ' quả' : unit}`;
}

function formatHalfStep(value: number): string {
  const stepped = Math.max(0.5, Math.round(value * 2) / 2);
  return Number.isInteger(stepped) ? String(stepped) : stepped.toFixed(1);
}

/**
 * Co giãn định lượng nguyên liệu theo Calo mục tiêu so với mức chuẩn 1750 kcal,
 * áp dụng bước làm tròn thực tế và khóa sàn an toàn.
 */
export function scalePortionByCalories(
  baseAmount: number,
  unitCategory: IngredientUnitCategory,
  targetCalories: number,
): number {
  if (baseAmount <= 0) return 0;

  const ratio = targetCalories / NUTRITION_CONSTANTS.REFERENCE_BASE_CALORIES;
  const raw = baseAmount * ratio;

  switch (unitCategory) {
    case 'protein_meat':
      return Math.max(
        UNIT_CONSTANTS.MIN_MEAT_GRAMS,
        roundToStep(raw, UNIT_CONSTANTS.MEAT_ROUND_STEP_G),
      );
    case 'carb_rice':
      return Math.max(
        UNIT_CONSTANTS.MIN_MEAT_GRAMS,
        roundToStep(raw, UNIT_CONSTANTS.MEAT_ROUND_STEP_G),
      );
    case 'fat_oil':
      return Math.max(
        UNIT_CONSTANTS.FAT_SPOON_STEP_ML,
        roundToStep(raw, UNIT_CONSTANTS.FAT_SPOON_STEP_ML),
      );
    case 'egg':
      return Math.max(1, Math.round(raw));
    case 'veggie':
    case 'other':
    default:
      return Math.max(
        UNIT_CONSTANTS.MEAT_ROUND_STEP_G,
        roundToStep(raw, UNIT_CONSTANTS.MEAT_ROUND_STEP_G),
      );
  }
}

/**
 * Quy đổi định lượng gram/ml/quả sang đơn vị đời thường thân thuộc với người Việt.
 */
export function formatFriendlyUnit(
  amount: number,
  unitCategory: IngredientUnitCategory,
): string {
  switch (unitCategory) {
    case 'protein_meat': {
      const palms = formatHalfStep(amount / UNIT_CONSTANTS.PALM_GRAMS_EQUIVALENT);
      return `${palms} lòng bàn tay (${amount}g)`;
    }
    case 'carb_rice': {
      if (amount >= 100 && amount < 135) {
        return `1 chén lưng cơm (${amount}g)`;
      }
      const bowls = formatHalfStep(amount / UNIT_CONSTANTS.RICE_BOWL_GRAMS_EQUIVALENT);
      return `${bowls} chén cơm (${amount}g)`;
    }
    case 'egg': {
      const eggs = Math.max(1, Math.round(amount));
      return `${eggs} quả trứng nguyên lòng đỏ`;
    }
    case 'fat_oil': {
      const spoons = formatHalfStep(amount / UNIT_CONSTANTS.FAT_SPOON_STEP_ML);
      return `${spoons} thìa cà phê dầu (${amount}ml)`;
    }
    case 'veggie':
    case 'other':
    default:
      return `${amount}g`;
  }
}
