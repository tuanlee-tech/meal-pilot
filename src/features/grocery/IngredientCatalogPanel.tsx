import React, { useEffect, useState } from 'react';
import { Block, BlockTitle, f7, PageContent, Sheet } from 'framework7-react';
import {
  ArrowRightIcon,
  CheckPopIcon,
  CloseXIcon,
  EditPenIcon,
  FlagReportIcon,
  PlusTinyIcon,
  RefreshIcon,
  SearchGlassIcon,
} from '../../components/ui/ModernIcons';
import { SegmentedTabs } from '../../components/ui/SegmentedTabs';
import { SheetPortal } from '../../components/ui/SheetPortal';
import { COMMUNITY_CATALOG_CONSTANTS } from '../../config/constants';
import type { AuthUser } from '../../core/auth-scope';
import {
  computeCommunityIngredientNutritionDiff,
  type CommunityFoodLifecycleStatus,
  type CommunityIngredientItem,
  type CommunityIngredientPayload,
} from '../../core/community-catalog';
import { formatIngredientRefLabel } from '../../core/ingredient-catalog';
import type { CommunityBrowseStatus } from '../../store/community-sync-runtime';
import type {
  CatalogIngredient,
  CommunityIngredientReference,
  GroceryCategory,
  GroceryItem,
} from '../../types/domain';
import { ContributorByline } from '../custom-foods/ContributorByline';
import {
  CommunityReportSheet,
  type CommunityReportTarget,
} from '../custom-foods/CommunityReportSheet';
import { IngredientThumbnail } from './IngredientThumbnail';

const CATALOG_SECTION_OPTIONS: ReadonlyArray<{ id: 'personal' | 'community'; label: string }> = [
  { id: 'personal', label: 'Kho cá nhân' },
  { id: 'community', label: 'Cộng đồng' },
];

const CATALOG_CATEGORY_CHIPS: ReadonlyArray<{ id: GroceryCategory | 'all'; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'meat_seafood', label: 'Thịt & Hải sản' },
  { id: 'eggs_dairy_tofu', label: 'Trứng, Đậu & Sữa' },
  { id: 'veggies_mushrooms', label: 'Rau củ & Nấm' },
  { id: 'carbs_snacks', label: 'Tinh bột & Bữa xế' },
  { id: 'sauces_spices', label: 'Dầu & Gia vị' },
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

interface IngredientCatalogPanelProps {
  catalogSection: 'personal' | 'community';
  onCatalogSectionChange: (section: 'personal' | 'community') => void;
  catalogQuery: string;
  onCatalogQueryChange: (q: string) => void;
  communityQuery: string;
  onCommunityQueryChange: (q: string) => void;
  catalogCategoryFilter: GroceryCategory | 'all';
  onCatalogCategoryFilterChange: (cat: GroceryCategory | 'all') => void;
  filteredCatalogIngredients: CatalogIngredient[];
  quickBuyIngredient: CatalogIngredient | null;
  quickBuyAmount: string;
  onQuickBuyAmountChange: (val: string) => void;
  onConfirmQuickBuy: () => void;
  onCancelQuickBuy: () => void;
  onOpenQuickBuy: (ing: CatalogIngredient) => void;
  onOpenEditIngredient: (ing: CatalogIngredient) => void;
  isGuestMode: boolean;
  authUser: AuthUser | null;
  filteredCommunityIngredients: CommunityIngredientItem[];
  communityIngredientsLoading: boolean;
  communityIngredientsStatus: CommunityBrowseStatus;
  addedCommunityIngredientIdSet: ReadonlySet<string>;
  reportedCommunityIngredientIdSet: ReadonlySet<string>;
  communityIngredientRefById: ReadonlyMap<string, CommunityIngredientReference>;
  hasCheckableCommunityIngredientRefs: boolean;
  getCommunityIngredientLifecycleStatus: (
    ref: CommunityIngredientReference,
  ) => CommunityFoodLifecycleStatus;
  getCommunityIngredientLatestVersion: (communityId: string) => number | null;
  onRefreshCommunityIngredients: () => Promise<void>;
  onCheckCommunityIngredientUpdates: () => Promise<void>;
  onFetchCommunityIngredientVersion: (
    communityId: string,
    version: number,
  ) => Promise<
    | { ok: true; payload: CommunityIngredientPayload; version: number }
    | { ok: false; error: string }
  >;
  onApplyCommunityIngredientUpdate: (
    communityId: string,
    nextVersion: number,
    nextPayload: CommunityIngredientPayload,
  ) => void;
  onAddCommunityIngredient: (
    item: CommunityIngredientItem,
  ) => { ok: true } | { ok: false; error: string };
  onReportCommunityIngredient: (params: {
    targetId: string;
    ownerId: string;
    reason?: string;
  }) => Promise<{ ok: true; alreadyReported?: boolean } | { ok: false; error: string }>;
  onRequestAuthPrompt: () => void;
  onShowToast: (text: string, tone?: 'success' | 'info' | 'error') => void;
  externalUpdateTarget?: {
    ingredient: CatalogIngredient;
    ref: CommunityIngredientReference;
  } | null;
  onClearExternalUpdateTarget?: () => void;
}

