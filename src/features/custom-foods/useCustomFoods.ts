import type { CustomFoodDraft, CustomIngredientDraft } from '../../core/custom-food';
import { formatFriendlyUnit, formatIngredientAmount, formatMacroGrams } from '../../core/unit-converter';
import { useAppStore } from '../../store/useAppStore';
import type {
  CookingStyle,
  FoodItem,
  GroceryCategory,
  IngredientUnit,
  IngredientUnitCategory,
  MealSlotType,
} from '../../types/domain';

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

export const INGREDIENT_UNIT_OPTIONS: ReadonlyArray<{ id: IngredientUnit; label: string }> = [
  { id: 'g', label: 'Gram (g)' },
  { id: 'ml', label: 'Mililít (ml)' },
  { id: 'piece', label: 'Quả / cái' },
];

export const UNIT_CATEGORY_OPTIONS: ReadonlyArray<{ id: IngredientUnitCategory; label: string }> = [
  { id: 'protein_meat', label: 'Thịt / cá (lòng bàn tay)' },
  { id: 'carb_rice', label: 'Cơm / tinh bột (chén)' },
  { id: 'egg', label: 'Trứng (quả)' },
  { id: 'fat_oil', label: 'Dầu / bơ (thìa)' },
  { id: 'veggie', label: 'Rau củ' },
  { id: 'other', label: 'Khác' },
];

export const GROCERY_CATEGORY_OPTIONS: ReadonlyArray<{ id: GroceryCategory; label: string }> = [
  { id: 'meat_seafood', label: 'Thịt & Hải sản' },
  { id: 'eggs_dairy_tofu', label: 'Trứng, Đậu & Sữa' },
  { id: 'veggies_mushrooms', label: 'Rau củ & Nấm' },
  { id: 'carbs_snacks', label: 'Tinh bột & Bữa xế' },
  { id: 'sauces_spices', label: 'Dầu & Gia vị' },
];

const MEAL_SLOT_LABEL_MAP: Record<MealSlotType, string> = {
  breakfast: 'Sáng',
  lunch: 'Trưa',
  snack: 'Phụ',
  dinner: 'Tối',
};

export function getIngredientMarketUnitMeta(unit: IngredientUnit) {
  if (unit === 'g') {
    return {
      multiplier: 1000,
      inputLabel: 'Đơn giá mỗi 1 kg (VNĐ)',
      unitSuffix: 'kg',
    };
  }
  if (unit === 'ml') {
    return {
      multiplier: 1000,
      inputLabel: 'Đơn giá mỗi 1 lít (VNĐ)',
      unitSuffix: 'lít',
    };
  }
  return {
    multiplier: 1,
    inputLabel: 'Đơn giá mỗi 1 quả (VNĐ)',
    unitSuffix: 'quả',
  };
}

export function formatCustomFoodSubtitle(item: FoodItem): string {
  const macroSummary = `P ${formatMacroGrams(item.baseProtein)}g / C ${formatMacroGrams(item.baseCarbs)}g / F ${formatMacroGrams(item.baseFat)}g`;
  const slots = item.mealTypes.map((slot) => MEAL_SLOT_LABEL_MAP[slot]).join(', ');
  return `${macroSummary} | ${slots}`;
}

export function formatCustomIngredientSubtitle(ing: CustomIngredientDraft): string {
  const friendly =
    (ing.unit === 'ml' || ing.unit === 'piece') &&
    (ing.unitCategory === 'other' || ing.unitCategory === 'veggie')
      ? formatIngredientAmount(ing.baseAmount, ing.unit)
      : formatFriendlyUnit(ing.baseAmount, ing.unitCategory);
  const meta = getIngredientMarketUnitMeta(ing.unit);
  const marketPrice = Math.round(ing.pricePerUnitVnd * meta.multiplier).toLocaleString('vi-VN');
  return `${formatIngredientAmount(ing.baseAmount, ing.unit)} (${friendly}) | ${marketPrice}đ/${meta.unitSuffix}`;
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
