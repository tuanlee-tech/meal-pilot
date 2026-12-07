import React from 'react';
import { f7, List, ListItem, PageContent, Sheet } from 'framework7-react';
import { CloseXIcon, MealSlotBadgeIcon, SearchGlassIcon } from '../../components/ui/ModernIcons';
import { SheetPortal } from '../../components/ui/SheetPortal';
import { resolveMealImageAttrs } from '../../core/meal-image';
import { getSlotCalorieBudget, isEmptyMeal } from '../../core/meal-matcher';
import type {
  CookingStyleFilter,
  DayMealPlan,
  FoodItem,
  MealSlotType,
  MealStructure,
} from '../../types/domain';
import { COOKING_FILTERS, SLOT_META } from './constants';
import { useLocalMealImageResolver } from './useResolvedMealImage';

const PICKER_SLOT_OPTIONS: ReadonlyArray<{ id: MealSlotType | 'all'; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'breakfast', label: 'Sáng' },
  { id: 'lunch', label: 'Trưa' },
  { id: 'snack', label: 'Xế' },
  { id: 'dinner', label: 'Tối' },
];

const SHORT_DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

interface MealPlanSheetsProps {
  days: DayMealPlan[];
  targetCalories: number;
  mealStructure: MealStructure;
  swapSource: { dayIndex: number; mealIndex: number } | null;
  swapTargetDayIndex: number;
  onChangeSwapTargetDay: (dayIndex: number) => void;
  onCloseSwap: () => void;
  onConfirmSwap: (
    source: { dayIndex: number; mealIndex: number },
    target: { dayIndex: number; mealIndex: number },
  ) => void;
  pickerTarget: { dayIndex: number; mealIndex: number } | null;
  pickerQuery: string;
  onChangePickerQuery: (q: string) => void;
  pickerSlotFilter: MealSlotType | 'all';
  onChangePickerSlot: (slot: MealSlotType | 'all') => void;
  pickerStyleFilter: CookingStyleFilter;
  onChangePickerStyle: (style: CookingStyleFilter) => void;
  pickerFoods: FoodItem[];
  onClosePicker: () => void;
  onSelectPickerFood: (dayIndex: number, mealIndex: number, foodId: string) => void;
}

