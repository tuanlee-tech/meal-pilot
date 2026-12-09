import { useCallback, useEffect, useRef, useState } from 'react';
import { f7, f7ready, type Sheet } from 'framework7-react';
import {
  computeDirtySwipeRubberBandOffset,
  shouldTriggerFormSheetSwipe,
} from '../../core/form-sheet-dirty';

export interface F7SheetInstanceLike {
  params?: {
    swipeToClose?: boolean;
  };
  close?: (animate?: boolean) => void;
}

export interface F7SheetRefValue {
  el: HTMLElement | null;
  f7Sheet: () => F7SheetInstanceLike | null;
}

interface UseFormSheetSwipeGuardOptions {
  opened: boolean;
  isDirty: boolean;
  sheetSelector: string;
  disabled?: boolean;
  onDiscard: () => void;
}

const DIRECTION_LOCK_JITTER_PX = 4;
const INTERACTIVE_HEADER_SELECTOR = 'button, a, input, textarea, select';
const INTERACTIVE_CONTENT_SELECTOR = '.sortable-handler, input, textarea, select, [contenteditable]';

function getSheetInstance(
  sheetRefValue: React.RefObject<F7SheetRefValue | null>,
  sheetEl: HTMLElement | null,
  sheetSelector: string,
): F7SheetInstanceLike | null {
  const fromRef = sheetRefValue.current?.f7Sheet?.();
  if (fromRef) return fromRef;
  const el = (sheetEl ?? sheetRefValue.current?.el) as
    | (HTMLElement & { f7Modal?: F7SheetInstanceLike })
    | null;
  if (el?.f7Modal) return el.f7Modal;
  try {
    return (f7?.sheet?.get?.(sheetSelector) as F7SheetInstanceLike | undefined) ?? null;
  } catch {
    return null;
  }
}

function canStartSwipeFromTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;

  const handleOrHead = target.closest('.fm-sheet-handle, .fm-sheet-head');
  if (handleOrHead) {
    return !target.closest(INTERACTIVE_HEADER_SELECTOR);
  }

  const pageContent = target.closest('.page-content');
  if (!pageContent) return false;
  if (target.closest(INTERACTIVE_CONTENT_SELECTOR)) return false;
  return pageContent.scrollTop <= 0;
}

