// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { f7 } from 'framework7-react';
import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { useAppStore } from '../../store/useAppStore';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

const TAB_VIEW_SELECTORS = [
  '#view-dashboard',
  '#view-mealplan',
  '#view-grocery',
  '#view-wallet',
] as const;

function setViewportWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
}

describe('iOS Swipe-Back vùng rộng & loại trừ vùng xung đột', () => {
  const originalInnerWidth = window.innerWidth;

  beforeEach(() => {
    setViewportWidth(390);
  });

  afterEach(() => {
    cleanup();
    setViewportWidth(originalInnerWidth);
  });

  it('cấu hình iosSwipeBackActiveArea = 195 trên cả 4 View tab ở viewport 390px và cập nhật khi resize', () => {
    useAppStore.setState({ onboardingCompleted: true });
    render(<App />);

    for (const selector of TAB_VIEW_SELECTORS) {
      const view = f7.views.get(selector);
      expect(view).toBeDefined();
      expect(view.params.iosSwipeBack).toBe(true);
      expect(view.params.iosSwipeBackActiveArea).toBe(195);
      expect(view.params.iosSwipeBackThreshold).toBe(12);
      expect(view.router.params.iosSwipeBackActiveArea).toBe(195);
      expect(view.router.params.iosSwipeBackThreshold).toBe(12);
    }

    act(() => {
      setViewportWidth(430);
      window.dispatchEvent(new Event('resize'));
    });

    for (const selector of TAB_VIEW_SELECTORS) {
      const view = f7.views.get(selector);
      expect(view.params.iosSwipeBackActiveArea).toBe(215);
      expect(view.router.params.iosSwipeBackActiveArea).toBe(215);
    }

    act(() => {
      setViewportWidth(844);
      window.dispatchEvent(new Event('resize'));
    });

    for (const selector of TAB_VIEW_SELECTORS) {
      const view = f7.views.get(selector);
      expect(view.params.iosSwipeBackActiveArea).toBe(320);
      expect(view.router.params.iosSwipeBackActiveArea).toBe(320);
    }
  });

  it('chặn swipe-back khi bắt đầu ngoài nửa trái màn hình và cho phép trong nửa trái', () => {
    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);
    const dashboardViewEl = container.querySelector('#view-dashboard') as HTMLElement;
    expect(dashboardViewEl).not.toBeNull();
    dashboardViewEl.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: 390,
        bottom: 844,
        width: 390,
        height: 844,
        x: 0,
        y: 0,
        toJSON: () => {},
      }) as DOMRect;

    const dispatchPointer = (type: string, clientX: number) => {
      const evt = new Event(type, { bubbles: true, cancelable: true }) as Event & {
        clientX: number;
        clientY: number;
        f7PreventSwipeBack?: boolean;
      };
      evt.clientX = clientX;
      evt.clientY = 300;
      dashboardViewEl.dispatchEvent(evt);
      return evt;
    };

    // Trong nửa trái (120 <= 195): không chặn
    dispatchPointer('pointerdown', 120);
    const allowedMove = dispatchPointer('pointermove', 170);
    expect(allowedMove.f7PreventSwipeBack).toBeFalsy();
    dispatchPointer('pointerup', 170);

    // Ngoài nửa trái (250 > 195): chặn
    dispatchPointer('pointerdown', 250);
    const blockedMove = dispatchPointer('pointermove', 300);
    expect(blockedMove.f7PreventSwipeBack).toBe(true);
    dispatchPointer('pointerup', 300);

    // Resize lên 500px (active area = 250): 220 được phép, 280 bị chặn
    act(() => {
      setViewportWidth(500);
      window.dispatchEvent(new Event('resize'));
    });

    dispatchPointer('pointerdown', 220);
    const resizedAllowed = dispatchPointer('pointermove', 260);
    expect(resizedAllowed.f7PreventSwipeBack).toBeFalsy();
    dispatchPointer('pointerup', 260);

    dispatchPointer('pointerdown', 280);
    const resizedBlocked = dispatchPointer('pointermove', 330);
    expect(resizedBlocked.f7PreventSwipeBack).toBe(true);
    dispatchPointer('pointerup', 330);
  });

  it('không bật vuốt ngang chuyển tab và nút Quay lại trên trang con vẫn hoạt động', async () => {
    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);

    expect(container.querySelector('.views.tabs .tabs-swipeable-wrap')).toBeNull();
    expect(f7.swiper).toBeUndefined();

    const roadmapBtn = screen.getByRole('button', { name: /Biểu đồ/i });
    fireEvent.click(roadmapBtn);
    await screen.findByText('Các lần đo gần đây');
    const backBtn = container.querySelector('.page[data-name="metrics-history"] button.fm-back-btn');
    expect(backBtn).not.toBeNull();
    fireEvent.click(backBtn!);
  });

  it('gắn class no-swipeback cho thanh chọn ngày, danh sách sortable, stepper và hàng cuộn ngang', async () => {
    useAppStore.setState({ onboardingCompleted: true });
    const { container } = render(<App />);

    // 1. MealPlan: thanh chọn ngày + sortable list
    const mealTab = container.querySelector('a[data-tab="#view-mealplan"]');
    expect(mealTab).not.toBeNull();
    fireEvent.click(mealTab!);

    const dayPickerBar = container.querySelector('#view-mealplan .fm-day-picker-bar');
    expect(dayPickerBar).toHaveClass('no-swipeback');
    const dayPickerWrap = container.querySelector('#view-mealplan .fm-day-picker-wrap');
    expect(dayPickerWrap).toHaveClass('no-swipeback');

    const sortBtn = screen.getByRole('button', { name: /Sắp xếp thứ tự bữa ăn/i });
    fireEvent.click(sortBtn);
    const sortableList = container.querySelector('#view-mealplan .list.sortable.sortable-enabled');
    expect(sortableList).toHaveClass('no-swipeback');
    fireEvent.click(screen.getByRole('button', { name: /Lưu thứ tự bữa ăn/i }));

    // 2. MealDetailPage: stepper định lượng nguyên liệu
    const mealCard = container.querySelector('.fm-meal-card');
    expect(mealCard).not.toBeNull();
    fireEvent.click(mealCard!);
    await screen.findByText('Định lượng & Macro nguyên liệu');
    const ingStepper = container.querySelector('.page[data-name="meal-detail"] .fm-ing-stepper');
    expect(ingStepper).toHaveClass('no-swipeback');
    fireEvent.click(container.querySelector('.page[data-name="meal-detail"] button.fm-back-btn')!);

    // 3. BodyProfilePage: stepper số buổi tập
    const dashboardTab = container.querySelector('a[data-tab="#view-dashboard"]');
    fireEvent.click(dashboardTab!);
    fireEvent.click(screen.getByRole('button', { name: /Vận động/i }));
    await screen.findByText('Mức độ vận động');
    const bpStepper = container.querySelector('.page[data-name="body-profile"] .stepper.fm-bp-stepper');
    expect(bpStepper).toHaveClass('no-swipeback');
    fireEvent.click(container.querySelector('.page[data-name="body-profile"] button.fm-back-btn')!);

    // 4. MetricSheetModal: hàng chip ngày cuộn ngang
    const metricBtn = container.querySelector('button.fm-mini-tile.is-weight');
    expect(metricBtn).not.toBeNull();
    fireEvent.click(metricBtn!);
    await screen.findByText('Ghi chỉ số cơ thể');
    const metricChips = container.querySelector('.fm-metric-sheet .fm-day-chips-wrap.fm-h-scroll');
    expect(metricChips).toHaveClass('no-swipeback');
    fireEvent.click(screen.getByRole('button', { name: /Đóng ghi cân/i }));

    // 5. GroceryPage: hàng chip ngày (Theo ngày) và hàng chip nhóm (Kho nguyên liệu)
    const groceryTab = container.querySelector('a[data-tab="#view-grocery"]');
    fireEvent.click(groceryTab!);
    fireEvent.click(screen.getByRole('tab', { name: 'Theo ngày' }));
    const groceryDayChips = container.querySelector('#view-grocery .fm-day-chips-wrap.fm-h-scroll');
    expect(groceryDayChips).toHaveClass('no-swipeback');

    fireEvent.click(screen.getByRole('tab', { name: 'Kho nguyên liệu' }));
    await screen.findByPlaceholderText(/Tìm nguyên liệu/i);
    const catalogChips = container.querySelector('#view-grocery .fm-day-chips-wrap.fm-h-scroll');
    expect(catalogChips).toHaveClass('no-swipeback');
  });
});
