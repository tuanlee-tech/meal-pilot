import React, { useEffect, useRef, useState } from 'react';
import { Block, BlockTitle, List, ListInput, ListItem, PageContent, Sheet } from 'framework7-react';
import { processMealImageFile } from '../../adapters/web-meal-image-processor';
import { CameraImageIcon, CloseXIcon, SheetPortal, TrashIcon } from '../../components/ui';
import { DiscardChangesDialog } from '../../components/ui/DiscardChangesDialog';
import { useFormSheetSwipeGuard } from '../../components/ui/useFormSheetSwipeGuard';
import { INGREDIENT_CATALOG_CONSTANTS, MEAL_IMAGE_CONSTANTS } from '../../config/constants';
import {
  isIngredientFormDirty,
  type IngredientFormSnapshot,
} from '../../core/form-sheet-dirty';
import type { AuthUser } from '../../core/auth-scope';
import {
  resolveEffectivePublicProfile,
  type CommunityFoodLifecycleStatus,
  type PublicProfile,
  type PublishedCommunityIngredientMeta,
} from '../../core/community-catalog';
import {
  formatIngredientRefLabel,
  getIngredientMarketUnitLabel,
  type CatalogIngredientDraft,
} from '../../core/ingredient-catalog';
import { useResolvedMealImage } from '../meal-plan/useResolvedMealImage';
import type {
  CatalogIngredient,
  CommunityIngredientReference,
  GroceryCategory,
  IngredientUnit,
  IngredientUnitCategory,
} from '../../types/domain';

interface IngredientFormSheetModalProps {
  opened: boolean;
  editingIngredient: CatalogIngredient | null;
  defaultBuyThisWeek?: boolean;
  splitMode?: boolean;
  isGuestMode?: boolean;
  authUser?: AuthUser | null;
  publicProfile?: PublicProfile | null;
  publishedCommunityIngredients?: Record<string, PublishedCommunityIngredientMeta>;
  editingCommunityRef?: CommunityIngredientReference | null;
  editingCommunityLifecycle?: CommunityFoodLifecycleStatus | null;
  onSavePublicProfile?: (
    displayName: string,
  ) => { ok: true; profile: PublicProfile } | { ok: false; error: string };
  onRequestAuthPrompt?: () => void;
  onForkCommunityIngredient?: (
    communityId: string,
    draft: CatalogIngredientDraft,
  ) => { ok: true; item: CatalogIngredient } | { ok: false; error: string };
  onRemoveCommunityIngredient?: (communityId: string) => void;
  onOpenCommunityUpdate?: (ing: CatalogIngredient, ref: CommunityIngredientReference) => void;
  onClose: () => void;
  onCreate: (
    draft: CatalogIngredientDraft,
    options?: {
      buyThisWeek?: boolean;
      buyAmount?: number;
      buyBatch?: 1 | 2;
      deferCommunitySync?: boolean;
    },
  ) => { ok: true; item: CatalogIngredient } | { ok: false; error: string };
  onUpdate: (
    ingredientId: string,
    draft: CatalogIngredientDraft,
    options?: { deferCommunitySync?: boolean },
  ) => { ok: true; item: CatalogIngredient } | { ok: false; error: string };
  onSetImage: (
    ingredientId: string,
    blob: Blob,
    options?: { silent?: boolean; communitySync?: 'publish' | 'flush' | 'none' },
  ) => Promise<void>;
  onResetImage: (
    ingredientId: string,
    options?: { silent?: boolean; communitySync?: 'publish' | 'flush' | 'none' },
  ) => Promise<void>;
  onDelete: (ingredientId: string) => void;
  onRestoreDefault: (ingredientId: string) => void;
  processImageOverride?: typeof processMealImageFile;
}

type PendingImageAction =
  | { kind: 'keep' }
  | { kind: 'replace'; blob: Blob; previewUrl: string }
  | { kind: 'reset' };

