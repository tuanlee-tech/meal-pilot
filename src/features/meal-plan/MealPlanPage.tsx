import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  Block,
  f7,
  Link,
  List,
  ListItem,
} from 'framework7-react';
import { AnimatePresence, motion } from 'motion/react';
import { IsolatedTabPage } from '../../components/layout/IsolatedTabPage';
import {
  AlertCircleIcon,
  CheckPopIcon,
  ChevronDownIcon,
  CloseXIcon,
  EditPenIcon,
  MealSlotBadgeIcon,
  MenuPlateIcon,
  PlusTinyIcon,
  RefreshIcon,
  SearchGlassIcon,
  SortOrderIcon,
  SwapArrowsIcon,
  TrashIcon,
} from '../../components/ui/ModernIcons';
import { DiceRollButton } from '../../components/ui/DiceRollButton';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { LAYOUT_PERF_CONSTANTS } from '../../config/constants';
import {
  drawerRevealVariants,
  MOTION_EASE,
  WIDGET_TAP,
  widgetContainerVariants,
  widgetItemVariants,
} from '../../config/motion';
import { getSlotCalorieBudget, isEmptyMeal } from '../../core/meal-matcher';
import type { MealSlotType, MealStructure } from '../../types/domain';
import {
  COOKING_FILTERS,
  compactFriendlyChip,
  MEAL_STRUCTURE_OPTIONS,
  SLOT_META,
  type MealStructureTabId,
} from './constants';
import { MealThumbnail } from './MealThumbnail';
import { useMealPlan } from './useMealPlan';

const LazyMealPlanSheets = lazy(() => import('./MealPlanSheets'));
const LazyMealImageModal = lazy(() => import('./MealImageModal'));

export function MealPlanPage({ isActive = true }: { isActive?: boolean }) {
  return (
    <IsolatedTabPage pageName="mealplan" isActive={isActive}>
      {(active) => <MealPlanTabContent isActive={active} />}
    </IsolatedTabPage>
  );
}

