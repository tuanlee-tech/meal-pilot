import React, { Suspense, lazy, useState } from 'react';
import { BlockTitle } from 'framework7-react';
import { motion } from 'motion/react';
import { IsolatedTabPage } from '../../components/layout/IsolatedTabPage';
import {
  ArrowUpRightIcon,
  CheckPopIcon,
  ChevronDownIcon,
  EditPenIcon,
  PlusTinyIcon,
  RefreshIcon,
} from '../../components/ui/ModernIcons';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { LAYOUT_PERF_CONSTANTS } from '../../config/constants';
import {
  PROGRESS_SPRING_TRANSITION,
  widgetContainerVariants,
  widgetItemVariants,
} from '../../config/motion';
import { clampUnitRatio } from '../../core/calculator';
import type { GroceryCategory, GroceryItem, GroceryMode, MealSlotType } from '../../types/domain';
import { useGrocery } from './useGrocery';

const LazyAddGrocerySheetModal = lazy(() => import('./AddGrocerySheetModal'));
const LazyPriceSheetModal = lazy(() => import('./PriceSheetModal'));

const CATEGORY_LABELS: Record<GroceryCategory, string> = {
  meat_seafood: 'Thịt & Hải sản',
  eggs_dairy_tofu: 'Trứng, Đậu & Sữa',
  veggies_mushrooms: 'Rau củ & Nấm',
  carbs_snacks: 'Tinh bột & Bữa xế',
  sauces_spices: 'Dầu & Gia vị',
};

const SLOT_LABELS: Record<MealSlotType, string> = {
  breakfast: 'Bữa Sáng',
  lunch: 'Bữa Trưa',
  snack: 'Bữa Xế',
  dinner: 'Bữa Tối',
};

const DAY_CHIPS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const GROCERY_MODE_OPTIONS: ReadonlyArray<{ id: GroceryMode; label: string }> = [
  { id: 'weekly_1', label: 'Cả tuần' },
  { id: 'split_2', label: 'Nửa tuần' },
  { id: 'custom_days', label: 'Theo ngày' },
];

const BATCH_FILTER_OPTIONS: ReadonlyArray<{ id: 'all' | '1' | '2'; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: '1', label: 'Đầu tuần (T2-T4)' },
  { id: '2', label: 'Cuối tuần (T5-CN)' },
];

function formatMarketRateLabel(item: GroceryItem): string {
  if (item.unit === 'g') {
    const perKgK = Math.round(item.unitPriceVnd);
    return `${perKgK.toLocaleString('vi-VN')}k/kg`;
  }
  if (item.unit === 'ml') {
    const perLiterK = Math.round(item.unitPriceVnd);
    return `${perLiterK.toLocaleString('vi-VN')}k/lít`;
  }
  const perPieceK = (item.unitPriceVnd / 1000).toFixed(1).replace(/\.0$/, '');
  return `${perPieceK}k/quả`;
}

function formatAmountShort(amount: number, unit: GroceryItem['unit']): string {
  const rounded = Math.round(amount);
  if (unit === 'piece') return `${rounded} quả`;
  if (unit === 'g' && rounded >= 1000) {
    const kg = (rounded / 1000).toFixed(2).replace(/\.?0+$/, '');
    return `${kg}kg`;
  }
  return `${rounded}${unit}`;
}

function formatQuantitySubtitle(item: GroceryItem, splitMode: boolean): string {
  let qtyText = item.friendlyDisplay;
  if (item.unit === 'piece') {
    qtyText = `${Math.round(item.totalAmount)} quả`;
  } else if (item.unit === 'g' && item.totalAmount >= 1000 && !item.friendlyDisplay.includes('kg')) {
    const kg = (item.totalAmount / 1000).toFixed(2).replace(/\.?0+$/, '');
    qtyText = item.friendlyDisplay.replace(/\(\d+g\)/, `(${kg} kg)`);
  }
  return splitMode ? `${qtyText} (Đợt ${item.batch})` : qtyText;
}

export interface GroceryPageProps {
  isActive?: boolean;
  onJumpToMeal?: (dayIndex: number, slotType: MealSlotType) => void;
}

