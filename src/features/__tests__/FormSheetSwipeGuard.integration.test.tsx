// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as F7App, Page, View } from 'framework7-react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../f7-init';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';
import type { GroceryItem } from '../../types/domain';
import { PriceSheetModal } from '../grocery/PriceSheetModal';
import { MetricSheetModal } from '../dashboard/MetricSheetModal';
import { IngredientFormSheetModal } from '../grocery/IngredientFormSheetModal';
import { CustomFoodsPage } from '../custom-foods/CustomFoodsPage';

beforeAll(() => {
  installF7JsdomStubs();
});

afterEach(() => {
  cleanup();
});

type F7SheetElement = HTMLElement & {
  f7Modal?: {
    params?: {
      swipeToClose?: boolean;
    };
  };
};

function dispatchSwipeDown(target: Element, distanceY = 90) {
  act(() => {
    const down = new Event('pointerdown', { bubbles: true, cancelable: true }) as Event & {
      clientX: number;
      clientY: number;
      pointerType: string;
    };
    down.clientX = 180;
    down.clientY = 120;
    down.pointerType = 'mouse';
    target.dispatchEvent(down);

    const move = new Event('pointermove', { bubbles: true, cancelable: true }) as Event & {
      clientX: number;
      clientY: number;
    };
    move.clientX = 180;
    move.clientY = 120 + distanceY;
    window.dispatchEvent(move);

    const up = new Event('pointerup', { bubbles: true, cancelable: true }) as Event & {
      clientX: number;
      clientY: number;
    };
    up.clientX = 180;
    up.clientY = 120 + distanceY;
    window.dispatchEvent(up);
  });
}

