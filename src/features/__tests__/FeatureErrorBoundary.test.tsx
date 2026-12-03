// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FeatureErrorBoundary } from '../../components/ui/FeatureErrorBoundary';

function BrokenMealPlan(): React.ReactElement {
  throw new Error('Crash test');
}

describe('FeatureErrorBoundary (Fault Isolation)', () => {
  afterEach(() => {
    cleanup();
  });

  it('cô lập lỗi tab bị sập, hiển thị nút khôi phục và giữ các tab khác hoạt động bình thường', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    function TestShell() {
      const [tab, setTab] = React.useState<'mealplan' | 'dashboard'>('mealplan');
      const [shouldCrash, setShouldCrash] = React.useState(true);

      return (
        <div>
          <main>
            {tab === 'mealplan' ? (
              <FeatureErrorBoundary
                featureName="Thực đơn 7 ngày"
                onReset={() => setShouldCrash(false)}
              >
                {shouldCrash ? <BrokenMealPlan /> : <div>Thực đơn đã khôi phục</div>}
              </FeatureErrorBoundary>
            ) : (
              <div>Dashboard vẫn chạy bình thường</div>
            )}
          </main>
          <nav aria-label="Bottom Navigation">
            <button type="button" onClick={() => setTab('mealplan')}>
              Thực đơn
            </button>
            <button type="button" onClick={() => setTab('dashboard')}>
              Dashboard
            </button>
          </nav>
        </div>
      );
    }

    render(<TestShell />);

    expect(screen.getByText(/Thử lại \/ Khôi phục tab/i)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Bottom Navigation/i })).toBeInTheDocument();

    // Bấm sang tab Dashboard vẫn hoạt động bình thường
    fireEvent.click(screen.getByRole('button', { name: 'Dashboard' }));
    expect(screen.getByText('Dashboard vẫn chạy bình thường')).toBeInTheDocument();

    // Quay lại tab Thực đơn và bấm nút khôi phục
    fireEvent.click(screen.getByRole('button', { name: 'Thực đơn' }));
    fireEvent.click(screen.getByRole('button', { name: /Thử lại \/ Khôi phục tab/i }));
    expect(screen.getByText('Thực đơn đã khôi phục')).toBeInTheDocument();

    consoleSpy.mockRestore();
  });
});
