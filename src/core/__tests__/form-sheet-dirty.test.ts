import { describe, expect, it } from 'vitest';
import {
  computeDirtySwipeRubberBandOffset,
  isFoodFormDirty,
  isIngredientFormDirty,
  isMetricFormDirty,
  isPriceFormDirty,
  shouldTriggerFormSheetSwipe,
  type FoodFormSnapshot,
  type IngredientFormSnapshot,
  type MetricFormSnapshot,
  type PriceFormSnapshot,
} from '../form-sheet-dirty';

describe('form-sheet-dirty (pure helpers)', () => {
  describe('isPriceFormDirty', () => {
    it('trả về false khi chưa thay đổi hoặc tương đương 0', () => {
      const initial: PriceFormSnapshot = { marketPriceDigits: '120000' };
      expect(isPriceFormDirty(initial, { marketPriceDigits: '120000' })).toBe(false);
      expect(isPriceFormDirty({ marketPriceDigits: '' }, { marketPriceDigits: '0' })).toBe(false);
    });

    it('trả về true khi đổi giá hoặc xóa trắng, và false khi trả về giá gốc', () => {
      const initial: PriceFormSnapshot = { marketPriceDigits: '120000' };
      expect(isPriceFormDirty(initial, { marketPriceDigits: '130000' })).toBe(true);
      expect(isPriceFormDirty(initial, { marketPriceDigits: '' })).toBe(true);
      expect(isPriceFormDirty(initial, { marketPriceDigits: '120000' })).toBe(false);
    });
  });

  describe('isMetricFormDirty', () => {
    const base: MetricFormSnapshot = {
      date: '2026-12-09',
      weightKg: '72.5',
      waistCm: '98.0',
      bodyFatPct: '24.0',
      sleepHours: '7.5',
      note: '',
    };

    it('trả về false khi giống bản gốc hoặc chỉ khác khoảng trắng đầu/cuối', () => {
      expect(isMetricFormDirty(base, { ...base })).toBe(false);
      expect(isMetricFormDirty(base, { ...base, note: '   ' })).toBe(false);
    });

    it('trả về true khi sửa bất kỳ trường nào và false khi trả về gốc', () => {
      expect(isMetricFormDirty(base, { ...base, date: '2026-12-08' })).toBe(true);
      expect(isMetricFormDirty(base, { ...base, weightKg: '72.0' })).toBe(true);
      expect(isMetricFormDirty(base, { ...base, waistCm: '97.5' })).toBe(true);
      expect(isMetricFormDirty(base, { ...base, bodyFatPct: '23.5' })).toBe(true);
      expect(isMetricFormDirty(base, { ...base, sleepHours: '8.0' })).toBe(true);
      expect(isMetricFormDirty(base, { ...base, note: 'Tập chân' })).toBe(true);
      expect(isMetricFormDirty(base, { ...base, weightKg: '72.5' })).toBe(false);
    });
  });

  describe('isIngredientFormDirty', () => {
    const createBase: IngredientFormSnapshot = {
      isEditing: false,
      name: '',
      unit: 'g',
      caloriesInput: '',
      proteinInput: '',
      carbsInput: '',
      fatInput: '',
      marketPriceDigits: '',
      groceryCategory: 'meat_seafood',
      unitCategory: 'protein_meat',
      buyThisWeek: true,
      buyAmountInput: '500',
      buyBatch: 1,
      pendingImageKind: 'keep',
      shareToCommunity: false,
    };

    it('chế độ tạo mới: false khi chưa sửa, true khi sửa bất kỳ trường nào', () => {
      expect(isIngredientFormDirty(createBase, { ...createBase })).toBe(false);
      expect(isIngredientFormDirty(createBase, { ...createBase, name: 'Cá hồi' })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, unit: 'piece' })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, caloriesInput: '200' })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, proteinInput: '20' })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, carbsInput: '5' })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, fatInput: '10' })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, marketPriceDigits: '250000' })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, groceryCategory: 'veggies_mushrooms' })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, unitCategory: 'other' })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, buyThisWeek: false })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, buyAmountInput: '700' })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, buyBatch: 2 })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, pendingImageKind: 'replace' })).toBe(true);
      expect(isIngredientFormDirty(createBase, { ...createBase, shareToCommunity: true })).toBe(true);
    });

    it('chế độ tạo mới với buyThisWeek = false: không xét buyAmountInput/buyBatch', () => {
      const noBuyBase: IngredientFormSnapshot = { ...createBase, buyThisWeek: false };
      expect(
        isIngredientFormDirty(noBuyBase, { ...noBuyBase, buyAmountInput: '999', buyBatch: 2 }),
      ).toBe(false);
    });

    it('chế độ sửa: không xét buyThisWeek, xét các trường chính và ảnh', () => {
      const editBase: IngredientFormSnapshot = {
        ...createBase,
        isEditing: true,
        name: 'Ức gà',
        buyThisWeek: false,
      };
      expect(isIngredientFormDirty(editBase, { ...editBase, buyThisWeek: true })).toBe(false);
      expect(isIngredientFormDirty(editBase, { ...editBase, name: 'Ức gà phi lê' })).toBe(true);
      expect(isIngredientFormDirty(editBase, { ...editBase, pendingImageKind: 'reset' })).toBe(true);
    });
  });

  describe('isFoodFormDirty', () => {
    const emptyQuick = {
      name: '',
      unit: 'g' as const,
      cal: '',
      protein: '',
      carbs: '',
      fat: '',
      priceDigits: '',
      groceryCategory: 'meat_seafood' as const,
      unitCategory: 'protein_meat' as const,
      usedAmount: '100',
      hasPendingImage: false,
    };

    const base: FoodFormSnapshot = {
      name: 'Cơm gà',
      videoUrl: 'https://example.com',
      prepNote: 'Áp chảo',
      selectedIngredients: [
        { ingredientId: 'ing_ga', amountInput: '150', scalable: true },
      ],
      pendingImageKind: 'keep',
      shareToCommunity: false,
      quickIngredient: emptyQuick,
    };

    it('trả về false khi giữ nguyên hoặc trả về đúng giá trị gốc', () => {
      expect(isFoodFormDirty(base, { ...base })).toBe(false);
      expect(
        isFoodFormDirty(base, {
          ...base,
          selectedIngredients: [{ ingredientId: 'ing_ga', amountInput: '150', scalable: true }],
        }),
      ).toBe(false);
    });

    it('trả về true khi sửa thông tin món, nguyên liệu hoặc ảnh', () => {
      expect(isFoodFormDirty(base, { ...base, name: 'Cơm gà xé' })).toBe(true);
      expect(isFoodFormDirty(base, { ...base, videoUrl: '' })).toBe(true);
      expect(isFoodFormDirty(base, { ...base, prepNote: 'Luộc' })).toBe(true);
      expect(isFoodFormDirty(base, { ...base, pendingImageKind: 'replace' })).toBe(true);
      expect(isFoodFormDirty(base, { ...base, shareToCommunity: true })).toBe(true);
      expect(isFoodFormDirty(base, { ...base, selectedIngredients: [] })).toBe(true);
      expect(
        isFoodFormDirty(base, {
          ...base,
          selectedIngredients: [{ ingredientId: 'ing_ga', amountInput: '200', scalable: true }],
        }),
      ).toBe(true);
      expect(
        isFoodFormDirty(base, {
          ...base,
          selectedIngredients: [{ ingredientId: 'ing_ga', amountInput: '150', scalable: false }],
        }),
      ).toBe(true);
    });

    it('trả về true khi có dữ liệu nhập dở ở form nguyên liệu nhanh', () => {
      expect(
        isFoodFormDirty(base, {
          ...base,
          quickIngredient: { ...emptyQuick, name: 'Bơ' },
        }),
      ).toBe(true);
      expect(
        isFoodFormDirty(base, {
          ...base,
          quickIngredient: { ...emptyQuick, hasPendingImage: true },
        }),
      ).toBe(true);
    });
  });

  describe('shouldTriggerFormSheetSwipe & computeDirtySwipeRubberBandOffset', () => {
    it('kích hoạt khi kéo chậm >= 48px hoặc vuốt nhanh < 300ms và >= 24px', () => {
      expect(shouldTriggerFormSheetSwipe(48, 500)).toBe(true);
      expect(shouldTriggerFormSheetSwipe(47, 500)).toBe(false);
      expect(shouldTriggerFormSheetSwipe(24, 200)).toBe(true);
      expect(shouldTriggerFormSheetSwipe(23, 200)).toBe(false);
      expect(shouldTriggerFormSheetSwipe(0, 100)).toBe(false);
      expect(shouldTriggerFormSheetSwipe(-30, 100)).toBe(false);
    });

    it('tính rubber-band offset có giới hạn tối đa 72px', () => {
      expect(computeDirtySwipeRubberBandOffset(-10)).toBe(0);
      expect(computeDirtySwipeRubberBandOffset(0)).toBe(0);
      expect(computeDirtySwipeRubberBandOffset(100)).toBe(35);
      expect(computeDirtySwipeRubberBandOffset(500)).toBe(72);
    });
  });
});
