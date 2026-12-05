// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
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

function setOnlineStatus(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value: online,
  });
}

describe('MealDetailPage — Video hướng dẫn', () => {
  afterEach(() => {
    cleanup();
    setOnlineStatus(true);
    useAppStore.getState().resetAllData();
  });

  it('hiển thị nút tìm kiếm khi chưa có videoUrl, mở/đóng modal phát youtube-nocookie.com khi có videoUrl, và báo lỗi mạng khi offline', () => {
    setOnlineStatus(true);
    useAppStore.getState().resetAllData();

    const { container } = render(
      <F7App theme="ios">
        <View>
          <Page name="meal-detail">
            <MealDetailPage dayIndex="0" mealIndex="0" />
          </Page>
        </View>
      </F7App>,
    );

    // 1. Món mặc định chưa có videoUrl -> hiển thị nút "Tìm video trên YouTube" mở tab mới
    const firstMeal = useAppStore.getState().days[0].meals[0];
    const searchLink = screen.getByRole('link', { name: /Tìm video trên YouTube/i });
    expect(searchLink).toBeInTheDocument();
    expect(searchLink).toHaveAttribute('target', '_blank');
    expect(searchLink).toHaveAttribute(
      'href',
      `https://www.youtube.com/results?search_query=${encodeURIComponent(`${firstMeal.name} cách làm`).replace(/%20/g, '+')}`,
    );
    expect(container.querySelector('iframe')).toBeNull();

    // 2. Cập nhật Món của tôi có videoUrl hợp lệ -> hiện nút "Xem video hướng dẫn"
    const currentDays = useAppStore.getState().days;
    const customFood: FoodItem = {
      ...(defaultFoodDb[0] as FoodItem),
      id: 'custom_video_meal',
      name: 'Ức gà áp chảo mật ong',
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    };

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

    const watchBtn = screen.getByRole('button', { name: /Xem video hướng dẫn/i });
    expect(watchBtn).toBeInTheDocument();
    expect(container.querySelector('iframe')).toBeNull();

    // Mở modal -> mount iframe youtube-nocookie.com với playsinline=1
    fireEvent.click(watchBtn);
    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?playsinline=1&rel=0',
    );

    // Đóng modal -> unmount iframe hoàn toàn
    const closeBtn = screen.getByRole('button', { name: /Đóng video hướng dẫn/i });
    fireEvent.click(closeBtn);
    expect(container.querySelector('iframe')).toBeNull();

    // 3. Khi thiết bị offline -> mở modal hiện thông báo cần kết nối Internet thay vì iframe
    setOnlineStatus(false);
    fireEvent.click(watchBtn);
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByText(/Không có kết nối Internet/i)).toBeInTheDocument();
  });
});
