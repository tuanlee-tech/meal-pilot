// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { App as F7App, Page, View } from 'framework7-react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../../f7-init';
import defaultFoodDb from '../../../data/food-database.json';
import { useAppStore } from '../../../store/useAppStore';
import { installF7JsdomStubs } from '../../../test/installF7JsdomStubs';
import type { FoodItem } from '../../../types/domain';
import { MealDetailPage } from '../MealDetailPage';

beforeAll(() => {
  installF7JsdomStubs();
});

function setFirstMealFood(customFood: FoodItem) {
  const currentDays = useAppStore.getState().days;
  act(() => {
    useAppStore.setState({
      customFoods: [customFood],
      days: [
        {
          ...currentDays[0],
          meals: [
            {
              ...currentDays[0].meals[0],
              foodId: customFood.id,
              name: customFood.name,
            },
            ...currentDays[0].meals.slice(1),
          ],
        },
        ...currentDays.slice(1),
      ],
    });
  });
}

describe('MealDetailPage — Liên kết công thức (Bookmark)', () => {
  afterEach(() => {
    cleanup();
    useAppStore.getState().resetAllData();
  });

  it('ẩn hoàn toàn khu vực liên kết công thức khi món ăn chưa có videoUrl', () => {
    useAppStore.getState().resetAllData();
    const foodWithoutBookmark: FoodItem = {
      ...(defaultFoodDb[0] as FoodItem),
      id: 'custom_no_bookmark',
      name: 'Khoai lang luộc',
      videoUrl: undefined,
    };
    setFirstMealFood(foodWithoutBookmark);

    const { container } = render(
      <F7App theme="ios">
        <View>
          <Page name="meal-detail">
            <MealDetailPage dayIndex="0" mealIndex="0" />
          </Page>
        </View>
      </F7App>,
    );

    expect(screen.queryByText(/Liên kết công thức/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Xem video \/ công thức gốc/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Tìm video trên YouTube/i })).not.toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('hiển thị nút "Xem video / công thức gốc" mở tab mới khi món ăn có Liên kết công thức hợp lệ (Facebook Reel)', () => {
    useAppStore.getState().resetAllData();
    const reelUrl = 'https://www.facebook.com/reel/123456789012345';
    const foodWithBookmark: FoodItem = {
      ...(defaultFoodDb[0] as FoodItem),
      id: 'custom_fb_reel',
      name: 'Ức gà áp chảo mật ong',
      videoUrl: reelUrl,
    };
    setFirstMealFood(foodWithBookmark);

    const { container } = render(
      <F7App theme="ios">
        <View>
          <Page name="meal-detail">
            <MealDetailPage dayIndex="0" mealIndex="0" />
          </Page>
        </View>
      </F7App>,
    );

    expect(screen.getByText('Liên kết công thức')).toBeInTheDocument();
    const bookmarkLink = screen.getByRole('link', { name: /Xem video \/ công thức gốc/i });
    expect(bookmarkLink).toBeInTheDocument();
    expect(bookmarkLink).toHaveAttribute('href', reelUrl);
    expect(bookmarkLink).toHaveAttribute('target', '_blank');
    expect(bookmarkLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('ẩn hoàn toàn khu vực liên kết công thức khi videoUrl không hợp lệ (javascript: hoặc sai cú pháp)', () => {
    useAppStore.getState().resetAllData();
    const xssFood: FoodItem = {
      ...(defaultFoodDb[0] as FoodItem),
      id: 'custom_xss_url',
      name: 'Món link độc hại',
      videoUrl: 'javascript:alert(1)',
    };
    setFirstMealFood(xssFood);

    render(
      <F7App theme="ios">
        <View>
          <Page name="meal-detail">
            <MealDetailPage dayIndex="0" mealIndex="0" />
          </Page>
        </View>
      </F7App>,
    );

    expect(screen.queryByText(/Liên kết công thức/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Xem video \/ công thức gốc/i })).not.toBeInTheDocument();

    const malformedFood: FoodItem = {
      ...(defaultFoodDb[0] as FoodItem),
      id: 'custom_malformed_url',
      name: 'Món link sai cú pháp',
      videoUrl: 'not-a-valid-url',
    };
    setFirstMealFood(malformedFood);

    expect(screen.queryByText(/Liên kết công thức/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Xem video \/ công thức gốc/i })).not.toBeInTheDocument();
  });

  it('hiển thị chính xác macro thập phân 1 chữ số, mediaList nguyên liệu (ước lượng + Kcal/P/C/F) và ẩn link cho Bữa xế', () => {
    useAppStore.getState().resetAllData();
    const vienUcGa = (defaultFoodDb as FoodItem[]).find(
      (f) => f.id === 'food_bf_vien_uc_ga_khoai_tay',
    )!;
    const currentDays = useAppStore.getState().days;
    act(() => {
      useAppStore.setState({
        days: [
          {
            ...currentDays[0],
            meals: [
              {
                ...currentDays[0].meals[0],
                foodId: vienUcGa.id,
                name: vienUcGa.name,
                calories: vienUcGa.baseCalories,
                proteinGrams: vienUcGa.baseProtein,
                carbsGrams: vienUcGa.baseCarbs,
                fatGrams: vienUcGa.baseFat,
                prepNote: vienUcGa.prepNote,
                ingredients: vienUcGa.ingredients.map((ing) => ({
                  ...ing,
                  scaledAmount: ing.baseAmount,
                  friendlyDisplay: `${ing.portionNote} (${ing.baseAmount}${ing.unit})`,
                })),
              },
              ...currentDays[0].meals.slice(1),
            ],
          },
          ...currentDays.slice(1),
        ],
      });
    });

    const { container } = render(
      <F7App theme="ios">
        <View>
          <Page name="meal-detail">
            <MealDetailPage dayIndex="0" mealIndex="0" />
          </Page>
        </View>
      </F7App>,
    );

    expect(screen.getByText('400 kcal')).toBeInTheDocument();
    expect(screen.getByText('39.0g')).toBeInTheDocument();
    expect(screen.getByText('47.2g')).toBeInTheDocument();
    expect(screen.getByText('4.9g')).toBeInTheDocument();

    const breakdownCard = container.querySelector('.fm-ing-breakdown-card');
    expect(breakdownCard).not.toBeNull();
    expect(container.querySelectorAll('.fm-ing-row')).toHaveLength(vienUcGa.ingredients.length);
    expect(screen.getByText('Ức gà phi lê (sống)')).toBeInTheDocument();
    expect(screen.getByLabelText('Khối lượng Ức gà phi lê (sống)')).toHaveValue('150');
    expect(screen.getByText('~1,2 lòng bàn tay')).toBeInTheDocument();
    expect(screen.getByText('173 kcal')).toBeInTheDocument();
    expect(screen.getByText('34.5g')).toBeInTheDocument();
    expect(screen.getAllByText('2.3g').length).toBeGreaterThanOrEqual(1);
    const firstRowZeroCarbs = container.querySelector('.fm-ing-row .fm-ing-macro-cell.is-carbs.is-zero');
    expect(firstRowZeroCarbs).not.toBeNull();
    expect(firstRowZeroCarbs).toHaveTextContent('0.0g');

    // Cách chế biến nhanh: timeline 3 bước, chip thời gian, không có tip
    const prepSteps = container.querySelectorAll('.fm-prep-step');
    expect(prepSteps).toHaveLength(3);
    const timeChips = container.querySelectorAll('.fm-prep-chip.is-time');
    expect(timeChips.length).toBeGreaterThanOrEqual(1);
    expect(Array.from(timeChips).map((c) => c.textContent)).toContain('5p');
    const chip10p = Array.from(container.querySelectorAll('.fm-prep-chip')).find(
      (c) => c.textContent === '10p/mặt',
    );
    expect(chip10p).not.toBeUndefined();
    expect(chip10p!.classList.contains('fm-prep-chip')).toBe(true);
    expect(container.querySelector('.fm-prep-tip')).toBeNull();

    const bookmarkLink = screen.getByRole('link', { name: /Xem video \/ công thức gốc/i });
    expect(bookmarkLink).toHaveAttribute('href', vienUcGa.videoUrl);

    // Khử lặp nhãn định lượng khi portionNote trùng với đơn vị hiển thị ("5 quả")
    const banhCanhTom = (defaultFoodDb as FoodItem[]).find(
      (f) => f.id === 'food_bf_banh_canh_tom',
    );
    if (banhCanhTom) {
      cleanup();
      act(() => {
        useAppStore.setState({
          days: [
            {
              ...currentDays[0],
              meals: [
                {
                  ...currentDays[0].meals[0],
                  foodId: banhCanhTom.id,
                  name: banhCanhTom.name,
                  calories: banhCanhTom.baseCalories,
                  proteinGrams: banhCanhTom.baseProtein,
                  carbsGrams: banhCanhTom.baseCarbs,
                  fatGrams: banhCanhTom.baseFat,
                  prepNote: banhCanhTom.prepNote,
                  ingredients: banhCanhTom.ingredients.map((ing) => ({
                    ...ing,
                    scaledAmount: ing.baseAmount,
                    friendlyDisplay: `${ing.portionNote} (${ing.baseAmount}${ing.unit})`,
                  })),
                },
                ...currentDays[0].meals.slice(1),
              ],
            },
            ...currentDays.slice(1),
          ],
        });
      });

      render(
        <F7App theme="ios">
          <View>
            <Page name="meal-detail">
              <MealDetailPage dayIndex="0" mealIndex="0" />
            </Page>
          </View>
        </F7App>,
      );

      expect(screen.getByLabelText('Khối lượng Trứng cút luộc')).toHaveValue('5');
    }

    cleanup();

    render(
      <F7App theme="ios">
        <View>
          <Page name="meal-detail">
            <MealDetailPage dayIndex="0" mealIndex="2" />
          </Page>
        </View>
      </F7App>,
    );
    expect(screen.queryByText(/Liên kết công thức/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Xem video \/ công thức gốc/i })).not.toBeInTheDocument();
  });

  it('món 1 bước chế biến có tip: không hiện số bước, tách tiền tố "Lưu ý" ra callout', () => {
    useAppStore.getState().resetAllData();
    const currentDays = useAppStore.getState().days;
    const namBo = (defaultFoodDb as FoodItem[]).find(
      (f) => f.id === 'food_bf_nam_bo_nuoc_tuong',
    )!;
    act(() => {
      useAppStore.setState({
        days: [
          {
            ...currentDays[0],
            meals: [
              {
                ...currentDays[0].meals[0],
                foodId: namBo.id,
                name: namBo.name,
                calories: namBo.baseCalories,
                proteinGrams: namBo.baseProtein,
                carbsGrams: namBo.baseCarbs,
                fatGrams: namBo.baseFat,
                prepNote: namBo.prepNote,
                ingredients: namBo.ingredients.map((ing) => ({
                  ...ing,
                  scaledAmount: ing.baseAmount,
                  friendlyDisplay: `${ing.portionNote} (${ing.baseAmount}${ing.unit})`,
                })),
              },
              ...currentDays[0].meals.slice(1),
            ],
          },
          ...currentDays.slice(1),
        ],
      });
    });

    const { container } = render(
      <F7App theme="ios">
        <View>
          <Page name="meal-detail">
            <MealDetailPage dayIndex="0" mealIndex="0" />
          </Page>
        </View>
      </F7App>,
    );

    const steps = container.querySelectorAll('.fm-prep-step');
    expect(steps).toHaveLength(1);
    expect(container.querySelectorAll('.fm-prep-step-index')).toHaveLength(0);
    expect(steps[0].textContent).toContain('hấp 15-20p');

    const tip = container.querySelector('.fm-prep-tip');
    expect(tip).not.toBeNull();
    expect(tip!.textContent).toContain('Món gốc không kèm tinh bột');
    expect(tip!.textContent).not.toContain('Lưu ý:');
  });
});
