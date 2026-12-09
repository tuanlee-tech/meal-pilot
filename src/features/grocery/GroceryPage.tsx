import React, { Suspense, lazy, useState } from 'react';
import { BlockTitle } from 'framework7-react';
import {m} from 'motion/react';
import type { processMealImageFile } from '../../adapters/web-meal-image-processor';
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
import { AUTH_CONSTANTS, INGREDIENT_CATALOG_CONSTANTS, LAYOUT_PERF_CONSTANTS } from '../../config/constants';
import {
  PROGRESS_SPRING_TRANSITION,
  widgetContainerVariants,
  widgetItemVariants,
} from '../../config/motion';
import { clampUnitRatio } from '../../core/calculator';
import type {
  CatalogIngredient,
  CommunityIngredientReference,
  GroceryCategory,
  GroceryItem,
  GroceryMode,
  MealSlotType,
} from '../../types/domain';
import { IngredientThumbnail } from './IngredientThumbnail';
import { useGrocery, type GroceryTabViewMode } from './useGrocery';

const LazyIngredientCatalogPanel = lazy(() => import('./IngredientCatalogPanel'));
const LazyIngredientFormSheetModal = lazy(() => import('./IngredientFormSheetModal'));
const LazyPriceSheetModal = lazy(() => import('./PriceSheetModal'));

const CATEGORY_LABELS: Record<GroceryCategory, string> = {
  meat_seafood: 'Thịt & Hải sản',
  eggs_dairy_tofu: 'Trứng, Đậu & Sữa',
  veggies_mushrooms: 'Rau củ & Nấm',
  carbs_snacks: 'Tinh bột & Bữa xế',
  sauces_spices: 'Dầu & Gia vị',
};

const CATALOG_CATEGORY_CHIPS: ReadonlyArray<{ id: GroceryCategory | 'all'; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'meat_seafood', label: 'Thịt & Hải sản' },
  { id: 'eggs_dairy_tofu', label: 'Trứng, Đậu & Sữa' },
  { id: 'veggies_mushrooms', label: 'Rau củ & Nấm' },
  { id: 'carbs_snacks', label: 'Tinh bột & Bữa xế' },
  { id: 'sauces_spices', label: 'Dầu & Gia vị' },
];

const SLOT_LABELS: Record<MealSlotType, string> = {
  breakfast: 'Bữa Sáng',
  lunch: 'Bữa Trưa',
  snack: 'Bữa Xế',
  dinner: 'Bữa Tối',
};

const DAY_CHIPS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const TAB_VIEW_OPTIONS: ReadonlyArray<{ id: GroceryTabViewMode; label: string }> = [
  { id: 'shopping', label: 'Cần mua' },
  { id: 'catalog', label: 'Kho nguyên liệu' },
];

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

function formatMarketRateLabel(unit: GroceryItem['unit'], pricePerUnitVnd: number): string {
  if (unit === 'g') {
    const perKgK = Math.round(pricePerUnitVnd);
    return `${perKgK.toLocaleString('vi-VN')}k/kg`;
  }
  if (unit === 'ml') {
    const perLiterK = Math.round(pricePerUnitVnd);
    return `${perLiterK.toLocaleString('vi-VN')}k/lít`;
  }
  const perPieceK = (pricePerUnitVnd / 1000).toFixed(1).replace(/\.0$/, '');
  return `${perPieceK}k/đơn vị`;
}

function formatAmountShort(amount: number, unit: GroceryItem['unit']): string {
  const rounded = Math.round(amount);
  if (unit === 'piece') return `${rounded} đơn vị`;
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
  onJumpToMeal?: (dayIndex: number, slotType: MealSlotType, mealIndex?: number, foodId?: string) => void;
  processImageOverride?: typeof processMealImageFile;
}

export function GroceryPage({
  isActive = true,
  onJumpToMeal,
  processImageOverride,
}: GroceryPageProps) {
  return (
    <IsolatedTabPage pageName="grocery" isActive={isActive}>
      {(active) => (
        <GroceryTabContent
          isActive={active}
          onJumpToMeal={onJumpToMeal}
          processImageOverride={processImageOverride}
        />
      )}
    </IsolatedTabPage>
  );
}