export function GroceryPage({ isActive = true, onJumpToMeal }: GroceryPageProps) {
  return (
    <IsolatedTabPage pageName="grocery" isActive={isActive}>
      {(active) => <GroceryTabContent isActive={active} onJumpToMeal={onJumpToMeal} />}
    </IsolatedTabPage>
  );
}

function GroceryTabContent({
  isActive,
  onJumpToMeal,
}: {
  isActive: boolean;
  onJumpToMeal?: (dayIndex: number, slotType: MealSlotType) => void;
}) {
  const {
    items,
    manualGroceryItems,
    groupedCategories,
    stats,
    groceryMode,
    selectedGroceryDays,
    batchFilter,
    setBatchFilter,
    editingItem,
    setEditingItem,
    expandedScopeKeys,
    toggleItemExpanded,
    setGroceryMode,
    toggleCustomGroceryDay,
    toggleItemScopeChecked,
    resetGroceryChecked,
    setCustomIngredientPrice,
    addManualGroceryItem,
    toggleManualGroceryChecked,
  } = useGrocery({ isActive });

  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [priceSheetMounted, setPriceSheetMounted] = useState(false);
  const [addSheetMounted, setAddSheetMounted] = useState(false);
  if (editingItem !== null && !priceSheetMounted) setPriceSheetMounted(true);
  if (addSheetOpen && !addSheetMounted) setAddSheetMounted(true);
  const progressRatio = clampUnitRatio(stats.progress, 1);

  return (
    <>
      <header className="fm-topbar">
        <div>
          <div className="fm-eyebrow">
            <span className="fm-eyebrow-dot" />
            <span>Tối ưu chi phí tuần</span>
          </div>
          <h1 className="fm-page-heading">Mua sắm</h1>
        </div>

        <div className="fm-top-actions">
          <motion.button
            type="button"
            aria-label="Bỏ tích tất cả món"
            className="fm-icon-btn"
            whileTap={{ scale: 0.9, rotate: -25 }}
            onClick={resetGroceryChecked}
            title="Bỏ tích đã mua"
          >
            <RefreshIcon />
          </motion.button>
          <motion.button
            type="button"
            aria-label="Thêm món cần mua"
            className="fm-cta-pill"
            whileTap={{ scale: 0.94 }}
            onClick={() => setAddSheetOpen(true)}
          >
            <PlusTinyIcon size={14} />
            <span>Thêm món</span>
          </motion.button>
        </div>
      </header>

      <div className="fm-seg-wrap">
        <SegmentedTabs
          options={GROCERY_MODE_OPTIONS}
          value={groceryMode}
          onChange={setGroceryMode}
          layoutGroupId="grocery-mode-tabs"
          ariaLabel="Tần suất mua sắm"
        />
      </div>

      {groceryMode === 'split_2' && (
        <div className="fm-seg-wrap" style={{ paddingTop: 0 }}>
          <SegmentedTabs
            options={BATCH_FILTER_OPTIONS}
            value={batchFilter}
            onChange={setBatchFilter}
            layoutGroupId="grocery-batch-tabs"
            compact
            ariaLabel="Chọn đợt mua sắm"
          />
        </div>
      )}

      {groceryMode === 'custom_days' && (
        <div className="fm-day-chips-wrap fm-h-scroll">
          {DAY_CHIPS.map((label, idx) => {
            const selected = selectedGroceryDays.includes(idx);
            return (
              <button
                key={label}
                type="button"
                onClick={() => toggleCustomGroceryDay(idx)}
                className={`fm-day-toggle-pill ${selected ? 'is-active' : ''}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      <motion.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Bento Dự toán chi phí */}
        <motion.div className="fm-bento-card" variants={widgetItemVariants}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
            <div>
              <div className="fm-hero-kicker">Dự toán chi phí mua sắm</div>
              <div
                className="tabular-nums"
                style={{
                  fontSize: '30px',
                  fontWeight: 700,
                  letterSpacing: '-0.03em',
                  color: 'var(--f7-theme-color)',
                  marginTop: '4px',
                  lineHeight: 1.08,
                }}
              >
                {stats.totalCostVnd.toLocaleString('vi-VN')}đ
              </div>
            </div>
            <span className="fm-pill fm-pill-muted tabular-nums">
              {stats.checkedCount} / {stats.totalCount} món
              {stats.partialCount > 0 ? ` (${stats.partialCount} dở)` : ''}
            </span>
          </div>

          <div className="fm-macro-track" style={{ marginTop: '14px' }}>
            <motion.div
              className="fm-macro-fill"
              style={{ background: 'var(--f7-theme-color)', transform: `scaleX(${progressRatio})` }}
              initial={false}
              animate={{ scaleX: progressRatio }}
              transition={PROGRESS_SPRING_TRANSITION}
            />
          </div>
          <div style={{ marginTop: '8px', fontSize: '11.5px', color: 'var(--fm-text-muted)' }}>
            Chạm tên món để tích đã mua, mở truy vết bữa dùng hoặc chạm ô giá để sửa đơn giá.
          </div>
        </motion.div>

        {items.length === 0 && manualGroceryItems.length === 0 && (
          <motion.div
            className="fm-bento-card"
            variants={widgetItemVariants}
            style={{ textAlign: 'center', padding: '22px 18px', marginTop: '12px' }}
          >
            <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--fm-text-primary)' }}>
              Chưa có nguyên liệu nào
            </div>
            <div style={{ marginTop: '6px', fontSize: '13px', color: 'var(--fm-text-muted)' }}>
              {groceryMode === 'custom_days'
                ? 'Hãy chọn ít nhất 1 ngày (T2–CN) ở trên để xem danh sách đi chợ.'
                : 'Không có nguyên liệu phù hợp với bộ lọc hiện tại.'}
            </div>
          </motion.div>
        )}

        {groupedCategories.map(({ category: cat, items: catItems, manualItems: catManual }, renderedCategoryIdx) => {
          const isDeferredSection =
            renderedCategoryIdx >= LAYOUT_PERF_CONSTANTS.GROCERY_DEFERRED_CATEGORY_START_INDEX;

          return (
            <motion.div
              key={cat}
              variants={widgetItemVariants}
              className={isDeferredSection ? 'fm-deferred-section' : undefined}
            >
              <BlockTitle style={{ marginTop: '14px', marginBottom: '6px' }}>
                {CATEGORY_LABELS[cat]}
              </BlockTitle>

              <div className="fm-grocery-card">
                {catManual.map((m) => (
                  <div key={m.id} className="fm-grocery-item-block">
                    <div className="fm-grocery-row">
                      <button
                        type="button"
                        className="fm-grocery-check-zone"
                        onClick={() => toggleManualGroceryChecked(m.id)}
                      >
                        <span className={`fm-check-circle ${m.checked ? 'is-checked' : ''}`}>
                          {m.checked && <CheckPopIcon size={13} />}
                        </span>
                        <div className="fm-grocery-info">
                          <div className={`fm-grocery-name ${m.checked ? 'is-checked' : ''}`}>
                            {m.name}
                          </div>
                          <div className="fm-grocery-qty">Món thêm ngoài thực đơn</div>
                        </div>
                      </button>

                      <div
                        className="tabular-nums"
                        style={{
                          fontSize: '13px',
                          fontWeight: 600,
                          color: 'var(--fm-text-primary)',
                          flexShrink: 0,
                        }}
                      >
                        {m.costVnd.toLocaleString('vi-VN')}đ
                      </div>
                    </div>
                  </div>
                ))}

                {catItems.map((item) => {
                  const partialPct = Math.round(item.completionRatio * 100);
                  const isPartial = item.purchaseStatus === 'partial';
                  const isExpanded = Boolean(expandedScopeKeys[item.scopeKey]);

                  return (
                    <div key={item.scopeKey} className="fm-grocery-item-block">
                      <div className="fm-grocery-row has-trace">
                        <button
                          type="button"
                          className="fm-grocery-check-zone"
                          onClick={() => toggleItemScopeChecked(item)}
                        >
                          <span
                            className={`fm-check-circle ${
                              item.checked ? 'is-checked' : isPartial ? 'is-partial' : ''
                            }`}
                          >
                            {item.checked && <CheckPopIcon size={13} />}
                            {isPartial && <span className="fm-check-partial-dot" />}
                          </span>
                          <div className="fm-grocery-info">
                            <div className="fm-grocery-title-line">
                              <span className={`fm-grocery-name ${item.checked ? 'is-checked' : ''}`}>
                                {item.name}
                              </span>
                              {isPartial && (
                                <span className="fm-grocery-status-badge is-partial">
                                  Mua thiếu một phần
                                </span>
                              )}
                            </div>
                            <div className="fm-grocery-qty">
                              {formatQuantitySubtitle(item, groceryMode === 'split_2')}
                            </div>
                            {isPartial && (
                              <div className="fm-grocery-partial-wrap">
                                <div className="fm-grocery-missing-label tabular-nums">
                                  Cần mua thêm {item.missingFriendlyDisplay}
                                </div>
                                <div className="fm-grocery-partial-label tabular-nums">
                                  Đã mua {formatAmountShort(item.purchasedAmount, item.unit)} /{' '}
                                  {formatAmountShort(item.totalAmount, item.unit)} ({partialPct}%)
                                </div>
                                <div className="fm-grocery-partial-track">
                                  <div
                                    className="fm-grocery-partial-fill"
                                    style={{ transform: `scaleX(${clampUnitRatio(item.completionRatio, 1)})` }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </button>

                        <button
                          type="button"
                          aria-label={`Sửa đơn giá ${item.name}`}
                          className="fm-price-edit-btn"
                          onClick={() => setEditingItem(item)}
                        >
                          <span className="fm-price-total tabular-nums">
                            {item.estimatedCostVnd.toLocaleString('vi-VN')}đ
                          </span>
                          <span className="fm-price-rate tabular-nums">
                            <span>{formatMarketRateLabel(item)}</span>
                            <EditPenIcon size={11} />
                          </span>
                        </button>
                      </div>

                      {item.sources.length > 0 && (
                        <div className="fm-grocery-trace-section">
                          <button
                            type="button"
                            className={`fm-grocery-trace-toggle ${isExpanded ? 'is-expanded' : ''}`}
                            aria-expanded={isExpanded}
                            aria-label={`${isExpanded ? 'Thu gọn' : 'Xem'} ${item.sources.length} bữa dùng ${item.name}`}
                            onClick={() => toggleItemExpanded(item.scopeKey)}
                          >
                            <span className="fm-grocery-trace-summary tabular-nums">
                              Dùng trong {item.sources.length} bữa
                            </span>
                            <span className={`fm-grocery-trace-chevron ${isExpanded ? 'is-open' : ''}`}>
                              <ChevronDownIcon size={13} />
                            </span>
                          </button>

                          {isExpanded && (
                            <div
                              className="fm-grocery-source-list"
                              role="list"
                              aria-label={`Truy vết bữa ăn cho ${item.name}`}
                            >
                              {item.sources.map((source, srcIdx) => (
                                <button
                                  key={`${item.scopeKey}-${source.dayIndex}-${source.slot}-${source.mealIndex}-${srcIdx}`}
                                  type="button"
                                  className="fm-grocery-source-row"
                                  onClick={() => onJumpToMeal?.(source.dayIndex, source.slot)}
                                  aria-label={`Mở ${source.dayLabel} ${SLOT_LABELS[source.slot]} ${source.foodName}`}
                                >
                                  <div className="fm-grocery-source-main">
                                    <div className="fm-grocery-source-tags">
                                      <span className="fm-grocery-source-day">{source.dayLabel}</span>
                                      <span className="fm-grocery-source-slot">
                                        {SLOT_LABELS[source.slot]}
                                      </span>
                                    </div>
                                    <div className="fm-grocery-source-food">{source.foodName}</div>
                                  </div>
                                  <div className="fm-grocery-source-right">
                                    <span className="fm-grocery-source-amount tabular-nums">
                                      {source.friendlyDisplay}
                                    </span>
                                    <span className="fm-grocery-source-jump" aria-hidden="true">
                                      <ArrowUpRightIcon size={13} />
                                    </span>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      {priceSheetMounted && (
        <Suspense fallback={null}>
          <LazyPriceSheetModal
            item={editingItem}
            onClose={() => setEditingItem(null)}
            onSavePrice={setCustomIngredientPrice}
          />
        </Suspense>
      )}

      {addSheetMounted && (
        <Suspense fallback={null}>
          <LazyAddGrocerySheetModal
            opened={addSheetOpen}
            onClose={() => setAddSheetOpen(false)}
            onAdd={addManualGroceryItem}
          />
        </Suspense>
      )}
    </>
  );
}
