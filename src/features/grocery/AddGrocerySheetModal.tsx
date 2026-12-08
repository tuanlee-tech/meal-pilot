import React, { useState } from 'react';
import { Block, BlockTitle, f7, List, ListInput, PageContent, Sheet } from 'framework7-react';
import { CloseXIcon, SheetPortal } from '../../components/ui';
import type { GroceryCategory } from '../../types/domain';

interface AddGrocerySheetModalProps {
  opened: boolean;
  onClose: () => void;
  onAdd: (name: string, category: GroceryCategory, costVnd: number) => void;
}

const CATEGORY_OPTIONS: ReadonlyArray<{ id: GroceryCategory; label: string }> = [
  { id: 'meat_seafood', label: 'Thịt & Hải sản' },
  { id: 'eggs_dairy_tofu', label: 'Trứng, Đậu & Sữa' },
  { id: 'veggies_mushrooms', label: 'Rau củ & Nấm' },
  { id: 'carbs_snacks', label: 'Tinh bột & Bữa xế' },
  { id: 'sauces_spices', label: 'Dầu & Gia vị' },
];

export function AddGrocerySheetModal({ opened, onClose, onAdd }: AddGrocerySheetModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<GroceryCategory>('carbs_snacks');
  const [costDigits, setCostDigits] = useState('');

  const handleClose = () => {
    try {
      f7?.sheet?.close('.fm-add-grocery-sheet');
    } catch {
      // Ignore in test environment
    }
    onClose();
  };

  const handleAdd = () => {
    if (!name.trim()) return;
    onAdd(name, category, Number(costDigits) || 0);
    setName('');
    setCostDigits('');
    handleClose();
  };

  return (
    <SheetPortal>
      <Sheet
        className="fm-add-grocery-sheet"
      opened={opened}
      onSheetClosed={onClose}
      backdrop
      closeByBackdropClick
      swipeToClose
      style={{ height: 'auto', maxHeight: '85vh', borderTopLeftRadius: '28px', borderTopRightRadius: '28px' }}
    >
      <div className="fm-sheet-handle" />
      <div className="fm-sheet-head">
        <h2 className="fm-sheet-title">Thêm món cần mua</h2>
        <button type="button" aria-label="Đóng thêm món" className="fm-sheet-close" onClick={handleClose}>
          <CloseXIcon />
        </button>
      </div>

      <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
        <List strongIos outlineIos insetIos dividersIos>
          <ListInput
            label="Tên thực phẩm / đồ dùng"
            type="text"
            placeholder="VD: Nước mắm, Tỏi, Gia vị..."
            value={name}
            onInput={(e) => setName((e.target as HTMLInputElement).value)}
          />
          <ListInput
            label="Dự toán giá (VNĐ)"
            type="text"
            inputmode="numeric"
            placeholder="50.000"
            value={costDigits ? Number(costDigits).toLocaleString('vi-VN') : ''}
            onInput={(e) => {
              const digits = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 9);
              setCostDigits(digits);
            }}
          />
        </List>

        <BlockTitle style={{ marginTop: '6px', marginBottom: '8px' }}>Danh mục</BlockTitle>
        <div className="fm-cat-chip-grid">
          {CATEGORY_OPTIONS.map((opt) => {
            const active = category === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className={active ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'}
                onClick={() => setCategory(opt.id)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <Block style={{ marginTop: '16px' }}>
          <button type="button" className="fm-btn-primary" onClick={handleAdd}>
            Thêm vào danh sách mua
          </button>
        </Block>
      </PageContent>
      </Sheet>
    </SheetPortal>
  );
}

export default AddGrocerySheetModal;