function GroceryTabContent({
  isActive,
  onJumpToMeal,
  processImageOverride,
}: {
  isActive: boolean;
  onJumpToMeal?: (dayIndex: number, slotType: MealSlotType, mealIndex?: number, foodId?: string) => void;
  processImageOverride?: typeof processMealImageFile;
}) {
  const {
    viewMode,
    setViewMode,
    catalogSection,
    setCatalogSection,
    catalogQuery,
    setCatalogQuery,
    communityQuery,
    setCommunityQuery,
    catalogCategoryFilter,
    setCatalogCategoryFilter,
    filteredCatalogIngredients,
    authUser,
    authScope,
    publicProfile,
    publishedCommunityIngredients,
    filteredCommunityIngredients,
    communityIngredientsLoading,
    communityIngredientsStatus,
    communityIngredientRefById,
    addedCommunityIngredientIdSet,
    reportedCommunityIngredientIdSet,
    hasCheckableCommunityIngredientRefs,
    getCommunityIngredientLifecycleStatus,
    getCommunityIngredientLatestVersion,
    savePublicProfile,
    requestAuthPrompt,
    showToast,
    refreshCommunityIngredients,
    checkCommunityIngredientUpdates,
    fetchCommunityIngredientVersion,
    applyCommunityIngredientUpdate,
    forkCommunityIngredient,
    addCommunityIngredientToCatalog,
    removeCommunityIngredientFromCatalog,
    reportCommunityItem,
    items,
    groupedCategories,
    stats,
    groceryMode,
    selectedGroceryDays,
    batchFilter,
    setBatchFilter,
    editingItem,
    setEditingItem,
    editingCatalogIngredient,
    setEditingCatalogIngredient,
    quickBuyIngredient,
    setQuickBuyIngredient,
    expandedScopeKeys,
    toggleItemExpanded,
    setGroceryMode,
    toggleCustomGroceryDay,
    toggleItemScopeChecked,
    resetGroceryChecked,
    setCustomIngredientPrice,
    addCatalogIngredient,
    updateCatalogIngredient,
    deleteCatalogIngredient,
    restoreDefaultIngredient,
    setIngredientImage,
    resetIngredientImage,
    addExtraGroceryItem,
    removeExtraGroceryByIngredient,
  } = useGrocery({ isActive });

  const [formSheetOpen, setFormSheetOpen] = useState(false);
  const [priceSheetMounted, setPriceSheetMounted] = useState(false);
  const [formSheetMounted, setFormSheetMounted] = useState(false);
  const [quickBuyAmount, setQuickBuyAmount] = useState('');
  const [externalUpdateTarget, setExternalUpdateTarget] = useState<{
    ingredient: CatalogIngredient;
    ref: CommunityIngredientReference;
  } | null>(null);

  const isGuestMode = !authUser || authScope === AUTH_CONSTANTS.GUEST_SCOPE;
  const editingCommunityRef =
    editingCatalogIngredient?.origin === 'community'
      ? (communityIngredientRefById.get(editingCatalogIngredient.id) ?? null)
      : null;
  const editingCommunityLifecycle = editingCommunityRef
    ? getCommunityIngredientLifecycleStatus(editingCommunityRef)
    : null;

  if (editingItem !== null && !priceSheetMounted) setPriceSheetMounted(true);
  if ((formSheetOpen || editingCatalogIngredient !== null) && !formSheetMounted) {
    setFormSheetMounted(true);
  }

  const progressRatio = clampUnitRatio(stats.progress, 1);

  const openCreateIngredient = () => {
    setEditingCatalogIngredient(null);
    setFormSheetOpen(true);
  };

  const openEditIngredient = (ing: CatalogIngredient) => {
    setEditingCatalogIngredient(ing);
    setFormSheetOpen(true);
  };

  const openQuickBuy = (ing: CatalogIngredient) => {
    const defaultAmt =
      ing.unit === 'piece'
        ? INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_PIECE
        : ing.unit === 'ml'
          ? INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_ML
          : INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_G;
    setQuickBuyAmount(String(defaultAmt));
    setQuickBuyIngredient(ing);
  };

  const handleConfirmQuickBuy = () => {
    if (!quickBuyIngredient) return;
    const amt = Number(quickBuyAmount.replace(',', '.'));
    if (!Number.isFinite(amt) || amt <= 0) return;
    addExtraGroceryItem(quickBuyIngredient.id, amt, batchFilter === '2' ? 2 : 1);
    setQuickBuyIngredient(null);
  };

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
          {viewMode === 'shopping' && (
            <m.button
              type="button"
              aria-label="Bỏ tích tất cả món"
              className="fm-icon-btn"
              whileTap={{ scale: 0.9, rotate: -25 }}
              onClick={resetGroceryChecked}
              title="Bỏ tích đã mua"
            >
              <RefreshIcon />
            </m.button>
          )}
          <m.button
            type="button"
            aria-label="Thêm nguyên liệu"
            className="fm-cta-pill"
            whileTap={{ scale: 0.94 }}
            onClick={openCreateIngredient}
          >
            <PlusTinyIcon size={14} />
            <span>Thêm nguyên liệu</span>
          </m.button>
        </div>
      </header>

      <div className="fm-seg-wrap">
        <SegmentedTabs
          options={TAB_VIEW_OPTIONS}
          value={viewMode}
          onChange={setViewMode}
          layoutGroupId="grocery-view-mode-tabs"
          ariaLabel="Chế độ Mua sắm"
        />
      </div>

      {viewMode === 'shopping' ? (
        <>
          <div className="fm-seg-wrap" style={{ paddingTop: 0 }}>
            <SegmentedTabs
              options={GROCERY_MODE_OPTIONS}
              value={groceryMode}
              onChange={setGroceryMode}
              layoutGroupId="grocery-mode-tabs"
              compact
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
            <div className="fm-day-chips-wrap fm-h-scroll no-swipeback">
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

          <m.div
            className="fm-page-end"
            variants={widgetContainerVariants}
            initial="hidden"
            animate="visible"
          >
            <m.div className="fm-bento-card" variants={widgetItemVariants}>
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
                <m.div
                  className="fm-macro-fill"
                  style={{ background: 'var(--f7-theme-color)', transform: `scaleX(${progressRatio})` }}
                  initial={false}
                  animate={{ scaleX: progressRatio }}
                  transition={PROGRESS_SPRING_TRANSITION}
                />
              </div>
              <div style={{ marginTop: '8px', fontSize: '11.5px', color: 'var(--fm-text-muted)' }}>
                Chạm tên nguyên liệu để tích đã mua, mở truy vết bữa dùng hoặc chạm ô giá để sửa đơn giá.
              </div>
            </m.div>

            {items.length === 0 && (
              <m.div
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
              </m.div>
            )}

            {groupedCategories.map(({ category: cat, items: catItems }, renderedCategoryIdx) => {
              const isDeferredSection =
                renderedCategoryIdx >= LAYOUT_PERF_CONSTANTS.GROCERY_DEFERRED_CATEGORY_START_INDEX;

              return (
                <m.div
                  key={cat}
                  variants={widgetItemVariants}
                  className={isDeferredSection ? 'fm-deferred-section' : undefined}
                >
                  <BlockTitle style={{ marginTop: '14px', marginBottom: '6px' }}>
                    {CATEGORY_LABELS[cat]}
                  </BlockTitle>

                  <div className="fm-grocery-card">
                    {catItems.map((item) => {
                      const partialPct = Math.round(item.completionRatio * 100);
                      const isPartial = item.purchaseStatus === 'partial';
                      const isExpanded = Boolean(expandedScopeKeys[item.scopeKey]);
                      const hasExtra = Boolean(item.extraAmount && item.extraAmount > 0);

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
                              <IngredientThumbnail name={item.name} imageUrl={item.imageUrl} size={42} />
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
                                  {hasExtra && (
                                    <span className="fm-ing-extra-badge">
                                      {item.sources.length === 0
                                        ? 'Mua thêm ngoài thực đơn'
                                        : `Gồm mua thêm ${formatAmountShort(item.extraAmount!, item.unit)}`}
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
                                <span>{formatMarketRateLabel(item.unit, item.unitPriceVnd)}</span>
                                <EditPenIcon size={11} />
                              </span>
                            </button>
                          </div>

                          {(item.sources.length > 0 || hasExtra) && (
                            <div className="fm-grocery-trace-section">
                              <div className="fm-grocery-trace-actions">
                                {item.sources.length > 0 && (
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
                                )}
                                {hasExtra && (
                                  <button
                                    type="button"
                                    className="fm-ing-remove-extra-btn"
                                    onClick={() =>
                                      removeExtraGroceryByIngredient(
                                        item.ingredientId,
                                        groceryMode === 'split_2' ? item.batch : undefined,
                                      )
                                    }
                                  >
                                    Gỡ mua thêm
                                  </button>
                                )}
                              </div>

                              {isExpanded && item.sources.length > 0 && (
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
                                      onClick={() =>
                                        onJumpToMeal?.(source.dayIndex, source.slot, source.mealIndex, source.foodId)
                                      }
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
                </m.div>
              );
            })}
          </m.div>
        </>
      ) : (
        <Suspense fallback={null}>
          <LazyIngredientCatalogPanel
            catalogSection={catalogSection}
            onCatalogSectionChange={setCatalogSection}
            catalogQuery={catalogQuery}
            onCatalogQueryChange={setCatalogQuery}
            communityQuery={communityQuery}
            onCommunityQueryChange={setCommunityQuery}
            catalogCategoryFilter={catalogCategoryFilter}
            onCatalogCategoryFilterChange={setCatalogCategoryFilter}
            filteredCatalogIngredients={filteredCatalogIngredients}
            quickBuyIngredient={quickBuyIngredient}
            quickBuyAmount={quickBuyAmount}
            onQuickBuyAmountChange={setQuickBuyAmount}
            onConfirmQuickBuy={handleConfirmQuickBuy}
            onCancelQuickBuy={() => setQuickBuyIngredient(null)}
            onOpenQuickBuy={openQuickBuy}
            onOpenEditIngredient={openEditIngredient}
            isGuestMode={isGuestMode}
            authUser={authUser}
            filteredCommunityIngredients={filteredCommunityIngredients}
            communityIngredientsLoading={communityIngredientsLoading}
            communityIngredientsStatus={communityIngredientsStatus}
            addedCommunityIngredientIdSet={addedCommunityIngredientIdSet}
            reportedCommunityIngredientIdSet={reportedCommunityIngredientIdSet}
            communityIngredientRefById={communityIngredientRefById}
            hasCheckableCommunityIngredientRefs={hasCheckableCommunityIngredientRefs}
            getCommunityIngredientLifecycleStatus={getCommunityIngredientLifecycleStatus}
            getCommunityIngredientLatestVersion={getCommunityIngredientLatestVersion}
            onRefreshCommunityIngredients={refreshCommunityIngredients}
            onCheckCommunityIngredientUpdates={checkCommunityIngredientUpdates}
            onFetchCommunityIngredientVersion={fetchCommunityIngredientVersion}
            onApplyCommunityIngredientUpdate={applyCommunityIngredientUpdate}
            onAddCommunityIngredient={addCommunityIngredientToCatalog}
            onReportCommunityIngredient={(params) =>
              reportCommunityItem({
                targetType: 'ingredient',
                ...params,
              })
            }
            onRequestAuthPrompt={requestAuthPrompt}
            onShowToast={showToast}
            externalUpdateTarget={externalUpdateTarget}
            onClearExternalUpdateTarget={() => setExternalUpdateTarget(null)}
          />
        </Suspense>
      )}

      {priceSheetMounted && (
        <Suspense fallback={null}>
          <LazyPriceSheetModal
            item={editingItem}
            onClose={() => setEditingItem(null)}
            onSavePrice={setCustomIngredientPrice}
          />
        </Suspense>
      )}

      {formSheetMounted && (
        <Suspense fallback={null}>
          <LazyIngredientFormSheetModal
            opened={formSheetOpen}
            editingIngredient={editingCatalogIngredient}
            defaultBuyThisWeek={viewMode === 'shopping'}
            splitMode={groceryMode === 'split_2'}
            isGuestMode={isGuestMode}
            authUser={authUser}
            publicProfile={publicProfile}
            publishedCommunityIngredients={publishedCommunityIngredients}
            editingCommunityRef={editingCommunityRef}
            editingCommunityLifecycle={editingCommunityLifecycle}
            onSavePublicProfile={savePublicProfile}
            onRequestAuthPrompt={requestAuthPrompt}
            onForkCommunityIngredient={forkCommunityIngredient}
            onRemoveCommunityIngredient={removeCommunityIngredientFromCatalog}
            onOpenCommunityUpdate={(ingredient, ref) =>
              setExternalUpdateTarget({ ingredient, ref })
            }
            onClose={() => {
              setFormSheetOpen(false);
              setEditingCatalogIngredient(null);
            }}
            onCreate={addCatalogIngredient}
            onUpdate={updateCatalogIngredient}
            onSetImage={setIngredientImage}
            onResetImage={resetIngredientImage}
            onDelete={deleteCatalogIngredient}
            onRestoreDefault={restoreDefaultIngredient}
            processImageOverride={processImageOverride}
          />
        </Suspense>
      )}
    </>
  );
}
