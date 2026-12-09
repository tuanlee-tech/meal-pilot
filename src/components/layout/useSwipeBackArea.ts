import { useCallback, useEffect, useRef, useState } from 'react';
import { f7, f7ready } from 'framework7-react';
import { SWIPE_BACK_CONSTANTS } from '../../config/constants';
import { computeSwipeBackActiveArea, isWithinSwipeBackActiveArea } from '../../core/swipe-back';

interface SwipeBackViewLike {
  params?: {
    iosSwipeBack?: boolean;
    iosSwipeBackActiveArea?: number;
    iosSwipeBackThreshold?: number;
  };
  router?: {
    params?: {
      iosSwipeBackActiveArea?: number;
      iosSwipeBackThreshold?: number;
    };
  };
}

type SwipeBackEvent = Event & {
  f7PreventSwipeBack?: boolean;
  touches?: TouchList;
  targetTouches?: TouchList;
  clientX?: number;
};

function readViewportWidth(): number {
  if (typeof document !== 'undefined') {
    const rootWidth = document.getElementById('root')?.clientWidth ?? 0;
    if (rootWidth > 0) return rootWidth;
  }
  if (typeof window !== 'undefined' && window.innerWidth > 0) {
    return window.innerWidth;
  }
  return SWIPE_BACK_CONSTANTS.DEFAULT_VIEWPORT_WIDTH_PX;
}

function applySwipeBackParams(view: SwipeBackViewLike | null | undefined, activeArea: number): void {
  if (!view?.params?.iosSwipeBack) return;
  view.params.iosSwipeBackActiveArea = activeArea;
  view.params.iosSwipeBackThreshold = SWIPE_BACK_CONSTANTS.THRESHOLD_PX;
  if (view.router?.params) {
    view.router.params.iosSwipeBackActiveArea = activeArea;
    view.router.params.iosSwipeBackThreshold = SWIPE_BACK_CONSTANTS.THRESHOLD_PX;
  }
}

function readEventClientX(event: SwipeBackEvent): number | null {
  if (typeof event.clientX === 'number') return event.clientX;
  const touch = event.targetTouches?.[0] ?? event.touches?.[0];
  return touch ? touch.clientX : null;
}

function isOutsideActiveArea(event: SwipeBackEvent, activeArea: number): boolean {
  const target = event.target instanceof Element ? event.target : null;
  const viewEl = target?.closest('.view');
  if (!viewEl) return false;
  const clientX = readEventClientX(event);
  if (clientX === null) return false;
  const offsetX = clientX - viewEl.getBoundingClientRect().left;
  return !isWithinSwipeBackActiveArea(offsetX, activeArea);
}

/**
 * Dynamically updates Framework7 `iosSwipeBackActiveArea` to the left half of the viewport
 * and guards gestures starting outside that zone via capture-phase `f7PreventSwipeBack`.
 */
export function useSwipeBackArea(enabled: boolean): {
  activeArea: number;
  handleViewInit: (view: unknown) => void;
} {
  const [activeArea, setActiveArea] = useState<number>(() =>
    computeSwipeBackActiveArea(readViewportWidth()),
  );
  const activeAreaRef = useRef(activeArea);
  activeAreaRef.current = activeArea;

  const syncAllViews = useCallback((area: number) => {
    try {
      const views = (f7 as unknown as { views?: SwipeBackViewLike[] })?.views;
      if (Array.isArray(views)) {
        for (const view of views) {
          applySwipeBackParams(view, area);
        }
      }
    } catch {
      // Ignore when Framework7 is not yet initialized
    }
  }, []);

  const handleViewInit = useCallback((view: unknown) => {
    applySwipeBackParams(view as SwipeBackViewLike, activeAreaRef.current);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const updateArea = () => {
      const nextArea = computeSwipeBackActiveArea(readViewportWidth());
      activeAreaRef.current = nextArea;
      setActiveArea(nextArea);
      syncAllViews(nextArea);
    };

    updateArea();
    try {
      f7ready(() => {
        syncAllViews(activeAreaRef.current);
      });
    } catch {
      // Ignore in test environments without full f7ready
    }

    window.addEventListener('resize', updateArea);
    window.addEventListener('orientationchange', updateArea);

    let observer: ResizeObserver | undefined;
    const rootEl = document.getElementById('root');
    if (rootEl && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateArea);
      observer.observe(rootEl);
    }

    return () => {
      window.removeEventListener('resize', updateArea);
      window.removeEventListener('orientationchange', updateArea);
      observer?.disconnect();
    };
  }, [enabled, syncAllViews]);

  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;

    let touchBlocked = false;
    let pointerBlocked = false;

    const onTouchStart = (e: Event) => {
      touchBlocked = isOutsideActiveArea(e as SwipeBackEvent, activeAreaRef.current);
    };
    const onTouchMove = (e: Event) => {
      if (touchBlocked) {
        (e as SwipeBackEvent).f7PreventSwipeBack = true;
      }
    };
    const onTouchEnd = () => {
      touchBlocked = false;
    };

    const onPointerDown = (e: Event) => {
      pointerBlocked = isOutsideActiveArea(e as SwipeBackEvent, activeAreaRef.current);
    };
    const onPointerMove = (e: Event) => {
      if (pointerBlocked) {
        (e as SwipeBackEvent).f7PreventSwipeBack = true;
      }
    };
    const onPointerEnd = () => {
      pointerBlocked = false;
    };

    document.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
    document.addEventListener('touchmove', onTouchMove, { capture: true, passive: true });
    document.addEventListener('touchend', onTouchEnd, { capture: true, passive: true });
    document.addEventListener('touchcancel', onTouchEnd, { capture: true, passive: true });

    document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    document.addEventListener('pointermove', onPointerMove, { capture: true, passive: true });
    document.addEventListener('pointerup', onPointerEnd, { capture: true, passive: true });
    document.addEventListener('pointercancel', onPointerEnd, { capture: true, passive: true });

    return () => {
      document.removeEventListener('touchstart', onTouchStart, true);
      document.removeEventListener('touchmove', onTouchMove, true);
      document.removeEventListener('touchend', onTouchEnd, true);
      document.removeEventListener('touchcancel', onTouchEnd, true);

      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('pointermove', onPointerMove, true);
      document.removeEventListener('pointerup', onPointerEnd, true);
      document.removeEventListener('pointercancel', onPointerEnd, true);
    };
  }, [enabled]);

  return { activeArea, handleViewInit };
}
