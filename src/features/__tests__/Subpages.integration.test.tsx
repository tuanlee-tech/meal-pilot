// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import '../../f7-init';
import { App } from '../../App';
import { installF7JsdomStubs } from '../../test/installF7JsdomStubs';

beforeAll(() => {
  installF7JsdomStubs();
});

describe('Subpages điều hướng tải lười (React.lazy trên lite-bundle)', () => {
  afterEach(() => {
    cleanup();
  });

  it('Dashboard->MetricsHistory, MealPlan->MealDetail, Wallet->SheetSync điều hướng và quay lại đúng trang con', async () => {
    const { container } = render(<App />);

    // Tab Dashboard (Hôm nay) -> nút Biểu đồ mở Lịch sử chỉ số tải lười
    const roadmapBtn = screen.getByRole('button', { name: /Biểu đồ/i });
    expect(roadmapBtn).toBeInTheDocument();
    fireEvent.click(roadmapBtn);
    await screen.findByText('Các lần đo gần đây');
    expect(container.querySelector('.page[data-name="metrics-history"] [aria-busy="true"]')).toBeNull();
    const metricsBackBtn = container.querySelector('.page[data-name="metrics-history"] button.fm-back-btn');
    expect(metricsBackBtn).not.toBeNull();
    fireEvent.click(metricsBackBtn!);

    // Tab Thực đơn -> món ăn -> Chi tiết món ăn tải lười + PieChart 3 lát
    const mealTab = container.querySelector('a[data-tab="#view-mealplan"]');
    expect(mealTab).not.toBeNull();
    fireEvent.click(mealTab!);
    const mealCard = container.querySelector('.fm-meal-card');
    expect(mealCard).not.toBeNull();
    fireEvent.click(mealCard!);
    await screen.findByText('Định lượng & Macro nguyên liệu');
    await waitFor(() => expect(container.querySelectorAll('.pie-chart svg path').length).toBe(3));
    const mealBackBtn = container.querySelector('.page[data-name="meal-detail"] button.fm-back-btn');
    expect(mealBackBtn).not.toBeNull();
    fireEvent.click(mealBackBtn!);

    // Tab Tài khoản -> Google Sheet DB -> Đồng bộ tải lười
    const walletTab = container.querySelector('a[data-tab="#view-wallet"]');
    expect(walletTab).not.toBeNull();
    fireEvent.click(walletTab!);
    const sheetSyncLink = container.querySelector('a.item-link[href="/sheet-sync/"]');
    expect(sheetSyncLink).not.toBeNull();
    fireEvent.click(sheetSyncLink!);
    await screen.findByText('Kết nối Web App Apps Script');
    expect(container.querySelector('.page[data-name="sheet-sync"] [aria-busy="true"]')).toBeNull();
    const sheetBackBtn = container.querySelector('.page[data-name="sheet-sync"] button.fm-back-btn');
    expect(sheetBackBtn).not.toBeNull();
    fireEvent.click(sheetBackBtn!);
  });
});
