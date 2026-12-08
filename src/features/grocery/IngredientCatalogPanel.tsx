import React from 'react';
import { EditPenIcon, PlusTinyIcon, SearchGlassIcon } from '../../components/ui/ModernIcons';
import { formatIngredientRefLabel } from '../../core/ingredient-catalog';
import type { CatalogIngredient, GroceryCategory, GroceryItem } from '../../types/domain';
import { IngredientThumbnail } from './IngredientThumbnail';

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
  catalogQuery: string;
  onCatalogQueryChange: (q: string) => void;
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
}

export function IngredientCatalogPanel({
  catalogQuery,
  onCatalogQueryChange,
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
}: IngredientCatalogPanelProps) {
  return (
    <div className="fm-page-end">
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
          {filteredCatalogIngredients.map((ing) => (
            <div key={ing.id} className="fm-grocery-item-block">
              <div className="fm-catalog-row">
                <IngredientThumbnail name={ing.name} imageUrl={ing.imageUrl} size={46} />
                <div className="fm-catalog-info">
                  <div className="fm-grocery-title-line">
                    <span className="fm-grocery-name">{ing.name}</span>
                    {ing.origin === 'custom' && (
                      <span className="fm-catalog-origin-badge">Tự tạo</span>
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
          ))}
        </div>
      )}
    </div>
  );
}

export default IngredientCatalogPanel;
