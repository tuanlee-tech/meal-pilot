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

    expect(container.querySelector('.media-list')).not.toBeNull();
    expect(screen.getByText('Ức gà phi lê (sống)')).toBeInTheDocument();
    expect(screen.getByText('150g')).toBeInTheDocument();
    expect(screen.getByText(/~1,2 lòng bàn tay/)).toBeInTheDocument();
    expect(screen.getByText(/173 kcal \/ P 34\.5g \/ C 0\.0g \/ F 2\.3g/)).toBeInTheDocument();

    const bookmarkLink = screen.getByRole('link', { name: /Xem video \/ công thức gốc/i });
    expect(bookmarkLink).toHaveAttribute('href', vienUcGa.videoUrl);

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
});
