import React, { lazy, Suspense } from 'react';
import { f7, Page } from 'framework7-react';
import { ChevronLeftIcon, FeatureErrorBoundary } from '../ui';

export interface SubpageRouterLike {
  back: (url?: string, options?: unknown) => void;
}

export interface LazySubpageProps {
  f7router?: SubpageRouterLike;
  [key: string]: unknown;
}

export interface LazySubpageOptions {
  pageName: string;
  title: string;
  featureName?: string;
}

export function navigateSubpageBack(f7router?: SubpageRouterLike): void {
  if (f7router && typeof f7router.back === 'function') {
    f7router.back();
    return;
  }
  if (typeof f7 !== 'undefined' && f7?.views?.current?.router?.back) {
    f7.views.current.router.back();
    return;
  }
  if (typeof f7 !== 'undefined' && f7?.views?.main?.router?.back) {
    f7.views.main.router.back();
    return;
  }
  if (typeof window !== 'undefined' && window.history.length > 1) {
    window.history.back();
  }
}

export interface SubpageHeaderProps {
  title: string;
  f7router?: SubpageRouterLike;
  children?: React.ReactNode;
}

export function SubpageHeader({ title, f7router, children }: SubpageHeaderProps): React.JSX.Element {
  return (
    <header className="fm-subpage-bar">
      <button
        type="button"
        className="fm-back-btn"
        aria-label="Quay lại"
        onClick={() => navigateSubpageBack(f7router)}
      >
        <ChevronLeftIcon />
      </button>
      <h1 className="fm-subpage-title">{title}</h1>
      {children}
    </header>
  );
}

export function createLazySubpage<TProps extends LazySubpageProps = LazySubpageProps>(
  loader: () => Promise<{ default: React.ComponentType<TProps> }>,
  options: LazySubpageOptions,
): React.FC<TProps> {
  const { pageName, title, featureName = title } = options;
  const LazyContent = lazy(loader);

  const SubpageWrapper: React.FC<TProps> = (props: TProps) => {
    const fallback = (
      <div className="fm-subpage-fallback" aria-busy="true" aria-live="polite">
        <SubpageHeader title={title} f7router={props.f7router} />
        <div className="fm-subpage-skeleton-wrap">
          <div className="fm-subpage-skeleton-card" />
          <div className="fm-subpage-skeleton-card is-short" />
        </div>
      </div>
    );

    return (
      <Page name={pageName} noNavbar>
        <FeatureErrorBoundary featureName={featureName}>
          <Suspense fallback={fallback}>
            <LazyContent {...props} />
          </Suspense>
        </FeatureErrorBoundary>
      </Page>
    );
  };

  SubpageWrapper.displayName = `LazySubpage(${pageName})`;
  return SubpageWrapper;
}