export function IngredientCatalogPanel({
  catalogSection,
  onCatalogSectionChange,
  catalogQuery,
  onCatalogQueryChange,
  communityQuery,
  onCommunityQueryChange,
  catalogCategoryFilter,
  onCatalogCategoryFilterChange,
  filteredCatalogIngredients,
  quickBuyIngredient,
  quickBuyAmount,
  onQuickBuyAmountChange,
  onConfirmQuickBuy,
  onCancelQuickBuy,
  onOpenQuickBuy,
  onOpenEditIngredient,
  isGuestMode,
  authUser,
  filteredCommunityIngredients,
  communityIngredientsLoading,
  communityIngredientsStatus,
  addedCommunityIngredientIdSet,
  reportedCommunityIngredientIdSet,
  communityIngredientRefById,
  hasCheckableCommunityIngredientRefs,
  getCommunityIngredientLifecycleStatus,
  getCommunityIngredientLatestVersion,
  onRefreshCommunityIngredients,
  onCheckCommunityIngredientUpdates,
  onFetchCommunityIngredientVersion,
  onApplyCommunityIngredientUpdate,
  onAddCommunityIngredient,
  onReportCommunityIngredient,
  onRequestAuthPrompt,
  onShowToast,
  externalUpdateTarget,
  onClearExternalUpdateTarget,
}: IngredientCatalogPanelProps) {
  const [updateCompare, setUpdateCompare] = useState<{
    ingredient: CatalogIngredient;
    ref: CommunityIngredientReference;
    targetVersion: number;
    status: 'loading' | 'ready' | 'error';
    nextPayload?: CommunityIngredientPayload;
    error?: string;
  } | null>(null);
  const [reportTarget, setReportTarget] = useState<CommunityReportTarget | null>(null);
  const [reportSubmitting, setReportSubmitting] = useState(false);

  useEffect(() => {
    if (catalogSection === 'community' && !isGuestMode) {
      void onRefreshCommunityIngredients();
    }
  }, [catalogSection, isGuestMode, authUser?.id, onRefreshCommunityIngredients]);

  useEffect(() => {
    if (!isGuestMode && hasCheckableCommunityIngredientRefs) {
      void onCheckCommunityIngredientUpdates();
    }
  }, [isGuestMode, hasCheckableCommunityIngredientRefs, authUser?.id, onCheckCommunityIngredientUpdates]);

  const handleOpenUpdateComparison = async (
    ingredient: CatalogIngredient,
    ref: CommunityIngredientReference,
  ) => {
    const targetVersion =
      getCommunityIngredientLatestVersion(ref.communityId) ?? ref.pinnedVersion + 1;
    setUpdateCompare({ ingredient, ref, targetVersion, status: 'loading' });
    const res = await onFetchCommunityIngredientVersion(ref.communityId, targetVersion);
    setUpdateCompare((prev) => {
      if (!prev || prev.ref.communityId !== ref.communityId) {
        return prev;
      }
      if (!res.ok) {
        return { ...prev, status: 'error', error: res.error };
      }
      return {
        ...prev,
        status: 'ready',
        targetVersion: res.version,
        nextPayload: res.payload,
      };
    });
  };

  useEffect(() => {
    if (externalUpdateTarget) {
      void handleOpenUpdateComparison(externalUpdateTarget.ingredient, externalUpdateTarget.ref);
      onClearExternalUpdateTarget?.();
    }
  }, [externalUpdateTarget]);

  const handleCloseUpdateSheet = () => {
    try {
      f7?.sheet?.close('.fm-community-ing-update-sheet');
    } catch {
      // Ignore in test environment
    }
    setUpdateCompare(null);
  };

  return (
    <div className="fm-page-end">
      <div className="fm-seg-wrap" style={{ paddingTop: 0 }}>
        <SegmentedTabs
          options={CATALOG_SECTION_OPTIONS}
          value={catalogSection}
          onChange={onCatalogSectionChange}
          layoutGroupId="ingredient-catalog-section-tabs"
          compact
          ariaLabel="Chuyển mục Kho cá nhân hoặc Cộng đồng"
        />
      </div>

      {catalogSection === 'community' ? (
        <div>
          {isGuestMode ? (
            <div className="fm-bento-card fm-community-empty-card">
              <div className="fm-community-empty-title">Đăng nhập để duyệt Cộng đồng</div>
              <p className="fm-community-empty-sub">
                Đăng nhập tài khoản để duyệt, tìm kiếm và thêm nguyên liệu từ cộng đồng về Kho nguyên liệu của bạn.
              </p>
              <button
                type="button"
                className="fm-cta-pill"
                onClick={onRequestAuthPrompt}
              >
                Đăng nhập
              </button>
            </div>
          ) : communityIngredientsStatus === 'offline' ? (
            <div className="fm-bento-card fm-community-empty-card">
              <div className="fm-community-empty-title">
                {COMMUNITY_CATALOG_CONSTANTS.OFFLINE_BROWSE_TITLE}
              </div>
              <p className="fm-community-empty-sub">
                {COMMUNITY_CATALOG_CONSTANTS.OFFLINE_INGREDIENT_BROWSE_MESSAGE}
              </p>
              <button
                type="button"
                className="fm-btn-soft"
                onClick={() => void onRefreshCommunityIngredients()}
              >
                <RefreshIcon size={14} />
                <span>Thử tải lại</span>
              </button>
            </div>
          ) : communityIngredientsStatus === 'error' &&
            filteredCommunityIngredients.length === 0 ? (
            <div className="fm-bento-card fm-community-empty-card">
              <div className="fm-community-empty-title">Không thể tải danh sách Cộng đồng</div>
              <p className="fm-community-empty-sub">
                Đã có sự cố khi kết nối. Vui lòng thử lại sau ít phút.
              </p>
              <button
                type="button"
                className="fm-btn-soft"
                onClick={() => void onRefreshCommunityIngredients()}
              >
                <RefreshIcon size={14} />
                <span>Thử tải lại</span>
              </button>
            </div>
          ) : (
            <>
              <div className="fm-catalog-search-wrap">
                <SearchGlassIcon size={16} />
                <input
                  type="search"
                  className="fm-catalog-search-input"
                  placeholder="Tìm tên nguyên liệu cộng đồng..."
                  aria-label="Tìm nguyên liệu trong Cộng đồng"
                  value={communityQuery}
                  onChange={(e) => onCommunityQueryChange(e.target.value)}
                />
                {communityQuery.length > 0 && (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa tìm nguyên liệu cộng đồng"
                    className="fm-search-clear"
                    onClick={() => onCommunityQueryChange('')}
                  >
                    <CloseXIcon size={12} />
                  </button>
                )}
              </div>

              {communityIngredientsLoading && filteredCommunityIngredients.length === 0 ? (
                <div
                  className="fm-bento-card"
                  style={{ textAlign: 'center', padding: '24px 18px', color: 'var(--fm-text-muted)' }}
                >
                  Đang tải nguyên liệu cộng đồng...
                </div>
              ) : filteredCommunityIngredients.length === 0 ? (
                <div
                  className="fm-bento-card"
                  style={{ textAlign: 'center', padding: '24px 18px', color: 'var(--fm-text-muted)' }}
                >
                  {communityQuery.trim().length > 0
                    ? 'Không tìm thấy nguyên liệu cộng đồng phù hợp.'
                    : 'Chưa có nguyên liệu nào được chia sẻ trong Cộng đồng.'}
                </div>
              ) : (
                <>
                  <BlockTitle style={{ marginTop: '6px', marginBottom: '6px' }}>
                    Mới nhất ({filteredCommunityIngredients.length})
                  </BlockTitle>
                  <div className="fm-grocery-card">
                    {filteredCommunityIngredients.map((item) => {
                      const isMine = Boolean(authUser && item.ownerId === authUser.id);
                      const isAdded = addedCommunityIngredientIdSet.has(item.communityId);
                      const isReported = reportedCommunityIngredientIdSet.has(item.communityId);
                      const p = item.payload;
                      return (
                        <div key={item.communityId} className="fm-grocery-item-block">
                          <div className="fm-catalog-row fm-community-ing-row">
                            <IngredientThumbnail name={p.name} imageUrl={p.imageUrl} size={46} />
                            <div className="fm-catalog-info">
                              <div className="fm-grocery-title-line">
                                <span className="fm-grocery-name">{p.name}</span>
                              </div>
                              <div className="fm-catalog-meta tabular-nums">
                                {p.caloriesPerRef} kcal / {formatIngredientRefLabel(p.unit)} |{' '}
                                {formatMarketRateLabel(p.unit, p.pricePerUnitVnd)}
                              </div>
                              <div className="fm-catalog-macros tabular-nums">
                                <span>Đ {p.proteinPerRef}g</span>
                                <span>TB {p.carbsPerRef}g</span>
                                <span>B {p.fatPerRef}g</span>
                              </div>
                              <div className="fm-community-card-footer">
                                <ContributorByline
                                  displayName={item.contributorName}
                                  avatarUrl={item.contributorAvatarUrl}
                                />
                                <div className="fm-community-card-actions">
                                  {isMine ? (
                                    <span className="fm-catalog-tag is-yours">Của bạn</span>
                                  ) : (
                                    <>
                                      {isAdded ? (
                                        <button
                                          type="button"
                                          disabled
                                          className="fm-community-add-btn is-added"
                                          aria-label={`Đã có trong kho: ${p.name}`}
                                        >
                                          <CheckPopIcon size={12} />
                                          <span>Đã có trong kho</span>
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          className="fm-community-add-btn is-primary"
                                          aria-label={`Thêm vào Kho nguyên liệu: ${p.name}`}
                                          onClick={() => onAddCommunityIngredient(item)}
                                        >
                                          <PlusTinyIcon size={12} />
                                          <span>Thêm vào Kho nguyên liệu</span>
                                        </button>
                                      )}
                                      {isReported ? (
                                        <button
                                          type="button"
                                          disabled
                                          className="fm-community-report-btn is-reported"
                                          aria-label={`Đã báo cáo: ${p.name}`}
                                        >
                                          <FlagReportIcon size={12} />
                                          <span>Đã báo cáo</span>
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          className="fm-community-report-btn"
                                          aria-label={`Báo cáo: ${p.name}`}
                                          onClick={() =>
                                            setReportTarget({
                                              targetType: 'ingredient',
                                              targetId: item.communityId,
                                              ownerId: item.ownerId,
                                              name: p.name,
                                              contributorName: item.contributorName,
                                              contributorAvatarUrl: item.contributorAvatarUrl,
                                            })
                                          }
                                        >
                                          <FlagReportIcon size={12} />
                                          <span>Báo cáo</span>
                                        </button>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      ) : (
        <>
      <div className="fm-catalog-search-wrap">
        <SearchGlassIcon size={16} />
        <input
          type="search"
          className="fm-catalog-search-input"
          placeholder="Tìm nguyên liệu theo tên..."
          aria-label="Tìm nguyên liệu"
          value={catalogQuery}
          onChange={(e) => onCatalogQueryChange(e.target.value)}
        />
      </div>

      <div className="fm-day-chips-wrap fm-h-scroll">
        {CATALOG_CATEGORY_CHIPS.map((chip) => {
          const active = catalogCategoryFilter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              className={`fm-day-toggle-pill ${active ? 'is-active' : ''}`}
              onClick={() => onCatalogCategoryFilterChange(chip.id)}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {quickBuyIngredient && (
        <div className="fm-bento-card fm-quick-buy-card">
          <div className="fm-quick-buy-title">
            Thêm "{quickBuyIngredient.name}" vào Cần mua
          </div>
          <div className="fm-quick-buy-row">
            <input
              type="text"
              inputMode="decimal"
              aria-label="Khối lượng cần mua"
              className="fm-quick-buy-input"
              value={quickBuyAmount}
              onChange={(e) => onQuickBuyAmountChange(e.target.value)}
            />
            <span className="fm-quick-buy-unit">
              {quickBuyIngredient.unit === 'piece' ? 'đơn vị' : quickBuyIngredient.unit}
            </span>
            <button
              type="button"
              className="fm-btn-primary"
              style={{ width: 'auto', padding: '0 14px', height: '38px' }}
              onClick={onConfirmQuickBuy}
            >
              Thêm
            </button>
            <button
              type="button"
              className="fm-btn-soft"
              style={{ width: 'auto', padding: '0 12px', height: '38px' }}
              onClick={onCancelQuickBuy}
            >
              Hủy
            </button>
          </div>
        </div>
      )}

      <div className="fm-catalog-count tabular-nums">
        {filteredCatalogIngredients.length} nguyên liệu trong kho
      </div>

      {filteredCatalogIngredients.length === 0 ? (
        <div className="fm-bento-card" style={{ textAlign: 'center', padding: '22px 18px' }}>
          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--fm-text-primary)' }}>
            Không tìm thấy nguyên liệu phù hợp
          </div>
          <div style={{ marginTop: '6px', fontSize: '13px', color: 'var(--fm-text-muted)' }}>
            Thử từ khóa khác hoặc bấm + Thêm nguyên liệu ở góc trên.
          </div>
        </div>
      ) : (
        <div className="fm-grocery-card">
          {filteredCatalogIngredients.map((ing) => {
            const commRef =
              ing.origin === 'community' ? communityIngredientRefById.get(ing.id) : undefined;
            const lifecycle = commRef ? getCommunityIngredientLifecycleStatus(commRef) : null;
            return (
              <div key={ing.id} className="fm-grocery-item-block">
                <div className="fm-catalog-row">
                  <IngredientThumbnail name={ing.name} imageUrl={ing.imageUrl} size={46} />
                  <div className="fm-catalog-info">
                    <div className="fm-grocery-title-line">
                      <span className="fm-grocery-name">{ing.name}</span>
                      {ing.origin === 'custom' && (
                        <span className="fm-catalog-origin-badge">Tự tạo</span>
                      )}
                      {ing.origin === 'community' && (
                        <span className="fm-catalog-tag is-yours">Cộng đồng</span>
                      )}
                      {lifecycle === 'update-available' && commRef && (
                        <button
                          type="button"
                          className="fm-community-update-pill"
                          aria-label={`Có bản cập nhật: ${ing.name}`}
                          onClick={() => void handleOpenUpdateComparison(ing, commRef)}
                        >
                          <span className="fm-community-update-dot" aria-hidden="true" />
                          <span>Có bản cập nhật</span>
                        </button>
                      )}
                      {lifecycle === 'removed' && (
                        <span className="fm-catalog-tag is-removed">Tác giả đã gỡ</span>
                      )}
                    </div>
                    <div className="fm-catalog-meta tabular-nums">
                      {ing.caloriesPerRef} kcal / {formatIngredientRefLabel(ing.unit)} |{' '}
                      {formatMarketRateLabel(ing.unit, ing.pricePerUnitVnd)}
                    </div>
                    <div className="fm-catalog-macros tabular-nums">
                      <span>Đ {ing.proteinPerRef}g</span>
                      <span>TB {ing.carbsPerRef}g</span>
                      <span>B {ing.fatPerRef}g</span>
                    </div>
                    {commRef && (
                      <div className="fm-catalog-byline-row">
                        <ContributorByline
                          displayName={commRef.contributorName}
                          avatarUrl={commRef.contributorAvatarUrl}
                        />
                      </div>
                    )}
                    {ing.origin === 'custom' && ing.forkedFrom && (
                      <div className="fm-catalog-byline-row">
                        <ContributorByline
                          prefix="dựa trên nguyên liệu của"
                          displayName={ing.forkedFrom.contributorName}
                          avatarUrl={ing.forkedFrom.contributorAvatarUrl}
                        />
                      </div>
                    )}
                  </div>
                  <div className="fm-catalog-actions">
                    <button
                      type="button"
                      aria-label={`Mua thêm ${ing.name}`}
                      className="fm-catalog-buy-btn"
                      onClick={() => onOpenQuickBuy(ing)}
                    >
                      <PlusTinyIcon size={13} />
                      <span>Cần mua</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Sửa nguyên liệu ${ing.name}`}
                      className="fm-catalog-edit-btn"
                      onClick={() => onOpenEditIngredient(ing)}
                    >
                      <EditPenIcon size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}

      <SheetPortal>
        <Sheet
          className="fm-community-ing-update-sheet"
          containerEl=".framework7-root"
          opened={updateCompare !== null}
          onSheetClosed={() => setUpdateCompare(null)}
          backdrop
          closeByBackdropClick
          style={{
            height: 'auto',
            maxHeight: '84vh',
            borderTopLeftRadius: '28px',
            borderTopRightRadius: '28px',
          }}
        >
          <div className="fm-sheet-handle" />
          <div className="fm-sheet-head">
            <h2 className="fm-sheet-title">Cập nhật nguyên liệu</h2>
            <button
              type="button"
              aria-label="Đóng đối chiếu cập nhật nguyên liệu"
              className="fm-sheet-close"
              onClick={handleCloseUpdateSheet}
            >
              <CloseXIcon />
            </button>
          </div>
          {updateCompare && (
            <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
              {updateCompare.status === 'loading' ? (
                <div
                  className="fm-bento-card"
                  style={{ margin: '0 16px', textAlign: 'center', color: 'var(--fm-text-muted)' }}
                >
                  Đang tải thông tin bản cập nhật...
                </div>
              ) : updateCompare.status === 'error' || !updateCompare.nextPayload ? (
                <div className="fm-bento-card" style={{ margin: '0 16px', textAlign: 'center' }}>
                  <p style={{ margin: '0 0 12px', color: 'var(--fm-text-muted)' }}>
                    {updateCompare.error ?? 'Không thể tải thông tin bản cập nhật lúc này.'}
                  </p>
                  <button
                    type="button"
                    className="fm-btn-soft"
                    onClick={() =>
                      void handleOpenUpdateComparison(updateCompare.ingredient, updateCompare.ref)
                    }
                  >
                    <RefreshIcon size={14} />
                    <span>Thử lại</span>
                  </button>
                </div>
              ) : (
                (() => {
                  const diff = computeCommunityIngredientNutritionDiff(
                    updateCompare.ingredient,
                    updateCompare.nextPayload,
                  );
                  const formatDelta = (delta: number, unit: string) => {
                    if (delta === 0) return 'Giữ nguyên';
                    return `${delta > 0 ? '+' : ''}${delta}${unit}`;
                  };
                  const deltaClass = (delta: number) =>
                    delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : 'is-same';
                  const rows = [
                    { label: 'Calo', metric: diff.calories, unit: ' kcal' },
                    { label: 'Đạm', metric: diff.protein, unit: 'g' },
                    { label: 'Tinh bột', metric: diff.carbs, unit: 'g' },
                    { label: 'Chất béo', metric: diff.fat, unit: 'g' },
                  ];

                  return (
                    <>
                      <div style={{ padding: '0 16px 12px' }}>
                        <div className="fm-community-diff-title">
                          {diff.nameChanged ? (
                            <>
                              <span>{diff.beforeName}</span>
                              <ArrowRightIcon size={14} />
                              <span>{diff.afterName}</span>
                            </>
                          ) : (
                            <span>{diff.afterName}</span>
                          )}
                        </div>
                        <div style={{ marginTop: '6px' }}>
                          <ContributorByline
                            displayName={updateCompare.ref.contributorName}
                            avatarUrl={updateCompare.ref.contributorAvatarUrl}
                          />
                        </div>
                      </div>

                      <div className="fm-community-diff-card" aria-label="Đối chiếu dinh dưỡng">
                        {rows.map((row) => (
                          <div key={row.label} className="fm-community-diff-row">
                            <span className="fm-community-diff-label">{row.label}</span>
                            <div className="fm-community-diff-values tabular-nums">
                              <span className="fm-community-diff-old">
                                {row.metric.before}
                                {row.unit}
                              </span>
                              <ArrowRightIcon size={13} />
                              <span className="fm-community-diff-new">
                                {row.metric.after}
                                {row.unit}
                              </span>
                              <span className={`fm-community-diff-delta ${deltaClass(row.metric.delta)}`}>
                                {formatDelta(row.metric.delta, row.unit)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <p className="fm-community-diff-note">
                        Chọn Cập nhật sẽ tự động tính lại các bữa chưa ăn trong tuần. Các bữa đã ăn được giữ nguyên.
                      </p>

                      <Block style={{ marginTop: '14px' }}>
                        <button
                          type="button"
                          className="fm-btn-primary"
                          onClick={() => {
                            if (updateCompare.nextPayload) {
                              onApplyCommunityIngredientUpdate(
                                updateCompare.ref.communityId,
                                updateCompare.targetVersion,
                                updateCompare.nextPayload,
                              );
                            }
                            handleCloseUpdateSheet();
                          }}
                        >
                          Cập nhật
                        </button>
                        <button
                          type="button"
                          className="fm-btn-soft"
                          style={{ width: '100%', marginTop: '10px', justifyContent: 'center' }}
                          onClick={() => {
                            handleCloseUpdateSheet();
                            onShowToast('Đã giữ bản hiện tại', 'info');
                          }}
                        >
                          Giữ bản hiện tại
                        </button>
                      </Block>
                    </>
                  );
                })()
              )}
            </PageContent>
          )}
        </Sheet>
      </SheetPortal>

      <CommunityReportSheet
        target={reportTarget}
        submitting={reportSubmitting}
        onClose={() => setReportTarget(null)}
        onSubmit={async (reason) => {
          if (!reportTarget || reportSubmitting) return;
          setReportSubmitting(true);
          try {
            const res = await onReportCommunityIngredient({
              targetId: reportTarget.targetId,
              ownerId: reportTarget.ownerId,
              reason,
            });
            if (res.ok) {
              try {
                f7?.sheet?.close('.fm-community-report-sheet');
              } catch {
                // Ignore in test environment
              }
              setReportTarget(null);
            }
          } finally {
            setReportSubmitting(false);
          }
        }}
      />
    </div>
  );
}

export default IngredientCatalogPanel;
