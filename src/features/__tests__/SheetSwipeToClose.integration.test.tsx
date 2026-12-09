// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { App as F7App, Page, View } from 'framework7-react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../f7-init';
import { createDefaultAppState } from '../../storage/app-storage';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';
import { MealPlanSheets } from '../meal-plan/MealPlanSheets';
import { MealImageModal } from '../meal-plan/MealImageModal';
import { AuthSheetModal } from '../auth/AuthSheetModal';
import { PasswordSheetModal } from '../auth/PasswordSheetModal';
import { CommunityReportSheet } from '../custom-foods/CommunityReportSheet';
import { CustomFoodsPage } from '../custom-foods/CustomFoodsPage';
import { IngredientCatalogPanel } from '../grocery/IngredientCatalogPanel';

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

async function assertSwipeableSheetStructure(selector: string) {
  let sheetEl: F7SheetElement | null = null;
  await waitFor(() => {
    sheetEl = document.querySelector(selector) as F7SheetElement | null;
    expect(sheetEl).not.toBeNull();
    expect(sheetEl?.f7Modal?.params?.swipeToClose).toBe(true);
  });

  await waitFor(() => {
    const inner = sheetEl!.querySelector('.sheet-modal-inner');
    expect(inner).not.toBeNull();

    const handle = inner!.querySelector('.fm-sheet-handle');
    expect(handle).not.toBeNull();
    expect(handle!.closest('.page-content')).toBeNull();

    const head = inner!.querySelector('.fm-sheet-head');
    expect(head).not.toBeNull();
    expect(head!.closest('.page-content')).toBeNull();

    const pageContent = inner!.querySelector(':scope > .page-content');
    expect(pageContent).not.toBeNull();
  });
}

