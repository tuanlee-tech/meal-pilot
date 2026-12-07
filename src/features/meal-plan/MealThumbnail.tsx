import React from 'react';
import { CameraImageIcon, MealSlotBadgeIcon } from '../../components/ui/ModernIcons';
import { MEAL_IMAGE_CONSTANTS } from '../../config/constants';
import { resolveMealImageAttrs } from '../../core/meal-image';
import type { PlannedMeal } from '../../types/domain';
import { SLOT_META } from './constants';
import { DEFAULT_MEAL_IMAGE_BY_ID, useResolvedMealImage } from './useResolvedMealImage';

interface MealThumbnailProps {
  meal: PlannedMeal;
  size?: number;
  viewOnly?: boolean;
  aboveTheFold?: boolean;
  onPreview?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

/** Thumbnail món ăn; hỗ trợ chế độ `viewOnly` trên Trang 1 hoặc bấm phóng to trên Thực đơn. */
export function MealThumbnail({
  meal,
  size = MEAL_IMAGE_CONSTANTS.LIST_THUMB_DISPLAY_SIZE_PX,
  viewOnly = false,
  aboveTheFold = false,
  onPreview,
}: MealThumbnailProps) {
  const meta = SLOT_META[meal.slotType];
  const resolvedImageUrl = useResolvedMealImage(
    meal.imageUrl,
    DEFAULT_MEAL_IMAGE_BY_ID.get(meal.foodId),
  );
  const style: React.CSSProperties = {
    width: `${size}px`,
    height: `${size}px`,
    background: meal.eaten ? 'var(--f7-theme-color)' : meta.badgeBg,
    color: meal.eaten ? '#ffffff' : meta.badgeColor,
  };

  const inner = resolvedImageUrl ? (
    <img
      {...resolveMealImageAttrs(resolvedImageUrl, {
        kind: 'thumbnail',
        displaySizePx: size,
        aboveTheFold,
      })}
      alt={meal.name}
      className="fm-meal-thumb-img"
    />
  ) : (
    <MealSlotBadgeIcon slot={meal.slotType} />
  );

  if (viewOnly || !onPreview) {
    return (
      <div className="fm-meal-thumb is-view-only" style={style} aria-hidden="true">
        {inner}
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-label={`Xem ảnh ${meal.name}`}
      className="fm-meal-thumb"
      style={style}
      onClick={(e) => {
        e.stopPropagation();
        onPreview(e);
      }}
    >
      {inner}
      <span className="fm-thumb-zoom-dot" aria-hidden="true">
        <CameraImageIcon size={9} />
      </span>
    </button>
  );
}
