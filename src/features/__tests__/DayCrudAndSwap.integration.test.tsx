// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as F7App, Page, View } from 'framework7-react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';
import { MealDetailPage } from '../meal-plan/MealDetailPage';

beforeAll(() => {
  installF7JsdomStubs();
});

describe('CRUD Bữa đã lên trên Lịch ngày & Đổi buổi xuyên ngày (UI)', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-12-01T08:00:00.000Z'));
    useAppStore.setState({
      ...fresh,
      earlyBirdFreeMode: false,
      wallet: {
        ...fresh.wallet,
        trialStartedAt: '2020-01-01T00:00:00.000Z',
        proExpiresAt: null,
      },
      toast: null,
      onboardingCompleted: true,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('chọn đích danh món từ Kho món (có tìm kiếm + lọc), xóa bữa ăn ngoài, sửa khẩu phần và Đổi buổi xuyên ngày', async () => {
    const { container } = render(<App />);

    const mealTabLink = container.querySelector('a[data-tab="#view-mealplan"]')!;
    fireEvent.click(mealTabLink);

    // 1. Mở sheet Chọn món cho bữa trưa (index 1)
    const pickButtons = await screen.findAllByRole('button', { name: /Chọn món/i });
    fireEvent.click(pickButtons[1]);

    const pickerSearch = await screen.findByPlaceholderText(/Tìm tên món hoặc nguyên liệu/i, {}, { timeout: 4000 });
    const pickerSheet = container.querySelector('.fm-food-picker-sheet');
    expect(pickerSheet?.querySelector('.list.media-list')).not.toBeNull();
    expect(pickerSheet?.parentElement?.classList.contains('framework7-root')).toBe(true);
    expect(pickerSheet?.closest('.page-content')).toBeNull();

    // Lọc theo Bữa & Phong cách nấu rồi tìm kiếm
    const breakfastFilterBtn = container.querySelector('.fm-food-picker-sheet [aria-label="Lọc theo bữa"] button:nth-child(2)') as HTMLElement;
    fireEvent.click(breakfastFilterBtn);
    const allSlotFilterBtn = container.querySelector('.fm-food-picker-sheet [aria-label="Lọc theo bữa"] button:nth-child(1)') as HTMLElement;
    fireEvent.click(allSlotFilterBtn);
    const quickFilterBtn = container.querySelector('.fm-food-picker-sheet [aria-label="Lọc theo phong cách nấu"] button:nth-child(2)') as HTMLElement;
    fireEvent.click(quickFilterBtn);
    const allStyleFilterBtn = container.querySelector('.fm-food-picker-sheet [aria-label="Lọc theo phong cách nấu"] button:nth-child(1)') as HTMLElement;
    fireEvent.click(allStyleFilterBtn);

    fireEvent.change(pickerSearch, { target: { value: 'sườn' } });

    const suonItem = await screen.findByText('Cơm Sườn Sốt Teriyaki');
    fireEvent.click(suonItem);

    await waitFor(() => {
      expect(useAppStore.getState().days[0].meals[1].foodId).toBe('food_ln_suon_cot_let');
    });

    // 2. Xóa bữa trưa vì ăn ngoài -> khung bữa trống hiển thị ngân sách chừa riêng
    const clearLunchBtn = screen.getByRole('button', { name: /Ăn ngoài Cơm Sườn Sốt Teriyaki/i });
    fireEvent.click(clearLunchBtn);

    await waitFor(() => {
      expect(useAppStore.getState().days[0].meals[1].isEmpty).toBe(true);
    });
    expect(screen.getAllByText(/Khung bữa trống/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Chừa riêng/i).length).toBeGreaterThan(0);

    // 3. Chọn món lại vào khung bữa trống
    const rePickBtn = screen.getByRole('button', { name: /Chọn món từ Kho/i });
    fireEvent.click(rePickBtn);
    const miTronItem = await screen.findByText('Mì Trộn Tôm Trứng');
    fireEvent.click(miTronItem);

    await waitFor(() => {
      expect(Boolean(useAppStore.getState().days[0].meals[1].isEmpty)).toBe(false);
      expect(useAppStore.getState().days[0].meals[1].foodId).toBe('food_ln_mi_tron_tom_trung');
    });

    // 4. Đổi buổi xuyên ngày (từ Thứ 2 sang Thứ 5)
    const swapLunchBtn = screen.getByRole('button', { name: /Đổi buổi Mì Trộn Tôm Trứng/i });
    fireEvent.click(swapLunchBtn);

    const thu5Btn = await screen.findByRole('button', { name: 'T5' });
    fireEvent.click(thu5Btn);

    const targetRow = container.querySelectorAll('.fm-swap-sheet .fm-swap-row')[1];
    expect(targetRow).toBeDefined();
    fireEvent.click(targetRow!);

    await waitFor(() => {
      expect(useAppStore.getState().days[3].meals[1].foodId).toBe('food_ln_mi_tron_tom_trung');
    });

    // 5. Tab Mua sắm cập nhật ngay sau Đổi buổi xuyên ngày
    const groceryTab = container.querySelector('a[data-tab="#view-grocery"]')!;
    fireEvent.click(groceryTab);
    expect(container.querySelectorAll('#view-grocery .fm-grocery-row').length).toBeGreaterThan(0);
  });

  it('MealDetailPage cho phép sửa khẩu phần bằng hệ số nhanh và nút +/- nguyên liệu', async () => {
    act(() => {
      useAppStore.getState().assignMealSlotFood(0, 1, 'food_ln_suon_cot_let');
    });

    render(
      <F7App theme="ios">
        <View>
          <Page name="meal-detail">
            <MealDetailPage dayIndex="0" mealIndex="1" />
          </Page>
        </View>
      </F7App>,
    );

    const multBtn = screen.getByRole('button', { name: '1.5x' });
    fireEvent.click(multBtn);
    expect(useAppStore.getState().days[0].meals[1].isManualPortion).toBe(true);

    const firstIngBefore = useAppStore.getState().days[0].meals[1].ingredients[0].scaledAmount;
    const plusButtons = screen.getAllByRole('button', { name: /Tăng định lượng/i });
    fireEvent.click(plusButtons[0]);
    expect(useAppStore.getState().days[0].meals[1].ingredients[0].scaledAmount).toBeGreaterThan(
      firstIngBefore,
    );
  });
});
