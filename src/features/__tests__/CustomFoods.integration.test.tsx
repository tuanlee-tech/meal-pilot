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

  it('hỗ trợ nhập Link video / công thức tùy chọn (chặn URL sai, cho phép để trống, lưu URL hợp lệ) và macro thập phân', async () => {
    const { container } = render(<App />);
    const addBtn = await openCustomFoodsSubpage(container);

    fireEvent.click(addBtn);

    const nameInput = await screen.findByPlaceholderText(/VD: Ức gà áp chảo/i);
    fireEvent.input(nameInput, { target: { value: 'Bún bò ức gà' } });

    const dinnerChip = screen.getByRole('button', { name: 'Bữa tối' });
    fireEvent.click(dinnerChip);

    const calInput = document.getElementById('custom-food-calories') as HTMLInputElement;
    fireEvent.input(calInput, { target: { value: '400' } });

    const proteinInput = document.getElementById('custom-food-protein') as HTMLInputElement;
    fireEvent.input(proteinInput, { target: { value: '39,5' } });

    const carbsInput = document.getElementById('custom-food-carbs') as HTMLInputElement;
    fireEvent.input(carbsInput, { target: { value: '47.2' } });

    const fatInput = document.getElementById('custom-food-fat') as HTMLInputElement;
    fireEvent.input(fatInput, { target: { value: '4.9' } });

    expect(screen.getByText('Link video / công thức')).toBeInTheDocument();
    const videoInput = document.getElementById('custom-food-video-url') as HTMLInputElement;
    expect(videoInput).not.toBeNull();

    // Nhập URL không hợp lệ -> chặn lưu và hiện thông báo lỗi
    fireEvent.input(videoInput, { target: { value: 'javascript:alert(1)' } });
    const saveBtn = screen.getByRole('button', { name: /Lưu món ăn/i });
    fireEvent.click(saveBtn);

    await screen.findByRole('alert');
    expect(useAppStore.getState().customFoods).toHaveLength(0);

    // Nhập URL Facebook Reel hợp lệ -> lưu thành công với macro thập phân
    const fbUrl = 'https://www.facebook.com/reel/987654321098765';
    fireEvent.input(videoInput, { target: { value: fbUrl } });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(useAppStore.getState().customFoods).toHaveLength(1);
    });

    const savedWithUrl = useAppStore.getState().customFoods[0];
    expect(savedWithUrl.videoUrl).toBe(fbUrl);
    expect(savedWithUrl.baseProtein).toBe(39.5);
    expect(savedWithUrl.baseCarbs).toBe(47.2);
    expect(savedWithUrl.baseFat).toBe(4.9);

    // Tạo thêm một món để trống Link video / công thức -> lưu sạch sẽ với videoUrl = undefined
    const addAnotherBtn = screen.getAllByRole('button', { name: /Thêm món mới/i })[0];
    fireEvent.click(addAnotherBtn);

    const nameInput2 = await screen.findByPlaceholderText(/VD: Ức gà áp chảo/i);
    fireEvent.input(nameInput2, { target: { value: 'Khoai lang luộc' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bữa phụ' }));
    const calInput2 = document.getElementById('custom-food-calories') as HTMLInputElement;
    fireEvent.input(calInput2, { target: { value: '200' } });

    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      expect(useAppStore.getState().customFoods).toHaveLength(2);
    });
    const savedBlankUrl = useAppStore.getState().customFoods[0];
    expect(savedBlankUrl.name).toBe('Khoai lang luộc');
    expect(savedBlankUrl.videoUrl).toBeUndefined();
  });

  it('cho phép sửa Món của tôi để cập nhật Link video / công thức và phản ánh ngay trên MealDetailPage', async () => {
    // Tạo sẵn 1 món của tôi chưa có link và gán vào Bữa 0 của Ngày 0
    const createdRes = useAppStore.getState().addCustomFood({
      name: 'Cơm gạo lứt ức gà',
      mealTypes: ['lunch'],
      cookingStyles: ['quick_10m'],
      isDryForLunch: true,
      baseCalories: 450,
      baseProtein: 40.5,
      baseCarbs: 50.2,
      baseFat: 8.4,
      prepNote: 'Áp chảo ức gà',
    });
    expect(createdRes.ok).toBe(true);
    if (!createdRes.ok) return;

    const currentDays = useAppStore.getState().days;
    useAppStore.setState({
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

    // Bấm vào món ăn hiện có để mở sheet chỉnh sửa
    const customFoodsPage = container.querySelector('.page[data-name="custom-foods"]') as HTMLElement;
    expect(customFoodsPage).not.toBeNull();
    const foodRow = Array.from(customFoodsPage.querySelectorAll('.item-title')).find(
      (el) => el.textContent === 'Cơm gạo lứt ức gà',
    );
    expect(foodRow).toBeDefined();
    fireEvent.click(foodRow!);

    const videoInput = document.getElementById('custom-food-video-url') as HTMLInputElement;
    expect(videoInput).not.toBeNull();

    const updatedUrl = 'https://www.tiktok.com/@fitmacro/video/7777777777';
    fireEvent.input(videoInput, { target: { value: updatedUrl } });

    const saveBtn = screen.getByRole('button', { name: /Lưu món ăn/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(useAppStore.getState().customFoods[0].videoUrl).toBe(updatedUrl);
    });
    expect(useAppStore.getState().customFoods[0].id).toBe(createdRes.item.id);

    cleanup();

    // Kiểm tra MealDetailPage tra cứu động đường dẫn mới nhất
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

  it('sửa món, hủy hộp thoại xác nhận xóa (giữ nguyên món), và xác nhận xóa món (giữ nguyên bản chụp bữa ăn trong tuần)', async () => {
    const createdRes = useAppStore.getState().addCustomFood({
      name: 'Trứng chần yến mạch',
      mealTypes: ['breakfast'],
      cookingStyles: ['quick_10m'],
      isDryForLunch: false,
      baseCalories: 350,
      baseProtein: 22,
      baseCarbs: 40,
      baseFat: 10,
      prepNote: 'Nấu 5 phút',
    });
    expect(createdRes.ok).toBe(true);
    if (!createdRes.ok) return;

    const currentDays = useAppStore.getState().days;
    useAppStore.setState({
      days: [
        {
          ...currentDays[0],
          meals: [
            {
              ...currentDays[0].meals[0],
              foodId: createdRes.item.id,
              name: createdRes.item.name,
              calories: 350,
            },
            ...currentDays[0].meals.slice(1),
          ],
        },
        ...currentDays.slice(1),
      ],
      excludedFoodIds: [createdRes.item.id],
    });

    const { container } = render(<App />);
    await openCustomFoodsSubpage(container);

    const customFoodsPage = container.querySelector('.page[data-name="custom-foods"]') as HTMLElement;
    expect(customFoodsPage).not.toBeNull();

    // Bấm vào món ăn để mở sheet chỉnh sửa và kiểm tra pre-fill
    const foodRow = Array.from(customFoodsPage.querySelectorAll('.item-title')).find(
      (el) => el.textContent === 'Trứng chần yến mạch',
    );
    expect(foodRow).toBeDefined();
    fireEvent.click(foodRow!);

    const nameInput = document.getElementById('custom-food-name') as HTMLInputElement;
    const calInput = document.getElementById('custom-food-calories') as HTMLInputElement;
    expect(nameInput.value).toBe('Trứng chần yến mạch');
    expect(calInput.value).toBe('350');

    // Sửa tên và calo rồi lưu
    fireEvent.input(nameInput, { target: { value: 'Trứng chần yến mạch mới' } });
    fireEvent.input(calInput, { target: { value: '390' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu món ăn/i }));

    await waitFor(() => {
      expect(useAppStore.getState().customFoods[0].name).toBe('Trứng chần yến mạch mới');
    });
    expect(useAppStore.getState().customFoods[0].baseCalories).toBe(390);
    // Bản chụp bữa ăn trong tuần vẫn giữ nguyên tên & calo cũ
    expect(useAppStore.getState().days[0].meals[0].name).toBe('Trứng chần yến mạch');
    expect(useAppStore.getState().days[0].meals[0].calories).toBe(350);

    // Mở lại sheet chỉnh sửa món vừa cập nhật
    const updatedRow = Array.from(customFoodsPage.querySelectorAll('.item-title')).find(
      (el) => el.textContent === 'Trứng chần yến mạch mới',
    );
    expect(updatedRow).toBeDefined();
    fireEvent.click(updatedRow!);

    // Bấm nút "Xóa món ăn này" -> mở dialog xác nhận
    const deleteBtn = await screen.findByRole('button', { name: /Xóa món ăn này/i });
    fireEvent.click(deleteBtn);

    const cancelBtn = await screen.findByText('Hủy');
    fireEvent.click(cancelBtn);

    // Hủy -> món vẫn còn nguyên
    expect(useAppStore.getState().customFoods).toHaveLength(1);
    expect(useAppStore.getState().customFoods[0].id).toBe(createdRes.item.id);

    // Bấm "Xóa món ăn này" lần nữa và xác nhận "Xóa món"
    fireEvent.click(deleteBtn);
    const confirmDeleteBtns = await screen.findAllByText('Xóa món');
    fireEvent.click(confirmDeleteBtns[confirmDeleteBtns.length - 1]);

    await waitFor(() => {
      expect(useAppStore.getState().customFoods).toHaveLength(0);
    });
    expect(useAppStore.getState().excludedFoodIds).not.toContain(createdRes.item.id);
    // Bản chụp bữa ăn trong tuần vẫn giữ nguyên
    expect(useAppStore.getState().days[0].meals[0].foodId).toBe(createdRes.item.id);
    expect(useAppStore.getState().days[0].meals[0].name).toBe('Trứng chần yến mạch');
  });
});
