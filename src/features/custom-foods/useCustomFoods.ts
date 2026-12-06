import type { CustomFoodDraft } from '../../core/custom-food';
import { formatMacroGrams } from '../../core/unit-converter';
import { useAppStore } from '../../store/useAppStore';
import type { CookingStyle, FoodItem, MealSlotType } from '../../types/domain';

export const MEAL_SLOT_OPTIONS: ReadonlyArray<{ id: MealSlotType; label: string }> = [
  { id: 'breakfast', label: 'Bữa sáng' },
  { id: 'lunch', label: 'Bữa trưa' },
  { id: 'snack', label: 'Bữa phụ' },
  { id: 'dinner', label: 'Bữa tối' },
];

export const COOKING_STYLE_OPTIONS: ReadonlyArray<{ id: CookingStyle; label: string }> = [
  { id: 'quick_10m', label: 'Nhanh 10p' },
  { id: 'vietnamese_trad', label: 'Món Việt' },
  { id: 'convenience', label: 'Siêu thị' },
];

const MEAL_SLOT_LABEL_MAP: Record<MealSlotType, string> = {
  breakfast: 'Sáng',
  lunch: 'Trưa',
  snack: 'Phụ',
  dinner: 'Tối',
};

export function formatCustomFoodSubtitle(item: FoodItem): string {
  const macroSummary = `P ${formatMacroGrams(item.baseProtein)}g / C ${formatMacroGrams(item.baseCarbs)}g / F ${formatMacroGrams(item.baseFat)}g`;
  const slots = item.mealTypes.map((slot) => MEAL_SLOT_LABEL_MAP[slot]).join(', ');
  return `${macroSummary} | ${slots}`;
}

export function useCustomFoods() {
  const customFoods = useAppStore((s) => s.customFoods);
  const addCustomFoodAction = useAppStore((s) => s.addCustomFood);
  const updateCustomFoodAction = useAppStore((s) => s.updateCustomFood);
  const deleteCustomFoodAction = useAppStore((s) => s.deleteCustomFood);

  const addCustomFood = (draft: CustomFoodDraft) => addCustomFoodAction(draft);
  const updateCustomFood = (foodId: string, draft: CustomFoodDraft) =>
    updateCustomFoodAction(foodId, draft);
  const deleteCustomFood = (foodId: string) => deleteCustomFoodAction(foodId);

  return {
    customFoods,
    addCustomFood,
    updateCustomFood,
    deleteCustomFood,
  };
}
