// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as F7App, Page, View } from 'framework7-react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { CUSTOM_FOOD_CONSTANTS } from '../../config/constants';
import defaultFoodDb from '../../data/food-database.json';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';
import { MealDetailPage } from '../meal-plan/MealDetailPage';

beforeAll(() => {
  installF7JsdomStubs();
});

async function openCustomFoodsSubpage(container: HTMLElement) {
  const walletTab = container.querySelector('a[data-tab="#view-wallet"]');
  expect(walletTab).not.toBeNull();
  fireEvent.click(walletTab!);

  const customFoodsLink = container.querySelector('a.item-link[href="/custom-foods/"]');
  expect(customFoodsLink).not.toBeNull();
  fireEvent.click(customFoodsLink!);

  const addBtns = await screen.findAllByRole('button', { name: /Thêm món mới/i }, { timeout: 4000 });
  expect(container.querySelector('.page[data-name="custom-foods"] [aria-busy="true"]')).toBeNull();
  return addBtns[0];
}

describe('Kho món phi phân loại & Liên kết 2 chiều Kho nguyên liệu (UI Integration)', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-04-01T00:00:00.000Z'));
    useAppStore.setState({ ...fresh, toast: null, onboardingCompleted: true });
  });

  afterEach(() => {
    cleanup();
  });

  it('bỏ ô nhập tay Calo/Macro, bắt buộc >= 1 nguyên liệu từ Kho nguyên liệu và tự cộng 100% Calo/Macro (kể cả khi hết Pro)', async () => {
    useAppStore.setState((prev) => ({
      earlyBirdFreeMode: false,
      wallet: {
        ...prev.wallet,
        trialStartedAt: '2020-01-01T00:00:00.000Z',
        proExpiresAt: null,
      },
    }));

    const { container } = render(<App />);
    const addBtn = await openCustomFoodsSubpage(container);

    expect(screen.getByText(/Chưa có món ăn của tôi/i)).toBeInTheDocument();
    fireEvent.click(addBtn);

    // Không còn các ô tự nhập Calo/Macro hay công tắc Món khô bữa trưa
    expect(document.getElementById('custom-food-calories')).toBeNull();
    expect(document.getElementById('custom-food-protein')).toBeNull();
    expect(document.getElementById('custom-food-carbs')).toBeNull();
    expect(document.getElementById('custom-food-fat')).toBeNull();
    expect(screen.queryByText(/Món khô bữa trưa/i)).not.toBeInTheDocument();

    const saveBtn = await screen.findByRole('button', { name: /Lưu món ăn/i });
    fireEvent.click(saveBtn);
    await screen.findByText(/Vui lòng nhập tên món ăn/i);

    // Nhập tên nhưng chưa chọn nguyên liệu -> báo lỗi >= 1 nguyên liệu
    const nameInput = screen.getByPlaceholderText(/VD: Ức gà áp chảo/i);
    fireEvent.input(nameInput, { target: { value: 'Ức gà áp chảo nhà làm' } });
    fireEvent.click(saveBtn);
    await screen.findByText(/Vui lòng chọn ít nhất 1 nguyên liệu/i);

    // Tìm & chọn Ức gà phi lê từ Kho nguyên liệu, chỉnh định lượng lên 200g -> tự tính 230 kcal
    const ingSearch = screen.getByLabelText('Tìm nguyên liệu từ Kho nguyên liệu');
    fireEvent.change(ingSearch, { target: { value: 'uc ga' } });
    fireEvent.click(screen.getByRole('button', { name: /Chọn nguyên liệu Ức gà phi lê/i }));

    const amountInput = screen.getByLabelText(/Định lượng Ức gà phi lê/i) as HTMLInputElement;
    fireEvent.change(amountInput, { target: { value: '200' } });

    const summaryCard = screen.getByLabelText('Tổng dinh dưỡng tự tính');
    expect(summaryCard.textContent).toContain('230 kcal');

    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(useAppStore.getState().customFoods).toHaveLength(1);
    });

    const created = useAppStore.getState().customFoods[0];
    expect(created.id.startsWith(CUSTOM_FOOD_CONSTANTS.ID_PREFIX)).toBe(true);
    expect(created.baseCalories).toBe(230);
    expect(created.baseProtein).toBe(46);

    // Đưa vào thực đơn qua rerollMeal khi ẩn hết món mặc định
    const allDefaultIds = (defaultFoodDb as Array<{ id: string }>).map((f) => f.id);
    act(() => {
      useAppStore.setState({ onboardingCompleted: true, earlyBirdFreeMode: true, excludedFoodIds: allDefaultIds });
      useAppStore.getState().rerollMeal(0, 1);
    });
    expect(useAppStore.getState().days[0].meals[1].foodId).toBe(created.id);
  });

  it('tạo nhanh Nguyên liệu mới ngay tại chỗ khi tạo món và đồng bộ tức thì sang Kho nguyên liệu ở Tab Mua sắm', async () => {
    const { container } = render(<App />);
    const addBtn = await openCustomFoodsSubpage(container);
    fireEvent.click(addBtn);

    fireEvent.input(await screen.findByPlaceholderText(/VD: Ức gà áp chảo/i), {
      target: { value: 'Cá hồi nướng bơ' },
    });

    // Mở chế độ tạo nhanh nguyên liệu mới tại chỗ
    fireEvent.click(screen.getByRole('button', { name: /Tạo nguyên liệu mới tại chỗ/i }));

    fireEvent.input(document.getElementById('quick-ing-name') as HTMLInputElement, {
      target: { value: 'Cá hồi Na Uy tươi' },
    });
    fireEvent.input(document.getElementById('quick-ing-used-amount') as HTMLInputElement, {
      target: { value: '150' },
    });
    fireEvent.change(document.getElementById('quick-ing-cal') as HTMLInputElement, {
      target: { value: '200' },
    });
    fireEvent.change(document.getElementById('quick-ing-protein') as HTMLInputElement, {
      target: { value: '20' },
    });
    fireEvent.change(document.getElementById('quick-ing-fat') as HTMLInputElement, {
      target: { value: '12' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Lưu nguyên liệu & Thêm vào món/i }));

    // Quay lại form món ăn với tổng calo tự tính = 150/100 * 200 = 300 kcal
    await waitFor(() => {
      const summary = screen.getByLabelText('Tổng dinh dưỡng tự tính');
      expect(summary.textContent).toContain('300 kcal');
    });

    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      expect(useAppStore.getState().customFoods).toHaveLength(1);
    });
    expect(
      useAppStore.getState().ingredientCatalog.some((i) => i.name === 'Cá hồi Na Uy tươi'),
    ).toBe(true);

    // Chuyển sang Tab Mua sắm -> Kho nguyên liệu để xác nhận nguyên liệu mới đã đồng bộ tức thì
    const groceryTab = container.querySelector('a[data-tab="#view-grocery"]');
    fireEvent.click(groceryTab!);
    fireEvent.click(await screen.findByRole('tab', { name: /Kho nguyên liệu/i }));
    expect(await screen.findByText('Cá hồi Na Uy tươi')).toBeInTheDocument();
  });

  it('sửa Link video / công thức cho Món của tôi và phản ánh ngay trên MealDetailPage', async () => {
    const createdRes = useAppStore.getState().addCustomFood({
      name: 'Cơm gạo lứt ức gà',
      prepNote: 'Áp chảo ức gà',
      ingredients: [{ ingredientId: 'ing_chicken_breast', baseAmount: 200 }],
    });
    expect(createdRes.ok).toBe(true);
    if (!createdRes.ok) return;

    const currentDays = useAppStore.getState().days;
    useAppStore.setState({
      onboardingCompleted: true,
      days: [
        {
          ...currentDays[0],
          meals: [
            {
              ...currentDays[0].meals[0],
              foodId: createdRes.item.id,
              name: createdRes.item.name,
            },
            ...currentDays[0].meals.slice(1),
          ],
        },
        ...currentDays.slice(1),
      ],
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    const customFoodsPage = container.querySelector('.page[data-name="custom-foods"]') as HTMLElement;
    const foodRow = Array.from(customFoodsPage.querySelectorAll('.item-title')).find(
      (el) => el.textContent === 'Cơm gạo lứt ức gà',
    );
    fireEvent.click(foodRow!);

    const videoInput = document.getElementById('custom-food-video-url') as HTMLInputElement;
    const updatedUrl = 'https://www.tiktok.com/@fitmacro/video/7777777777';
    fireEvent.input(videoInput, { target: { value: updatedUrl } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      expect(useAppStore.getState().customFoods[0].videoUrl).toBe(updatedUrl);
    });

    cleanup();

    render(
      <F7App theme="ios">
        <View>
          <Page name="meal-detail">
            <MealDetailPage dayIndex="0" mealIndex="0" />
          </Page>
        </View>
      </F7App>,
    );
    const bookmarkLink = screen.getByRole('link', { name: /Xem video \/ công thức gốc/i });
    expect(bookmarkLink).toHaveAttribute('href', updatedUrl);
  });
});