export function MealPlanSheets({
  days,
  targetCalories,
  mealStructure,
  swapSource,
  swapTargetDayIndex,
  onChangeSwapTargetDay,
  onCloseSwap,
  onConfirmSwap,
  pickerTarget,
  pickerQuery,
  onChangePickerQuery,
  pickerSlotFilter,
  onChangePickerSlot,
  pickerStyleFilter,
  onChangePickerStyle,
  pickerFoods,
  onClosePicker,
  onSelectPickerFood,
}: MealPlanSheetsProps) {
  const resolvePickerImage = useLocalMealImageResolver(pickerFoods);
  const swapSourceDay = swapSource ? days[swapSource.dayIndex] : undefined;
  const swapSourceMeal = swapSource ? swapSourceDay?.meals[swapSource.mealIndex] : undefined;
  const swapTargetDay = days[swapTargetDayIndex] ?? days[0];

  const closeSheet = (selector: string, cb: () => void) => {
    try {
      f7?.sheet?.close(selector);
    } catch {
      // Ignore in test environment
    }
    cb();
  };

  return (
    <SheetPortal>
      <Sheet
        className="fm-swap-sheet"
        opened={swapSource !== null}
        onSheetClosed={onCloseSwap}
        backdrop
        closeByBackdropClick
        swipeToClose
        style={{
          height: 'auto',
          maxHeight: '82vh',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
        }}
      >
        <div className="fm-sheet-handle" />
        <div className="fm-sheet-head">
          <h2 className="fm-sheet-title">Đổi buổi ăn</h2>
          <button
            type="button"
            aria-label="Đóng chọn buổi"
            className="fm-sheet-close"
            onClick={() => closeSheet('.fm-swap-sheet', onCloseSwap)}
          >
            <CloseXIcon />
          </button>
        </div>

        <PageContent style={{ paddingTop: 0, paddingBottom: '26px' }}>
          {swapSourceDay && swapSourceMeal && (
            <div style={{ padding: '0 18px 10px', fontSize: '12.5px', color: 'var(--fm-text-muted)' }}>
              Đang chọn: <strong style={{ color: 'var(--fm-text-primary)' }}>{swapSourceDay.dayLabel} — {SLOT_META[swapSourceMeal.slotType].short}: {swapSourceMeal.name}</strong>
            </div>
          )}

          <div className="fm-swap-day-grid" role="group" aria-label="Chọn ngày muốn đổi tới">
            {days.map((d, idx) => (
              <button
                key={d.dayLabel}
                type="button"
                className={`fm-swap-day-pill ${idx === swapTargetDayIndex ? 'is-active' : ''}`}
                onClick={() => onChangeSwapTargetDay(idx)}
              >
                {SHORT_DAY_LABELS[idx] ?? d.dayLabel}
              </button>
            ))}
          </div>

          {swapTargetDay && (
            <div className="fm-grocery-card">
              {swapTargetDay.meals.map((targetMeal, targetIdx) => {
                const isSame =
                  swapSource !== null &&
                  swapTargetDay.dayIndex === swapSource.dayIndex &&
                  targetIdx === swapSource.mealIndex;
                const targetMeta = SLOT_META[targetMeal.slotType];
                const empty = isEmptyMeal(targetMeal);
                const slotBudget = getSlotCalorieBudget(targetCalories, mealStructure, targetMeal.slotType);

                return (
                  <button
                    key={`${swapTargetDay.dayIndex}-${targetMeal.slotType}-${targetIdx}`}
                    type="button"
                    disabled={isSame}
                    className={`fm-swap-row ${isSame ? 'is-current' : ''}`}
                    onClick={() => {
                      if (!isSame && swapSource !== null) {
                        onConfirmSwap(swapSource, {
                          dayIndex: swapTargetDay.dayIndex,
                          mealIndex: targetIdx,
                        });
                      }
                      closeSheet('.fm-swap-sheet', onCloseSwap);
                    }}
                  >
                    <span
                      className="fm-meal-badge"
                      style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '12px',
                        background: targetMeta.badgeBg,
                        color: targetMeta.badgeColor,
                        marginTop: 0,
                      }}
                    >
                      <MealSlotBadgeIcon slot={targetMeal.slotType} />
                    </span>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--fm-text-muted)' }}>
                        {targetMeta.time} — {empty ? `Chừa ~${slotBudget} kcal` : `${targetMeal.calories} kcal`}
                      </div>
                      <div style={{ fontSize: '14px', fontWeight: 600, lineHeight: 1.3, marginTop: '2px' }}>
                        {empty ? 'Khung bữa trống (Ăn ngoài)' : targetMeal.name}
                      </div>
                    </div>

                    {isSame && <span className="fm-pill fm-pill-muted">Hiện tại</span>}
                  </button>
                );
              })}
            </div>
          )}
        </PageContent>
      </Sheet>

      <Sheet
        className="fm-food-picker-sheet"
        opened={pickerTarget !== null}
        onSheetClosed={onClosePicker}
        backdrop
        closeByBackdropClick
        swipeToClose
        style={{
          height: 'auto',
          maxHeight: '86vh',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
        }}
      >
        <div className="fm-sheet-handle" />
        <div className="fm-sheet-head">
          <h2 className="fm-sheet-title">Chọn món từ Kho món</h2>
          <button
            type="button"
            aria-label="Đóng chọn món"
            className="fm-sheet-close"
            onClick={() => closeSheet('.fm-food-picker-sheet', onClosePicker)}
          >
            <CloseXIcon />
          </button>
        </div>

        <PageContent style={{ paddingTop: 0, paddingBottom: '26px' }}>
          <div className="fm-search-wrap">
            <div className="fm-search-box">
              <SearchGlassIcon size={16} />
              <input
                type="text"
                className="fm-search-input"
                value={pickerQuery}
                onChange={(e) => onChangePickerQuery(e.target.value)}
                placeholder="Tìm tên món hoặc nguyên liệu..."
                aria-label="Tìm món trong Kho món"
              />
              {pickerQuery.length > 0 && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm món"
                  className="fm-search-clear"
                  onClick={() => onChangePickerQuery('')}
                >
                  <CloseXIcon size={12} />
                </button>
              )}
            </div>
          </div>

          <div className="fm-picker-filter-row" role="group" aria-label="Lọc theo bữa">
            {PICKER_SLOT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`fm-day-toggle-pill ${pickerSlotFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => onChangePickerSlot(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="fm-picker-filter-row" role="group" aria-label="Lọc theo phong cách nấu">
            {COOKING_FILTERS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`fm-day-toggle-pill ${pickerStyleFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => onChangePickerStyle(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {pickerFoods.length === 0 ? (
            <div style={{ padding: '20px 18px', textAlign: 'center', fontSize: '13px', color: 'var(--fm-text-muted)' }}>
              Không có món phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            <List className="fm-catalog-list" mediaList strongIos outlineIos insetIos dividersIos>
              {pickerFoods.map((food) => {
                const primarySlot = food.mealTypes[0] ?? 'lunch';
                const slotMeta = SLOT_META[primarySlot];
                return (
                  <ListItem
                    key={food.id}
                    link="#"
                    title={food.name}
                    subtitle={`Đạm ${food.baseProtein}g | Tinh bột ${food.baseCarbs}g | Béo ${food.baseFat}g`}
                    onClick={(e: React.MouseEvent) => {
                      e.preventDefault();
                      if (pickerTarget) {
                        onSelectPickerFood(pickerTarget.dayIndex, pickerTarget.mealIndex, food.id);
                      }
                      closeSheet('.fm-food-picker-sheet', onClosePicker);
                    }}
                  >
                    {(() => {
                      const resolvedUrl = resolvePickerImage(food.id, food.imageUrl);
                      return resolvedUrl ? (
                        <img
                          slot="media"
                          {...resolveMealImageAttrs(resolvedUrl, { kind: 'thumbnail' })}
                          alt={food.name}
                          className="fm-catalog-thumb"
                        />
                      ) : (
                        <span
                          slot="media"
                          className="fm-catalog-thumb-fallback"
                          style={{ background: slotMeta.badgeBg, color: slotMeta.badgeColor }}
                        >
                          <MealSlotBadgeIcon slot={primarySlot} />
                        </span>
                      );
                    })()}
                    <span slot="after" className="fm-catalog-kcal tabular-nums">
                      {food.baseCalories} kcal
                    </span>
                  </ListItem>
                );
              })}
            </List>
          )}
        </PageContent>
      </Sheet>
    </SheetPortal>
  );
}

export default MealPlanSheets;
