import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  Block,
  f7,
  Link,
  List,
  ListItem,
} from 'framework7-react';
import { AnimatePresence, m } from 'motion/react';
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
import { LAYOUT_PERF_CONSTANTS, MEAL_STRUCTURE_CONSTANTS } from '../../config/constants';
import {
  drawerRevealVariants,
  MOTION_EASE,
  WIDGET_TAP,
  widgetContainerVariants,
  widgetItemVariants,
} from '../../config/motion';
import { isEmptyMeal } from '../../core/meal-matcher';
import type { MealSlotType, MealStructure } from '../../types/domain';
import {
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
    slotGroups,
    filteredSlotGroups,
    searchQuery,
    setSearchQuery,
    dayTotals,
    targetCalories,
    mealStructure,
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
    pickerFoods,
    openAddPickerForSlot,
    openReplacePickerForMeal,
    setActiveDayIndex,
    setMealStructure,
    regenerateMealPlan,
    rerollMeal,
    assignMealSlotFood,
    addMealSlotFood,
    removeMealSlotDish,
    clearMealSlotByType,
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
  const [focusedSlot, setFocusedSlot] = useState<{
    dayIndex: number;
    slotType: MealSlotType;
    mealIndex?: number;
    foodId?: string;
  } | null>(null);
  const mealCardRefs = useRef<Partial<Record<MealSlotType, HTMLDivElement | null>>>({});
  if ((swapSource !== null || pickerTarget !== null) && !sheetsMounted) setSheetsMounted(true);

  useEffect(() => {
    if (!isActive || !pendingMealFocus) return;
    const { dayIndex, slotType, mealIndex, foodId } = pendingMealFocus;
    if (activeDayIndex !== dayIndex) {
      setActiveDayIndex(dayIndex);
    }
    setSearchOpen(false);
    setSearchQuery('');
    setSortableEnabled(false);
    setDayPickerOpen(false);
    setFocusedSlot({ dayIndex, slotType, mealIndex, foodId });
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
          <m.button
            type="button"
            aria-label="Mở Kho món"
            className="fm-icon-btn"
            whileTap={{ scale: 0.9 }}
            onClick={openFoodCatalog}
            title="Kho món"
          >
            <MenuPlateIcon size={18} />
          </m.button>
          <m.button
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
          </m.button>
          <m.button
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
          </m.button>
          <m.button
            type="button"
            aria-label="Xếp lại thực đơn 7 ngày"
            className="fm-cta-pill"
            whileTap={{ scale: 0.94 }}
            onClick={regenerateMealPlan}
          >
            <RefreshIcon size={14} />
            <span>Đổi mới</span>
          </m.button>
        </div>
      </header>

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
          <m.div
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
          </m.div>
        )}
      </AnimatePresence>

      <m.div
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
              Kho món đang trống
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
            <m.div className="fm-day-picker-wrap no-swipeback" variants={widgetItemVariants}>
              <button
                type="button"
                className="fm-day-picker-bar no-swipeback"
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
                      {activeDay.meals.filter((m) => !isEmptyMeal(m)).length} món
                    </span>
                  )}
                </div>

                <div className="fm-day-picker-right">
                  <span>{dayPickerOpen ? 'Thu gọn' : '7 ngày'}</span>
                  <m.span
                    style={{ display: 'inline-flex' }}
                    animate={{ rotate: dayPickerOpen ? 180 : 0 }}
                    transition={{ duration: 0.2, ease: MOTION_EASE }}
                  >
                    <ChevronDownIcon size={16} />
                  </m.span>
                </div>
              </button>

              <AnimatePresence initial={false}>
                {dayPickerOpen && (
                  <m.div
                    className="fm-day-grid-drawer"
                    variants={drawerRevealVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                  >
                    <div className="fm-day-grid">
                      {days.map((d, idx) => {
                        const active = idx === activeDayIndex;
                        const activeSlots = MEAL_STRUCTURE_CONSTANTS.SLOTS_BY_STRUCTURE[mealStructure];
                        const slotStates = activeSlots.map((slotType) => {
                          const dishes = d.meals.filter((m) => m.slotType === slotType && !isEmptyMeal(m));
                          return dishes.length > 0 && dishes.every((m) => m.eaten);
                        });
                        const eatenCount = slotStates.filter(Boolean).length;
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
                            <div className="fm-day-dots" aria-label={`${eatenCount} trên ${activeSlots.length} bữa`}>
                              {slotStates.map((done, dotIdx) => (
                                <span
                                  key={dotIdx}
                                  className={`fm-day-dot ${done ? 'is-filled' : ''}`}
                                />
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </m.div>
                )}
              </AnimatePresence>
            </m.div>

            {activeDay && (
              <>
                <m.div className="fm-summary-bar" variants={widgetItemVariants}>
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
                </m.div>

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
                    className="no-swipeback"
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
                    {slotGroups.map((group) => {
                      const title = group.isEmpty
                        ? 'Khung bữa trống (Ăn ngoài)'
                        : group.meals.map(({ meal }) => meal.name).join(' + ');
                      return (
                        <ListItem
                          key={`sort-${activeDay.dayIndex}-${group.slotType}`}
                          header={SLOT_META[group.slotType].time}
                          title={title}
                          after={group.isEmpty ? `Chừa ~${group.slotBudget} kcal` : `${group.totalCalories} kcal`}
                        />
                      );
                    })}
                  </List>
                ) : (
                  <div className="fm-meal-stack">
                      {filteredSlotGroups.length === 0 ? (
                        <div className="fm-bento-card" style={{ textAlign: 'center', padding: '22px 18px' }}>
                          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--fm-text-primary)' }}>
                            Không tìm thấy món phù hợp
                          </div>
                          <div style={{ marginTop: '6px', fontSize: '13px', color: 'var(--fm-text-muted)' }}>
                            Thử từ khóa khác hoặc kiểm tra lại Kho món.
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
                        filteredSlotGroups.map((group, renderIdx) => {
                          const meta = SLOT_META[group.slotType];
                          const isFocused =
                            focusedSlot !== null &&
                            focusedSlot.dayIndex === activeDay.dayIndex &&
                            focusedSlot.slotType === group.slotType;
                          const bindCardRef = (node: HTMLDivElement | null) => {
                            mealCardRefs.current[group.slotType] = node;
                          };
                          const firstMealIdx = group.meals[0]?.mealIndex;
                          const allEaten = !group.isEmpty && group.meals.every(({ meal }) => meal.eaten);

                          const cardNode = group.isEmpty ? (
                            <m.div
                              ref={bindCardRef}
                              key={`${activeDay.dayIndex}-${group.slotType}-empty`}
                              data-meal-slot={group.slotType}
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
                                  <MealSlotBadgeIcon slot={group.slotType} />
                                </span>
                                <div className="fm-meal-body">
                                  <div className="fm-meal-meta">
                                    <span>{meta.time}</span>
                                    <span className="fm-pill fm-pill-muted tabular-nums" style={{ padding: '2px 8px', fontSize: '11px' }}>
                                      Chừa riêng ~{group.slotBudget} kcal
                                    </span>
                                  </div>
                                  <h4 className="fm-meal-title" style={{ marginBottom: '4px' }}>
                                    Khung bữa trống (Ăn ngoài)
                                  </h4>
                                  <div style={{ fontSize: '12px', color: 'var(--fm-text-muted)' }}>
                                    Không dồn calo sang các bữa khác. Thêm món lại bất cứ lúc nào.
                                  </div>
                                </div>
                              </div>
                              <div className="fm-meal-footer-actions">
                                <button
                                  type="button"
                                  aria-label={`Thêm món vào ${meta.short}`}
                                  className="fm-swap-pill is-primary-soft"
                                  onClick={() => openAddPickerForSlot(activeDay.dayIndex, group.slotType)}
                                >
                                  <PlusTinyIcon size={13} />
                                  <span>Thêm món</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Đổi buổi ${meta.short}`}
                                  className="fm-swap-pill"
                                  onClick={() => openSwapForSlot(activeDay.dayIndex, group.slotType)}
                                >
                                  <SwapArrowsIcon size={13} />
                                  <span>Đổi buổi</span>
                                </button>
                              </div>
                            </m.div>
                          ) : (
                            <m.div
                              ref={bindCardRef}
                              key={`${activeDay.dayIndex}-${group.slotType}`}
                              data-meal-slot={group.slotType}
                              className={`fm-meal-card ${allEaten ? 'is-eaten' : ''} ${isFocused ? 'is-focused-from-grocery' : ''}`}
                              variants={widgetItemVariants}
                              whileTap={WIDGET_TAP}
                              onClick={() => {
                                if (firstMealIdx !== undefined) {
                                  openMealDetail(activeDay.dayIndex, firstMealIdx);
                                }
                              }}
                            >
                              <div className="fm-slot-head">
                                <div className="fm-slot-head-left">
                                  <span
                                    className="fm-slot-badge-sm"
                                    style={{
                                      background: meta.badgeBg,
                                      color: meta.badgeColor,
                                    }}
                                  >
                                    <MealSlotBadgeIcon slot={group.slotType} />
                                  </span>
                                  <span className="fm-slot-time">{meta.time}</span>
                                  {group.meals.length > 1 && (
                                    <span className="fm-slot-count-chip tabular-nums">
                                      {group.meals.length} món
                                    </span>
                                  )}
                                </div>
                                <span className="fm-meal-kcal tabular-nums">
                                  {group.totalCalories} kcal
                                </span>
                              </div>

                              <div className="fm-dish-list">
                                {group.meals.map(({ meal, mealIndex: idx }) => {
                                  const chips = meal.ingredients.slice(0, 3);
                                  const isDishFocused =
                                    isFocused &&
                                    ((focusedSlot?.mealIndex !== undefined && focusedSlot.mealIndex === idx) ||
                                      (focusedSlot?.foodId !== undefined && focusedSlot.foodId === meal.foodId));
                                  return (
                                    <div
                                      key={`${activeDay.dayIndex}-${group.slotType}-${meal.foodId}-${idx}`}
                                      className={`fm-dish-row ${meal.eaten ? 'is-eaten' : ''} ${isDishFocused ? 'is-focused-from-grocery' : ''}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openMealDetail(activeDay.dayIndex, idx);
                                      }}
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
                                            <span className="fm-meal-kcal tabular-nums">
                                              {meal.isManualPortion ? 'Chỉnh tay — ' : ''}
                                              {meal.calories} kcal
                                            </span>
                                          </div>
                                          <m.h4
                                            key={meal.foodId}
                                            className="fm-meal-title"
                                            initial={{ opacity: 0, y: 4 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.2 }}
                                          >
                                            {meal.name}
                                          </m.h4>
                                          <div className="fm-ing-chips">
                                            {chips.map((ing) => (
                                              <span key={ing.ingredientId} className="fm-ing-chip">
                                                {compactFriendlyChip(ing.friendlyDisplay)}
                                              </span>
                                            ))}
                                          </div>
                                        </div>

                                        <m.button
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
                                        </m.button>
                                      </div>

                                      <div className="fm-dish-actions">
                                        <button
                                          type="button"
                                          aria-label={`Chọn món ${meal.name}`}
                                          className="fm-swap-pill"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openReplacePickerForMeal(activeDay.dayIndex, idx, meal.slotType);
                                          }}
                                        >
                                          <EditPenIcon size={12} />
                                          <span>Chọn món</span>
                                        </button>

                                        <button
                                          type="button"
                                          aria-label={
                                            group.meals.length > 1
                                              ? `Gỡ món ${meal.name}`
                                              : `Ăn ngoài ${meal.name}`
                                          }
                                          title={group.meals.length > 1 ? 'Gỡ món khỏi buổi' : 'Xóa bữa ăn ngoài'}
                                          className="fm-swap-pill"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            removeMealSlotDish(activeDay.dayIndex, idx);
                                          }}
                                        >
                                          <TrashIcon size={12} />
                                          <span>{group.meals.length > 1 ? 'Gỡ món' : 'Ăn ngoài'}</span>
                                        </button>

                                        <DiceRollButton
                                          ariaLabel={`Xúc xắc đổi món ${meal.name}`}
                                          title="Xúc xắc đổi món"
                                          onRoll={() => rerollMeal(activeDay.dayIndex, idx)}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              <div className="fm-meal-footer-actions">
                                <button
                                  type="button"
                                  aria-label={`Thêm món vào ${meta.short}`}
                                  className="fm-swap-pill is-primary-soft"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openAddPickerForSlot(activeDay.dayIndex, group.slotType);
                                  }}
                                >
                                  <PlusTinyIcon size={13} />
                                  <span>Thêm món</span>
                                </button>

                                <button
                                  type="button"
                                  aria-label={`Đổi buổi ${meta.short}`}
                                  className="fm-swap-pill"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openSwapForSlot(activeDay.dayIndex, group.slotType);
                                  }}
                                >
                                  <SwapArrowsIcon size={13} />
                                  <span>Đổi buổi</span>
                                </button>

                                {group.meals.length > 1 && (
                                  <button
                                    type="button"
                                    aria-label={`Để trống ${meta.short}`}
                                    className="fm-swap-pill"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      clearMealSlotByType(activeDay.dayIndex, group.slotType);
                                    }}
                                  >
                                    <TrashIcon size={12} />
                                    <span>Ăn ngoài</span>
                                  </button>
                                )}
                              </div>
                            </m.div>
                          );

                          if (renderIdx >= LAYOUT_PERF_CONSTANTS.MEAL_PLAN_DEFERRED_CARD_START_INDEX) {
                            return (
                              <div
                                key={`${activeDay.dayIndex}-${group.slotType}-wrap`}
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
      </m.div>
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
            pickerFoods={pickerFoods}
            onClosePicker={() => setPickerTarget(null)}
            onSelectPickerFood={assignMealSlotFood}
            onAddSlotFood={addMealSlotFood}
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
