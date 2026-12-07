import { beforeEach, describe, expect, it } from 'vitest';
import { createBackupPayload, parseBackupPayload } from '../../core/backup';
import { buildTrackedGroceryList } from '../../core/grocery-tracker';
import defaultFoodDb from '../../data/food-database.json';
import { createDefaultAppState } from '../../storage/app-storage';
import type { FoodItem } from '../../types/domain';
import { extractPersistedState, useAppStore } from '../useAppStore';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

describe('useAppStore — Phase 2 Wave 4a (Kho món mặc định & đồng bộ ngược) & 4b (Truy vết Mua sắm)', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-04-01T00:00:00.000Z'));
    // Cố tình khóa Pro để chứng minh 4a & 4b miễn phí 100%
    useAppStore.setState({
      ...fresh,
      earlyBirdFreeMode: false,
      wallet: {
        ...fresh.wallet,
        trialStartedAt: '2025-01-01T00:00:00.000Z',
        proExpiresAt: null,
      },
      toast: null,
      pendingMealFocus: null,
    });
  });

  it('4a: sửa món mặc định tạo bản ghi đè cục bộ, đồng bộ ngược bữa chưa ăn, bảo toàn bữa đã ăn, và Khôi phục mặc định hoàn nguyên đúng', () => {
    const targetFood = DEFAULT_FOODS[0];
    // Đặt targetFood vào ngày 0 (chưa ăn) và ngày 1 (đã ăn)
    useAppStore.getState().assignMealSlotFood(0, 0, targetFood.id);
    useAppStore.getState().assignMealSlotFood(1, 0, targetFood.id);
    useAppStore.getState().toggleMealEaten(1, 0);

    const originalEatenName = useAppStore.getState().days[1].meals[0].name;

    const editRes = useAppStore.getState().updateDefaultFoodOverride(targetFood.id, {
      name: `${targetFood.name} (Phiên bản riêng)`,
      mealTypes: targetFood.mealTypes,
      cookingStyles: targetFood.cookingStyles,
      isDryForLunch: targetFood.isDryForLunch,
      baseCalories: targetFood.baseCalories,
      baseProtein: targetFood.baseProtein,
      baseCarbs: targetFood.baseCarbs,
      baseFat: targetFood.baseFat,
      prepNote: 'Ghi chú đã chỉnh sửa',
      ingredients: targetFood.ingredients.map((ing, idx) => ({
        ...ing,
        scalable: idx === 0 ? false : ing.scalable,
      })),
    });

    expect(editRes.ok).toBe(true);
    const afterEdit = useAppStore.getState();
    expect(afterEdit.defaultFoodOverrides[targetFood.id]?.name).toBe(
      `${targetFood.name} (Phiên bản riêng)`,
    );
    // Bữa chưa ăn (day 0) cập nhật ngay lập tức
    expect(afterEdit.days[0].meals[0].name).toBe(`${targetFood.name} (Phiên bản riêng)`);
    expect(afterEdit.days[0].meals[0].prepNote).toBe('Ghi chú đã chỉnh sửa');
    // Bữa đã tích ăn (day 1) giữ nguyên bản chụp
    expect(afterEdit.days[1].meals[0].name).toBe(originalEatenName);
    expect(afterEdit.days[1].meals[0].eaten).toBe(true);

    // Khôi phục mặc định cho từng món -> xóa override & đồng bộ lại tên gốc cho bữa chưa ăn
    useAppStore.getState().restoreDefaultFood(targetFood.id);
    const afterRestore = useAppStore.getState();
    expect(afterRestore.defaultFoodOverrides[targetFood.id]).toBeUndefined();
    expect(afterRestore.days[0].meals[0].name).toBe(targetFood.name);
  });

  it('4a: xóa món mặc định gỡ bữa chưa ăn về khung trống, giữ bữa đã ăn, dọn excludedFoodIds, và restoreAllDefaultFoods hoàn nguyên toàn bộ', () => {
    const targetFood = DEFAULT_FOODS[1];
    useAppStore.getState().assignMealSlotFood(0, 1, targetFood.id);
    useAppStore.getState().assignMealSlotFood(1, 1, targetFood.id);
    useAppStore.getState().toggleMealEaten(1, 1);
    useAppStore.setState({ excludedFoodIds: [targetFood.id] });

    useAppStore.getState().deleteDefaultFood(targetFood.id);

    const afterDelete = useAppStore.getState();
    expect(afterDelete.deletedDefaultFoodIds).toContain(targetFood.id);
    expect(afterDelete.excludedFoodIds).not.toContain(targetFood.id);
    // Day 0 chưa ăn -> khung trống
    expect(afterDelete.days[0].meals[1].isEmpty).toBe(true);
    expect(afterDelete.days[0].meals[1].foodId).toBe('');
    // Day 1 đã ăn -> giữ nguyên bản chụp
    expect(afterDelete.days[1].meals[1].foodId).toBe(targetFood.id);
    expect(afterDelete.days[1].meals[1].eaten).toBe(true);

    // Kiểm tra round-trip Bản sao lưu JSON bảo toàn defaultFoodOverrides/deletedDefaultFoodIds
    const backup = createBackupPayload(extractPersistedState(afterDelete));
    const parsed = parseBackupPayload(backup.json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state.deletedDefaultFoodIds).toContain(targetFood.id);
    }

    // Khôi phục toàn bộ mặc định
    useAppStore.getState().restoreAllDefaultFoods();
    expect(useAppStore.getState().deletedDefaultFoodIds).toEqual([]);
    expect(useAppStore.getState().defaultFoodOverrides).toEqual({});
  });

  it('4b: toggleTrackedGroceryItem chốt khối lượng thực tế -> tăng khẩu phần chuyển sang Mua thiếu một phần -> tích lần nữa chốt 100% -> tích lần 3 bỏ tích', () => {
    useAppStore.getState().setGroceryMode('weekly_1');
    const getItems = () => {
      const s = useAppStore.getState();
      return buildTrackedGroceryList(s.days, {
        mode: s.groceryMode,
        selectedDayIndices: s.selectedGroceryDays,
        customPrices: s.customPrices,
        purchasedGroceryAmounts: s.purchasedGroceryAmounts,
        checkedGroceryKeys: s.checkedGroceryKeys,
      });
    };

    const initialItems = getItems();
    const targetItem = initialItems.find((item) => item.unit === 'g' && item.sources.length > 0)!;
    expect(targetItem).toBeDefined();
    expect(targetItem.purchaseStatus).toBe('unpurchased');

    // Lần tích 1: chốt mua 100% tổng khối lượng hiện tại
    useAppStore.getState().toggleTrackedGroceryItem(targetItem);
    const purchasedState = getItems().find((i) => i.scopeKey === targetItem.scopeKey)!;
    expect(purchasedState.purchaseStatus).toBe('purchased');
    expect(purchasedState.purchasedAmount).toBe(targetItem.totalAmount);
    expect(useAppStore.getState().purchasedGroceryAmounts[targetItem.scopeKey]).toBe(
      targetItem.totalAmount,
    );

    // Tăng khẩu phần trực tiếp tại một bữa sử dụng nguyên liệu này -> vượt khối lượng đã mua
    const firstSource = targetItem.sources[0];
    const meal = useAppStore.getState().days[firstSource.dayIndex].meals[firstSource.mealIndex];
    const ingIndex = meal.ingredients.findIndex((ing) => ing.ingredientId === targetItem.ingredientId);
    expect(ingIndex).toBeGreaterThanOrEqual(0);
    useAppStore.getState().setMealIngredientAmount(
      firstSource.dayIndex,
      firstSource.mealIndex,
      ingIndex,
      meal.ingredients[ingIndex].scaledAmount + 120,
    );

    const partialItem = getItems().find((i) => i.scopeKey === targetItem.scopeKey)!;
    expect(partialItem.purchaseStatus).toBe('partial');
    expect(partialItem.isPartial).toBe(true);
    expect(partialItem.missingAmount).toBeGreaterThan(0);
    expect(partialItem.missingFriendlyDisplay.length).toBeGreaterThan(0);

    // Lần tích 2 (đang partial): chốt mua đủ 100% tổng mới
    useAppStore.getState().toggleTrackedGroceryItem(partialItem);
    const completedAgain = getItems().find((i) => i.scopeKey === targetItem.scopeKey)!;
    expect(completedAgain.purchaseStatus).toBe('purchased');
    expect(completedAgain.missingAmount).toBe(0);
    expect(completedAgain.purchasedAmount).toBe(partialItem.totalAmount);

    // Lần tích 3 (đang purchased): bỏ tích về chưa mua
    useAppStore.getState().toggleTrackedGroceryItem(completedAgain);
    const uncheckedItem = getItems().find((i) => i.scopeKey === targetItem.scopeKey)!;
    expect(uncheckedItem.purchaseStatus).toBe('unpurchased');
    expect(uncheckedItem.purchasedAmount).toBe(0);

    // resetGroceryChecked xóa sạch cả purchasedGroceryAmounts và checkedGroceryKeys
    useAppStore.getState().toggleTrackedGroceryItem(uncheckedItem);
    expect(Object.keys(useAppStore.getState().purchasedGroceryAmounts).length).toBeGreaterThan(0);
    useAppStore.getState().resetGroceryChecked();
    expect(useAppStore.getState().purchasedGroceryAmounts).toEqual({});
    expect(useAppStore.getState().checkedGroceryKeys).toEqual([]);
  });

  it('4b: tương thích ngược checkedGroceryKeys cũ và hỗ trợ pendingMealFocus', () => {
    useAppStore.getState().setGroceryMode('weekly_1');
    const s0 = useAppStore.getState();
    const firstItem = buildTrackedGroceryList(s0.days, { mode: 'weekly_1' })[0];
    useAppStore.setState({
      purchasedGroceryAmounts: {},
      checkedGroceryKeys: [firstItem.ingredientId],
    });

    const hydratedItems = buildTrackedGroceryList(useAppStore.getState().days, {
      mode: 'weekly_1',
      purchasedGroceryAmounts: useAppStore.getState().purchasedGroceryAmounts,
      checkedGroceryKeys: useAppStore.getState().checkedGroceryKeys,
    });
    const matched = hydratedItems.find((i) => i.ingredientId === firstItem.ingredientId)!;
    expect(matched.purchaseStatus).toBe('purchased');
    expect(matched.purchasedAmount).toBe(matched.totalAmount);

    // pendingMealFocus set / clear
    useAppStore.getState().setPendingMealFocus({ dayIndex: 3, slotType: 'dinner' });
    expect(useAppStore.getState().pendingMealFocus).toEqual({ dayIndex: 3, slotType: 'dinner' });
    useAppStore.getState().clearPendingMealFocus();
    expect(useAppStore.getState().pendingMealFocus).toBeNull();
  });
});