function MealPlanTabContent({ isActive }: { isActive: boolean }) {
  const {
    days,
    activeDay,
    activeDayIndex,
    pendingMealFocus,
    clearPendingMealFocus,
    filteredMeals,
    searchQuery,
    setSearchQuery,
    dayTotals,
    targetCalories,
    mealStructure,
    cookingStyle,
    excludedCount,
    emptyPoolMissingMeal,
    swapSource,
    setSwapSource,
    swapTargetDayIndex,
    setSwapTargetDayIndex,
    openSwapForSlot,
    pickerTarget,
    setPickerTarget,
    pickerQuery,
    setPickerQuery,
    pickerSlotFilter,
    setPickerSlotFilter,
    pickerStyleFilter,
    setPickerStyleFilter,
    pickerFoods,
    openPickerForSlot,
    setActiveDayIndex,
    setMealStructure,
    setCookingStyle,
    regenerateMealPlan,
    rerollMeal,
    assignMealSlotFood,
    clearMealSlot,
    swapMeals,
    swapMealsInDay,
    toggleMealEaten,
    restoreDefaultFoodPool,
  } = useMealPlan({ isActive });

  const [sortableEnabled, setSortableEnabled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [dayPickerOpen, setDayPickerOpen] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<{ dayIndex: number; mealIndex: number } | null>(null);
  const [sheetsMounted, setSheetsMounted] = useState(false);
  const previewMeal = previewTarget
    ? (days[previewTarget.dayIndex]?.meals[previewTarget.mealIndex] ?? null)
    : null;
  const [focusedSlot, setFocusedSlot] = useState<{ dayIndex: number; slotType: MealSlotType } | null>(null);
  const mealCardRefs = useRef<Partial<Record<MealSlotType, HTMLDivElement | null>>>({});
  if ((swapSource !== null || pickerTarget !== null) && !sheetsMounted) setSheetsMounted(true);

  useEffect(() => {
    if (!isActive || !pendingMealFocus) return;
    const { dayIndex, slotType } = pendingMealFocus;
    if (activeDayIndex !== dayIndex) {
      setActiveDayIndex(dayIndex);
    }
    setSearchOpen(false);
    setSearchQuery('');
    setSortableEnabled(false);
    setDayPickerOpen(false);
    setFocusedSlot({ dayIndex, slotType });
    clearPendingMealFocus();
  }, [
    isActive,
    pendingMealFocus,
    activeDayIndex,
    setActiveDayIndex,
    setSearchQuery,
    clearPendingMealFocus,
  ]);

  useEffect(() => {
    if (!focusedSlot || focusedSlot.dayIndex !== activeDayIndex) return;
    const targetEl = mealCardRefs.current[focusedSlot.slotType];
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      try {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch {
        // Fallback an toàn trong jsdom
      }
    }
    const timer = window.setTimeout(() => {
      setFocusedSlot(null);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [focusedSlot, activeDayIndex]);

  const openMealDetail = (dayIdx: number, mealIdx: number) => {
    try {
      f7?.views?.current?.router?.navigate(`/meal-detail/${dayIdx}/${mealIdx}/`);
    } catch {
      // Fallback
    }
  };

  const openFoodCatalog = () => {
    try {
      f7?.views?.current?.router?.navigate('/custom-foods/');
    } catch {
      // Fallback
    }
  };

  return (
    <>
      <header className="fm-topbar">
        <div>
          <div className="fm-eyebrow">
            <span className="fm-eyebrow-dot" />
            <span>Lịch dinh dưỡng 7 ngày</span>
          </div>
          <h1 className="fm-page-heading">Thực đơn</h1>
        </div>

        <div className="fm-top-actions">
          <motion.button
            type="button"
            aria-label="Mở Kho món"
            className="fm-icon-btn"
            whileTap={{ scale: 0.9 }}
            onClick={openFoodCatalog}
            title="Kho món"
          >
            <MenuPlateIcon size={18} />
          </motion.button>
          <motion.button
            type="button"
            aria-label={searchOpen ? 'Đóng tìm kiếm' : 'Tìm kiếm món ăn'}
            className="fm-icon-btn"
            style={
              searchOpen || searchQuery.trim().length > 0
                ? { background: 'var(--fm-cta-bg)', color: 'var(--fm-cta-ink)', borderColor: 'transparent' }
                : undefined
            }
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              setSearchOpen((prev) => {
                const next = !prev;
                if (!next) setSearchQuery('');
                else setSortableEnabled(false);
                return next;
              });
            }}
            title="Tìm món ăn"
          >
            <SearchGlassIcon />
          </motion.button>
          <motion.button
            type="button"
            aria-label={sortableEnabled ? 'Lưu thứ tự bữa ăn' : 'Sắp xếp thứ tự bữa ăn'}
            className="fm-icon-btn"
            style={
              sortableEnabled
                ? { background: 'var(--fm-cta-bg)', color: 'var(--fm-cta-ink)', borderColor: 'transparent' }
                : undefined
            }
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              setSortableEnabled((prev) => {
                const next = !prev;
                if (next) {
                  setSearchOpen(false);
                  setSearchQuery('');
                }
                return next;
              });
            }}
            title={sortableEnabled ? 'Xong' : 'Kéo đổi thứ tự'}
          >
            <SortOrderIcon />
          </motion.button>
          <motion.button
            type="button"
            aria-label="Xếp lại thực đơn 7 ngày"
            className="fm-cta-pill"
            whileTap={{ scale: 0.94 }}
            onClick={regenerateMealPlan}
          >
            <RefreshIcon size={14} />
            <span>Đổi mới</span>
          </motion.button>
        </div>
      </header>

      <div className="fm-seg-wrap">
        <SegmentedTabs
          options={COOKING_FILTERS}
          value={cookingStyle}
          onChange={setCookingStyle}
          layoutGroupId="mealplan-style-tabs"
          ariaLabel="Bộ lọc phong cách nấu"
        />
      </div>

      <div className="fm-structure-strip">
        <div className="fm-structure-info">
          <div className="fm-structure-title">Số bữa ăn</div>
          <div className="fm-structure-sub">
            {MEAL_STRUCTURE_OPTIONS.find((opt) => opt.value === mealStructure)?.slotsSummary ??
              'Sáng, Trưa, Xế, Tối'}
          </div>
        </div>
        <div className="fm-structure-tabs">
          <SegmentedTabs<MealStructureTabId>
            options={MEAL_STRUCTURE_OPTIONS}
            value={String(mealStructure) as MealStructureTabId}
            onChange={(nextId) => setMealStructure(Number(nextId) as MealStructure)}
            layoutGroupId="mealplan-structure-tabs"
            compact
            ariaLabel="Cấu trúc bữa ăn trong ngày"
          />
        </div>
      </div>

      <AnimatePresence initial={false}>
        {searchOpen && (
          <motion.div
            className="fm-search-wrap"
            variants={drawerRevealVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <div className="fm-search-box">
              <SearchGlassIcon size={16} />
              <input
                type="text"
                className="fm-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên món hoặc nguyên liệu..."
                aria-label="Tìm tên món hoặc nguyên liệu"
                autoFocus
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa"
                  className="fm-search-clear"
                  onClick={() => setSearchQuery('')}
                >
                  <CloseXIcon size={12} />
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        {emptyPoolMissingMeal ? (
          <Block strong inset style={{ textAlign: 'center', padding: '28px 18px' }}>
            <div style={{ display: 'inline-flex', color: '#f79009' }}>
              <AlertCircleIcon size={34} />
            </div>
            <h3 style={{ margin: '10px 0 6px', fontSize: '16px', fontWeight: 700 }}>
              Kho món cho {SLOT_META[emptyPoolMissingMeal].short} đang trống
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: '13px', opacity: 0.72 }}>
              Bộ lọc hiện tại hoặc danh sách món đã ẩn không còn lựa chọn nào phù hợp.
            </p>
            <button type="button" className="fm-btn-primary" onClick={restoreDefaultFoodPool}>
              Khôi phục món ăn mặc định
            </button>
          </Block>
        ) : (
          <>
            {/* Menu chọn ngày T2..CN dạng thu gọn / mở rộng full viewport */}
            <motion.div className="fm-day-picker-wrap" variants={widgetItemVariants}>
              <button
                type="button"
                className="fm-day-picker-bar"
                aria-expanded={dayPickerOpen}
                aria-label="Chọn ngày trong tuần"
                onClick={() => setDayPickerOpen((prev) => !prev)}
              >
                <div className="fm-day-picker-left">
                  <span className="fm-day-picker-title">
                    {activeDay?.dayLabel ?? 'Thứ 2'}
                  </span>
                  {activeDay && (
                    <span className="fm-pill fm-pill-green tabular-nums" style={{ padding: '3px 9px', fontSize: '11px' }}>
                      {activeDay.meals.filter((m) => !isEmptyMeal(m) && m.eaten).length}/
                      {activeDay.meals.filter((m) => !isEmptyMeal(m)).length} bữa
                    </span>
                  )}
                </div>

                <div className="fm-day-picker-right">
                  <span>{dayPickerOpen ? 'Thu gọn' : '7 ngày'}</span>
                  <motion.span
                    style={{ display: 'inline-flex' }}
                    animate={{ rotate: dayPickerOpen ? 180 : 0 }}
                    transition={{ duration: 0.2, ease: MOTION_EASE }}
                  >
                    <ChevronDownIcon size={16} />
                  </motion.span>
                </div>
              </button>

              <AnimatePresence initial={false}>
                {dayPickerOpen && (
                  <motion.div
                    className="fm-day-grid-drawer"
                    variants={drawerRevealVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                  >
                    <div className="fm-day-grid">
                      {days.map((d, idx) => {
                        const active = idx === activeDayIndex;
                        const eatenCount = d.meals.filter((m) => m.eaten).length;
                        return (
                          <button
                            key={d.dayLabel}
                            type="button"
                            onClick={() => {
                              setActiveDayIndex(idx);
                              setDayPickerOpen(false);
                            }}
                            className={`fm-day-grid-chip ${active ? 'is-active' : ''}`}
                          >
                            <div className="fm-day-chip-label">{d.dayLabel}</div>
                            <div className="fm-day-dots" aria-label={`${eatenCount} trên ${d.meals.length} bữa`}>
                              {d.meals.map((_, dotIdx) => (
                                <span
                                  key={dotIdx}
                                  className={`fm-day-dot ${dotIdx < eatenCount ? 'is-filled' : ''}`}
                                />
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {activeDay && (
              <>
                <motion.div className="fm-summary-bar" variants={widgetItemVariants}>
                  <div>
                    <div className="fm-summary-val">{dayTotals.calories}</div>
                    <div className="fm-summary-lbl">Kcal</div>
                  </div>
                  <div>
                    <div className="fm-summary-val" style={{ color: '#0a84ff' }}>
                      {dayTotals.protein}g
                    </div>
                    <div className="fm-summary-lbl">Đạm</div>
                  </div>
                  <div>
                    <div className="fm-summary-val" style={{ color: '#10b981' }}>
                      {dayTotals.carbs}g
                    </div>
                    <div className="fm-summary-lbl">Tinh bột</div>
                  </div>
                  <div>
                    <div className="fm-summary-val" style={{ color: '#f59e0b' }}>
                      {dayTotals.fat}g
                    </div>
                    <div className="fm-summary-lbl">Chất béo</div>
                  </div>
                </motion.div>

                {dayTotals.reservedEmptyCalories > 0 && (
                  <div className="fm-empty-budget-banner tabular-nums">
                    Đã chừa riêng ~{dayTotals.reservedEmptyCalories} kcal cho bữa ăn ngoài (không dồn sang bữa khác)
                  </div>
                )}

                {excludedCount > 0 && (
                  <div style={{ padding: '0 18px 8px', textAlign: 'right' }}>
                    <Link onClick={restoreDefaultFoodPool} style={{ fontSize: '12px' }}>
                      Hiện lại {excludedCount} món đã ẩn
                    </Link>
                  </div>
                )}

                {sortableEnabled ? (
                  <List
                    strongIos
                    outlineIos
                    insetIos
                    dividersIos
                    mediaList
                    sortable
                    sortableEnabled
                    sortableMoveElements={false}
                    onSortableSort={(data: { from: number; to: number }) => {
                      if (typeof data?.from === 'number' && typeof data?.to === 'number') {
                        swapMealsInDay(activeDay.dayIndex, data.from, data.to);
                      }
                    }}
                  >
                    {activeDay.meals.map((meal, idx) => {
                      const empty = isEmptyMeal(meal);
                      const slotBudget = getSlotCalorieBudget(targetCalories, mealStructure, meal.slotType);
                      return (
                        <ListItem
                          key={`sort-${activeDay.dayIndex}-${meal.slotType}-${idx}`}
                          header={SLOT_META[meal.slotType].time}
                          title={empty ? 'Khung bữa trống (Ăn ngoài)' : meal.name}
                          after={empty ? `Chừa ~${slotBudget} kcal` : `${meal.calories} kcal`}
                        />
                      );
                    })}
                  </List>
                ) : (
                  <div className="fm-meal-stack">
                      {filteredMeals.length === 0 ? (
                        <div className="fm-bento-card" style={{ textAlign: 'center', padding: '22px 18px' }}>
                          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--fm-text-primary)' }}>
                            Không tìm thấy món phù hợp
                          </div>
                          <div style={{ marginTop: '6px', fontSize: '13px', color: 'var(--fm-text-muted)' }}>
                            Thử từ khóa khác hoặc đổi bộ lọc phong cách nấu ở trên.
                          </div>
                          {searchQuery.trim().length > 0 && (
                            <button
                              type="button"
                              className="fm-btn-soft"
                              style={{ marginTop: '14px', width: 'auto', padding: '0 16px' }}
                              onClick={() => setSearchQuery('')}
                            >
                              Xóa tìm kiếm
                            </button>
                          )}
                        </div>
                      ) : (
                        filteredMeals.map(({ meal, originalIndex: idx }, renderIdx) => {
                        const meta = SLOT_META[meal.slotType];
                        const empty = isEmptyMeal(meal);
                        const slotBudget = getSlotCalorieBudget(targetCalories, mealStructure, meal.slotType);
                        const chips = meal.ingredients.slice(0, 3);
                        const isFocused =
                          focusedSlot !== null &&
                          focusedSlot.dayIndex === activeDay.dayIndex &&
                          focusedSlot.slotType === meal.slotType;
                        const bindCardRef = (node: HTMLDivElement | null) => {
                          mealCardRefs.current[meal.slotType] = node;
                        };
                        const cardNode = empty ? (
                          <motion.div
                            ref={bindCardRef}
                            key={`${activeDay.dayIndex}-${meal.slotType}-empty-${idx}`}
                            data-meal-slot={meal.slotType}
                            className={`fm-meal-card is-empty ${isFocused ? 'is-focused-from-grocery' : ''}`}
                            variants={widgetItemVariants}
                          >
                            <div className="fm-meal-card-main">
                              <span
                                className="fm-meal-badge"
                                style={{
                                  background: meta.badgeBg,
                                  color: meta.badgeColor,
                                }}
                              >
                                <MealSlotBadgeIcon slot={meal.slotType} />
                              </span>
                              <div className="fm-meal-body">
                                <div className="fm-meal-meta">
                                  <span>{meta.time}</span>
                                  <span className="fm-pill fm-pill-muted tabular-nums" style={{ padding: '2px 8px', fontSize: '11px' }}>
                                    Chừa riêng ~{slotBudget} kcal
                                  </span>
                                </div>
                                <h4 className="fm-meal-title" style={{ marginBottom: '4px' }}>
                                  Khung bữa trống (Ăn ngoài)
                                </h4>
                                <div style={{ fontSize: '12px', color: 'var(--fm-text-muted)' }}>
                                  Không dồn calo sang các bữa khác. Chọn món lại bất cứ lúc nào.
                                </div>
                              </div>
                            </div>
                            <div className="fm-meal-footer-actions">
                              <button
                                type="button"
                                className="fm-swap-pill is-primary-soft"
                                onClick={() => openPickerForSlot(activeDay.dayIndex, idx, meal.slotType)}
                              >
                                <PlusTinyIcon size={13} />
                                <span>Chọn món từ Kho</span>
                              </button>
                              <button
                                type="button"
                                aria-label={`Đổi buổi khung trống ${meta.short}`}
                                className="fm-swap-pill"
                                onClick={() => openSwapForSlot(activeDay.dayIndex, idx)}
                              >
                                <SwapArrowsIcon size={13} />
                                <span>Đổi buổi</span>
                              </button>
                            </div>
                          </motion.div>
                        ) : (
                          <motion.div
                            ref={bindCardRef}
                            key={`${activeDay.dayIndex}-${meal.slotType}-${meal.foodId}-${idx}`}
                            data-meal-slot={meal.slotType}
                            className={`fm-meal-card ${meal.eaten ? 'is-eaten' : ''} ${isFocused ? 'is-focused-from-grocery' : ''}`}
                            variants={widgetItemVariants}
                            whileTap={WIDGET_TAP}
                            onClick={() => openMealDetail(activeDay.dayIndex, idx)}
                          >
                            <div className="fm-meal-card-main">
                              <MealThumbnail
                                meal={meal}
                                onPreview={() =>
                                  setPreviewTarget({ dayIndex: activeDay.dayIndex, mealIndex: idx })
                                }
                              />

                              <div className="fm-meal-body">
                                <div className="fm-meal-meta">
                                  <span>{meta.time}</span>
                                  <span className="fm-meal-kcal">
                                    {meal.isManualPortion ? 'Chỉnh tay — ' : ''}
                                    {meal.calories} kcal
                                  </span>
                                </div>
                                <motion.h4
                                  key={meal.foodId}
                                  className="fm-meal-title"
                                  initial={{ opacity: 0, y: 4 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  transition={{ duration: 0.2 }}
                                >
                                  {meal.name}
                                </motion.h4>
                                <div className="fm-ing-chips">
                                  {chips.map((ing) => (
                                    <span key={ing.ingredientId} className="fm-ing-chip">
                                      {compactFriendlyChip(ing.friendlyDisplay)}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              <motion.button
                                type="button"
                                aria-label={meal.eaten ? `Đã ăn ${meal.name}` : `Đánh dấu đã ăn ${meal.name}`}
                                className={`fm-circle-check ${meal.eaten ? 'is-done' : ''}`}
                                whileTap={{ scale: 0.85 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleMealEaten(activeDay.dayIndex, idx);
                                }}
                              >
                                <CheckPopIcon size={15} />
                              </motion.button>
                            </div>

                            <div className="fm-meal-footer-actions">
                              <button
                                type="button"
                                aria-label={`Chọn món ${meal.name}`}
                                className="fm-swap-pill"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openPickerForSlot(activeDay.dayIndex, idx, meal.slotType);
                                }}
                              >
                                <EditPenIcon size={12} />
                                <span>Chọn món</span>
                              </button>

                              <button
                                type="button"
                                aria-label={`Đổi buổi ${meal.name}`}
                                className="fm-swap-pill"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openSwapForSlot(activeDay.dayIndex, idx);
                                }}
                              >
                                <SwapArrowsIcon size={13} />
                                <span>Đổi buổi</span>
                              </button>

                              <button
                                type="button"
                                aria-label={`Ăn ngoài ${meal.name}`}
                                title="Xóa bữa ăn ngoài"
                                className="fm-swap-pill"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  clearMealSlot(activeDay.dayIndex, idx);
                                }}
                              >
                                <TrashIcon size={12} />
                                <span>Ăn ngoài</span>
                              </button>

                              <DiceRollButton
                                ariaLabel={`Xúc xắc đổi món ${meal.name}`}
                                title="Xúc xắc đổi món"
                                onRoll={() => rerollMeal(activeDay.dayIndex, idx)}
                              />
                            </div>
                          </motion.div>
                        );

                        if (renderIdx >= LAYOUT_PERF_CONSTANTS.MEAL_PLAN_DEFERRED_CARD_START_INDEX) {
                          return (
                            <div
                              key={`${activeDay.dayIndex}-${meal.slotType}-${meal.foodId}-${idx}`}
                              className="fm-deferred-meal-slot"
                            >
                              {cardNode}
                            </div>
                          );
                        }

                        return cardNode;
                      })
                      )}
                    </div>
                )}
              </>
            )}
          </>
        )}
      </motion.div>
      {sheetsMounted && (
        <Suspense fallback={null}>
          <LazyMealPlanSheets
            days={days}
            targetCalories={targetCalories}
            mealStructure={mealStructure}
            swapSource={swapSource}
            swapTargetDayIndex={swapTargetDayIndex}
            onChangeSwapTargetDay={setSwapTargetDayIndex}
            onCloseSwap={() => setSwapSource(null)}
            onConfirmSwap={swapMeals}
            pickerTarget={pickerTarget}
            pickerQuery={pickerQuery}
            onChangePickerQuery={setPickerQuery}
            pickerSlotFilter={pickerSlotFilter}
            onChangePickerSlot={setPickerSlotFilter}
            pickerStyleFilter={pickerStyleFilter}
            onChangePickerStyle={setPickerStyleFilter}
            pickerFoods={pickerFoods}
            onClosePicker={() => setPickerTarget(null)}
            onSelectPickerFood={assignMealSlotFood}
          />
        </Suspense>
      )}
      {previewMeal !== null && (
        <Suspense fallback={null}>
          <LazyMealImageModal
            meal={previewMeal}
            onClose={() => setPreviewTarget(null)}
          />
        </Suspense>
      )}
    </>
  );
}
