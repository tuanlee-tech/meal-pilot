// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App as F7App, View } from 'framework7-react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../../f7-init';
import { computeNextGroceryPurchaseState } from '../../../core/grocery-tracker';
import { createDefaultAppState } from '../../../storage/app-storage';
import { useAppStore } from '../../../store/useAppStore';
import { installF7JsdomStubs } from '../../../test/installF7JsdomStubs';
import type { MealSlotType, TrackedGroceryItem } from '../../../types/domain';
import { GroceryPage } from '../GroceryPage';
import {
  clearAllLocalMealImages,
  createLocalMealMediaStore,
  setActiveLocalMealMediaStore,
} from '../../../storage/meal-media-storage';

beforeAll(() => {
  installF7JsdomStubs();
});

function renderGroceryWithF7(onJumpToMeal?: (dayIndex: number, slotType: MealSlotType) => void) {
  return render(
    <F7App theme="ios" name="MealPilotTest">
      <View main>
        <GroceryPage isActive onJumpToMeal={onJumpToMeal} />
      </View>
    </F7App>,
  );
}

describe('GroceryPage (Wave 4b — Truy vết chéo & Mua thiếu một phần)', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState();
    useAppStore.setState({
      ...fresh,
      hydrated: true,
      groceryMode: 'weekly_1',
      purchasedGroceryAmounts: {},
      checkedGroceryKeys: [],
    });
  });

  afterEach(async () => {
    cleanup();
    await clearAllLocalMealImages();
    setActiveLocalMealMediaStore(undefined);
  });

  it('hiển thị tóm tắt số bữa dùng, mở rộng truy vết Ngày - Bữa - Tên món - Định lượng và gọi onJumpToMeal khi bấm dòng truy vết', () => {
    const onJumpToMeal = vi.fn();
    const { container } = renderGroceryWithF7(onJumpToMeal);

    // Không có button lồng trong button và không chứa ký tự nhiễu cấm
    expect(container.querySelectorAll('button button')).toHaveLength(0);
    expect(container.textContent ?? '').not.toMatch(/[•·→↗✓]/);

    // Nút tóm tắt "Dùng trong X bữa" tồn tại
    const traceToggleButtons = screen.getAllByRole('button', {
      name: /bữa dùng/i,
    });
    expect(traceToggleButtons.length).toBeGreaterThan(0);

    const firstToggle = traceToggleButtons[0];
    expect(firstToggle).toHaveAttribute('aria-expanded', 'false');
    expect(firstToggle.textContent).toMatch(/Dùng trong \d+ bữa/);

    // Bấm mở rộng danh sách truy vết
    fireEvent.click(firstToggle);
    expect(firstToggle).toHaveAttribute('aria-expanded', 'true');
    expect(container.querySelectorAll('button button')).toHaveLength(0);

    const sourceRows = container.querySelectorAll('button.fm-grocery-source-row');
    expect(sourceRows.length).toBeGreaterThan(0);

    // Kiểm tra dòng truy vết đầu tiên có đủ Ngày (Thứ ... / Chủ Nhật) và Bữa (Bữa Sáng/Trưa/Xế/Tối)
    const firstSourceRow = sourceRows[0] as HTMLButtonElement;
    expect(firstSourceRow.textContent).toMatch(/Thứ [2-7]|Chủ Nhật/);
    expect(firstSourceRow.textContent).toMatch(/Bữa (Sáng|Trưa|Xế|Tối)/);

    // Bấm vào dòng truy vết -> điều hướng sang tab Thực đơn đúng (dayIndex, slotType)
    fireEvent.click(firstSourceRow);
    expect(onJumpToMeal).toHaveBeenCalledTimes(1);
    const [calledDayIdx, calledSlot] = onJumpToMeal.mock.calls[0];
    expect(calledDayIdx).toBeGreaterThanOrEqual(0);
    expect(calledDayIdx).toBeLessThanOrEqual(6);
    expect(['breakfast', 'lunch', 'snack', 'dinner']).toContain(calledSlot);

    // Bấm lần nữa để thu gọn
    fireEvent.click(firstToggle);
    expect(firstToggle).toHaveAttribute('aria-expanded', 'false');
    expect(container.querySelectorAll('button.fm-grocery-source-row')).toHaveLength(0);
  });

  it('hiển thị trạng thái Mua thiếu một phần + Cần mua thêm <định lượng> và chốt đủ 100% khi chạm tích mua qua toggleTrackedGroceryItem', () => {
    // Gắn giả lập action Pha 3 toggleTrackedGroceryItem trên store để kiểm thử trọn vòng đời UI
    useAppStore.setState({
      toggleTrackedGroceryItem: (item: TrackedGroceryItem) => {
        const s = useAppStore.getState();
        const next = computeNextGroceryPurchaseState(
          item,
          s.purchasedGroceryAmounts,
          s.checkedGroceryKeys,
        );
        useAppStore.setState(next);
      },
    } as Partial<ReturnType<typeof useAppStore.getState>>);

    const { container } = renderGroceryWithF7();

    // Tìm mục đi chợ đầu tiên và giả lập đã mua 50% khối lượng -> chuyển sang Mua thiếu một phần
    const firstCheckBtn = container.querySelector(
      'button.fm-grocery-check-zone',
    ) as HTMLButtonElement;
    expect(firstCheckBtn).not.toBeNull();

    // Tích lần 1 -> mua đủ 100%
    fireEvent.click(firstCheckBtn);
    const amountsAfterFirstCheck = useAppStore.getState().purchasedGroceryAmounts;
    const [firstScopeKey, fullAmount] = Object.entries(amountsAfterFirstCheck)[0];
    expect(fullAmount).toBeGreaterThan(0);

    // Giả lập khối lượng đã mua trước đó nhỏ hơn tổng lượng cần mua hiện tại (ví dụ mua nửa lượng)
    const halfAmount = Math.max(1, Math.floor(fullAmount / 2));
    act(() => {
      useAppStore.setState({
        purchasedGroceryAmounts: {
          [firstScopeKey]: halfAmount,
        },
      });
    });

    // Giao diện tự chuyển sang trạng thái "Mua thiếu một phần" kèm nhãn "Cần mua thêm ..."
    expect(screen.getByText('Mua thiếu một phần')).toBeInTheDocument();
    expect(screen.getByText(/Cần mua thêm/i)).toBeInTheDocument();
    expect(container.querySelector('.fm-grocery-partial-track')).not.toBeNull();
    expect(container.textContent ?? '').not.toMatch(/[•·→↗✓]/);

    // Tích lần 2 trên mục đang Mua thiếu một phần -> chốt mua đủ 100%
    const updatedCheckBtn = container.querySelector(
      'button.fm-grocery-check-zone',
    ) as HTMLButtonElement;
    fireEvent.click(updatedCheckBtn);

    expect(useAppStore.getState().purchasedGroceryAmounts[firstScopeKey]).toBe(fullAmount);
    expect(screen.queryByText('Mua thiếu một phần')).toBeNull();

    // Tích lần 3 khi đã mua đủ -> bỏ tích về 0
    const completedCheckBtn = container.querySelector(
      'button.fm-grocery-check-zone',
    ) as HTMLButtonElement;
    fireEvent.click(completedCheckBtn);
    expect(useAppStore.getState().purchasedGroceryAmounts[firstScopeKey]).toBeUndefined();
  });

  it('chuyển đổi 2 chế độ Cần mua / Kho nguyên liệu, thêm nguyên liệu mới kèm ảnh thumbnail và Cần mua ngay tuần này', async () => {
    const mediaStore = createLocalMealMediaStore({
      hasIndexedDb: false,
      urlHost: {
        createObjectURL: () => 'blob:mock-ing-thumb',
        revokeObjectURL: vi.fn(),
      },
    });
    setActiveLocalMealMediaStore(mediaStore);

    const mockProcessImage = vi.fn(async () => ({
      blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' }),
      width: 320,
      height: 320,
      bytes: 1200,
      mimeType: 'image/webp',
    }));

    const { container } = render(
      <F7App theme="ios" name="MealPilotTest">
        <View main>
          <GroceryPage isActive processImageOverride={mockProcessImage} />
        </View>
      </F7App>,
    );

    // Chuyển sang chế độ Kho nguyên liệu
    fireEvent.click(screen.getByRole('tab', { name: 'Kho nguyên liệu' }));
    expect(await screen.findByText(/69 nguyên liệu trong kho/i)).toBeInTheDocument();

    // Tìm kiếm không dấu
    const searchInput = screen.getByLabelText('Tìm nguyên liệu');
    fireEvent.change(searchInput, { target: { value: 'uc ga' } });
    expect(screen.getByText(/Ức gà phi lê/i)).toBeInTheDocument();
    fireEvent.change(searchInput, { target: { value: '' } });

    // Bấm + Thêm nguyên liệu
    fireEvent.click(screen.getByRole('button', { name: 'Thêm nguyên liệu' }));
    const nameInput = await screen.findByPlaceholderText(/Cá hồi Na Uy/i);
    fireEvent.input(nameInput, { target: { value: 'Cá thu Nhật' } });

    // Upload ảnh thumbnail
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([new Uint8Array([9, 8, 7])], 'cathu.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [file] } });
    await vi.waitFor(() => expect(mockProcessImage).toHaveBeenCalledTimes(1));

    // Bật Cần mua ngay tuần này
    const buyToggle = screen
      .getByText('Cần mua ngay tuần này')
      .closest('li')!
      .querySelector('input[type="checkbox"]') as HTMLInputElement;
    fireEvent.click(buyToggle);
    fireEvent.change(buyToggle, { target: { checked: true } });

    const saveBtn = await screen.findByRole('button', {
      name: /Lưu nguyên liệu|Lưu & Thêm vào Cần mua/i,
    });
    fireEvent.click(saveBtn);

    await vi.waitFor(() => {
      const saved = useAppStore
        .getState()
        .ingredientCatalog.find((i) => i.name === 'Cá thu Nhật');
      expect(saved).toBeDefined();
      expect(saved?.imageUrl).toMatch(/^media:ing:/);
    });

    expect(screen.getByText('Cá thu Nhật')).toBeInTheDocument();
    expect(container.querySelectorAll('button button')).toHaveLength(0);
    expect(container.textContent ?? '').not.toMatch(/[•·→↗✓]/);

    // Chuyển về Cần mua -> thấy Cá thu Nhật kèm nhãn Mua thêm ngoài thực đơn
    fireEvent.click(screen.getByRole('tab', { name: 'Cần mua' }));
    expect(screen.getByText('Cá thu Nhật')).toBeInTheDocument();
    expect(screen.getByText('Mua thêm ngoài thực đơn')).toBeInTheDocument();
  });
});
