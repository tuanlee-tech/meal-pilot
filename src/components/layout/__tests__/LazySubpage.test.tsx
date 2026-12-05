// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../../f7-init';
import { installF7JsdomStubs } from '../../../test/installF7JsdomStubs';
import { createLazySubpage, LazySubpageProps, SubpageRouterLike } from '../LazySubpage';

beforeAll(() => {
  installF7JsdomStubs();
});

describe('createLazySubpage', () => {
  afterEach(() => {
    cleanup();
  });

  it('hien skeleton co SubpageHeader khi dang tai va hien noi dung that sau resolve', async () => {
    let resolveLoader!: (value: { default: React.FC<LazySubpageProps & { dayIndex?: string }> }) => void;
    const loaderPromise = new Promise<{ default: React.FC<LazySubpageProps & { dayIndex?: string }> }>((resolve) => {
      resolveLoader = resolve;
    });

    const LazyMealDetail = createLazySubpage<LazySubpageProps & { dayIndex?: string }>(
      () => loaderPromise,
      {
        pageName: 'meal-detail',
        title: 'Chi tiết món ăn',
        featureName: 'Chi tiết món ăn',
      },
    );

    const backSpy = vi.fn();
    const routerStub: SubpageRouterLike = {
      back: backSpy,
    };

    const { container } = render(
      <LazyMealDetail f7router={routerStub} dayIndex="2" />,
    );

    const fallbackEl = container.querySelector('.fm-subpage-fallback');
    expect(fallbackEl).not.toBeNull();
    expect(fallbackEl?.getAttribute('aria-busy')).toBe('true');

    const pageEl = container.querySelector('.page[data-name="meal-detail"]');
    expect(pageEl).not.toBeNull();

    const headerEl = container.querySelector('header.fm-subpage-bar');
    expect(headerEl).not.toBeNull();
    expect(screen.getByText('Chi tiết món ăn')).toBeInTheDocument();

    const backButton = screen.getByRole('button', { name: /quay lại/i });
    fireEvent.click(backButton);
    expect(backSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveLoader({
        default: ({ dayIndex }) => (
          <div className="real-meal-content">
            <h2>Nội dung ngày {dayIndex}</h2>
          </div>
        ),
      });
    });

    expect(await screen.findByText('Nội dung ngày 2')).toBeInTheDocument();
    expect(container.querySelector('.fm-subpage-fallback')).toBeNull();
  });

  it('hien FeatureErrorBoundary khi loader that bai do loi mang', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const FailingSubpage = createLazySubpage(
        () => Promise.reject<{ default: React.ComponentType<LazySubpageProps> }>(new Error('Lỗi mạng tải trang con')),
        {
          pageName: 'sheet-sync',
          title: 'Google Sheet DB',
          featureName: 'Google Sheet DB',
        },
      );

      render(<FailingSubpage />);

      const alertEl = await screen.findByRole('alert');
      expect(alertEl).toBeInTheDocument();
      expect(alertEl.textContent).toMatch(/Google Sheet DB/);
      expect(alertEl.textContent).toMatch(/Lỗi mạng tải trang con/);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
