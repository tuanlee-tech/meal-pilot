import React from 'react';
import { CameraImageIcon, MealSlotBadgeIcon } from '../../components/ui/ModernIcons';
import type { PlannedMeal } from '../../types/domain';
import { SLOT_META } from './constants';

interface MealThumbnailProps {
  meal: PlannedMeal;
  size?: number;
  viewOnly?: boolean;
  onPreview?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

/** Thumbnail món ăn; hỗ trợ chế độ `viewOnly` trên Trang 1 hoặc bấm phóng to trên Thực đơn. */
export function MealThumbnail({
  meal,
  size = 52,
  viewOnly = false,
  onPreview,
}: MealThumbnailProps) {
  const meta = SLOT_META[meal.slotType];
  const style: React.CSSProperties = {
    width: `${size}px`,
    height: `${size}px`,
    background: meal.eaten ? 'var(--f7-theme-color)' : meta.badgeBg,
    color: meal.eaten ? '#ffffff' : meta.badgeColor,
  };

  const inner = meal.imageUrl ? (
    <img
      src={meal.imageUrl}
      alt={meal.name}
      loading="lazy"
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
