import React, { useEffect, useRef, useState } from 'react';
import {
  Block,
  BlockTitle,
  f7,
  List,
  ListInput,
  ListItem,
  PageContent,
  Sheet,
  Toggle,
} from 'framework7-react';
import { motion } from 'motion/react';
import { processMealImageFile } from '../../adapters/web-meal-image-processor';
import { SubpageHeader, type SubpageRouterLike } from '../../components/layout/LazySubpage';
import {
  BanCircleIcon,
  CameraImageIcon,
  CloseXIcon,
  MealSlotBadgeIcon,
  MenuPlateIcon,
  PlusTinyIcon,
  RefreshIcon,
  SearchGlassIcon,
  SheetPortal,
  TrashIcon,
} from '../../components/ui';
import { CUSTOM_FOOD_CONSTANTS, MEAL_IMAGE_CONSTANTS } from '../../config/constants';
import { widgetContainerVariants, widgetItemVariants } from '../../config/motion';
import { validateCustomIngredientDraft, type CustomIngredientDraft } from '../../core/custom-food';
import { inferIngredientScalable } from '../../core/food-catalog';
import { isCloudMealMediaRef } from '../../core/cloud-meal-media';
import { isLocalMealMediaRef, resolveMealImageAttrs } from '../../core/meal-image';
import { SLOT_META } from '../meal-plan/constants';
import {
  DEFAULT_MEAL_IMAGE_BY_ID,
  useLocalMealImageResolver,
} from '../meal-plan/useResolvedMealImage';
import type {
  CatalogFoodEntry,
  CookingStyle,
  GroceryCategory,
  IngredientUnit,
  IngredientUnitCategory,
  MealSlotType,
} from '../../types/domain';
import {
  CATALOG_SLOT_FILTER_OPTIONS,
  CATALOG_STYLE_FILTER_OPTIONS,
  COOKING_STYLE_OPTIONS,
  formatCustomIngredientSubtitle,
  getIngredientMarketUnitMeta,
  GROCERY_CATEGORY_OPTIONS,
  INGREDIENT_UNIT_OPTIONS,
  MEAL_SLOT_OPTIONS,
  UNIT_CATEGORY_OPTIONS,
  useCustomFoods,
  type FoodCatalogStoreActions,
} from './useCustomFoods';

interface CustomFoodsPageProps {
  f7router?: SubpageRouterLike;
  actionsOverride?: Partial<FoodCatalogStoreActions>;
  processImageOverride?: typeof processMealImageFile;
}

type PendingImageAction =
  | { kind: 'keep' }
  | { kind: 'replace'; blob: Blob; previewUrl: string; bytes: number }
  | { kind: 'reset' };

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

const SHEET_SELECTOR = '.fm-add-custom-food-sheet';

function toggleSelection<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function parseOptionalNumber(raw: string, fallback: number): number {
  const normalized = raw.trim().replace(',', '.');
  return normalized === '' ? fallback : Number(normalized);
}