describe('Ticket 02: Vuốt đóng cho mọi Sheet không phải form và thanh nắm trực quan', () => {
  it('Slice 1: MealPlanSheets (.fm-swap-sheet và .fm-food-picker-sheet) bật swipeToClose, có thanh nắm và giữ nút đóng', async () => {
    const state = createDefaultAppState(new Date('2026-12-01T08:00:00.000Z'));
    const onCloseSwap = vi.fn();
    const onClosePicker = vi.fn();

    render(
      <F7App theme="ios">
        <MealPlanSheets
          days={state.days}
          targetCalories={1800}
          mealStructure={state.mealStructure}
          swapSource={{ dayIndex: 0, slotType: 'lunch' }}
          swapTargetDayIndex={0}
          onChangeSwapTargetDay={vi.fn()}
          onCloseSwap={onCloseSwap}
          onConfirmSwap={vi.fn()}
          pickerTarget={{ mode: 'add', dayIndex: 0, slotType: 'lunch' }}
          pickerQuery=""
          onChangePickerQuery={vi.fn()}
          pickerFoods={state.customFoods}
          onClosePicker={onClosePicker}
          onSelectPickerFood={vi.fn()}
          onAddSlotFood={vi.fn()}
        />
      </F7App>,
    );

    await assertSwipeableSheetStructure('.fm-swap-sheet');
    await assertSwipeableSheetStructure('.fm-food-picker-sheet');

    const swapClose = document.querySelector('.fm-swap-sheet .fm-sheet-close') as HTMLElement;
    fireEvent.click(swapClose);
    expect(onCloseSwap).toHaveBeenCalledTimes(1);

    const pickerClose = document.querySelector('.fm-food-picker-sheet .fm-sheet-close') as HTMLElement;
    fireEvent.click(pickerClose);
    expect(onClosePicker).toHaveBeenCalledTimes(1);
  });

  it('Slice 2: CommunityReportSheet bật swipeToClose, có thanh nắm và giữ nút đóng', async () => {
    const onClose = vi.fn();

    render(
      <F7App theme="ios">
        <CommunityReportSheet
          target={{
            targetType: 'food',
            targetId: 'food-1',
            ownerId: 'owner-1',
            name: 'Cơm gà xé',
            contributorName: 'Minh',
          }}
          sheetClassName="fm-community-food-report-sheet"
          submitting={false}
          onSubmit={vi.fn().mockResolvedValue(true)}
          onClose={onClose}
        />
      </F7App>,
    );

    await assertSwipeableSheetStructure('.fm-community-food-report-sheet');

    const closeBtn = document.querySelector('.fm-community-food-report-sheet .fm-sheet-close') as HTMLElement;
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Slice 3: CustomFoodsPage (.fm-community-detail-sheet và .fm-community-update-sheet) bật swipeToClose, không đụng sheet form', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-01T08:00:00.000Z'));
    const communityFood = {
      id: 'community_food_1',
      name: 'Bún bò Huế chuẩn vị',
      mealTypes: ['lunch' as const],
      baseCalories: 480,
      baseProtein: 32,
      baseCarbs: 55,
      baseFat: 12,
      ingredients: [
        {
          ingredientId: 'ing_thit_bo',
          name: 'Thịt bò',
          baseAmount: 100,
          unit: 'g' as const,
          unitCategory: 'protein_meat' as const,
          groceryCategory: 'meat_seafood' as const,
          pricePerUnitVnd: 250,
        },
      ],
      cookingStyle: 'boil' as const,
      prepNote: 'Nấu nước dùng đậm đà',
    };

    useAppStore.setState({
      ...fresh,
      toast: null,
      onboardingCompleted: true,
      customFoods: [communityFood],
      communityFoodRefs: [
        {
          communityId: 'comm-uuid-1',
          pinnedVersion: 1,
          contributorName: 'Lan',
          addedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
    });

    render(
      <F7App theme="ios">
        <View>
          <Page>
            <CustomFoodsPage />
          </Page>
        </View>
      </F7App>,
    );

    // Kiểm tra .fm-community-detail-sheet đã bật swipeToClose + có thanh nắm & tiêu đề ngoài .page-content
    await waitFor(() => {
      const detailSheet = document.querySelector('.fm-community-detail-sheet') as F7SheetElement | null;
      expect(detailSheet?.f7Modal?.params?.swipeToClose).toBe(true);
      expect(detailSheet?.querySelector('.fm-sheet-handle')).not.toBeNull();
      expect(detailSheet?.querySelector('.fm-sheet-head')).not.toBeNull();
    });

    // Kiểm tra .fm-community-update-sheet đã bật swipeToClose + có thanh nắm & tiêu đề ngoài .page-content
    await waitFor(() => {
      const updateSheet = document.querySelector('.fm-community-update-sheet') as F7SheetElement | null;
      expect(updateSheet?.f7Modal?.params?.swipeToClose).toBe(true);
      expect(updateSheet?.querySelector('.fm-sheet-handle')).not.toBeNull();
      expect(updateSheet?.querySelector('.fm-sheet-head')).not.toBeNull();
    });

    // Sheet form thêm/sửa món ăn (thuộc ticket 03) không bị bật swipeToClose trong ticket 02
    const formSheet = document.querySelector('.fm-add-custom-food-sheet') as F7SheetElement | null;
    expect(formSheet?.f7Modal?.params?.swipeToClose).not.toBe(true);
  });

  it('Slice 4: IngredientCatalogPanel (.fm-community-ing-update-sheet) bật swipeToClose và có thanh nắm', async () => {
    render(
      <F7App theme="ios">
        <IngredientCatalogPanel
          catalogSection="personal"
          onCatalogSectionChange={vi.fn()}
          catalogQuery=""
          onCatalogQueryChange={vi.fn()}
          communityQuery=""
          onCommunityQueryChange={vi.fn()}
          catalogCategoryFilter="all"
          onCatalogCategoryFilterChange={vi.fn()}
          filteredCatalogIngredients={[]}
          quickBuyIngredient={null}
          quickBuyAmount=""
          onQuickBuyAmountChange={vi.fn()}
          onConfirmQuickBuy={vi.fn()}
          onCancelQuickBuy={vi.fn()}
          onOpenQuickBuy={vi.fn()}
          onOpenEditIngredient={vi.fn()}
          isGuestMode={true}
          authUser={null}
          filteredCommunityIngredients={[]}
          communityIngredientsLoading={false}
          communityIngredientsStatus="idle"
          addedCommunityIngredientIdSet={new Set()}
          reportedCommunityIngredientIdSet={new Set()}
          communityIngredientRefById={new Map()}
          hasCheckableCommunityIngredientRefs={false}
          getCommunityIngredientLifecycleStatus={() => 'latest'}
          getCommunityIngredientLatestVersion={() => null}
          onRefreshCommunityIngredients={vi.fn().mockResolvedValue(undefined)}
          onCheckCommunityIngredientUpdates={vi.fn().mockResolvedValue(undefined)}
          onFetchCommunityIngredientVersion={vi.fn().mockResolvedValue({ ok: false, error: 'test' })}
          onApplyCommunityIngredientUpdate={vi.fn()}
          onAddCommunityIngredient={vi.fn().mockReturnValue({ ok: true })}
          onReportCommunityIngredient={vi.fn().mockResolvedValue({ ok: true })}
          onRequestAuthPrompt={vi.fn()}
          onShowToast={vi.fn()}
        />
      </F7App>,
    );

    await waitFor(() => {
      const updateSheet = document.querySelector('.fm-community-ing-update-sheet') as F7SheetElement | null;
      expect(updateSheet?.f7Modal?.params?.swipeToClose).toBe(true);
      const handle = updateSheet?.querySelector('.fm-sheet-handle');
      const head = updateSheet?.querySelector('.fm-sheet-head');
      expect(handle).not.toBeNull();
      expect(handle?.closest('.page-content')).toBeNull();
      expect(head).not.toBeNull();
      expect(head?.closest('.page-content')).toBeNull();
    });
  });

  it('Slice 5: MealImageModal, AuthSheetModal và PasswordSheetModal giữ nguyên swipeToClose, thanh nắm và nút đóng', async () => {
    const fresh = createDefaultAppState(new Date('2026-12-01T08:00:00.000Z'));
    const sampleMeal = fresh.days[0].meals[0];
    const onCloseImage = vi.fn();
    const onCloseAuth = vi.fn();
    const onClosePassword = vi.fn();

    render(
      <F7App theme="ios">
        <MealImageModal meal={sampleMeal} onClose={onCloseImage} />
        <AuthSheetModal opened={true} onClose={onCloseAuth} />
        <PasswordSheetModal opened={true} onClose={onClosePassword} />
      </F7App>,
    );

    await assertSwipeableSheetStructure('.fm-image-sheet');
    await assertSwipeableSheetStructure('.fm-auth-sheet');
    await assertSwipeableSheetStructure('.fm-password-sheet');

    fireEvent.click(document.querySelector('.fm-image-sheet .fm-sheet-close') as HTMLElement);
    expect(onCloseImage).toHaveBeenCalledTimes(1);

    fireEvent.click(document.querySelector('.fm-auth-sheet .fm-sheet-close') as HTMLElement);
    expect(onCloseAuth).toHaveBeenCalledTimes(1);

    fireEvent.click(document.querySelector('.fm-password-sheet .fm-sheet-close') as HTMLElement);
    expect(onClosePassword).toHaveBeenCalledTimes(1);
  });
});