const SHEET_SELECTOR = '.fm-ingredient-form-sheet';
const EMPTY_PUBLISHED_COMMUNITY_INGREDIENTS: Record<string, PublishedCommunityIngredientMeta> = {};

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
  isGuestMode = true,
  authUser = null,
  publicProfile = null,
  publishedCommunityIngredients = EMPTY_PUBLISHED_COMMUNITY_INGREDIENTS,
  editingCommunityRef = null,
  editingCommunityLifecycle = null,
  onSavePublicProfile,
  onRequestAuthPrompt,
  onForkCommunityIngredient,
  onRemoveCommunityIngredient,
  onOpenCommunityUpdate,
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
  const [buyThisWeek, setBuyThisWeek] = useState(defaultBuyThisWeek);
  const [buyAmountInput, setBuyAmountInput] = useState(
    String(INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_G),
  );
  const [buyBatch, setBuyBatch] = useState<1 | 2>(1);
  const [pendingImage, setPendingImage] = useState<PendingImageAction>({ kind: 'keep' });
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shareToCommunity, setShareToCommunity] = useState(false);
  const [displayNameDialogOpen, setDisplayNameDialogOpen] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [displayNameError, setDisplayNameError] = useState<string | null>(null);
  const [initialSnapshot, setInitialSnapshot] = useState<IngredientFormSnapshot>(() => ({
    isEditing: false,
    name: '',
    unit: 'g',
    caloriesInput: '',
    proteinInput: '',
    carbsInput: '',
    fatInput: '',
    marketPriceDigits: '',
    groceryCategory: 'meat_seafood',
    unitCategory: 'protein_meat',
    buyThisWeek: defaultBuyThisWeek,
    buyAmountInput: String(INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_G),
    buyBatch: 1,
    pendingImageKind: 'keep',
    shareToCommunity: false,
  }));
  const wasOpenedRef = useRef(false);
  const lastEditingIdRef = useRef<string | null>(null);

  useEffect(() => {
    const currentEditingId = editingIngredient?.id ?? null;
    const isNewSession =
      opened && (!wasOpenedRef.current || lastEditingIdRef.current !== currentEditingId);
    wasOpenedRef.current = opened;
    if (!opened) {
      lastEditingIdRef.current = null;
      return;
    }
    if (!isNewSession) return;
    lastEditingIdRef.current = currentEditingId;

    setErrorMessage(null);
    setPendingImage((prev) => {
      if (prev.kind === 'replace') safeRevokeObjectUrl(prev.previewUrl);
      return { kind: 'keep' };
    });

    if (editingIngredient) {
      const multiplier = editingIngredient.unit === 'piece' ? 1 : 1000;
      const marketVal = Math.round(editingIngredient.pricePerUnitVnd * multiplier);
      const marketDigits = marketVal > 0 ? String(marketVal) : '';
      const meta = publishedCommunityIngredients[editingIngredient.id];
      const initialShared = Boolean(
        editingIngredient.origin === 'custom' &&
          meta?.isShared &&
          authUser &&
          meta.ownerId === authUser.id,
      );
      const nextSnapshot: IngredientFormSnapshot = {
        isEditing: true,
        name: editingIngredient.name,
        unit: editingIngredient.unit,
        caloriesInput: String(editingIngredient.caloriesPerRef),
        proteinInput: String(editingIngredient.proteinPerRef),
        carbsInput: String(editingIngredient.carbsPerRef),
        fatInput: String(editingIngredient.fatPerRef),
        marketPriceDigits: marketDigits,
        groceryCategory: editingIngredient.groceryCategory,
        unitCategory: editingIngredient.unitCategory,
        buyThisWeek: false,
        buyAmountInput: String(INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_G),
        buyBatch: 1,
        pendingImageKind: 'keep',
        shareToCommunity: initialShared,
      };
      setName(nextSnapshot.name);
      setUnit(nextSnapshot.unit);
      setCaloriesInput(nextSnapshot.caloriesInput);
      setProteinInput(nextSnapshot.proteinInput);
      setCarbsInput(nextSnapshot.carbsInput);
      setFatInput(nextSnapshot.fatInput);
      setMarketPriceDigits(nextSnapshot.marketPriceDigits);
      setGroceryCategory(nextSnapshot.groceryCategory);
      setUnitCategory(nextSnapshot.unitCategory);
      setBuyThisWeek(false);
      setShareToCommunity(initialShared);
      setInitialSnapshot(nextSnapshot);
    } else {
      const nextSnapshot: IngredientFormSnapshot = {
        isEditing: false,
        name: '',
        unit: 'g',
        caloriesInput: '',
        proteinInput: '',
        carbsInput: '',
        fatInput: '',
        marketPriceDigits: '',
        groceryCategory: 'meat_seafood',
        unitCategory: 'protein_meat',
        buyThisWeek: defaultBuyThisWeek,
        buyAmountInput: String(INGREDIENT_CATALOG_CONSTANTS.DEFAULT_BUY_AMOUNT_G),
        buyBatch: 1,
        pendingImageKind: 'keep',
        shareToCommunity: false,
      };
      setName('');
      setUnit('g');
      setCaloriesInput('');
      setProteinInput('');
      setCarbsInput('');
      setFatInput('');
      setMarketPriceDigits('');
      setGroceryCategory('meat_seafood');
      setUnitCategory('protein_meat');
      setBuyThisWeek(defaultBuyThisWeek);
      setBuyAmountInput(nextSnapshot.buyAmountInput);
      setBuyBatch(1);
      setShareToCommunity(false);
      setInitialSnapshot(nextSnapshot);
    }
    setDisplayNameDialogOpen(false);
    setDisplayNameDraft('');
    setDisplayNameError(null);
  }, [opened, editingIngredient, defaultBuyThisWeek, publishedCommunityIngredients, authUser]);

  useEffect(() => {
    return () => {
      if (pendingImage.kind === 'replace') {
        safeRevokeObjectUrl(pendingImage.previewUrl);
      }
    };
  }, [pendingImage]);

  const isDirty =
    opened &&
    isIngredientFormDirty(initialSnapshot, {
      isEditing: editingIngredient !== null,
      name,
      unit,
      caloriesInput,
      proteinInput,
      carbsInput,
      fatInput,
      marketPriceDigits,
      groceryCategory,
      unitCategory,
      buyThisWeek,
      buyAmountInput,
      buyBatch,
      pendingImageKind: pendingImage.kind,
      shareToCommunity,
    });

  const {
    sheetRef,
    confirmDiscardOpen,
    handleSheetOpen,
    handleKeepEditing,
    handleConfirmDiscard,
    closeSheetInstance,
  } = useFormSheetSwipeGuard({
    opened,
    isDirty,
    sheetSelector: SHEET_SELECTOR,
    disabled: displayNameDialogOpen,
    onDiscard: () => {
      setPendingImage((prev) => {
        if (prev.kind === 'replace') safeRevokeObjectUrl(prev.previewUrl);
        return { kind: 'keep' };
      });
      setName(initialSnapshot.name);
      setUnit(initialSnapshot.unit);
      setCaloriesInput(initialSnapshot.caloriesInput);
      setProteinInput(initialSnapshot.proteinInput);
      setCarbsInput(initialSnapshot.carbsInput);
      setFatInput(initialSnapshot.fatInput);
      setMarketPriceDigits(initialSnapshot.marketPriceDigits);
      setGroceryCategory(initialSnapshot.groceryCategory);
      setUnitCategory(initialSnapshot.unitCategory);
      setBuyThisWeek(initialSnapshot.buyThisWeek);
      setBuyAmountInput(initialSnapshot.buyAmountInput);
      setBuyBatch(initialSnapshot.buyBatch);
      setShareToCommunity(initialSnapshot.shareToCommunity);
      setErrorMessage(null);
      closeSheetInstance();
      onClose();
    },
  });

  const handleClose = () => {
    closeSheetInstance();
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

  const handleToggleShareToCommunity = (checked: boolean) => {
    if (isGuestMode) return;
    if (!checked) {
      setShareToCommunity(false);
      return;
    }
    const effectiveProfile = resolveEffectivePublicProfile(publicProfile, authUser);
    if (!effectiveProfile) {
      setDisplayNameDraft('');
      setDisplayNameError(null);
      setDisplayNameDialogOpen(true);
      return;
    }
    setShareToCommunity(true);
  };

  const handleConfirmDisplayName = () => {
    if (!onSavePublicProfile) return;
    const res = onSavePublicProfile(displayNameDraft);
    if (!res.ok) {
      setDisplayNameError(res.error);
      return;
    }
    setDisplayNameDialogOpen(false);
    setDisplayNameError(null);
    setShareToCommunity(true);
  };

  const handleSave = async () => {
    setErrorMessage(null);
    const multiplier = unit === 'piece' ? 1 : 1000;
    const marketPrice = Number(marketPriceDigits || '0');
    const isCommunityForkMode =
      editingIngredient?.origin === 'community' &&
      Boolean(editingCommunityRef) &&
      Boolean(onForkCommunityIngredient);
    const isCustomOrCreate = editingIngredient === null || editingIngredient.origin === 'custom';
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
      scalable: editingIngredient ? editingIngredient.scalable : undefined,
      ...(isCustomOrCreate && !isCommunityForkMode ? { shareToCommunity } : {}),
    };

    if (isCommunityForkMode && editingCommunityRef && onForkCommunityIngredient) {
      const result = onForkCommunityIngredient(editingCommunityRef.communityId, {
        ...draft,
        ...(pendingImage.kind === 'reset' ? { imageUrl: null } : {}),
      });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      if (pendingImage.kind === 'replace') {
        await onSetImage(result.item.id, pendingImage.blob, {
          silent: true,
          communitySync: 'none',
        });
      }
      handleClose();
      return;
    }

    const hasDeferredImageAction = isCustomOrCreate && pendingImage.kind !== 'keep';
    const communitySyncMode = hasDeferredImageAction ? 'flush' : 'publish';

    if (editingIngredient) {
      const result = onUpdate(
        editingIngredient.id,
        {
          ...draft,
          ...(pendingImage.kind === 'reset' ? { imageUrl: null } : {}),
        },
        { deferCommunitySync: hasDeferredImageAction },
      );
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      if (pendingImage.kind === 'replace') {
        await onSetImage(editingIngredient.id, pendingImage.blob, {
          silent: true,
          communitySync: communitySyncMode,
        });
      } else if (pendingImage.kind === 'reset') {
        await onResetImage(editingIngredient.id, {
          silent: true,
          communitySync: communitySyncMode,
        });
      }
      handleClose();
      return;
    }

    const buyAmount = parseOptionalNumber(buyAmountInput, 0);
    const result = onCreate(draft, {
      buyThisWeek,
      buyAmount: buyAmount > 0 ? buyAmount : undefined,
      buyBatch,
      deferCommunitySync: hasDeferredImageAction,
    });
    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }
    if (pendingImage.kind === 'replace') {
      await onSetImage(result.item.id, pendingImage.blob, {
        silent: true,
        communitySync: communitySyncMode,
      });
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
        ref={sheetRef}
        className="fm-ingredient-form-sheet"
        opened={opened}
        onSheetOpen={handleSheetOpen}
        onSheetClosed={onClose}
        backdrop
        closeByBackdropClick
        swipeToClose
        style={{ height: 'auto', maxHeight: '90vh', borderTopLeftRadius: '28px', borderTopRightRadius: '28px' }}
      >
        <div className="fm-sheet-handle" />
        <div className="fm-sheet-head">
          <h2 className="fm-sheet-title">
            {editingIngredient
              ? editingIngredient.origin === 'community'
                ? 'Chỉnh sửa thành bản riêng'
                : 'Sửa nguyên liệu'
              : 'Thêm nguyên liệu'}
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
          {editingIngredient?.origin === 'community' && editingCommunityRef && (
            <>
              <div className="fm-community-fork-banner">
                Lưu thay đổi sẽ tạo bản riêng trong Kho nguyên liệu của bạn, giữ ghi nguồn tác giả và ngừng nhận cập nhật.
              </div>
              {editingCommunityLifecycle === 'update-available' && onOpenCommunityUpdate && (
                <div className="fm-community-detail-notice is-update">
                  <span>Tác giả vừa cập nhật thông tin mới cho nguyên liệu này.</span>
                  <button
                    type="button"
                    className="fm-community-update-pill"
                    onClick={() => {
                      const targetIng = editingIngredient;
                      const targetRef = editingCommunityRef;
                      handleClose();
                      onOpenCommunityUpdate(targetIng, targetRef);
                    }}
                  >
                    <span className="fm-community-update-dot" aria-hidden="true" />
                    <span>Xem bản cập nhật mới</span>
                  </button>
                </div>
              )}
              {editingCommunityLifecycle === 'removed' && (
                <div className="fm-community-detail-notice is-removed">
                  Tác giả đã gỡ nguyên liệu này khỏi Cộng đồng. Bạn vẫn có thể tiếp tục dùng hoặc chỉnh sửa thành bản riêng.
                </div>
              )}
            </>
          )}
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

          {!editingIngredient && (
            <List strongIos outlineIos insetIos style={{ marginTop: '12px' }}>
              <ListItem title="Cần mua ngay tuần này">
                <label slot="after" className="toggle">
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label="Cần mua ngay tuần này"
                    checked={buyThisWeek}
                    onChange={(e) => setBuyThisWeek(e.target.checked)}
                  />
                  <span className="toggle-icon" />
                </label>
              </ListItem>
              {buyThisWeek && (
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
          )}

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

          {(!editingIngredient || editingIngredient.origin === 'custom') && (
            <div className="fm-community-share-card">
              {isGuestMode ? (
                <div className="fm-community-guest-row" style={{ borderTop: 'none', paddingTop: 0 }}>
                  <span className="fm-community-guest-hint">
                    Chế độ Khách chưa thể chia sẻ lên cộng đồng.
                  </span>
                  {onRequestAuthPrompt && (
                    <button
                      type="button"
                      className="fm-swap-pill is-primary-soft"
                      onClick={onRequestAuthPrompt}
                    >
                      Đăng nhập
                    </button>
                  )}
                </div>
              ) : (
                <div className="fm-community-share-row">
                  <div className="fm-community-share-text">
                    <div className="fm-community-share-title">Chia sẻ cho cộng đồng</div>
                    <div className="fm-community-share-sub">
                      Công khai thông tin nguyên liệu kèm tên hiển thị của bạn
                    </div>
                  </div>
                  <label className="toggle toggle-init">
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label="Chia sẻ cho cộng đồng"
                      checked={shareToCommunity}
                      onChange={(e) => handleToggleShareToCommunity(e.target.checked)}
                    />
                    <span className="toggle-icon" />
                  </label>
                </div>
              )}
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
                ? editingIngredient.origin === 'community'
                  ? 'Lưu thành bản riêng'
                  : 'Lưu nguyên liệu'
                : buyThisWeek
                  ? 'Lưu & Thêm vào Cần mua'
                  : 'Lưu nguyên liệu'}
            </button>

            {editingIngredient &&
              editingIngredient.origin === 'community' &&
              editingCommunityRef &&
              onRemoveCommunityIngredient && (
                <button
                  type="button"
                  className="fm-btn-danger-soft"
                  onClick={() => {
                    onRemoveCommunityIngredient(editingCommunityRef.communityId);
                    handleClose();
                  }}
                >
                  <TrashIcon size={15} />
                  <span>Gỡ khỏi Kho nguyên liệu</span>
                </button>
              )}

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
      <DiscardChangesDialog
        opened={confirmDiscardOpen}
        titleId="ingredient-discard-dialog-title"
        onDiscard={handleConfirmDiscard}
        onKeepEditing={handleKeepEditing}
      />

      {displayNameDialogOpen && (
        <>
          <div
            className="dialog-backdrop backdrop-in"
            onClick={() => setDisplayNameDialogOpen(false)}
          />
          <div
            className="dialog dialog-buttons-2 modal-in"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ing-community-display-name-title"
            style={{ display: 'block' }}
          >
            <div className="dialog-inner">
              <div id="ing-community-display-name-title" className="dialog-title">
                Tên hiển thị cộng đồng
              </div>
              <div className="dialog-text">
                Tên này sẽ hiển thị cùng nguyên liệu bạn chia sẻ (không dùng email).
              </div>
              <div className="dialog-input-field">
                <input
                  type="text"
                  className="dialog-input"
                  aria-label="Tên hiển thị cộng đồng"
                  placeholder="VD: Bếp Nhà Minh"
                  maxLength={50}
                  value={displayNameDraft}
                  onChange={(e) => {
                    setDisplayNameDraft(e.target.value);
                    if (displayNameError) setDisplayNameError(null);
                  }}
                />
              </div>
              {displayNameError && (
                <div
                  role="alert"
                  style={{
                    marginTop: '8px',
                    color: '#ef4444',
                    fontSize: '12px',
                    fontWeight: 600,
                    textAlign: 'left',
                  }}
                >
                  {displayNameError}
                </div>
              )}
            </div>
            <div className="dialog-buttons">
              <button
                type="button"
                className="dialog-button"
                onClick={() => setDisplayNameDialogOpen(false)}
              >
                Hủy
              </button>
              <button
                type="button"
                className="dialog-button dialog-button-bold"
                aria-label="Xác nhận tên hiển thị"
                onClick={handleConfirmDisplayName}
              >
                Xác nhận
              </button>
            </div>
          </div>
        </>
      )}
    </SheetPortal>
  );
}

export default IngredientFormSheetModal;
