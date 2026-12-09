import { FORM_SHEET_SWIPE_CONSTANTS } from '../config/constants';
import type {
  GroceryCategory,
  IngredientUnit,
  IngredientUnitCategory,
} from '../types/domain';

export interface PriceFormSnapshot {
  marketPriceDigits: string;
}

export interface MetricFormSnapshot {
  date: string;
  weightKg: string;
  waistCm: string;
  bodyFatPct: string;
  sleepHours: string;
  note: string;
}

export interface IngredientFormSnapshot {
  isEditing: boolean;
  name: string;
  unit: IngredientUnit;
  caloriesInput: string;
  proteinInput: string;
  carbsInput: string;
  fatInput: string;
  marketPriceDigits: string;
  groceryCategory: GroceryCategory;
  unitCategory: IngredientUnitCategory;
  buyThisWeek: boolean;
  buyAmountInput: string;
  buyBatch: 1 | 2;
  pendingImageKind: 'keep' | 'replace' | 'reset';
  shareToCommunity: boolean;
}

export interface FoodSelectedIngredientSnapshot {
  ingredientId: string;
  amountInput: string;
  scalable: boolean;
}

export interface QuickIngredientFormSnapshot {
  name: string;
  unit: IngredientUnit;
  cal: string;
  protein: string;
  carbs: string;
  fat: string;
  priceDigits: string;
  groceryCategory: GroceryCategory;
  unitCategory: IngredientUnitCategory;
  usedAmount: string;
  hasPendingImage: boolean;
}

export interface FoodFormSnapshot {
  name: string;
  videoUrl: string;
  prepNote: string;
  selectedIngredients: readonly FoodSelectedIngredientSnapshot[];
  pendingImageKind: 'keep' | 'replace' | 'reset';
  shareToCommunity: boolean;
  quickIngredient: QuickIngredientFormSnapshot;
}

function normalizePriceDigits(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '0') return '';
  return trimmed;
}

export function isPriceFormDirty(
  initial: PriceFormSnapshot,
  current: PriceFormSnapshot,
): boolean {
  return normalizePriceDigits(initial.marketPriceDigits) !== normalizePriceDigits(current.marketPriceDigits);
}

export function isMetricFormDirty(
  initial: MetricFormSnapshot,
  current: MetricFormSnapshot,
): boolean {
  return (
    initial.date.trim() !== current.date.trim() ||
    initial.weightKg.trim() !== current.weightKg.trim() ||
    initial.waistCm.trim() !== current.waistCm.trim() ||
    initial.bodyFatPct.trim() !== current.bodyFatPct.trim() ||
    initial.sleepHours.trim() !== current.sleepHours.trim() ||
    initial.note.trim() !== current.note.trim()
  );
}

export function isIngredientFormDirty(
  initial: IngredientFormSnapshot,
  current: IngredientFormSnapshot,
): boolean {
  const baseDirty =
    initial.name.trim() !== current.name.trim() ||
    initial.unit !== current.unit ||
    initial.caloriesInput.trim() !== current.caloriesInput.trim() ||
    initial.proteinInput.trim() !== current.proteinInput.trim() ||
    initial.carbsInput.trim() !== current.carbsInput.trim() ||
    initial.fatInput.trim() !== current.fatInput.trim() ||
    normalizePriceDigits(initial.marketPriceDigits) !== normalizePriceDigits(current.marketPriceDigits) ||
    initial.groceryCategory !== current.groceryCategory ||
    initial.unitCategory !== current.unitCategory ||
    initial.pendingImageKind !== current.pendingImageKind ||
    initial.shareToCommunity !== current.shareToCommunity;

  if (baseDirty) return true;
  if (initial.isEditing) return false;

  if (initial.buyThisWeek !== current.buyThisWeek) return true;
  if (!current.buyThisWeek) return false;

  return (
    initial.buyAmountInput.trim() !== current.buyAmountInput.trim() ||
    initial.buyBatch !== current.buyBatch
  );
}

function isQuickIngredientDirty(
  initial: QuickIngredientFormSnapshot,
  current: QuickIngredientFormSnapshot,
): boolean {
  return (
    initial.name.trim() !== current.name.trim() ||
    initial.unit !== current.unit ||
    initial.cal.trim() !== current.cal.trim() ||
    initial.protein.trim() !== current.protein.trim() ||
    initial.carbs.trim() !== current.carbs.trim() ||
    initial.fat.trim() !== current.fat.trim() ||
    normalizePriceDigits(initial.priceDigits) !== normalizePriceDigits(current.priceDigits) ||
    initial.groceryCategory !== current.groceryCategory ||
    initial.unitCategory !== current.unitCategory ||
    initial.usedAmount.trim() !== current.usedAmount.trim() ||
    initial.hasPendingImage !== current.hasPendingImage
  );
}

export function isFoodFormDirty(
  initial: FoodFormSnapshot,
  current: FoodFormSnapshot,
): boolean {
  if (
    initial.name.trim() !== current.name.trim() ||
    initial.videoUrl.trim() !== current.videoUrl.trim() ||
    initial.prepNote.trim() !== current.prepNote.trim() ||
    initial.pendingImageKind !== current.pendingImageKind ||
    initial.shareToCommunity !== current.shareToCommunity
  ) {
    return true;
  }

  if (initial.selectedIngredients.length !== current.selectedIngredients.length) {
    return true;
  }

  for (let i = 0; i < initial.selectedIngredients.length; i += 1) {
    const a = initial.selectedIngredients[i];
    const b = current.selectedIngredients[i];
    if (
      a.ingredientId !== b.ingredientId ||
      a.amountInput.trim() !== b.amountInput.trim() ||
      a.scalable !== b.scalable
    ) {
      return true;
    }
  }

  return isQuickIngredientDirty(initial.quickIngredient, current.quickIngredient);
}

export function shouldTriggerFormSheetSwipe(deltaY: number, durationMs: number): boolean {
  if (deltaY <= 0) return false;
  if (deltaY >= FORM_SHEET_SWIPE_CONSTANTS.TRIGGER_DISTANCE_PX) return true;
  return (
    durationMs < FORM_SHEET_SWIPE_CONSTANTS.FLICK_MAX_DURATION_MS &&
    deltaY >= FORM_SHEET_SWIPE_CONSTANTS.FLICK_MIN_DISTANCE_PX
  );
}

export function computeDirtySwipeRubberBandOffset(deltaY: number): number {
  if (deltaY <= 0) return 0;
  return Math.min(
    FORM_SHEET_SWIPE_CONSTANTS.RUBBER_BAND_MAX_OFFSET_PX,
    Math.round(deltaY * FORM_SHEET_SWIPE_CONSTANTS.RUBBER_BAND_RESISTANCE),
  );
}