describe('Ticket 03: Vuốt đóng cho Sheet form và hỏi "Bỏ thay đổi?"', () => {
  it('Slice A: PriceSheetModal đóng ngay khi chưa sửa và hỏi "Bỏ thay đổi?" khi đã sửa', async () => {
    const item: GroceryItem = {
      ingredientId: 'ing_ga',
      name: 'Ức gà',
      unit: 'g',
      groceryCategory: 'meat_seafood',
      totalAmount: 500,
      unitPriceVnd: 120,
      estimatedCostVnd: 60000,
      purchasedAmount: 0,
      checked: false,
      batch: 1,
      friendlyDisplay: '500g',
      sources: [],
    };
    const onClose = vi.fn();

    render(
      <F7App theme="ios">
        <PriceSheetModal item={item} onClose={onClose} onSavePrice={vi.fn()} />
      </F7App>,
    );

    let sheetEl: F7SheetElement | null = null;
    await waitFor(() => {
      sheetEl = document.querySelector('.fm-price-sheet') as F7SheetElement | null;
      expect(sheetEl?.f7Modal?.params?.swipeToClose).toBe(true);
      const handle = sheetEl?.querySelector('.fm-sheet-handle');
      expect(handle).not.toBeNull();
      expect(handle?.closest('.page-content')).toBeNull();
    });

    // Chưa sửa -> vuốt xuống đóng sheet ngay
    const handle = sheetEl!.querySelector('.fm-sheet-handle')!;
    dispatchSwipeDown(handle);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Sửa giá bằng nút +10.000đ -> swipeToClose chuyển false
    onClose.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /\+10\.000đ/i }));
    await waitFor(() => {
      expect(sheetEl?.f7Modal?.params?.swipeToClose).toBe(false);
    });

    // Vuốt xuống khi đã sửa -> mở hộp thoại "Bỏ thay đổi?" và sheet vẫn mở
    dispatchSwipeDown(handle);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Bỏ thay đổi?')).toBeInTheDocument();

    // Chọn "Tiếp tục sửa" -> đóng hộp thoại, giữ nguyên giá vừa sửa
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục sửa' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Lưu giá 130\.000đ/i })).toBeInTheDocument();

    // Vuốt xuống lần nữa và chọn "Bỏ" -> đóng hộp thoại và đóng sheet
    dispatchSwipeDown(handle);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);

    // Nút đóng X vẫn hoạt động bình thường
    fireEvent.click(document.querySelector('.fm-price-sheet .fm-sheet-close')!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('Slice B: MetricSheetModal đóng ngay khi chưa sửa và hỏi "Bỏ thay đổi?" khi đã sửa', async () => {
    const onClose = vi.fn();

    render(
      <F7App theme="ios">
        <MetricSheetModal
          opened={true}
          onClose={onClose}
          defaultWeightKg={72}
          defaultBodyFatPct={24}
          onAddMetric={vi.fn()}
        />
      </F7App>,
    );

    let sheetEl: F7SheetElement | null = null;
    await waitFor(() => {
      sheetEl = document.querySelector('.fm-metric-sheet') as F7SheetElement | null;
      expect(sheetEl?.f7Modal?.params?.swipeToClose).toBe(true);
      expect(sheetEl?.querySelector('.fm-sheet-handle')).not.toBeNull();
    });

    // Chưa sửa -> vuốt xuống đóng sheet ngay
    const handle = sheetEl!.querySelector('.fm-sheet-handle')!;
    dispatchSwipeDown(handle);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Sửa cân nặng / chọn preset ngày -> swipeToClose chuyển false
    onClose.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Hôm qua' }));
    await waitFor(() => {
      expect(sheetEl?.f7Modal?.params?.swipeToClose).toBe(false);
    });

    // Vuốt xuống -> mở hộp thoại "Bỏ thay đổi?" và sheet vẫn mở
    dispatchSwipeDown(handle);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Bỏ thay đổi?')).toBeInTheDocument();

    // Chọn "Tiếp tục sửa" -> giữ nguyên dữ liệu
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục sửa' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hôm qua' })).toHaveClass('is-active');

    // Vuốt xuống lần nữa và chọn "Bỏ" -> đóng sheet và reset dữ liệu
    dispatchSwipeDown(handle);
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Hôm nay' })).toHaveClass('is-active');
  });

  it('Slice C: IngredientFormSheetModal đóng ngay khi chưa sửa và hỏi "Bỏ thay đổi?" khi đã sửa', async () => {
    const onClose = vi.fn();

    render(
      <F7App theme="ios">
        <IngredientFormSheetModal
          opened={true}
          editingIngredient={null}
          onClose={onClose}
          onCreate={vi.fn().mockReturnValue({ ok: false, error: 'err' })}
          onUpdate={vi.fn().mockReturnValue({ ok: false, error: 'err' })}
          onSetImage={vi.fn().mockResolvedValue(undefined)}
          onResetImage={vi.fn().mockResolvedValue(undefined)}
          onDelete={vi.fn()}
          onRestoreDefault={vi.fn()}
        />
      </F7App>,
    );

    let sheetEl: F7SheetElement | null = null;
    await waitFor(() => {
      sheetEl = document.querySelector('.fm-ingredient-form-sheet') as F7SheetElement | null;
      expect(sheetEl?.f7Modal?.params?.swipeToClose).toBe(true);
      expect(sheetEl?.querySelector('.fm-sheet-handle')).not.toBeNull();
    });

    // Chưa sửa -> vuốt xuống đóng ngay
    const handle = sheetEl!.querySelector('.fm-sheet-handle')!;
    dispatchSwipeDown(handle);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Nhập tên nguyên liệu -> swipeToClose chuyển false
    onClose.mockClear();
    const nameInput = sheetEl!.querySelector('input[placeholder*="Cá hồi"]') as HTMLInputElement;
    fireEvent.input(nameInput, { target: { value: 'Cá hồi Na Uy' } });
    await waitFor(() => {
      expect(sheetEl?.f7Modal?.params?.swipeToClose).toBe(false);
    });

    // Vuốt xuống -> mở hộp thoại "Bỏ thay đổi?"
    dispatchSwipeDown(handle);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Bỏ thay đổi?')).toBeInTheDocument();

    // Chọn "Tiếp tục sửa" -> giữ nguyên tên đang nhập
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục sửa' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(nameInput.value).toBe('Cá hồi Na Uy');

    // Vuốt xuống lần nữa và chọn "Bỏ" -> đóng sheet và xóa thay đổi
    dispatchSwipeDown(handle);
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(nameInput.value).toBe('');
  });

  it('Slice D: CustomFoodsPage (.fm-add-custom-food-sheet) đóng ngay khi chưa sửa và hỏi "Bỏ thay đổi?" khi đã sửa', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-01T08:00:00.000Z'));
    useAppStore.setState({ ...fresh, toast: null, onboardingCompleted: true });

    render(
      <F7App theme="ios">
        <View>
          <Page>
            <CustomFoodsPage />
          </Page>
        </View>
      </F7App>,
    );

    const addBtn = screen.getAllByRole('button', { name: 'Thêm món mới' })[0];
    fireEvent.click(addBtn);

    let sheetEl: F7SheetElement | null = null;
    await waitFor(() => {
      sheetEl = document.querySelector('.fm-add-custom-food-sheet') as F7SheetElement | null;
      expect(sheetEl).toHaveClass('modal-in');
      expect(sheetEl?.f7Modal?.params?.swipeToClose).toBe(true);
      expect(sheetEl?.querySelector('.fm-sheet-handle')).not.toBeNull();
    });

    // Chưa sửa -> vuốt xuống đóng sheet ngay
    const handle = sheetEl!.querySelector('.fm-sheet-handle')!;
    dispatchSwipeDown(handle);
    await waitFor(() => {
      expect(sheetEl).not.toHaveClass('modal-in');
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Mở lại, nhập tên món -> swipeToClose chuyển false
    fireEvent.click(addBtn);
    await waitFor(() => {
      expect(sheetEl).toHaveClass('modal-in');
    });
    const nameInput = document.getElementById('custom-food-name') as HTMLInputElement;
    fireEvent.input(nameInput, { target: { value: 'Cơm gà áp chảo' } });
    await waitFor(() => {
      expect(sheetEl?.f7Modal?.params?.swipeToClose).toBe(false);
    });

    // Kéo xuống trong .page-content khi đang cuộn giữa trang (scrollTop > 0) -> không mở dialog
    const pageContent = sheetEl!.querySelector('.page-content') as HTMLElement;
    Object.defineProperty(pageContent, 'scrollTop', { configurable: true, value: 80 });
    dispatchSwipeDown(pageContent);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Kéo xuống từ thanh nắm -> mở hộp thoại "Bỏ thay đổi?" và sheet vẫn mở
    dispatchSwipeDown(handle);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Bỏ thay đổi?')).toBeInTheDocument();
    expect(sheetEl).toHaveClass('modal-in');

    // Chọn "Tiếp tục sửa" -> giữ nguyên tên món đang nhập
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục sửa' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(nameInput.value).toBe('Cơm gà áp chảo');

    // Vuốt xuống lần nữa và chọn "Bỏ" -> đóng sheet và hủy dữ liệu nhập dở
    dispatchSwipeDown(handle);
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ' }));
    await waitFor(() => {
      expect(sheetEl).not.toHaveClass('modal-in');
    });

    fireEvent.click(addBtn);
    await waitFor(() => {
      expect(sheetEl).toHaveClass('modal-in');
    });
    expect((document.getElementById('custom-food-name') as HTMLInputElement).value).toBe('');
  });
});
