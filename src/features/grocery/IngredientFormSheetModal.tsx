import React, { useEffect, useRef, useState } from 'react';
import { Block, BlockTitle, f7, List, ListInput, ListItem, PageContent, Sheet, Toggle } from 'framework7-react';
import { processMealImageFile } from '../../adapters/web-meal-image-processor';
import { CameraImageIcon, CloseXIcon, SheetPortal, TrashIcon } from '../../components/ui';
import { INGREDIENT_CATALOG_CONSTANTS, MEAL_IMAGE_CONSTANTS } from '../../config/constants';
import {
  formatIngredientRefLabel,
  getIngredientMarketUnitLabel,
  type CatalogIngredientDraft,
} from '../../core/ingredient-catalog';
import { useResolvedMealImage } from '../meal-plan/useResolvedMealImage';
import type {
  CatalogIngredient,
  GroceryCategory,
  IngredientUnit,
  IngredientUnitCategory,
} from '../../types/domain';

interface IngredientFormSheetModalProps {
  opened: boolean;
  editingIngredient: CatalogIngredient | null;
  defaultBuyThisWeek?: boolean;
  splitMode?: boolean;
  onClose: () => void;
  onCreate: (
    draft: CatalogIngredientDraft,
    options?: { buyThisWeek?: boolean; buyAmount?: number; buyBatch?: 1 | 2 },
  ) => { ok: true; item: CatalogIngredient } | { ok: false; error: string };
  onUpdate: (
    ingredientId: string,
    draft: CatalogIngredientDraft,
  ) => { ok: true; item: CatalogIngredient } | { ok: false; error: string };
  onSetImage: (ingredientId: string, blob: Blob, options?: { silent?: boolean }) => Promise<void>;
  onResetImage: (ingredientId: string, options?: { silent?: boolean }) => Promise<void>;
  onDelete: (ingredientId: string) => void;
  onRestoreDefault: (ingredientId: string) => void;
  processImageOverride?: typeof processMealImageFile;
}

type PendingImageAction =
  | { kind: 'keep' }
  | { kind: 'replace'; blob: Blob; previewUrl: string }
  | { kind: 'reset' };

const SHEET_SELECTOR = '.fm-ingredient-form-sheet';

const UNIT_OPTIONS: ReadonlyArray<{ id: IngredientUnit; label: string }> = [
  { id: 'g', label: 'Gram (g)' },
  { id: 'ml', label: 'Mililit (ml)' },
  { id: 'piece', label: 'Đơn vị (quả/cái)' },
];

const GROCERY_CATEGORY_OPTIONS: ReadonlyArray<{ id: GroceryCategory; label: string }> = [
  { id: 'meat_seafood', label: 'Thịt & Hải sản' },
  { id: 'eggs_dairy_tofu', label: 'Trứng, Đậu & Sữa' },
  { id: 'veggies_mushrooms', label: 'Rau củ & Nấm' },
  { id: 'carbs_snacks', label: 'Tinh bột & Bữa xế' },
  { id: 'sauces_spices', label: 'Dầu & Gia vị' },
];

const UNIT_CATEGORY_OPTIONS: ReadonlyArray<{ id: IngredientUnitCategory; label: string }> = [
  { id: 'protein_meat', label: 'Thịt / Cá' },
  { id: 'carb_rice', label: 'Cơm / Tinh bột' },
  { id: 'egg', label: 'Trứng' },
  { id: 'fat_oil', label: 'Dầu / Bơ' },
  { id: 'veggie', label: 'Rau củ' },
  { id: 'other', label: 'Khác' },
];

function safeCreateObjectUrl(blob: Blob): string {
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    return URL.createObjectURL(blob);
  }
  return '';
}

function safeRevokeObjectUrl(url: string): void {
  if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}

