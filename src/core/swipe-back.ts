import { SWIPE_BACK_CONSTANTS } from '../config/constants';

export interface SwipeBackConfig {
  iosSwipeBack: true;
  iosSwipeBackActiveArea: number;
  iosSwipeBackThreshold: number;
}

/** Compute iOS swipe-back active area (left half of viewport, clamped to [MIN, MAX]). */
export function computeSwipeBackActiveArea(viewportWidth: number): number {
  const safeWidth =
    Number.isFinite(viewportWidth) && viewportWidth > 0
      ? viewportWidth
      : SWIPE_BACK_CONSTANTS.DEFAULT_VIEWPORT_WIDTH_PX;
  const rawArea = Math.round(safeWidth * SWIPE_BACK_CONSTANTS.ACTIVE_AREA_RATIO);
  return Math.min(
    SWIPE_BACK_CONSTANTS.MAX_ACTIVE_AREA_PX,
    Math.max(SWIPE_BACK_CONSTANTS.MIN_ACTIVE_AREA_PX, rawArea),
  );
}

/** Build Framework7 View swipe-back parameters for a given viewport width. */
export function buildSwipeBackConfig(viewportWidth: number): SwipeBackConfig {
  return {
    iosSwipeBack: true,
    iosSwipeBackActiveArea: computeSwipeBackActiveArea(viewportWidth),
    iosSwipeBackThreshold: SWIPE_BACK_CONSTANTS.THRESHOLD_PX,
  };
}

/** Check whether a touch/pointer X offset inside the view falls within the active swipe-back area. */
export function isWithinSwipeBackActiveArea(offsetX: number, activeAreaPx: number): boolean {
  if (!Number.isFinite(offsetX) || !Number.isFinite(activeAreaPx)) return false;
  return offsetX >= 0 && offsetX <= activeAreaPx;
}
