// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as F7App, f7, Page, View } from 'framework7-react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../../f7-init';
import defaultFoodDb from '../../../data/food-database.json';
import { createDefaultAppState } from '../../../storage/app-storage';
import { useAppStore } from '../../../store/useAppStore';
import { installF7JsdomStubs } from '../../../test/installF7JsdomStubs';
import type { FoodItem } from '../../../types/domain';
import { CustomFoodsPage } from '../CustomFoodsPage';
import type { FoodCatalogStoreActions } from '../useCustomFoods';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

beforeAll(() => {
  installF7JsdomStubs();
});

function renderCustomFoodsPage(actionsOverride?: Partial<FoodCatalogStoreActions>) {
  return render(
    <F7App theme="ios">
      <View main>
        <Page name="custom-foods">
          <CustomFoodsPage actionsOverride={actionsOverride} />
        </Page>
      </View>
    </F7App>,
  );
}

describe('Kho món (CustomFoodsPage & useCustomFoods — Wave 4a)', () => {
  beforeEach(() => {
    const fresh = createDefaultAppState(new Date('2026-04-01T00:00:00.000Z'));
    useAppStore.setState({ ...fresh, toast: null });
  });

  afterEach(() => {
    cleanup();
  });

  it('hiển thị tiêu đề Kho món, hợp nhất 24 món mặc định + Món của tôi trên List mediaList, sạch ký tự nhiễu', async () => {
    useAppStore.getState().addCustomFood({
      name: 'Bò áp chảo măng tây',
      mealTypes: ['dinner'],
      cookingStyles: ['quick_10m'],
      baseCalories: 475,
      baseProtein: 42,
      baseCarbs: 15,
      baseFat: 24,
    });

    const { container } = renderCustomFoodsPage();

    expect(screen.getByRole('heading', { name: 'Kho món' })).toBeInTheDocument();
    expect(screen.getByText('Bò áp chảo măng tây')).toBeInTheDocument();
    expect(screen.getByText('Viên Ức Gà Khoai Tây')).toBeInTheDocument();
    expect(screen.getByText('Mandu Kim Chi')).toBeInTheDocument();

    // Mọi List có subtitle đều bật mediaList (.media-list trong Framework7)
    const listsWithSubtitles = Array.from(container.querySelectorAll('.list')).filter(
      (listEl) => listEl.querySelector('.item-subtitle') !== null,
    );
    expect(listsWithSubtitles.length).toBeGreaterThan(0);
    for (const listEl of listsWithSubtitles) {
      expect(listEl.classList.contains('media-list')).toBe(true);
    }

    // Không có ký tự nhiễu bị cấm trong toàn bộ trang
    const pageText = container.textContent ?? '';
    expect(pageText).not.toMatch(/[•·→↗✓]/);
  });

  it('hỗ trợ tìm kiếm tiếng Việt không dấu (tên món & nguyên liệu) và lọc theo nguồn / bữa / phong cách nấu', async () => {
    useAppStore.getState().addCustomFood({
      name: 'Cá ngừ áp chảo nhà làm',
      mealTypes: ['lunch'],
      cookingStyles: ['quick_10m'],
      baseCalories: 410,
      baseProtein: 44,
      baseCarbs: 12,
      baseFat: 14,
    });

    renderCustomFoodsPage();

    // Lọc nguồn: Món của tôi
    fireEvent.click(screen.getByRole('button', { name: /Món của tôi \(1\)/i }));
    expect(screen.getByText('Cá ngừ áp chảo nhà làm')).toBeInTheDocument();
    expect(screen.queryByText('Viên Ức Gà Khoai Tây')).not.toBeInTheDocument();

    // Lọc nguồn: Mặc định (24)
    fireEvent.click(screen.getByRole('button', { name: /Mặc định \(24\)/i }));
    expect(screen.queryByText('Cá ngừ áp chảo nhà làm')).not.toBeInTheDocument();
    expect(screen.getByText('Viên Ức Gà Khoai Tây')).toBeInTheDocument();

    // Lọc bữa: Xế
    fireEvent.click(screen.getByRole('button', { name: 'Xế' }));
    expect(screen.getByText(/Khoai lang luộc \+ Sữa chua/i)).toBeInTheDocument();
    expect(screen.queryByText('Viên Ức Gà Khoai Tây')).not.toBeInTheDocument();

    // Reset về Tất cả & Mọi bữa, tìm kiếm không dấu theo tên nguyên liệu ("mandu dong lanh")
    fireEvent.click(screen.getByRole('button', { name: /Tất cả \(25\)/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Mọi bữa' }));

    const searchInput = screen.getByLabelText('Tìm món trong Kho món');
    fireEvent.change(searchInput, { target: { value: 'mandu dong lanh' } });
    expect(screen.getByText('Mandu Kim Chi')).toBeInTheDocument();
    expect(screen.queryByText('Viên Ức Gà Khoai Tây')).not.toBeInTheDocument();
  });

  it('suy luận mặc định công tắc scalable qua isScalableIngredient và cho phép bật/tắt scalable khi sửa món mặc định', async () => {
    const updateOverrideSpy = vi.fn().mockImplementation((foodId, draft) => ({
      ok: true as const,
      item: { ...DEFAULT_FOODS[0], id: foodId, name: draft.name },
    }));

    const { container } = renderCustomFoodsPage({
      updateDefaultFoodOverride: updateOverrideSpy,
    });

    // 1. Mở form thêm món mới để kiểm tra suy luận công tắc scalable trên nguyên liệu nháp
    fireEvent.click(screen.getAllByRole('button', { name: /Thêm món mới/i })[0]);

    const draftScalableEl = container.querySelector('#custom-ingredient-scalable-toggle') as HTMLElement;
    expect(draftScalableEl).not.toBeNull();
    const draftCheckbox = draftScalableEl.querySelector('input[type="checkbox"]') as HTMLInputElement;
    // Mặc định Thịt / cá (g) -> scalable = true
    expect(draftCheckbox.checked).toBe(true);

    // Đổi sang Rau củ -> tự động suy luận scalable = false
    fireEvent.click(screen.getByRole('button', { name: 'Rau củ' }));
    expect(draftCheckbox.checked).toBe(false);

    // Đổi lại Thịt / cá -> scalable = true
    fireEvent.click(screen.getByRole('button', { name: 'Thịt / cá (lòng bàn tay)' }));
    expect(draftCheckbox.checked).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Đóng biểu mẫu món ăn/i }));

    // 2. Bấm vào món mặc định "Viên Ức Gà Khoai Tây" để sửa và tắt scalable của Ức gà
    fireEvent.click(screen.getByText('Viên Ức Gà Khoai Tây'));

    const chickenToggleEl = container.querySelector(
      '[data-ing-scalable-id="ing_chicken_breast"]',
    ) as HTMLElement;
    expect(chickenToggleEl).not.toBeNull();
    const chickenToggleInstance = f7.toggle.get(chickenToggleEl);
    expect(chickenToggleInstance.checked).toBe(true);

    // Gạt tắt co giãn cho ức gà qua F7 Toggle instance
    act(() => {
      chickenToggleInstance.toggle();
    });
    expect(chickenToggleInstance.checked).toBe(false);

    // Lưu bản ghi đè món mặc định
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    expect(updateOverrideSpy).toHaveBeenCalledTimes(1);
    const [calledFoodId, calledDraft] = updateOverrideSpy.mock.calls[0];
    expect(calledFoodId).toBe('food_bf_vien_uc_ga_khoai_tay');
    expect(calledDraft.ingredients[0].ingredientId).toBe('ing_chicken_breast');
    expect(calledDraft.ingredients[0].scalable).toBe(false);
    expect(calledDraft.ingredients[0].calories).toBe(173);
  });

  it('cho phép sửa/xóa món mặc định qua lớp ghi đè cục bộ, hiển thị nút Khôi phục mặc định từng món và Khôi phục toàn bộ mặc định', async () => {
    const firstDefault = DEFAULT_FOODS[0];
    const secondDefault = DEFAULT_FOODS[1];

    useAppStore.setState({
      defaultFoodOverrides: {
        [firstDefault.id]: {
          ...firstDefault,
          name: 'Viên Ức Gà Đã Ghi Đè',
        },
      },
      deletedDefaultFoodIds: [secondDefault.id],
    });

    const restoreSingleSpy = vi.fn();
    const restoreAllSpy = vi.fn();
    const deleteDefaultSpy = vi.fn();

    renderCustomFoodsPage({
      restoreDefaultFood: restoreSingleSpy,
      restoreAllDefaultFoods: restoreAllSpy,
      deleteDefaultFood: deleteDefaultSpy,
    });

    // Hiển thị nút Khôi phục toàn bộ mặc định khi có ít nhất 1 món bị sửa/xóa
    const restoreAllBtn = screen.getByRole('button', { name: /Khôi phục toàn bộ mặc định/i });
    expect(restoreAllBtn).toBeInTheDocument();

    // Món đã xóa bị ẩn mặc định cho tới khi bật chip Đã xóa (1)
    expect(screen.queryByText(secondDefault.name)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Đã xóa \(1\)/i }));
    expect(screen.getByText(secondDefault.name)).toBeInTheDocument();

    // Khôi phục mặc định trực tiếp trên dòng món đã xóa
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(`Khôi phục mặc định ${secondDefault.name}`, 'i') }),
    );
    expect(restoreSingleSpy).toHaveBeenCalledWith(secondDefault.id);

    // Mở món mặc định đã ghi đè -> có nút Khôi phục mặc định bên trong sheet
    fireEvent.click(screen.getByText('Viên Ức Gà Đã Ghi Đè'));
    const sheetRestoreBtn = await screen.findByRole('button', { name: /^Khôi phục mặc định$/i });
    fireEvent.click(sheetRestoreBtn);
    expect(restoreSingleSpy).toHaveBeenCalledWith(firstDefault.id);

    // Mở một món mặc định khác và bấm Xóa món ăn này -> gọi deleteDefaultFood sau khi xác nhận
    fireEvent.click(screen.getByText(DEFAULT_FOODS[2].name));
    fireEvent.click(await screen.findByRole('button', { name: /Xóa món ăn này/i }));
    const confirmBtns = await screen.findAllByText('Xóa món');
    fireEvent.click(confirmBtns[confirmBtns.length - 1]);

    await waitFor(() => {
      expect(deleteDefaultSpy).toHaveBeenCalledWith(DEFAULT_FOODS[2].id);
    });

    // Bấm Khôi phục toàn bộ mặc định
    fireEvent.click(restoreAllBtn);
    expect(restoreAllSpy).toHaveBeenCalledTimes(1);
  });

  it('hỗ trợ chọn/xem trước/xóa ảnh trong biểu mẫu Kho món và chỉ lưu vào media store khi bấm Lưu món ăn', async () => {
    const processedBlob = new Blob(['custom-food-webp'], { type: 'image/webp' });
    const processImageSpy = vi.fn().mockResolvedValue({
      blob: processedBlob,
      width: 640,
      height: 640,
      bytes: processedBlob.size,
      mimeType: 'image/webp',
    });
    const setFoodCustomImageSpy = vi.fn().mockResolvedValue(undefined);
    const resetFoodImageSpy = vi.fn().mockResolvedValue(undefined);

    const { container } = render(
      <F7App theme="ios">
        <View main>
          <Page name="custom-foods">
            <CustomFoodsPage
              actionsOverride={{
                setFoodCustomImage: setFoodCustomImageSpy,
                resetFoodImage: resetFoodImageSpy,
              }}
              processImageOverride={processImageSpy}
            />
          </Page>
        </View>
      </F7App>,
    );

    // Mở form Thêm món mới
    fireEvent.click(screen.getAllByRole('button', { name: /Thêm món mới/i })[0]);

    const fileInput = container.querySelector('input[type="file"][aria-label="Chọn ảnh cho món ăn"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();

    // Chọn ảnh -> gọi bộ xử lý ảnh nhưng CHƯA ghi store cho tới khi Lưu
    fireEvent.change(fileInput, {
      target: { files: [new File(['img'], 'dish.jpg', { type: 'image/jpeg' })] },
    });

    await waitFor(() => {
      expect(processImageSpy).toHaveBeenCalledTimes(1);
    });
    expect(setFoodCustomImageSpy).not.toHaveBeenCalled();

    // Điền thông tin tối thiểu và bấm Lưu
    fireEvent.input(container.querySelector('#custom-food-name') as HTMLInputElement, {
      target: { value: 'Ức gà sốt cam' },
    });
    fireEvent.input(container.querySelector('#custom-food-calories') as HTMLInputElement, {
      target: { value: '420' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Bữa trưa' }));
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      expect(setFoodCustomImageSpy).toHaveBeenCalledTimes(1);
    });
    const [savedFoodId, savedBlob] = setFoodCustomImageSpy.mock.calls[0];
    expect(savedFoodId).toMatch(/^custom_/);
    expect(savedBlob).toBe(processedBlob);
  });

  it('cho phép Xóa ảnh Món của tôi và Khôi phục ảnh mặc định cho món gốc trong form sửa', async () => {
    const customRes = useAppStore.getState().addCustomFood({
      name: 'Salad cá ngừ có ảnh',
      mealTypes: ['lunch'],
      baseCalories: 350,
      baseProtein: 32,
      baseCarbs: 15,
      baseFat: 14,
      imageUrl: 'media:custom_salad_1',
    });
    expect(customRes.ok).toBe(true);
    if (!customRes.ok) return;

    const firstDefault = DEFAULT_FOODS[0];
    useAppStore.setState({
      defaultFoodOverrides: {
        [firstDefault.id]: {
          ...firstDefault,
          imageUrl: `media:${firstDefault.id}`,
        },
      },
    });

    const resetFoodImageSpy = vi.fn().mockResolvedValue(undefined);
    renderCustomFoodsPage({ resetFoodImage: resetFoodImageSpy });

    // 1. Mở sửa Món của tôi có ảnh -> bấm Xóa ảnh -> Lưu -> gọi resetFoodImage
    fireEvent.click(screen.getByText('Salad cá ngừ có ảnh'));
    const removeImgBtn = await screen.findByRole('button', { name: /^Xóa ảnh$/i });
    fireEvent.click(removeImgBtn);
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      expect(resetFoodImageSpy).toHaveBeenCalledWith(customRes.item.id, { silent: true });
    });

    // 2. Mở sửa món mặc định có ảnh tùy chỉnh -> bấm Khôi phục ảnh mặc định -> Lưu -> gọi resetFoodImage
    fireEvent.click(screen.getByText(firstDefault.name));
    const restoreImgBtn = await screen.findByRole('button', { name: /Khôi phục ảnh mặc định/i });
    fireEvent.click(restoreImgBtn);
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      expect(resetFoodImageSpy).toHaveBeenCalledWith(firstDefault.id, { silent: true });
    });
  });
});
