import { describe, expect, it } from 'vitest';
import defaultFoodDb from '../../data/food-database.json';
import {
  assignFoodToMealSlot,
  clearPlannedMealSlot,
  generateWeeklyPlan,
  rerollSingleMeal,
  swapMealsAcrossWeek,
  updateMealIngredientAmount,
} from '../meal-matcher';
import {
  buildTrackedGroceryList,
  computeNextGroceryPurchaseState,
  getGroceryScopeKey,
  resetAllGroceryPurchases,
} from '../grocery-tracker';
import type { DayMealPlan, FoodItem } from '../../types/domain';

const FOOD_DATABASE = defaultFoodDb as FoodItem[];

function createSampleWeek(seed = 42, targetCalories = 2000): DayMealPlan[] {
  const result = generateWeeklyPlan({
    targetCalories,
    mealStructure: 4,
    cookingStyle: 'all',
    excludedFoodIds: [],
    foodDatabase: FOOD_DATABASE,
    seed,
  });
  if (result.status !== 'OK') {
    throw new Error(`Expected OK weekly plan, got ${result.status}`);
  }
  return result.days;
}

describe('grocery-tracker (Wave 4b — Truy vết chéo & Khối lượng thực tế đã mua)', () => {
  it('getGroceryScopeKey sinh khóa phạm vi tất định cho weekly_1, split_2 và custom_days', () => {
    expect(getGroceryScopeKey('ing_chicken_breast', 'weekly_1', 1)).toBe(
      'ing_chicken_breast__weekly_1',
    );
    expect(getGroceryScopeKey('ing_chicken_breast', 'split_2', 1)).toBe(
      'ing_chicken_breast__split_2__b1',
    );
    expect(getGroceryScopeKey('ing_chicken_breast', 'split_2', 2)).toBe(
      'ing_chicken_breast__split_2__b2',
    );
    expect(getGroceryScopeKey('ing_chicken_breast', 'custom_days', 1)).toBe(
      'ing_chicken_breast__custom_days',
    );
  });

  it('buildTrackedGroceryList gom đúng sources truy vết (Ngày - Bữa - Tên món - Định lượng) và bỏ qua khung bữa trống', () => {
    let days = createSampleWeek(7, 2000);
    // Đặt Thứ 2 Bữa Sáng là Viên Ức Gà Khoai Tây, Thứ 2 Bữa Trưa bỏ trống (Ăn ngoài)
    days = days.map((d, idx) => {
      if (idx !== 0) return d;
      const withBreakfast = assignFoodToMealSlot(d, 0, 'food_bf_vien_uc_ga_khoai_tay', {
        targetCalories: 2000,
        mealStructure: 4,
        foodDatabase: FOOD_DATABASE,
      });
      return clearPlannedMealSlot(withBreakfast, 1, {
        targetCalories: 2000,
        mealStructure: 4,
        foodDatabase: FOOD_DATABASE,
      });
    });

    const tracked = buildTrackedGroceryList(days, {
      mode: 'custom_days',
      selectedDayIndices: [0],
      customPrices: { ing_chicken_breast: 150 },
    });

    const chicken = tracked.find((item) => item.ingredientId === 'ing_chicken_breast');
    expect(chicken).toBeDefined();
    expect(chicken!.scopeKey).toBe('ing_chicken_breast__custom_days');
    expect(chicken!.scopeDayIndices).toEqual([0]);
    expect(chicken!.unitPriceVnd).toBe(150);
    expect(chicken!.estimatedCostVnd).toBe(Math.round(chicken!.totalAmount * 150));

    // Kiểm tra tổng định lượng khớp chính xác tổng từ các dòng truy vết sources
    const sumFromSources = chicken!.sources.reduce((sum, src) => sum + src.amount, 0);
    expect(chicken!.totalAmount).toBe(sumFromSources);
    expect(chicken!.sources.length).toBeGreaterThanOrEqual(1);

    const breakfastSource = chicken!.sources.find(
      (s) => s.dayIndex === 0 && s.slot === 'breakfast',
    );
    expect(breakfastSource).toBeDefined();
    expect(breakfastSource!.dayLabel).toBe('Thứ 2');
    expect(breakfastSource!.mealIndex).toBe(0);
    expect(breakfastSource!.foodId).toBe('food_bf_vien_uc_ga_khoai_tay');
    expect(breakfastSource!.foodName).toBe('Viên Ức Gà Khoai Tây');
    expect(breakfastSource!.unit).toBe('g');
    expect(breakfastSource!.friendlyDisplay.length).toBeGreaterThan(0);

    // Không có dòng truy vết nào trỏ tới bữa trưa đã bỏ trống
    for (const item of tracked) {
      expect(item.sources.some((s) => s.dayIndex === 0 && s.slot === 'lunch')).toBe(false);
    }
  });

  it('vòng đời tích mua đủ -> tăng khẩu phần -> Mua thiếu một phần (Cần mua thêm) -> tích lần 2 chốt 100% -> tích lần 3 bỏ tích về 0', () => {
    let days = createSampleWeek(12, 1900);
    days = days.map((d, idx) =>
      idx === 0
        ? assignFoodToMealSlot(d, 0, 'food_bf_vien_uc_ga_khoai_tay', {
            targetCalories: 1900,
            mealStructure: 4,
            foodDatabase: FOOD_DATABASE,
          })
        : d,
    );

    // Bước 0: Ban đầu chưa mua
    const initialList = buildTrackedGroceryList(days, {
      mode: 'weekly_1',
      purchasedGroceryAmounts: {},
      checkedGroceryKeys: [],
    });
    const initialChicken = initialList.find((i) => i.ingredientId === 'ing_chicken_breast')!;
    expect(initialChicken.purchaseStatus).toBe('unpurchased');
    expect(initialChicken.checked).toBe(false);
    expect(initialChicken.isPartial).toBe(false);
    expect(initialChicken.purchasedAmount).toBe(0);
    expect(initialChicken.missingAmount).toBe(initialChicken.totalAmount);
    expect(initialChicken.completionRatio).toBe(0);

    // Bước 1: Tích mua lần 1 -> Chốt đủ 100% khối lượng hiện tại
    const state1 = computeNextGroceryPurchaseState(initialChicken, {}, []);
    expect(state1.purchasedGroceryAmounts[initialChicken.scopeKey]).toBe(
      initialChicken.totalAmount,
    );

    const afterBuyList = buildTrackedGroceryList(days, {
      mode: 'weekly_1',
      ...state1,
    });
    const boughtChicken = afterBuyList.find((i) => i.ingredientId === 'ing_chicken_breast')!;
    expect(boughtChicken.purchaseStatus).toBe('purchased');
    expect(boughtChicken.checked).toBe(true);
    expect(boughtChicken.isPartial).toBe(false);
    expect(boughtChicken.purchasedAmount).toBe(initialChicken.totalAmount);
    expect(boughtChicken.missingAmount).toBe(0);
    expect(boughtChicken.missingFriendlyDisplay).toBe('');
    expect(boughtChicken.completionRatio).toBe(1);

    // Bước 2: Tăng khối lượng nguyên liệu bữa sáng Thứ 2 làm tổng lượng ức gà cần mua vượt khối lượng đã mua
    const chickenIngIdx = days[0].meals[0].ingredients.findIndex(
      (i) => i.ingredientId === 'ing_chicken_breast',
    );
    const currentChickenAmt = days[0].meals[0].ingredients[chickenIngIdx].scaledAmount;
    const daysIncreased = days.map((d, idx) =>
      idx === 0
        ? updateMealIngredientAmount(d, 0, chickenIngIdx, currentChickenAmt + 150, {
            targetCalories: 1900,
            mealStructure: 4,
            foodDatabase: FOOD_DATABASE,
          })
        : d,
    );

    const partialList = buildTrackedGroceryList(daysIncreased, {
      mode: 'weekly_1',
      ...state1,
    });
    const partialChicken = partialList.find((i) => i.ingredientId === 'ing_chicken_breast')!;
    expect(partialChicken.totalAmount).toBeGreaterThan(initialChicken.totalAmount);
    expect(partialChicken.purchasedAmount).toBe(initialChicken.totalAmount);
    expect(partialChicken.purchaseStatus).toBe('partial');
    expect(partialChicken.isPartial).toBe(true);
    expect(partialChicken.checked).toBe(false);
    expect(partialChicken.missingAmount).toBe(
      partialChicken.totalAmount - initialChicken.totalAmount,
    );
    expect(partialChicken.missingFriendlyDisplay).toContain(
      `${partialChicken.missingAmount}g`,
    );
    expect(partialChicken.completionRatio).toBeCloseTo(
      initialChicken.totalAmount / partialChicken.totalAmount,
      4,
    );

    // Bước 3: Chạm tích lần 2 khi đang Mua thiếu một phần -> Chốt đủ 100% khối lượng mới
    const state2 = computeNextGroceryPurchaseState(
      partialChicken,
      state1.purchasedGroceryAmounts,
      state1.checkedGroceryKeys,
    );
    expect(state2.purchasedGroceryAmounts[partialChicken.scopeKey]).toBe(
      partialChicken.totalAmount,
    );

    const completedList = buildTrackedGroceryList(daysIncreased, {
      mode: 'weekly_1',
      ...state2,
    });
    const completedChicken = completedList.find((i) => i.ingredientId === 'ing_chicken_breast')!;
    expect(completedChicken.purchaseStatus).toBe('purchased');
    expect(completedChicken.checked).toBe(true);
    expect(completedChicken.isPartial).toBe(false);
    expect(completedChicken.missingAmount).toBe(0);
    expect(completedChicken.completionRatio).toBe(1);

    // Bước 4: Chạm tích lần 3 khi đang Đã mua đủ -> Bỏ tích về 0
    const state3 = computeNextGroceryPurchaseState(
      completedChicken,
      state2.purchasedGroceryAmounts,
      state2.checkedGroceryKeys,
    );
    expect(state3.purchasedGroceryAmounts[completedChicken.scopeKey]).toBeUndefined();
    expect(
      state3.checkedGroceryKeys.some((k) => k.startsWith('ing_chicken_breast')),
    ).toBe(false);

    const resetItemList = buildTrackedGroceryList(daysIncreased, {
      mode: 'weekly_1',
      ...state3,
    });
    const unpurchasedChicken = resetItemList.find((i) => i.ingredientId === 'ing_chicken_breast')!;
    expect(unpurchasedChicken.purchaseStatus).toBe('unpurchased');
    expect(unpurchasedChicken.purchasedAmount).toBe(0);
    expect(unpurchasedChicken.checked).toBe(false);
    expect(unpurchasedChicken.isPartial).toBe(false);
  });

  it('Đổi món và Đổi buổi xuyên ngày: chuyển sang Mua thiếu một phần khi vượt lượng đã mua, nguyên liệu mới = chưa mua, nguyên liệu hết bữa dùng tự rút', () => {
    // Khởi tạo tuần chỉ có Thứ 2 Bữa Sáng (Đợt 1) và Thứ 6 Bữa Trưa (Đợt 2), các bữa khác bỏ trống để kiểm soát chính xác nguyên liệu
    const baseWeek = createSampleWeek(21, 2000).map((day) => ({
      ...day,
      meals: day.meals.map((_, mIdx) => ({
        ...day.meals[mIdx],
        isEmpty: true,
        foodId: '',
        name: 'Ăn ngoài / Bỏ trống',
        calories: 0,
        proteinGrams: 0,
        carbsGrams: 0,
        fatGrams: 0,
        ingredients: [],
      })),
    }));

    // Thứ 2 Bữa Sáng: Mandu Kim Chi (chứa ing_mandu)
    // Thứ 6 Bữa Trưa: Viên Ức Gà Khoai Tây (chứa ing_chicken_breast, ing_potato)
    let days = baseWeek.map((d, idx) => {
      if (idx === 0) {
        return assignFoodToMealSlot(d, 0, 'food_bf_mandu_kim_chi', {
          targetCalories: 2000,
          mealStructure: 4,
          foodDatabase: FOOD_DATABASE,
        });
      }
      if (idx === 4) {
        return assignFoodToMealSlot(d, 1, 'food_bf_vien_uc_ga_khoai_tay', {
          targetCalories: 2000,
          mealStructure: 4,
          foodDatabase: FOOD_DATABASE,
        });
      }
      return d;
    });
    // Thêm 1 bữa Thứ 3 Bữa Sáng cũng dùng Viên Ức Gà Khoai Tây ở Đợt 1
    days = days.map((d, idx) =>
      idx === 1
        ? assignFoodToMealSlot(d, 0, 'food_bf_vien_uc_ga_khoai_tay', {
            targetCalories: 2000,
            mealStructure: 4,
            foodDatabase: FOOD_DATABASE,
          })
        : d,
    );

    // Chế độ split_2: chốt mua đủ Ức gà ở Đợt 1 (Thứ 2 - Thứ 4)
    const splitBefore = buildTrackedGroceryList(days, { mode: 'split_2' });
    const batch1ChickenBefore = splitBefore.find(
      (i) => i.ingredientId === 'ing_chicken_breast' && i.batch === 1,
    )!;
    expect(batch1ChickenBefore).toBeDefined();
    expect(splitBefore.some((i) => i.ingredientId === 'ing_mandu' && i.batch === 1)).toBe(true);

    const boughtState = computeNextGroceryPurchaseState(batch1ChickenBefore, {}, []);

    // 1) Đổi buổi xuyên ngày: chuyển bữa Viên Ức Gà Khoai Tây từ Thứ 6 (Đợt 2) sang Thứ 4 Bữa Trưa (Đợt 1, đang trống)
    const afterSwapDays = swapMealsAcrossWeek(
      days,
      { dayIndex: 4, mealIndex: 1 },
      { dayIndex: 2, mealIndex: 1 },
      {
        targetCalories: 2000,
        mealStructure: 4,
        foodDatabase: FOOD_DATABASE,
      },
    );

    const splitAfterSwap = buildTrackedGroceryList(afterSwapDays, {
      mode: 'split_2',
      ...boughtState,
    });
    const batch1ChickenAfterSwap = splitAfterSwap.find(
      (i) => i.ingredientId === 'ing_chicken_breast' && i.batch === 1,
    )!;
    expect(batch1ChickenAfterSwap.purchaseStatus).toBe('partial');
    expect(batch1ChickenAfterSwap.isPartial).toBe(true);
    expect(batch1ChickenAfterSwap.missingAmount).toBeGreaterThan(0);

    // Đợt 2 không còn bữa nào dùng Ức gà -> tự động rút khỏi Đợt 2
    expect(
      splitAfterSwap.some((i) => i.ingredientId === 'ing_chicken_breast' && i.batch === 2),
    ).toBe(false);

    // 2) Đổi món Thứ 2 Bữa Sáng từ Mandu Kim Chi sang món khác -> Mandu không còn bữa nào dùng tự rút, nguyên liệu món mới = unpurchased
    const afterRerollDay0 = rerollSingleMeal(afterSwapDays[0], 0, {
      targetCalories: 2000,
      mealStructure: 4,
      cookingStyle: 'all',
      excludedFoodIds: [],
      foodDatabase: FOOD_DATABASE,
      seed: 99,
    });
    const daysAfterReroll = afterSwapDays.map((d, idx) => (idx === 0 ? afterRerollDay0 : d));
    const listAfterReroll = buildTrackedGroceryList(daysAfterReroll, {
      mode: 'split_2',
      ...boughtState,
    });

    // Mandu đã bị thay thế và không còn bữa nào dùng -> tự động rút khỏi danh sách
    expect(listAfterReroll.some((i) => i.ingredientId === 'ing_mandu')).toBe(false);

    // Nguyên liệu mới phát sinh từ món vừa đổi sang (chưa từng mua) -> unpurchased
    const rerolledFood = daysAfterReroll[0].meals[0];
    const brandNewIng = rerolledFood.ingredients.find(
      (ing) =>
        !days[1].meals[0].ingredients.some((old) => old.ingredientId === ing.ingredientId) &&
        !afterSwapDays[2].meals[1].ingredients.some((old) => old.ingredientId === ing.ingredientId),
    );
    expect(brandNewIng).toBeDefined();
    const trackedNewIng = listAfterReroll.find(
      (i) => i.ingredientId === brandNewIng!.ingredientId && i.batch === 1,
    )!;
    expect(trackedNewIng.purchaseStatus).toBe('unpurchased');
    expect(trackedNewIng.purchasedAmount).toBe(0);
    expect(trackedNewIng.checked).toBe(false);
  });

  it('tương thích ngược checkedGroceryKeys cũ (@dayN, bare id, __1, __2), ưu tiên purchasedGroceryAmounts và bảo toàn ngày ngoài scope khi bỏ tích', () => {
    const days = createSampleWeek(33, 2000);
    // Tìm 1 nguyên liệu xuất hiện ở cả nửa đầu tuần (dayIndex < 3) và nửa cuối tuần (dayIndex >= 3)
    const fullSplit = buildTrackedGroceryList(days, { mode: 'split_2' });
    const batch1Ids = new Set(fullSplit.filter((i) => i.batch === 1).map((i) => i.ingredientId));
    const sharedIngId = fullSplit.find(
      (i) => i.batch === 2 && batch1Ids.has(i.ingredientId),
    )?.ingredientId;
    expect(sharedIngId).toBeDefined();
    const targetId = sharedIngId!;

    // 1. Khóa cũ __1 chỉ đánh dấu các ngày dayIndex < 3 => weekly_1 thành partial!
    const weeklyFromBatch1Key = buildTrackedGroceryList(days, {
      mode: 'weekly_1',
      checkedGroceryKeys: [`${targetId}__1`],
    });
    const itemWeeklyPartial = weeklyFromBatch1Key.find((i) => i.ingredientId === targetId)!;
    expect(itemWeeklyPartial.purchaseStatus).toBe('partial');
    expect(itemWeeklyPartial.isPartial).toBe(true);

    // 2. Khóa cũ __2 đánh dấu các ngày dayIndex >= 3 => split_2 batch 2 thành purchased, batch 1 unpurchased
    const splitFromBatch2Key = buildTrackedGroceryList(days, {
      mode: 'split_2',
      checkedGroceryKeys: [`${targetId}__2`],
    });
    expect(
      splitFromBatch2Key.find((i) => i.ingredientId === targetId && i.batch === 1)!.purchaseStatus,
    ).toBe('unpurchased');
    expect(
      splitFromBatch2Key.find((i) => i.ingredientId === targetId && i.batch === 2)!.purchaseStatus,
    ).toBe('purchased');

    // 3. Khóa bare id đánh dấu toàn bộ 7 ngày; bỏ tích Batch 1 phải bảo toàn các ngày của Batch 2 (3..6)
    const splitFromBareId = buildTrackedGroceryList(days, {
      mode: 'split_2',
      checkedGroceryKeys: [targetId, 'ing_other@day5'],
    });
    const batch1Purchased = splitFromBareId.find(
      (i) => i.ingredientId === targetId && i.batch === 1,
    )!;
    expect(batch1Purchased.purchaseStatus).toBe('purchased');

    const afterUncheckBatch1 = computeNextGroceryPurchaseState(
      batch1Purchased,
      {},
      [targetId, 'ing_other@day5'],
    );
    expect(afterUncheckBatch1.checkedGroceryKeys).toContain('ing_other@day5');
    expect(afterUncheckBatch1.checkedGroceryKeys).toContain(`${targetId}@day3`);
    expect(afterUncheckBatch1.checkedGroceryKeys).toContain(`${targetId}@day6`);
    expect(afterUncheckBatch1.checkedGroceryKeys).not.toContain(`${targetId}@day0`);
    expect(afterUncheckBatch1.checkedGroceryKeys).not.toContain(`${targetId}@day2`);

    // 4. Ưu tiên purchasedGroceryAmounts tường minh (kể cả khi = 0) hơn checkedGroceryKeys cũ
    const scopeKeyWeekly = getGroceryScopeKey(targetId, 'weekly_1', 1);
    const explicitZeroList = buildTrackedGroceryList(days, {
      mode: 'weekly_1',
      purchasedGroceryAmounts: { [scopeKeyWeekly]: 0 },
      checkedGroceryKeys: [targetId],
    });
    expect(explicitZeroList.find((i) => i.ingredientId === targetId)!.purchaseStatus).toBe(
      'unpurchased',
    );

    // 5. Khi giảm khẩu phần khiến purchasedAmount > totalAmount ( hoặc chênh lệch <= epsilon 0.01 ), vẫn là purchased
    const totalNeeded = itemWeeklyPartial.totalAmount;
    const overPurchasedList = buildTrackedGroceryList(days, {
      mode: 'weekly_1',
      purchasedGroceryAmounts: { [scopeKeyWeekly]: totalNeeded - 0.005 },
    });
    const epsilonItem = overPurchasedList.find((i) => i.ingredientId === targetId)!;
    expect(epsilonItem.purchaseStatus).toBe('purchased');
    expect(epsilonItem.missingAmount).toBe(0);
    expect(epsilonItem.completionRatio).toBeLessThanOrEqual(1);

    // 6. resetAllGroceryPurchases xóa sạch cả 2 cấu trúc
    expect(resetAllGroceryPurchases()).toEqual({
      purchasedGroceryAmounts: {},
      checkedGroceryKeys: [],
    });
  });

  it('định dạng missingFriendlyDisplay chuẩn cho đơn vị piece / ml / g và trả danh sách rỗng khi custom_days chưa chọn ngày', () => {
    const days = createSampleWeek(18, 2000);
    // custom_days không chọn ngày nào => rỗng
    expect(
      buildTrackedGroceryList(days, {
        mode: 'custom_days',
        selectedDayIndices: [],
      }),
    ).toEqual([]);

    const full = buildTrackedGroceryList(days, { mode: 'weekly_1' });
    const pieceItem = full.find((i) => i.unit === 'piece');
    expect(pieceItem).toBeDefined();
    if (pieceItem && pieceItem.totalAmount >= 2) {
      const partialPieceList = buildTrackedGroceryList(days, {
        mode: 'weekly_1',
        purchasedGroceryAmounts: { [pieceItem.scopeKey]: 1 },
      });
      const partialPiece = partialPieceList.find(
        (i) => i.ingredientId === pieceItem.ingredientId,
      )!;
      expect(partialPiece.purchaseStatus).toBe('partial');
      expect(partialPiece.missingAmount).toBe(pieceItem.totalAmount - 1);
      expect(partialPiece.missingFriendlyDisplay).toContain('quả');
    }

    const mlItem = full.find((i) => i.unit === 'ml');
    if (mlItem && mlItem.totalAmount > 5) {
      const partialMlList = buildTrackedGroceryList(days, {
        mode: 'weekly_1',
        purchasedGroceryAmounts: { [mlItem.scopeKey]: 5 },
      });
      const partialMl = partialMlList.find((i) => i.ingredientId === mlItem.ingredientId)!;
      expect(partialMl.purchaseStatus).toBe('partial');
      expect(partialMl.missingFriendlyDisplay).toContain('ml');
    }
  });

  it('gộp extraGroceryItems từ Kho nguyên liệu vào buildTrackedGroceryList kèm imageUrl và đồng bộ checked', () => {
    const days = createSampleWeek(5, 2000);
    const catalog = [
      {
        id: 'ing_chicken_breast',
        name: 'Ức gà phi lê (sống)',
        unit: 'g' as const,
        referenceAmount: 100 as const,
        caloriesPerRef: 115,
        proteinPerRef: 23,
        carbsPerRef: 0,
        fatPerRef: 1.5,
        unitCategory: 'protein_meat' as const,
        groceryCategory: 'meat_seafood' as const,
        pricePerUnitVnd: 130,
        scalable: true,
        imageUrl: 'media:ing:ing_chicken_breast',
        origin: 'default' as const,
      },
      {
        id: 'ing_custom_bo_sap',
        name: 'Bơ sáp',
        unit: 'g' as const,
        referenceAmount: 100 as const,
        caloriesPerRef: 160,
        proteinPerRef: 2,
        carbsPerRef: 8.5,
        fatPerRef: 14.7,
        unitCategory: 'veggie' as const,
        groceryCategory: 'veggies_mushrooms' as const,
        pricePerUnitVnd: 60,
        scalable: false,
        imageUrl: 'media:ing:ing_custom_bo_sap',
        origin: 'custom' as const,
      },
    ];

    const list = buildTrackedGroceryList(days, {
      mode: 'weekly_1',
      ingredientCatalog: catalog,
      extraGroceryItems: [
        {
          id: 'extra_1',
          ingredientId: 'ing_custom_bo_sap',
          amount: 500,
          batch: 1,
          checked: false,
        },
      ],
    });

    const avocado = list.find((i) => i.ingredientId === 'ing_custom_bo_sap')!;
    expect(avocado).toBeDefined();
    expect(avocado.totalAmount).toBe(500);
    expect(avocado.extraAmount).toBe(500);
    expect(avocado.extraItemIds).toEqual(['extra_1']);
    expect(avocado.imageUrl).toBe('media:ing:ing_custom_bo_sap');
    expect(avocado.estimatedCostVnd).toBe(30000);
    expect(avocado.sources).toEqual([]);

    const chicken = list.find((i) => i.ingredientId === 'ing_chicken_breast');
    if (chicken) {
      expect(chicken.imageUrl).toBe('media:ing:ing_chicken_breast');
      expect(chicken.unitPriceVnd).toBe(130);
    }
  });
});
