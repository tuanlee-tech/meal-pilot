// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { CUSTOM_FOOD_CONSTANTS } from '../../config/constants';
import defaultFoodDb from '../../data/food-database.json';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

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

  const addBtn = await screen.findByRole('button', { name: /Thêm món mới/i }, { timeout: 4000 });
  expect(container.querySelector('.page[data-name="custom-foods"] [aria-busy="true"]')).toBeNull();
  return addBtn;
}

describe('Món ăn của tôi (Custom Foods) — Luồng UI & Thực đơn', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-04-01T00:00:00.000Z'));
    useAppStore.setState({ ...fresh, toast: null });
  });

  afterEach(() => {
    cleanup();
  });

  it('hiển thị trạng thái rỗng, báo lỗi khi nhập sai, tạo mới món thành công (kể cả khi hết Pro) và đưa vào Kho món', async () => {
    // Khóa Pro để xác nhận tính năng Món ăn của tôi không bị khóa sau Quyền Pro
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

    // Trạng thái rỗng
    expect(screen.getByText(/Chưa có món ăn của tôi/i)).toBeInTheDocument();

    // Mở form tạo mới
    fireEvent.click(addBtn);

    // Submit khi chưa nhập tên -> báo lỗi rõ ràng
    const saveBtn = await screen.findByRole('button', { name: /Lưu món ăn/i });
    fireEvent.click(saveBtn);
    await screen.findByText(/Vui lòng nhập tên món ăn/i);

    // Nhập tên hợp lệ nhưng chưa chọn Bữa -> báo lỗi chọn bữa
    const nameInput = screen.getByPlaceholderText(/VD: Ức gà áp chảo/i);
    fireEvent.change(nameInput, { target: { value: 'Ức gà áp chảo nhà làm' } });
    fireEvent.input(nameInput, { target: { value: 'Ức gà áp chảo nhà làm' } });

    fireEvent.click(saveBtn);
    await screen.findByText(/Vui lòng chọn ít nhất một bữa ăn/i);

    // Chọn Bữa trưa, nhập calo < 50 -> báo lỗi calo
    const lunchChip = screen.getByRole('button', { name: 'Bữa trưa' });
    fireEvent.click(lunchChip);

    const calInput = document.getElementById('custom-food-calories') as HTMLInputElement;
    expect(calInput).not.toBeNull();
    fireEvent.input(calInput, { target: { value: '20' } });

    fireEvent.click(saveBtn);
    await screen.findByText(/50 đến 2000 kcal/i);

    // Nhập đầy đủ hợp lệ
    fireEvent.input(calInput, { target: { value: '420' } });

    const proteinInput = document.getElementById('custom-food-protein') as HTMLInputElement;
    fireEvent.input(proteinInput, { target: { value: '45' } });

    const carbsInput = document.getElementById('custom-food-carbs') as HTMLInputElement;
    fireEvent.input(carbsInput, { target: { value: '10' } });

    const fatInput = document.getElementById('custom-food-fat') as HTMLInputElement;
    fireEvent.input(fatInput, { target: { value: '18' } });

    const prepNoteInput = screen.getByPlaceholderText(/Ghi chú cách sơ chế/i);
    fireEvent.change(prepNoteInput, { target: { value: 'Áp chảo 5 phút mỗi mặt' } });
    fireEvent.input(prepNoteInput, { target: { value: 'Áp chảo 5 phút mỗi mặt' } });

    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(useAppStore.getState().customFoods).toHaveLength(1);
    });

    const created = useAppStore.getState().customFoods[0];
    expect(created.id.startsWith(CUSTOM_FOOD_CONSTANTS.ID_PREFIX)).toBe(true);
    expect(created.name).toBe('Ức gà áp chảo nhà làm');
    expect(created.mealTypes).toEqual(['lunch']);

    // Hiển thị trong danh sách
    await screen.findByText('Ức gà áp chảo nhà làm');
    expect(screen.getByText('420 kcal')).toBeInTheDocument();

    // Loại tất cả món mặc định để đảm bảo pool lunch chỉ còn custom food
    const allDefaultIds = (defaultFoodDb as Array<{ id: string }>).map((f) => f.id);

    act(() => {
      useAppStore.setState({ earlyBirdFreeMode: true, excludedFoodIds: allDefaultIds });
      useAppStore.getState().rerollMeal(0, 1);
    });

    const lunchMealAfterReroll = useAppStore.getState().days[0].meals[1];
    expect(lunchMealAfterReroll.foodId).toBe(created.id);
    expect(lunchMealAfterReroll.name).toBe('Ức gà áp chảo nhà làm');
  });
});