export function CustomFoodsPage({
  f7router,
  actionsOverride,
  processImageOverride = processMealImageFile,
}: CustomFoodsPageProps) {
  const {
    customFoods,
    filteredEntries,
    counts,
    query,
    setQuery,
    originFilter,
    setOriginFilter,
    slotFilter,
    setSlotFilter,
    styleFilter,
    setStyleFilter,
    showDeleted,
    setShowDeleted,
    addCustomFood,
    saveFoodEdit,
    deleteFoodEntry,
    restoreDefaultFood,
    restoreAllDefaultFoods,
    setFoodCustomImage,
    resetFoodImage,
  } = useCustomFoods(actionsOverride);

  const resolveCatalogImage = useLocalMealImageResolver(filteredEntries.map((e) => e.item));
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const [sheetOpened, setSheetOpened] = useState(false);
  const [editingEntry, setEditingEntry] = useState<CatalogFoodEntry | null>(null);

  const [name, setName] = useState('');
  const [mealTypes, setMealTypes] = useState<MealSlotType[]>([]);
  const [cookingStyles, setCookingStyles] = useState<CookingStyle[]>([]);
  const [isDryForLunch, setIsDryForLunch] = useState(false);
  const [caloriesInput, setCaloriesInput] = useState('');
  const [proteinInput, setProteinInput] = useState('');
  const [carbsInput, setCarbsInput] = useState('');
  const [fatInput, setFatInput] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [prepNote, setPrepNote] = useState('');
  const [ingredients, setIngredients] = useState<CustomIngredientDraft[]>([]);
  const [ingName, setIngName] = useState('');
  const [ingAmountInput, setIngAmountInput] = useState('');
  const [ingUnit, setIngUnit] = useState<IngredientUnit>('g');
  const [ingUnitCategory, setIngUnitCategory] = useState<IngredientUnitCategory>('protein_meat');
  const [ingGroceryCategory, setIngGroceryCategory] = useState<GroceryCategory>('meat_seafood');
  const [ingPriceDigits, setIngPriceDigits] = useState('');
  const [ingScalableOverride, setIngScalableOverride] = useState<boolean | null>(null);
  const [pendingImageAction, setPendingImageAction] = useState<PendingImageAction>({ kind: 'keep' });
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (pendingImageAction.kind === 'replace') {
        safeRevokeObjectUrl(pendingImageAction.previewUrl);
      }
    };
  }, [pendingImageAction]);

  const effectiveDraftScalable =
    ingScalableOverride ??
    inferIngredientScalable({
      name: ingName,
      unit: ingUnit,
      unitCategory: ingUnitCategory,
      groceryCategory: ingGroceryCategory,
    });

  const resetIngredientDraft = () => {
    setIngName('');
    setIngAmountInput('');
    setIngUnit('g');
    setIngUnitCategory('protein_meat');
    setIngGroceryCategory('meat_seafood');
    setIngPriceDigits('');
    setIngScalableOverride(null);
  };

  const resetForm = () => {
    setEditingEntry(null);
    setName('');
    setMealTypes([]);
    setCookingStyles([]);
    setIsDryForLunch(false);
    setCaloriesInput('');
    setProteinInput('');
    setCarbsInput('');
    setFatInput('');
    setVideoUrl('');
    setPrepNote('');
    setIngredients([]);
    resetIngredientDraft();
    setPendingImageAction((prev) => {
      if (prev.kind === 'replace') safeRevokeObjectUrl(prev.previewUrl);
      return { kind: 'keep' };
    });
    setIsProcessingImage(false);
    setErrorMessage(null);
  };

  const handleOpenSheet = () => {
    resetForm();
    setSheetOpened(true);
  };

  const handleOpenEditSheet = (entry: CatalogFoodEntry) => {
    const { item } = entry;
    setEditingEntry(entry);
    setName(item.name);
    setMealTypes(item.mealTypes);
    setCookingStyles(item.cookingStyles);
    setIsDryForLunch(item.isDryForLunch);
    setCaloriesInput(String(item.baseCalories));
    setProteinInput(String(item.baseProtein));
    setCarbsInput(String(item.baseCarbs));
    setFatInput(String(item.baseFat));
    setVideoUrl(item.videoUrl ?? '');
    setPrepNote(item.prepNote);
    setIngredients(
      item.ingredients.map((ing) => ({
        ingredientId: ing.ingredientId,
        name: ing.name,
        portionNote: ing.portionNote,
        baseAmount: ing.baseAmount,
        unit: ing.unit,
        unitCategory: ing.unitCategory,
        groceryCategory: ing.groceryCategory,
        pricePerUnitVnd: ing.pricePerUnitVnd,
        calories: ing.calories,
        proteinGrams: ing.proteinGrams,
        carbsGrams: ing.carbsGrams,
        fatGrams: ing.fatGrams,
        scalable: inferIngredientScalable(ing),
      })),
    );
    resetIngredientDraft();
    setPendingImageAction((prev) => {
      if (prev.kind === 'replace') safeRevokeObjectUrl(prev.previewUrl);
      return { kind: 'keep' };
    });
    setIsProcessingImage(false);
    setErrorMessage(null);
    setSheetOpened(true);
  };

  const handleCloseSheet = () => {
    try {
      f7?.sheet?.close(SHEET_SELECTOR);
    } catch {
      // Ignore in test environment
    }
    setSheetOpened(false);
  };

  const handleAddIngredient = () => {
    const parsedAmount = parseOptionalNumber(ingAmountInput, Number.NaN);
    const marketMeta = getIngredientMarketUnitMeta(ingUnit);
    const marketPrice = Number(ingPriceDigits || '0');
    const draft: CustomIngredientDraft = {
      name: ingName,
      baseAmount: parsedAmount,
      unit: ingUnit,
      unitCategory: ingUnitCategory,
      groceryCategory: ingGroceryCategory,
      pricePerUnitVnd: marketPrice / marketMeta.multiplier,
      scalable: effectiveDraftScalable,
    };

    const validated = validateCustomIngredientDraft(draft);
    if (!validated.ok) {
      setErrorMessage(validated.error);
      return;
    }

    setIngredients((prev) => [
      ...prev,
      {
        ingredientId: validated.ingredient.ingredientId,
        name: validated.ingredient.name,
        baseAmount: validated.ingredient.baseAmount,
        unit: validated.ingredient.unit,
        unitCategory: validated.ingredient.unitCategory,
        groceryCategory: validated.ingredient.groceryCategory,
        pricePerUnitVnd: validated.ingredient.pricePerUnitVnd,
        scalable: validated.ingredient.scalable,
      },
    ]);
    resetIngredientDraft();
    setPendingImageAction((prev) => {
      if (prev.kind === 'replace') safeRevokeObjectUrl(prev.previewUrl);
      return { kind: 'keep' };
    });
    setIsProcessingImage(false);
    setErrorMessage(null);
  };

  const handleToggleIngredientScalable = (index: number, nextScalable: boolean) => {
    setIngredients((prev) =>
      prev.map((ing, idx) => (idx === index ? { ...ing, scalable: nextScalable } : ing)),
    );
  };

  const handleRemoveIngredient = (index: number) => {
    setIngredients((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handlePickImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMessage(null);
    setIsProcessingImage(true);
    try {
      const processed = await processImageOverride(file);
      const previewUrl = safeCreateObjectUrl(processed.blob);
      setPendingImageAction((prev) => {
        if (prev.kind === 'replace') safeRevokeObjectUrl(prev.previewUrl);
        return { kind: 'replace', blob: processed.blob, previewUrl, bytes: processed.bytes };
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Không thể xử lý ảnh. Vui lòng thử lại.',
      );
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleRequestResetFormImage = () => {
    setPendingImageAction((prev) => {
      if (prev.kind === 'replace') safeRevokeObjectUrl(prev.previewUrl);
      if (prev.kind === 'replace' && !editingEntry) {
        return { kind: 'keep' };
      }
      return { kind: 'reset' };
    });
  };

  const handleSave = async () => {
    const parsedCalories = parseOptionalNumber(caloriesInput, Number.NaN);
    const parsedProtein = parseOptionalNumber(proteinInput, 0);
    const parsedCarbs = parseOptionalNumber(carbsInput, 0);
    const parsedFat = parseOptionalNumber(fatInput, 0);

    const draft = {
      name,
      mealTypes,
      cookingStyles,
      isDryForLunch,
      baseCalories: parsedCalories,
      baseProtein: parsedProtein,
      baseCarbs: parsedCarbs,
      baseFat: parsedFat,
      videoUrl,
      prepNote,
      ingredients,
    };

    const result = editingEntry ? saveFoodEdit(editingEntry, draft) : addCustomFood(draft);

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    if (pendingImageAction.kind === 'replace') {
      await setFoodCustomImage(result.item.id, pendingImageAction.blob, { silent: true });
    } else if (pendingImageAction.kind === 'reset') {
      await resetFoodImage(result.item.id, { silent: true });
    }

    resetForm();
    handleCloseSheet();
  };

  const handleRestoreCurrentDefault = () => {
    if (!editingEntry || editingEntry.origin !== 'default') return;
    restoreDefaultFood(editingEntry.item.id);
    resetForm();
    handleCloseSheet();
  };

  const handleRestoreAllDefaults = () => {
    restoreAllDefaultFoods();
    setShowDeleted(false);
  };

  const handleRequestDelete = () => {
    if (!editingEntry) return;
    const targetEntry = editingEntry;
    const displayName = name.trim() || targetEntry.item.name || 'món ăn này';
    const warningText =
      targetEntry.origin === 'default'
        ? `Bạn có chắc chắn muốn xóa "${displayName}" khỏi Kho món? Các bữa chưa ăn dùng món này sẽ chuyển về khung bữa trống (bữa đã ăn được giữ nguyên) và bạn có thể khôi phục mặc định bất cứ lúc nào.`
        : `Bạn có chắc chắn muốn xóa "${displayName}" khỏi Kho món? Các bữa chưa ăn dùng món này sẽ chuyển về khung bữa trống (bữa đã ăn vẫn được giữ nguyên).`;

    f7.dialog
      .create({
        containerEl: '.framework7-root',
        title: 'Xóa món ăn',
        text: warningText,
        buttons: [
          { text: 'Hủy' },
          {
            text: 'Xóa món',
            color: 'red',
            onClick: () => {
              deleteFoodEntry(targetEntry);
              resetForm();
              handleCloseSheet();
            },
          },
        ],
      })
      .open();
  };

  const showEmptyCustomCallout =
    customFoods.length === 0 && originFilter !== 'default' && query.trim().length === 0;

  return (
    <>
      <SubpageHeader title="Kho món" f7router={f7router}>
        <button
          type="button"
          className="fm-icon-btn"
          aria-label="Thêm món mới"
          onClick={handleOpenSheet}
          style={{ marginLeft: 'auto' }}
        >
          <PlusTinyIcon size={16} />
        </button>
      </SubpageHeader>

      <motion.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div className="fm-catalog-toolbar" variants={widgetItemVariants}>
          <div className="fm-search-wrap">
            <div className="fm-search-box">
              <SearchGlassIcon size={16} />
              <input
                type="text"
                className="fm-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên món hoặc nguyên liệu..."
                aria-label="Tìm món trong Kho món"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm món"
                  className="fm-search-clear"
                  onClick={() => setQuery('')}
                >
                  <CloseXIcon size={12} />
                </button>
              )}
            </div>
          </div>

          <div className="fm-catalog-filter-row" role="group" aria-label="Lọc nguồn món">
            <button
              type="button"
              className={`fm-day-toggle-pill ${originFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => setOriginFilter('all')}
            >
              Tất cả ({counts.totalActive})
            </button>
            <button
              type="button"
              className={`fm-day-toggle-pill ${originFilter === 'default' ? 'is-active' : ''}`}
              onClick={() => setOriginFilter('default')}
            >
              Mặc định ({counts.defaultActive})
            </button>
            <button
              type="button"
              className={`fm-day-toggle-pill ${originFilter === 'custom' ? 'is-active' : ''}`}
              onClick={() => setOriginFilter('custom')}
            >
              Món của tôi ({counts.customCount})
            </button>
            {counts.deletedDefaultCount > 0 && (
              <button
                type="button"
                aria-pressed={showDeleted}
                className={`fm-day-toggle-pill ${showDeleted ? 'is-warning-active' : ''}`}
                onClick={() => setShowDeleted((prev) => !prev)}
              >
                Đã xóa ({counts.deletedDefaultCount})
              </button>
            )}
          </div>

          <div className="fm-catalog-filter-row" role="group" aria-label="Lọc theo bữa">
            {CATALOG_SLOT_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`fm-day-toggle-pill ${slotFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => setSlotFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="fm-catalog-filter-row" role="group" aria-label="Lọc theo phong cách nấu">
            {CATALOG_STYLE_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`fm-day-toggle-pill ${styleFilter === opt.id ? 'is-active' : ''}`}
                onClick={() => setStyleFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </motion.div>

        {counts.hasDefaultModifications && (
          <motion.div className="fm-catalog-restore-banner" variants={widgetItemVariants}>
            <div className="fm-catalog-restore-info">
              Đã tùy chỉnh {counts.overriddenCount} món, xóa {counts.deletedDefaultCount} món mặc định.
            </div>
            <button
              type="button"
              className="fm-catalog-restore-all-btn"
              onClick={handleRestoreAllDefaults}
            >
              <RefreshIcon size={14} />
              <span>Khôi phục toàn bộ mặc định</span>
            </button>
          </motion.div>
        )}

        {showEmptyCustomCallout && (
          <motion.div variants={widgetItemVariants}>
            <div className="fm-catalog-custom-callout">
              <div
                className="fm-bento-mini-icon"
                style={{
                  margin: 0,
                  background: 'rgba(10, 132, 255, 0.14)',
                  color: '#0a84ff',
                  flexShrink: 0,
                }}
              >
                <MenuPlateIcon size={18} />
              </div>
              <div className="fm-catalog-custom-callout-body">
                <div className="fm-catalog-custom-callout-title">Chưa có món ăn của tôi</div>
                <p className="fm-catalog-custom-callout-sub">
                  Tự thêm món quen thuộc hoặc chạm vào bất kỳ món mặc định nào bên dưới để tùy chỉnh.
                </p>
              </div>
              <button
                type="button"
                className="fm-cta-pill"
                onClick={handleOpenSheet}
              >
                Thêm món mới
              </button>
            </div>
          </motion.div>
        )}

        <motion.div variants={widgetItemVariants}>
          {filteredEntries.length === 0 ? (
            !showEmptyCustomCallout && (
              <div
                className="fm-bento-card"
                style={{ textAlign: 'center', padding: '24px 18px', color: 'var(--fm-text-muted)' }}
              >
                Không có món phù hợp với bộ lọc hiện tại.
              </div>
            )
          ) : (
            <>
              <BlockTitle>Danh sách Kho món ({filteredEntries.length})</BlockTitle>
              <List className="fm-catalog-list" mediaList strongIos outlineIos insetIos dividersIos>
                {filteredEntries.map((entry) => {
                  const primarySlot = entry.item.mealTypes[0] ?? 'lunch';
                  const slotMeta = SLOT_META[primarySlot];
                  const originLabel = entry.isDeleted
                    ? 'Đã xóa'
                    : entry.origin === 'custom'
                      ? 'Món của tôi'
                      : entry.isOverridden
                        ? 'Đã sửa'
                        : 'Mặc định';
                  const originClass = entry.isDeleted
                    ? 'is-deleted'
                    : entry.origin === 'custom'
                      ? 'is-custom'
                      : entry.isOverridden
                        ? 'is-overridden'
                        : 'is-default';
                  const macroLine = `Đạm ${entry.item.baseProtein}g | Tinh bột ${entry.item.baseCarbs}g | Béo ${entry.item.baseFat}g`;

                  const resolvedListImage = resolveCatalogImage(entry.item.id, entry.item.imageUrl);
                  const mediaEl = resolvedListImage ? (
                    <img
                      slot="media"
                      {...resolveMealImageAttrs(resolvedListImage, { kind: 'thumbnail' })}
                      alt={entry.item.name}
                      className="fm-catalog-thumb"
                    />
                  ) : (
                    <span
                      slot="media"
                      className="fm-catalog-thumb-fallback"
                      style={{ background: slotMeta.badgeBg, color: slotMeta.badgeColor }}
                    >
                      <MealSlotBadgeIcon slot={primarySlot} />
                    </span>
                  );

                  const tagsEl = (
                    <div slot="text" className="fm-catalog-tags">
                      <span className={`fm-catalog-tag ${originClass}`}>{originLabel}</span>
                      {entry.item.mealTypes.map((slot) => (
                        <span key={slot} className="fm-catalog-tag is-slot">
                          {SLOT_META[slot].short}
                        </span>
                      ))}
                    </div>
                  );

                  return entry.isDeleted ? (
                    <ListItem
                      key={entry.item.id}
                      className="fm-catalog-deleted-item"
                      title={entry.item.name}
                      subtitle={macroLine}
                    >
                      {mediaEl}
                      {tagsEl}
                      <button
                        slot="after"
                        type="button"
                        className="fm-swap-pill is-primary-soft"
                        aria-label={`Khôi phục mặc định ${entry.item.name}`}
                        onClick={() => restoreDefaultFood(entry.item.id)}
                      >
                        <RefreshIcon size={13} />
                        <span>Khôi phục mặc định</span>
                      </button>
                    </ListItem>
                  ) : (
                    <ListItem
                      key={entry.item.id}
                      link="#"
                      title={entry.item.name}
                      subtitle={macroLine}
                      onClick={(e: React.MouseEvent) => {
                        e.preventDefault();
                        handleOpenEditSheet(entry);
                      }}
                    >
                      {mediaEl}
                      <span slot="after" className="fm-catalog-kcal tabular-nums">
                        {entry.item.baseCalories} kcal
                      </span>
                      {tagsEl}
                    </ListItem>
                  );
                })}
              </List>
              <Block style={{ marginTop: '12px' }}>
                <button
                  type="button"
                  className="button button-fill button-round button-large"
                  onClick={handleOpenSheet}
                >
                  Thêm món mới
                </button>
              </Block>
            </>
          )}
        </motion.div>
      </motion.div>

      <SheetPortal>
        <Sheet
          className="fm-add-custom-food-sheet"
        containerEl=".framework7-root"
        opened={sheetOpened}
        onSheetClosed={() => setSheetOpened(false)}
        backdrop
        closeByBackdropClick
        swipeToClose
        style={{
          height: 'auto',
          maxHeight: '88vh',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
        }}
      >
        <div className="fm-sheet-handle" />
        <div className="fm-sheet-head">
          <h2 className="fm-sheet-title">
            {editingEntry
              ? editingEntry.origin === 'default'
                ? 'Tùy chỉnh món mặc định'
                : 'Sửa món ăn'
              : 'Thêm món ăn mới'}
          </h2>
          <button
            type="button"
            aria-label="Đóng biểu mẫu món ăn"
            className="fm-sheet-close"
            onClick={handleCloseSheet}
          >
            <CloseXIcon />
          </button>
        </div>

        {sheetOpened && (
          <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
            {errorMessage && (
              <div
                role="alert"
                style={{
                  margin: '0 16px 12px',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  background: 'rgba(239, 68, 68, 0.14)',
                  color: '#ef4444',
                  fontSize: 'var(--fm-text-caption)',
                  fontWeight: 600,
                }}
              >
                {errorMessage}
              </div>
            )}

            {(() => {
              const existingResolved = editingEntry
                ? resolveCatalogImage(editingEntry.item.id, editingEntry.item.imageUrl)
                : undefined;
              const defaultFallbackUrl =
                editingEntry?.origin === 'default'
                  ? DEFAULT_MEAL_IMAGE_BY_ID.get(editingEntry.item.id)
                  : undefined;
              const formPreviewUrl =
                pendingImageAction.kind === 'replace'
                  ? pendingImageAction.previewUrl
                  : pendingImageAction.kind === 'reset'
                    ? defaultFallbackUrl
                    : existingResolved;
              const hasCustomOrPendingImage =
                pendingImageAction.kind === 'replace' ||
                (pendingImageAction.kind === 'keep' &&
                  Boolean(editingEntry && isLocalMealMediaRef(editingEntry.item.imageUrl)));
              const previewSlot = mealTypes[0] ?? editingEntry?.item.mealTypes[0] ?? 'lunch';
              const previewSlotMeta = SLOT_META[previewSlot];

              return (
                <div className="fm-food-image-picker-card">
                  <div
                    className="fm-food-image-preview"
                    style={
                      !formPreviewUrl
                        ? { background: previewSlotMeta.badgeBg, color: previewSlotMeta.badgeColor }
                        : undefined
                    }
                  >
                    {formPreviewUrl ? (
                      <img
                        src={formPreviewUrl}
                        alt={name.trim() || editingEntry?.item.name || 'Ảnh món ăn'}
                      />
                    ) : (
                      <MealSlotBadgeIcon slot={previewSlot} />
                    )}
                  </div>

                  <div className="fm-food-image-picker-body">
                    <div className="fm-food-image-picker-title">Ảnh món ăn</div>
                    <div className="fm-food-image-picker-sub">
                      {pendingImageAction.kind === 'replace'
                        ? `Đã nén WebP (${Math.max(1, Math.round(pendingImageAction.bytes / 1024))} KB)`
                        : hasCustomOrPendingImage
                          ? isCloudMealMediaRef(editingEntry?.item.imageUrl)
                            ? 'Đang dùng ảnh tùy chỉnh (đồng bộ đám mây)'
                            : 'Đang dùng ảnh tùy chỉnh cục bộ'
                          : 'Tự động cắt vuông 1:1 và nén nhẹ'}
                    </div>

                    <input
                      ref={imageInputRef}
                      type="file"
                      accept={MEAL_IMAGE_CONSTANTS.CUSTOM_ACCEPTED_MIME_TYPES}
                      aria-label="Chọn ảnh cho món ăn"
                      style={{ display: 'none' }}
                      onChange={handlePickImageFile}
                    />

                    <div className="fm-food-image-picker-actions">
                      <button
                        type="button"
                        disabled={isProcessingImage}
                        className="fm-food-image-action-btn is-primary"
                        onClick={() => imageInputRef.current?.click()}
                      >
                        <CameraImageIcon size={14} />
                        <span>
                          {isProcessingImage
                            ? 'Đang nén...'
                            : formPreviewUrl
                              ? 'Đổi ảnh'
                              : 'Chọn / chụp ảnh'}
                        </span>
                      </button>

                      {hasCustomOrPendingImage && (
                        <button
                          type="button"
                          disabled={isProcessingImage}
                          className="fm-food-image-action-btn is-danger"
                          onClick={handleRequestResetFormImage}
                        >
                          {editingEntry?.origin === 'default' ? (
                            <>
                              <RefreshIcon size={13} />
                              <span>Khôi phục ảnh mặc định</span>
                            </>
                          ) : (
                            <>
                              <TrashIcon size={13} />
                              <span>Xóa ảnh</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            <List strongIos outlineIos insetIos dividersIos>
              <ListInput
                inputId="custom-food-name"
                label="Tên món"
                type="text"
                maxlength={CUSTOM_FOOD_CONSTANTS.MAX_NAME_LENGTH}
                placeholder="VD: Ức gà áp chảo nhà làm"
                value={name}
                onInput={(e) => setName((e.target as HTMLInputElement).value)}
              />
              <ListInput
                inputId="custom-food-calories"
                label="Calo (kcal)"
                type="number"
                inputmode="numeric"
                placeholder={`${CUSTOM_FOOD_CONSTANTS.MIN_CALORIES} - ${CUSTOM_FOOD_CONSTANTS.MAX_CALORIES}`}
                value={caloriesInput}
                onInput={(e) => setCaloriesInput((e.target as HTMLInputElement).value)}
              />
              <ListInput
                inputId="custom-food-protein"
                label="Đạm (g)"
                type="text"
                inputmode="decimal"
                step="0.1"
                placeholder="0"
                value={proteinInput}
                onInput={(e) => setProteinInput((e.target as HTMLInputElement).value)}
              />
              <ListInput
                inputId="custom-food-carbs"
                label="Tinh bột (g)"
                type="text"
                inputmode="decimal"
                step="0.1"
                placeholder="0"
                value={carbsInput}
                onInput={(e) => setCarbsInput((e.target as HTMLInputElement).value)}
              />
              <ListInput
                inputId="custom-food-fat"
                label="Chất béo (g)"
                type="text"
                inputmode="decimal"
                step="0.1"
                placeholder="0"
                value={fatInput}
                onInput={(e) => setFatInput((e.target as HTMLInputElement).value)}
              />
              <ListInput
                inputId="custom-food-video-url"
                label="Link video / công thức"
                type="url"
                placeholder="https://www.facebook.com/reel/..."
                value={videoUrl}
                onInput={(e) => setVideoUrl((e.target as HTMLInputElement).value)}
              />
              <ListInput
                inputId="custom-food-prep-note"
                label="Ghi chú chế biến"
                type="text"
                placeholder="Ghi chú cách sơ chế hoặc nấu nhanh"
                value={prepNote}
                onInput={(e) => setPrepNote((e.target as HTMLInputElement).value)}
              />
              <ListItem title="Món khô bữa trưa">
                <Toggle
                  slot="after"
                  checked={isDryForLunch}
                  onToggleChange={(checked: boolean) => setIsDryForLunch(checked)}
                />
              </ListItem>
            </List>

            <BlockTitle style={{ marginTop: '6px', marginBottom: '8px' }}>Bữa phù hợp</BlockTitle>
            <div className="fm-cat-chip-grid">
              {MEAL_SLOT_OPTIONS.map((opt) => {
                const active = mealTypes.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={active ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'}
                    onClick={() => setMealTypes((prev) => toggleSelection(prev, opt.id))}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <BlockTitle style={{ marginTop: '14px', marginBottom: '8px' }}>
              Phong cách nấu (tùy chọn)
            </BlockTitle>
            <div className="fm-cat-chip-grid">
              {COOKING_STYLE_OPTIONS.map((opt) => {
                const active = cookingStyles.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={active ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'}
                    onClick={() => setCookingStyles((prev) => toggleSelection(prev, opt.id))}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <BlockTitle style={{ marginTop: '14px', marginBottom: '8px' }}>
              Nguyên liệu đi chợ ({ingredients.length})
            </BlockTitle>
            {ingredients.length > 0 && (
              <List mediaList strongIos outlineIos insetIos dividersIos>
                {ingredients.map((ing, idx) => {
                  const isScalable = inferIngredientScalable(ing);
                  return (
                    <ListItem
                      key={`${ing.ingredientId ?? ing.name}_${ing.unit}_${idx}`}
                      title={ing.name}
                      subtitle={formatCustomIngredientSubtitle(ing)}
                    >
                      <div slot="after" className="fm-ing-item-controls">
                        <Toggle
                          data-ing-scalable-id={ing.ingredientId ?? `${ing.name}_${idx}`}
                          aria-label={`Co giãn nguyên liệu ${ing.name}`}
                          checked={isScalable}
                          onToggleChange={(checked: boolean) =>
                            handleToggleIngredientScalable(idx, checked)
                          }
                        />
                        <button
                          type="button"
                          aria-label={`Xóa nguyên liệu ${ing.name}`}
                          className="fm-micro-icon-btn"
                          onClick={() => handleRemoveIngredient(idx)}
                        >
                          <CloseXIcon size={14} />
                        </button>
                      </div>
                    </ListItem>
                  );
                })}
              </List>
            )}

            <List strongIos outlineIos insetIos dividersIos>
              <ListInput
                inputId="custom-ingredient-name"
                label="Tên nguyên liệu"
                type="text"
                maxlength={CUSTOM_FOOD_CONSTANTS.MAX_INGREDIENT_NAME_LENGTH}
                placeholder="VD: Ức gà phi lê"
                value={ingName}
                onInput={(e) => setIngName((e.target as HTMLInputElement).value)}
              />
              <ListInput
                inputId="custom-ingredient-amount"
                label="Định lượng gốc"
                type="text"
                inputmode="decimal"
                placeholder="VD: 180"
                value={ingAmountInput}
                onInput={(e) => setIngAmountInput((e.target as HTMLInputElement).value)}
              />
              <ListInput
                inputId="custom-ingredient-price"
                label={getIngredientMarketUnitMeta(ingUnit).inputLabel}
                type="text"
                inputmode="numeric"
                placeholder="0"
                value={ingPriceDigits ? Number(ingPriceDigits).toLocaleString('vi-VN') : ''}
                onInput={(e) => {
                  const digits = (e.target as HTMLInputElement).value
                    .replace(/\D/g, '')
                    .slice(0, 9);
                  setIngPriceDigits(digits);
                }}
              />
              <ListItem title="Co giãn theo calo mục tiêu">
                <Toggle
                  slot="after"
                  id="custom-ingredient-scalable-toggle"
                  aria-label="Cho phép co giãn nguyên liệu mới"
                  checked={effectiveDraftScalable}
                  onToggleChange={(checked: boolean) => setIngScalableOverride(checked)}
                />
              </ListItem>
            </List>

            <BlockTitle style={{ marginTop: '8px', marginBottom: '6px' }}>Đơn vị</BlockTitle>
            <div className="fm-cat-chip-grid">
              {INGREDIENT_UNIT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={
                    ingUnit === opt.id ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'
                  }
                  onClick={() => setIngUnit(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <BlockTitle style={{ marginTop: '10px', marginBottom: '6px' }}>
              Nhóm đơn vị thân thuộc
            </BlockTitle>
            <div className="fm-cat-chip-grid">
              {UNIT_CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={
                    ingUnitCategory === opt.id
                      ? 'fm-day-toggle-pill is-active'
                      : 'fm-day-toggle-pill'
                  }
                  onClick={() => setIngUnitCategory(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <BlockTitle style={{ marginTop: '10px', marginBottom: '6px' }}>Nhóm đi chợ</BlockTitle>
            <div className="fm-cat-chip-grid">
              {GROCERY_CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={
                    ingGroceryCategory === opt.id
                      ? 'fm-day-toggle-pill is-active'
                      : 'fm-day-toggle-pill'
                  }
                  onClick={() => setIngGroceryCategory(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <Block style={{ marginTop: '10px' }}>
              <button
                type="button"
                className="fm-btn-soft"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={handleAddIngredient}
              >
                <PlusTinyIcon size={15} />
                <span>Thêm nguyên liệu</span>
              </button>
            </Block>

            <Block style={{ marginTop: '16px' }}>
              <button
                type="button"
                className="button button-fill button-round button-large"
                onClick={handleSave}
              >
                Lưu món ăn
              </button>

              {editingEntry?.origin === 'default' &&
                (editingEntry.isOverridden || editingEntry.isDeleted) && (
                  <button
                    type="button"
                    className="fm-btn-soft"
                    style={{ width: '100%', marginTop: '10px', justifyContent: 'center' }}
                    onClick={handleRestoreCurrentDefault}
                  >
                    <RefreshIcon size={15} />
                    <span>Khôi phục mặc định</span>
                  </button>
                )}

              {editingEntry !== null && (
                <button
                  type="button"
                  className="fm-btn-danger-soft"
                  style={{ width: '100%', marginTop: '10px', justifyContent: 'center' }}
                  onClick={handleRequestDelete}
                >
                  <BanCircleIcon size={15} />
                  <span>Xóa món ăn này</span>
                </button>
              )}
            </Block>
          </PageContent>
        )}
        </Sheet>
      </SheetPortal>
    </>
  );
}

export default CustomFoodsPage;
