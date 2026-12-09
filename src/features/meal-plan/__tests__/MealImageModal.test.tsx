// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as F7App, Page, View } from 'framework7-react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../../f7-init';
import defaultFoodDb from '../../../data/food-database.json';
import { createDefaultAppState } from '../../../storage/app-storage';
import {
  createLocalMealMediaStore,
  setActiveLocalMealMediaStore,
  type MealMediaIdbDriver,
} from '../../../storage/meal-media-storage';
import { useAppStore } from '../../../store/useAppStore';
import { installF7JsdomStubs } from '../../../test/installF7JsdomStubs';
import type { FoodItem, PlannedMeal } from '../../../types/domain';
import { MealImageModal } from '../MealImageModal';

const DEFAULT_FOODS = defaultFoodDb as FoodItem[];

beforeAll(() => {
  installF7JsdomStubs();
});

function createMemoryMediaDriver(): { driver: MealMediaIdbDriver; map: Map<string, Blob> } {
  const map = new Map<string, Blob>();
  return {
    driver: {
      get: async (k) => map.get(k),
      set: async (k, v) => {
        map.set(k, v);
      },
      del: async (k) => {
        map.delete(k);
      },
      clear: async () => {
        map.clear();
      },
    },
    map,
  };
}

function ModalHarness({
  dayIndex,
  mealIndex,
  processImage,
}: {
  dayIndex: number;
  mealIndex: number;
  processImage?: (file: Blob) => Promise<{
    blob: Blob;
    width: number;
    height: number;
    bytes: number;
    mimeType: string;
  }>;
}) {
  const meal = useAppStore((s) => s.days[dayIndex]?.meals[mealIndex] ?? null) as PlannedMeal | null;
  return (
    <F7App theme="ios">
      <View main>
        <Page name="meal-image-modal-test">
          <MealImageModal meal={meal} onClose={() => {}} processImage={processImage} />
        </Page>
      </View>
    </F7App>
  );
}

describe('MealImageModal (mở khóa Cập nhật ảnh & Khôi phục ảnh mặc định)', () => {
  let rawMediaMap: Map<string, Blob>;

  beforeEach(() => {
    const { driver, map } = createMemoryMediaDriver();
    rawMediaMap = map;
    setActiveLocalMealMediaStore(
      createLocalMealMediaStore({
        idb: driver,
        hasIndexedDb: true,
        urlHost: {
          createObjectURL: (b) => `blob:modal/${b.size}`,
          revokeObjectURL: () => {},
        },
      }),
    );
    const fresh = createDefaultAppState(new Date('2026-12-07T00:00:00.000Z'));
    useAppStore.setState({ ...fresh, toast: null });
  });

  afterEach(() => {
    cleanup();
    setActiveLocalMealMediaStore(undefined);
  });

  it('mở khóa nút Cập nhật ảnh, xử lý ảnh chọn và đồng bộ tức thì về Kho món & Thực đơn tuần', async () => {
    const baseFood = DEFAULT_FOODS[0];
    useAppStore.getState().assignMealSlotFood(0, 0, baseFood.id);

    const processedBlob = new Blob(['webp-640'], { type: 'image/webp' });
    const processImageSpy = vi.fn().mockResolvedValue({
      blob: processedBlob,
      width: 640,
      height: 640,
      bytes: processedBlob.size,
      mimeType: 'image/webp',
    });

    const { container } = render(
      <ModalHarness dayIndex={0} mealIndex={0} processImage={processImageSpy} />,
    );

    const updateBtn = screen.getByRole('button', { name: /Cập nhật ảnh/i });
    expect(updateBtn).toBeEnabled();

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();

    const rawFile = new File(['raw'], 'dish.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [rawFile] } });

    await waitFor(() => {
      expect(rawMediaMap.has(`media:${baseFood.id}`)).toBe(true);
    });

    expect(processImageSpy).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().defaultFoodOverrides[baseFood.id]?.imageUrl).toBe(
      `media:${baseFood.id}`,
    );
    expect(useAppStore.getState().days[0].meals[0].imageUrl).toBe(`media:${baseFood.id}`);

    // Nút Khôi phục ảnh mặc định xuất hiện cho món gốc đã đổi ảnh
    const restoreBtn = await screen.findByRole('button', { name: /Khôi phục ảnh mặc định/i });
    fireEvent.click(restoreBtn);

    await waitFor(() => {
      expect(rawMediaMap.has(`media:${baseFood.id}`)).toBe(false);
    });
    expect(useAppStore.getState().days[0].meals[0].imageUrl).toBe(baseFood.imageUrl);
  });

  it('hiển thị thông báo lỗi an toàn khi file ảnh không hợp lệ', async () => {
    const baseFood = DEFAULT_FOODS[0];
    useAppStore.getState().assignMealSlotFood(0, 0, baseFood.id);

    const failingProcessor = vi.fn().mockRejectedValue(new Error('Tệp ảnh không hợp lệ.'));
    const { container } = render(
      <ModalHarness dayIndex={0} mealIndex={0} processImage={failingProcessor} />,
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, {
      target: { files: [new File(['bad'], 'bad.txt', { type: 'text/plain' })] },
    });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Tệp ảnh không hợp lệ.');
  });

  it('hiển thị ảnh công khai của món cộng đồng chưa tách nhánh ở chế độ chỉ xem (ẩn nút Cập nhật ảnh)', async () => {
    const communityMeal: PlannedMeal = {
      slotType: 'lunch',
      foodId: 'comm_demo_public',
      name: 'Cơm gà cộng đồng',
      calories: 480,
      proteinGrams: 36,
      carbsGrams: 54,
      fatGrams: 12,
      prepNote: '',
      eaten: false,
      imageUrl: 'https://cdn.example.test/storage/v1/object/public/community-images/u1/demo.webp',
      ingredients: [],
    };

    render(
      <F7App theme="ios">
        <View main>
          <Page name="meal-image-modal-community-test">
            <MealImageModal meal={communityMeal} onClose={() => {}} />
          </Page>
        </View>
      </F7App>,
    );

    const img = screen.getByAltText('Cơm gà cộng đồng') as HTMLImageElement;
    expect(img.src).toContain('community-images/u1/demo.webp');
    expect(screen.queryByRole('button', { name: /Cập nhật ảnh/i })).not.toBeInTheDocument();
  });
});