function parseOptionalNumber(raw: string, fallback = 0): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return fallback;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function IngredientFormSheetModal({
  opened,
  editingIngredient,
  defaultBuyThisWeek = true,
  splitMode = false,
  onClose,
  onCreate,
  onUpdate,
  onSetImage,
  onResetImage,
  onDelete,
  onRestoreDefault,
  processImageOverride = processMealImageFile,
}: IngredientFormSheetModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const existingResolvedUrl = useResolvedMealImage(editingIngredient?.imageUrl);

  const [name, setName] = useState('');
  const [unit, setUnit] = useState<IngredientUnit>('g');
  const [caloriesInput, setCaloriesInput] = useState('');
  const [proteinInput, setProteinInput] = useState('');
  const [carbsInput, setCarbsInput] = useState('');
  const [fatInput, setFatInput] = useState('');
  const [marketPriceDigits, setMarketPriceDigits] = useState('');
  const [groceryCategory, setGroceryCategory] = useState<GroceryCategory>('meat_seafood');
  const [unitCategory, setUnitCategory] = useState<IngredientUnitCategory>('protein_meat');
  const [scalable, setScalable] = useState(true);
  const [buyThisWeek, setBuyThisWeek] = useState(defaultBuyThisWeek);
  const [buyAmountInput, setBuyAmountInput] = useState(
    String(INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_G),
  );
  const [buyBatch, setBuyBatch] = useState<1 | 2>(1);
  const [pendingImage, setPendingImage] = useState<PendingImageAction>({ kind: 'keep' });
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!opened) return;
    setErrorMessage(null);
    setPendingImage((prev) => {
      if (prev.kind === 'replace') safeRevokeObjectUrl(prev.previewUrl);
      return { kind: 'keep' };
    });

    if (editingIngredient) {
      setName(editingIngredient.name);
      setUnit(editingIngredient.unit);
      setCaloriesInput(String(editingIngredient.caloriesPerRef));
      setProteinInput(String(editingIngredient.proteinPerRef));
      setCarbsInput(String(editingIngredient.carbsPerRef));
      setFatInput(String(editingIngredient.fatPerRef));
      const multiplier = editingIngredient.unit === 'piece' ? 1 : 1000;
      const marketVal = Math.round(editingIngredient.pricePerUnitVnd * multiplier);
      setMarketPriceDigits(marketVal > 0 ? String(marketVal) : '');
      setGroceryCategory(editingIngredient.groceryCategory);
      setUnitCategory(editingIngredient.unitCategory);
      setScalable(editingIngredient.scalable);
      setBuyThisWeek(false);
    } else {
      setName('');
      setUnit('g');
      setCaloriesInput('');
      setProteinInput('');
      setCarbsInput('');
      setFatInput('');
      setMarketPriceDigits('');
      setGroceryCategory('meat_seafood');
      setUnitCategory('protein_meat');
      setScalable(true);
      setBuyThisWeek(defaultBuyThisWeek);
      setBuyAmountInput(String(INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_G));
      setBuyBatch(1);
    }
  }, [opened, editingIngredient, defaultBuyThisWeek]);

  useEffect(() => {
    return () => {
      if (pendingImage.kind === 'replace') {
        safeRevokeObjectUrl(pendingImage.previewUrl);
      }
    };
  }, [pendingImage]);

  const handleClose = () => {
    try {
      f7?.sheet?.close(SHEET_SELECTOR);
    } catch {
      // Ignore in test environment
    }
    onClose();
  };

  const handleUnitChange = (nextUnit: IngredientUnit) => {
    setUnit(nextUnit);
    if (!editingIngredient) {
      setBuyAmountInput(
        nextUnit === 'piece'
          ? String(INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_PIECE)
          : nextUnit === 'ml'
            ? String(INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_ML)
            : String(INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_G),
      );
    }
  };

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsProcessingImage(true);
    setErrorMessage(null);
    try {
      const processed = await processImageOverride(file);
      const previewUrl = safeCreateObjectUrl(processed.blob);
      setPendingImage((prev) => {
        if (prev.kind === 'replace') safeRevokeObjectUrl(prev.previewUrl);
        return { kind: 'replace', blob: processed.blob, previewUrl };
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Không thể xử lý ảnh đã chọn.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleSave = async () => {
    setErrorMessage(null);
    const multiplier = unit === 'piece' ? 1 : 1000;
    const marketPrice = Number(marketPriceDigits || '0');
    const draft: CatalogIngredientDraft = {
      name,
      unit,
      caloriesPerRef: parseOptionalNumber(caloriesInput, 0),
      proteinPerRef: parseOptionalNumber(proteinInput, 0),
      carbsPerRef: parseOptionalNumber(carbsInput, 0),
      fatPerRef: parseOptionalNumber(fatInput, 0),
      unitCategory,
      groceryCategory,
      pricePerUnitVnd: marketPrice / multiplier,
      scalable,
    };

    if (editingIngredient) {
      const result = onUpdate(editingIngredient.id, {
        ...draft,
        ...(pendingImage.kind === 'reset' ? { imageUrl: null } : {}),
      });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      if (pendingImage.kind === 'replace') {
        await onSetImage(editingIngredient.id, pendingImage.blob, { silent: true });
      } else if (pendingImage.kind === 'reset') {
        await onResetImage(editingIngredient.id, { silent: true });
      }
      handleClose();
      return;
    }

    const buyAmount = parseOptionalNumber(buyAmountInput, 0);
    const result = onCreate(draft, {
      buyThisWeek,
      buyAmount: buyAmount > 0 ? buyAmount : undefined,
      buyBatch,
    });
    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }
    if (pendingImage.kind === 'replace') {
      await onSetImage(result.item.id, pendingImage.blob, { silent: true });
    }
    handleClose();
  };

  const previewUrl =
    pendingImage.kind === 'replace'
      ? pendingImage.previewUrl
      : pendingImage.kind === 'reset'
        ? undefined
        : existingResolvedUrl;

  const refLabel = formatIngredientRefLabel(unit);
  const marketUnitLabel = getIngredientMarketUnitLabel(unit, unitCategory);

  return (
    <SheetPortal>
      <Sheet
        className="fm-ingredient-form-sheet"
        opened={opened}
        onSheetClosed={onClose}
        backdrop
        closeByBackdropClick
        style={{ height: 'auto', maxHeight: '90vh', borderTopLeftRadius: '28px', borderTopRightRadius: '28px' }}
      >
        <div className="fm-sheet-handle" />
        <div className="fm-sheet-head">
          <h2 className="fm-sheet-title">
            {editingIngredient ? 'Sửa nguyên liệu' : 'Thêm nguyên liệu'}
          </h2>
          <button
            type="button"
            aria-label="Đóng thêm nguyên liệu"
            className="fm-sheet-close"
            onClick={handleClose}
          >
            <CloseXIcon />
          </button>
        </div>

        <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
          <div className="fm-ing-photo-row">
            <div className="fm-ing-photo-preview">
              {previewUrl ? (
                <img src={previewUrl} alt={name || 'Ảnh nguyên liệu'} className="fm-ing-thumb-img" />
              ) : (
                <CameraImageIcon size={22} />
              )}
            </div>
            <div className="fm-ing-photo-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept={MEAL_IMAGE_CONSTANTS.CUSTOM_ACCEPTED_MIME_TYPES}
                style={{ display: 'none' }}
                onChange={(e) => void handlePickImage(e)}
              />
              <button
                type="button"
                className="fm-btn-soft"
                disabled={isProcessingImage}
                onClick={() => fileInputRef.current?.click()}
              >
                <CameraImageIcon size={15} />
                <span>{isProcessingImage ? 'Đang nén ảnh...' : 'Chọn / Chụp ảnh'}</span>
              </button>
              {previewUrl && (
                <button
                  type="button"
                  className="fm-btn-danger-soft"
                  onClick={() => setPendingImage({ kind: 'reset' })}
                >
                  <TrashIcon size={14} />
                  <span>Xóa ảnh</span>
                </button>
              )}
            </div>
          </div>

          <List strongIos outlineIos insetIos dividersIos>
            <ListInput
              label="Tên nguyên liệu"
              type="text"
              placeholder="VD: Cá hồi Na Uy, Bơ sáp..."
              value={name}
              onInput={(e) => setName((e.target as HTMLInputElement).value)}
            />
            <ListInput
              label={`Đơn giá mỗi 1 ${marketUnitLabel} (VNĐ)`}
              type="text"
              inputmode="numeric"
              placeholder="120.000"
              value={marketPriceDigits ? Number(marketPriceDigits).toLocaleString('vi-VN') : ''}
              onInput={(e) => {
                const digits = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 9);
                setMarketPriceDigits(digits);
              }}
            />
          </List>

          <BlockTitle style={{ marginTop: '4px', marginBottom: '8px' }}>Đơn vị tính</BlockTitle>
          <div className="fm-cat-chip-grid">
            {UNIT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={unit === opt.id ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'}
                onClick={() => handleUnitChange(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <BlockTitle style={{ marginTop: '14px', marginBottom: '8px' }}>
            Dinh dưỡng trên {refLabel}
          </BlockTitle>
          <div className="fm-ing-macro-grid">
            <label className="fm-ing-macro-field">
              <span>Calo (kcal)</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={caloriesInput}
                onChange={(e) => setCaloriesInput(e.target.value)}
              />
            </label>
            <label className="fm-ing-macro-field">
              <span>Đạm (g)</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={proteinInput}
                onChange={(e) => setProteinInput(e.target.value)}
              />
            </label>
            <label className="fm-ing-macro-field">
              <span>Tinh bột (g)</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={carbsInput}
                onChange={(e) => setCarbsInput(e.target.value)}
              />
            </label>
            <label className="fm-ing-macro-field">
              <span>Chất béo (g)</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={fatInput}
                onChange={(e) => setFatInput(e.target.value)}
              />
            </label>
          </div>

          <BlockTitle style={{ marginTop: '14px', marginBottom: '8px' }}>Nhóm đi chợ</BlockTitle>
          <div className="fm-cat-chip-grid">
            {GROCERY_CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={
                  groceryCategory === opt.id ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'
                }
                onClick={() => setGroceryCategory(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <BlockTitle style={{ marginTop: '14px', marginBottom: '8px' }}>
            Nhóm đơn vị hiển thị
          </BlockTitle>
          <div className="fm-cat-chip-grid">
            {UNIT_CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={
                  unitCategory === opt.id ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'
                }
                onClick={() => setUnitCategory(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <List strongIos outlineIos insetIos style={{ marginTop: '12px' }}>
            <ListItem title="Cho phép co giãn khẩu phần tự động">
              <Toggle
                slot="after"
                checked={scalable}
                onToggleChange={(checked) => setScalable(checked)}
              />
            </ListItem>
            {!editingIngredient && (
              <ListItem title="Cần mua ngay tuần này">
                <Toggle
                  slot="after"
                  checked={buyThisWeek}
                  onToggleChange={(checked) => setBuyThisWeek(checked)}
                />
              </ListItem>
            )}
            {!editingIngredient && buyThisWeek && (
              <ListInput
                label={`Khối lượng cần mua (${unit === 'piece' ? 'quả/đơn vị' : unit})`}
                type="text"
                inputmode="decimal"
                placeholder="500"
                value={buyAmountInput}
                onInput={(e) => setBuyAmountInput((e.target as HTMLInputElement).value)}
              />
            )}
          </List>

          {!editingIngredient && buyThisWeek && splitMode && (
            <div className="fm-cat-chip-grid" style={{ marginBottom: '8px' }}>
              <button
                type="button"
                className={buyBatch === 1 ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'}
                onClick={() => setBuyBatch(1)}
              >
                Đợt 1 (T2-T4)
              </button>
              <button
                type="button"
                className={buyBatch === 2 ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'}
                onClick={() => setBuyBatch(2)}
              >
                Đợt 2 (T5-CN)
              </button>
            </div>
          )}

          {errorMessage && (
            <div className="fm-ing-form-error" role="alert">
              {errorMessage}
            </div>
          )}

          <Block style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button type="button" className="fm-btn-primary" onClick={() => void handleSave()}>
              {editingIngredient
                ? 'Lưu nguyên liệu'
                : buyThisWeek
                  ? 'Lưu & Thêm vào Cần mua'
                  : 'Lưu nguyên liệu'}
            </button>

            {editingIngredient && editingIngredient.origin === 'custom' && (
              <button
                type="button"
                className="fm-btn-danger-soft"
                onClick={() => {
                  onDelete(editingIngredient.id);
                  handleClose();
                }}
              >
                <TrashIcon size={15} />
                <span>Xóa nguyên liệu</span>
              </button>
            )}

            {editingIngredient && editingIngredient.origin === 'default' && (
              <button
                type="button"
                className="fm-btn-soft"
                onClick={() => {
                  onRestoreDefault(editingIngredient.id);
                  handleClose();
                }}
              >
                Khôi phục mặc định
              </button>
            )}
          </Block>
        </PageContent>
      </Sheet>
    </SheetPortal>
  );
}

export default IngredientFormSheetModal;