export function useFormSheetSwipeGuard({
  opened,
  isDirty,
  sheetSelector,
  disabled = false,
  onDiscard,
}: UseFormSheetSwipeGuardOptions) {
  const sheetRefValue = useRef<F7SheetRefValue | null>(null);
  const [sheetEl, setSheetEl] = useState<HTMLElement | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const sheetRef = useCallback((value: F7SheetRefValue | null) => {
    sheetRefValue.current = value;
    const nextEl = value?.el ?? null;
    if (nextEl) {
      setSheetEl((prev) => (prev === nextEl ? prev : nextEl));
    }
  }, []) as unknown as React.ComponentProps<typeof Sheet>['ref'];

  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const confirmDiscardOpenRef = useRef(confirmDiscardOpen);
  confirmDiscardOpenRef.current = confirmDiscardOpen;

  const onDiscardRef = useRef(onDiscard);
  onDiscardRef.current = onDiscard;

  const syncSwipeToClose = useCallback(
    (dirty: boolean) => {
      const instance = getSheetInstance(sheetRefValue, sheetEl, sheetSelector);
      if (instance?.params) {
        instance.params.swipeToClose = !dirty;
      }
    },
    [sheetEl, sheetSelector],
  );

  useEffect(() => {
    syncSwipeToClose(isDirty);
    try {
      f7ready(() => {
        syncSwipeToClose(isDirtyRef.current);
      });
    } catch {
      // Ignore in test environments without full f7ready
    }
  }, [opened, isDirty, sheetEl, syncSwipeToClose]);

  useEffect(() => {
    if (!opened) {
      setConfirmDiscardOpen(false);
      if (sheetEl) {
        sheetEl.style.transform = '';
        sheetEl.style.transition = '';
      }
    }
  }, [opened, sheetEl]);

  const handleSheetOpen = useCallback(() => {
    syncSwipeToClose(isDirtyRef.current);
  }, [syncSwipeToClose]);

  const closeSheetInstance = useCallback(() => {
    const instance = getSheetInstance(sheetRefValue, sheetEl, sheetSelector);
    if (instance?.close) {
      instance.close();
      return;
    }
    try {
      f7?.sheet?.close(sheetSelector);
    } catch {
      // Ignore in test environment
    }
  }, [sheetEl, sheetSelector]);

  const handleKeepEditing = useCallback(() => {
    setConfirmDiscardOpen(false);
  }, []);

  const handleConfirmDiscard = useCallback(() => {
    setConfirmDiscardOpen(false);
    onDiscardRef.current();
  }, []);

  useEffect(() => {
    if (!opened || typeof document === 'undefined') return;
    const targetSheetEl =
      sheetEl ?? (document.querySelector(sheetSelector) as HTMLElement | null);
    if (!targetSheetEl) return;

    let activeKind: 'touch' | 'pointer' | null = null;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let lastDeltaY = 0;
    let isVerticalLocked = false;
    let gestureCancelled = false;

    const resetVisual = () => {
      targetSheetEl.style.transform = '';
      targetSheetEl.style.transition = '';
    };

    const resetGesture = () => {
      activeKind = null;
      lastDeltaY = 0;
      isVerticalLocked = false;
      gestureCancelled = false;
      resetVisual();
    };

    const startGesture = (
      kind: 'touch' | 'pointer',
      clientX: number,
      clientY: number,
      target: EventTarget | null,
      isTrusted: boolean,
    ) => {
      if (activeKind !== null) return;
      if (confirmDiscardOpenRef.current || disabledRef.current) return;
      if (!isDirtyRef.current && isTrusted) return;
      if (!canStartSwipeFromTarget(target)) return;

      activeKind = kind;
      startX = clientX;
      startY = clientY;
      startTime = Date.now();
      lastDeltaY = 0;
      isVerticalLocked = false;
      gestureCancelled = false;
    };

    const moveGesture = (
      kind: 'touch' | 'pointer',
      clientX: number,
      clientY: number,
      cancelable: boolean,
      preventDefault: () => void,
    ) => {
      if (activeKind !== kind || gestureCancelled) return;
      const dx = clientX - startX;
      const dy = clientY - startY;

      if (!isVerticalLocked) {
        if (Math.abs(dx) < DIRECTION_LOCK_JITTER_PX && Math.abs(dy) < DIRECTION_LOCK_JITTER_PX) {
          return;
        }
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy)) {
          gestureCancelled = true;
          resetVisual();
          return;
        }
        isVerticalLocked = true;
      }

      lastDeltaY = Math.max(0, dy);
      if (isDirtyRef.current) {
        if (cancelable) preventDefault();
        targetSheetEl.style.transition = 'none';
        targetSheetEl.style.transform = `translate3d(0, ${computeDirtySwipeRubberBandOffset(lastDeltaY)}px, 0)`;
      }
    };

    const endGesture = (kind: 'touch' | 'pointer') => {
      if (activeKind !== kind) return;
      const shouldTrigger =
        !gestureCancelled &&
        isVerticalLocked &&
        shouldTriggerFormSheetSwipe(lastDeltaY, Date.now() - startTime);
      const dirty = isDirtyRef.current;
      resetGesture();

      if (!shouldTrigger) return;
      if (dirty) {
        setConfirmDiscardOpen(true);
      } else {
        onDiscardRef.current();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.targetTouches[0] ?? e.touches[0];
      if (!touch) return;
      startGesture('touch', touch.clientX, touch.clientY, e.target, e.isTrusted);
    };

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.targetTouches[0] ?? e.touches[0];
      if (!touch) return;
      moveGesture('touch', touch.clientX, touch.clientY, e.cancelable, () => e.preventDefault());
    };

    const onTouchEnd = () => endGesture('touch');
    const onTouchCancel = () => {
      if (activeKind === 'touch') resetGesture();
    };

    const hasTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0));

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && hasTouchDevice) return;
      startGesture('pointer', e.clientX, e.clientY, e.target, e.isTrusted);
    };

    const onPointerMove = (e: PointerEvent) => {
      moveGesture('pointer', e.clientX, e.clientY, e.cancelable, () => e.preventDefault());
    };

    const onPointerUp = () => endGesture('pointer');
    const onPointerCancel = () => {
      if (activeKind === 'pointer') resetGesture();
    };

    targetSheetEl.addEventListener('touchstart', onTouchStart, { passive: true });
    targetSheetEl.addEventListener('touchmove', onTouchMove, { passive: false });
    targetSheetEl.addEventListener('touchend', onTouchEnd, { passive: true });
    targetSheetEl.addEventListener('touchcancel', onTouchCancel, { passive: true });

    targetSheetEl.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerCancel, { passive: true });

    return () => {
      resetGesture();
      targetSheetEl.removeEventListener('touchstart', onTouchStart);
      targetSheetEl.removeEventListener('touchmove', onTouchMove);
      targetSheetEl.removeEventListener('touchend', onTouchEnd);
      targetSheetEl.removeEventListener('touchcancel', onTouchCancel);

      targetSheetEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [opened, sheetEl, sheetSelector]);

  return {
    sheetRef,
    confirmDiscardOpen,
    handleSheetOpen,
    handleKeepEditing,
    handleConfirmDiscard,
    closeSheetInstance,
  };
}
