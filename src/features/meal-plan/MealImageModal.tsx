import React, { useRef, useState } from 'react';
import { f7, PageContent, Sheet } from 'framework7-react';
import { processMealImageFile } from '../../adapters/web-meal-image-processor';
import {
  CameraImageIcon,
  CloseXIcon,
  MealSlotBadgeIcon,
  RefreshIcon,
  SheetPortal,
  TrashIcon,
} from '../../components/ui';
import {
  MEAL_IMAGE_CONSTANTS,
} from '../../config/constants';
import { isCommunityFoodLocalId } from '../../core/community-catalog';
import { isLocalMealMediaRef, resolveMealImageAttrs } from '../../core/meal-image';
import defaultFoodDb from '../../data/food-database.json';
import { useAppStore } from '../../store/useAppStore';
import type { FoodItem, PlannedMeal } from '../../types/domain';
import { SLOT_META } from './constants';
import {
  DEFAULT_MEAL_IMAGE_BY_ID,
  useResolvedMealImage,
} from './useResolvedMealImage';

const DEFAULT_FOOD_ID_SET: ReadonlySet<string> = new Set(
  (defaultFoodDb as FoodItem[]).map((f) => f.id),
);

interface MealImageModalProps {
  meal: PlannedMeal | null;
  onClose: () => void;
  processImage?: typeof processMealImageFile;
}

/** Modal xem ảnh phóng to của món ăn, hỗ trợ cập nhật ảnh cục bộ và khôi phục ảnh mặc định. */
export function MealImageModal({
  meal,
  onClose,
  processImage = processMealImageFile,
}: MealImageModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resolvedImageUrl = useResolvedMealImage(
    meal?.imageUrl,
    meal ? DEFAULT_MEAL_IMAGE_BY_ID.get(meal.foodId) : undefined,
  );
  const hasCustomLocalImage = isLocalMealMediaRef(meal?.imageUrl);
  const isDefaultFood = meal ? DEFAULT_FOOD_ID_SET.has(meal.foodId) : false;
  const isCommunityFood = meal ? isCommunityFoodLocalId(meal.foodId) : false;

  const handleClose = () => {
    setErrorMessage(null);
    try {
      f7?.sheet?.close('.fm-image-sheet');
    } catch {
      // Ignore in test environment
    }
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !meal) {
      return;
    }
    setErrorMessage(null);
    setIsUpdating(true);
    try {
      const processed = await processImage(file);
      await useAppStore.getState().setFoodCustomImage(meal.foodId, processed.blob);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Không thể xử lý ảnh. Vui lòng thử lại.',
      );
    } finally {
      setIsUpdating(false);
    }
  };

  const handleResetImage = async () => {
    if (!meal) return;
    setErrorMessage(null);
    setIsUpdating(true);
    try {
      await useAppStore.getState().resetFoodImage(meal.foodId);
    } finally {
      setIsUpdating(false);
    }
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
        style={{
          height: 'auto',
          maxHeight: '85vh',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
        }}
      >
        <div className="fm-sheet-handle" />
        <div className="fm-sheet-head">
          <h2 className="fm-sheet-title">Ảnh món ăn</h2>
          <button
            type="button"
            aria-label="Đóng ảnh món ăn"
            className="fm-sheet-close"
            onClick={handleClose}
          >
            <CloseXIcon />
          </button>
        </div>

        <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
          {meal && (
            <div style={{ padding: '4px 16px 0' }}>
              <div
                className="fm-image-preview-frame"
                style={
                  !resolvedImageUrl
                    ? { background: meta.badgeBg, color: meta.badgeColor }
                    : undefined
                }
              >
                {resolvedImageUrl ? (
                  <img
                    {...resolveMealImageAttrs(resolvedImageUrl, { kind: 'preview' })}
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
                      Chưa có ảnh cho món ăn này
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
                <div
                  className="tabular-nums"
                  style={{ fontSize: '12.5px', color: 'var(--fm-text-muted)', marginTop: '6px' }}
                >
                  {meal.calories} kcal / {meal.proteinGrams}P - {meal.carbsGrams}C - {meal.fatGrams}F
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  style={{
                    marginTop: '12px',
                    padding: '10px 12px',
                    borderRadius: '12px',
                    background: 'rgba(239, 68, 68, 0.14)',
                    color: '#ef4444',
                    fontSize: 'var(--fm-text-caption)',
                    fontWeight: 600,
                  }}
                >
                  {errorMessage}
                </div>
              )}

              {!isCommunityFood && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={MEAL_IMAGE_CONSTANTS.CUSTOM_ACCEPTED_MIME_TYPES}
                    aria-label="Chọn ảnh món ăn"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />

                  <div className="fm-image-modal-actions">
                    <button
                      type="button"
                      disabled={isUpdating}
                      className="fm-btn-primary"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <CameraImageIcon size={16} />
                      <span>{isUpdating ? 'Đang xử lý ảnh...' : 'Cập nhật ảnh'}</span>
                    </button>

                    {hasCustomLocalImage && isDefaultFood && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        className="fm-btn-soft"
                        onClick={handleResetImage}
                      >
                        <RefreshIcon size={15} />
                        <span>Khôi phục ảnh mặc định</span>
                      </button>
                    )}

                    {hasCustomLocalImage && !isDefaultFood && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        className="fm-btn-danger-soft"
                        onClick={handleResetImage}
                      >
                        <TrashIcon size={15} />
                        <span>Xóa ảnh</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </PageContent>
      </Sheet>
    </SheetPortal>
  );
}

export default MealImageModal;
