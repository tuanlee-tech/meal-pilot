import React from 'react';
import { f7, PageContent, Sheet } from 'framework7-react';
import { CameraImageIcon, CloseXIcon, MealSlotBadgeIcon, SheetPortal } from '../../components/ui';
import { resolveMealImageAttrs } from '../../core/meal-image';
import type { PlannedMeal } from '../../types/domain';
import { SLOT_META } from './constants';

interface MealImageModalProps {
  meal: PlannedMeal | null;
  onClose: () => void;
}

/** Modal xem ảnh phóng to của món ăn, sẵn sàng kết nối kho lưu trữ ảnh ở bản tiếp theo. */
export function MealImageModal({ meal, onClose }: MealImageModalProps) {
  const handleClose = () => {
    try {
      f7?.sheet?.close('.fm-image-sheet');
    } catch {
      // Ignore in test environment
    }
    onClose();
  };

  const meta = meal ? SLOT_META[meal.slotType] : SLOT_META.breakfast;

  return (
    <SheetPortal>
      <Sheet
      className="fm-image-sheet"
      opened={meal !== null}
      onSheetClosed={onClose}
      backdrop
      closeByBackdropClick
      swipeToClose
      style={{ height: 'auto', maxHeight: '85vh', borderTopLeftRadius: '28px', borderTopRightRadius: '28px' }}
    >
      <div className="fm-sheet-handle" />
      <div className="fm-sheet-head">
        <h2 className="fm-sheet-title">Ảnh món ăn</h2>
        <button type="button" aria-label="Đóng ảnh món ăn" className="fm-sheet-close" onClick={handleClose}>
          <CloseXIcon />
        </button>
      </div>

      <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
        {meal && (
          <div style={{ padding: '4px 16px 0' }}>
            <div
              className="fm-image-preview-frame"
              style={!meal.imageUrl ? { background: meta.badgeBg, color: meta.badgeColor } : undefined}
            >
              {meal.imageUrl ? (
                <img
                  {...resolveMealImageAttrs(meal.imageUrl, { kind: 'preview' })}
                  alt={meal.name}
                  className="fm-image-preview-img"
                />
              ) : (
                <div className="fm-image-placeholder-inner">
                  <div className="fm-image-placeholder-icon">
                    <MealSlotBadgeIcon slot={meal.slotType} />
                  </div>
                  <div className="fm-image-placeholder-title">{meal.name}</div>
                  <div className="fm-image-placeholder-sub">
                    Chưa có ảnh — sẵn sàng hiển thị khi kết nối kho ảnh
                  </div>
                </div>
              )}
            </div>

            <div style={{ marginTop: '14px' }}>
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--f7-theme-color)' }}>
                {meta.time}
              </div>
              <div style={{ fontSize: '17px', fontWeight: 700, lineHeight: 1.3, marginTop: '3px' }}>
                {meal.name}
              </div>
              <div className="tabular-nums" style={{ fontSize: '12.5px', color: 'var(--fm-text-muted)', marginTop: '6px' }}>
                {meal.calories} kcal / {meal.proteinGrams}P - {meal.carbsGrams}C - {meal.fatGrams}F
              </div>
            </div>

            <button
              type="button"
              disabled
              className="fm-secondary-btn"
              style={{ marginTop: '16px', opacity: 0.58, cursor: 'not-allowed' }}
            >
              <CameraImageIcon size={16} />
              <span>Cập nhật ảnh (Sắp ra mắt khi có kho ảnh)</span>
            </button>
          </div>
        )}
      </PageContent>
      </Sheet>
    </SheetPortal>
  );
}

export default MealImageModal;
