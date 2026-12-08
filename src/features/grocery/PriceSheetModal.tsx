import React, { useEffect, useState } from 'react';
import { Block, f7, List, ListInput, PageContent, Sheet } from 'framework7-react';
import { CloseXIcon } from '../../components/ui/ModernIcons';
import { SheetPortal } from '../../components/ui/SheetPortal';
import type { GroceryItem } from '../../types/domain';

interface PriceSheetModalProps {
  item: GroceryItem | null;
  onClose: () => void;
  onSavePrice: (ingredientId: string, priceVnd: number) => void;
}

function getMarketUnitMeta(unit: GroceryItem['unit']) {
  if (unit === 'g') {
    return {
      multiplier: 1000,
      inputLabel: 'Đơn giá mỗi 1 kg (VNĐ)',
      unitSuffix: 'kg',
      step: 5000,
      deltas: [-10000, 10000, 50000] as const,
    };
  }
  if (unit === 'ml') {
    return {
      multiplier: 1000,
      inputLabel: 'Đơn giá mỗi 1 lít (VNĐ)',
      unitSuffix: 'lít',
      step: 5000,
      deltas: [-10000, 10000, 50000] as const,
    };
  }
  return {
    multiplier: 1,
    inputLabel: 'Đơn giá mỗi 1 quả (VNĐ)',
    unitSuffix: 'quả',
    step: 500,
    deltas: [-500, 500, 1000] as const,
  };
}

function formatTotalNeed(item: GroceryItem): string {
  if (item.unit === 'g' && item.totalAmount >= 1000) {
    return `${(item.totalAmount / 1000).toFixed(2).replace(/\.?0+$/, '')} kg (${item.totalAmount}g)`;
  }
  if (item.unit === 'ml' && item.totalAmount >= 1000) {
    return `${(item.totalAmount / 1000).toFixed(2).replace(/\.?0+$/, '')} lít (${item.totalAmount}ml)`;
  }
  if (item.unit === 'piece') {
    return `${Math.round(item.totalAmount)} quả`;
  }
  return `${item.totalAmount} ${item.unit}`;
}

function formatVndDigits(digits: string): string {
  if (!digits) return '';
  return Number(digits).toLocaleString('vi-VN');
}

export function PriceSheetModal({ item, onClose, onSavePrice }: PriceSheetModalProps) {
  const [marketPriceDigits, setMarketPriceDigits] = useState('');

  const meta = item ? getMarketUnitMeta(item.unit) : getMarketUnitMeta('g');

  useEffect(() => {
    if (item) {
      const m = getMarketUnitMeta(item.unit);
      const initial = Math.round(item.unitPriceVnd * m.multiplier);
      setMarketPriceDigits(initial > 0 ? String(initial) : '');
    }
  }, [item]);

  const handleClose = () => {
    try {
      f7?.sheet?.close('.fm-price-sheet');
    } catch {
      // Ignore in test environment
    }
    onClose();
  };

  const adjustPrice = (delta: number) => {
    const current = Math.max(0, Number(marketPriceDigits) || 0);
    const next = Math.max(0, current + delta);
    setMarketPriceDigits(next > 0 ? String(next) : '');
  };

  const handleSave = () => {
    if (!item) return;
    const marketPrice = Math.max(0, Number(marketPriceDigits) || 0);
    onSavePrice(item.ingredientId, marketPrice / meta.multiplier);
    handleClose();
  };

  const marketNumeric = Math.max(0, Number(marketPriceDigits) || 0);
  const newEstimatedTotal = item
    ? Math.round(item.totalAmount * (marketNumeric / meta.multiplier))
    : 0;

  return (
    <SheetPortal>
      <Sheet
        className="fm-price-sheet"
      opened={item !== null}
      onSheetClosed={onClose}
      backdrop
      closeByBackdropClick
      swipeToClose
      style={{ height: 'auto', maxHeight: '85vh', borderTopLeftRadius: '28px', borderTopRightRadius: '28px' }}
    >
      <div className="fm-sheet-handle" />
      <div className="fm-sheet-head">
        <h2 className="fm-sheet-title">Sửa đơn giá</h2>
        <button type="button" aria-label="Đóng sửa giá" className="fm-sheet-close" onClick={handleClose}>
          <CloseXIcon />
        </button>
      </div>

      <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
        {item && (
          <>
            <div className="fm-bento-card" style={{ marginTop: '4px' }}>
              <div style={{ fontWeight: 700, fontSize: '16px', color: 'var(--fm-text-primary)' }}>
                {item.name}
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--fm-text-muted)', marginTop: '4px' }}>
                Cần mua: <strong style={{ color: 'var(--fm-text-primary)' }}>{formatTotalNeed(item)}</strong>
              </div>
              <div
                className="tabular-nums"
                style={{
                  fontSize: '14px',
                  fontWeight: 700,
                  color: 'var(--f7-theme-color)',
                  marginTop: '8px',
                }}
              >
                Thành tiền dự toán: {newEstimatedTotal.toLocaleString('vi-VN')}đ
              </div>

              <div className="fm-quick-step-row">
                {meta.deltas.map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    className="fm-quick-step-btn"
                    onClick={() => adjustPrice(delta)}
                  >
                    {delta > 0 ? `+${delta.toLocaleString('vi-VN')}` : delta.toLocaleString('vi-VN')}đ
                  </button>
                ))}
              </div>
            </div>

            <List strongIos outlineIos insetIos dividersIos>
              <ListInput
                label={meta.inputLabel}
                type="text"
                inputmode="numeric"
                placeholder="0"
                value={formatVndDigits(marketPriceDigits)}
                onInput={(e) => {
                  const digits = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 9);
                  setMarketPriceDigits(digits);
                }}
              />
            </List>

            <Block>
              <button type="button" className="fm-btn-primary" onClick={handleSave}>
                Lưu giá {marketNumeric.toLocaleString('vi-VN')}đ / {meta.unitSuffix}
              </button>
            </Block>
          </>
        )}
      </PageContent>
      </Sheet>
    </SheetPortal>
  );
}

export default PriceSheetModal;
