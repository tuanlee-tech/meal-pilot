import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Block,
  BlockTitle,
  f7,
  List,
  ListInput,
  ListItem,
  PageContent,
  Sheet,
} from 'framework7-react';
import { m } from 'motion/react';
import { processMealImageFile } from '../../adapters/web-meal-image-processor';
import { SubpageHeader, type SubpageRouterLike } from '../../components/layout/LazySubpage';
import {
  ArrowRightIcon,
  BanCircleIcon,
  CameraImageIcon,
  CheckPopIcon,
  ChevronLeftIcon,
  CloseXIcon,
  EditPenIcon,
  FlagReportIcon,
  MenuPlateIcon,
  PlusTinyIcon,
  RefreshIcon,
  SearchGlassIcon,
  SegmentedTabs,
  SheetPortal,
  TrashIcon,
} from '../../components/ui';
import {
  AUTH_CONSTANTS,
  COMMUNITY_CATALOG_CONSTANTS,
  CUSTOM_FOOD_CONSTANTS,
  MEAL_IMAGE_CONSTANTS,
} from '../../config/constants';
import { widgetContainerVariants, widgetItemVariants } from '../../config/motion';
import { DiscardChangesDialog } from '../../components/ui/DiscardChangesDialog';
import { useFormSheetSwipeGuard } from '../../components/ui/useFormSheetSwipeGuard';
import {
  computeCommunityFoodNutritionDiff,
  resolveEffectivePublicProfile,
  type CommunityFoodPayload,
} from '../../core/community-catalog';
import {
  isFoodFormDirty,
  type FoodFormSnapshot,
} from '../../core/form-sheet-dirty';
import { type CustomFoodIngredientRef } from '../../core/custom-food';
import { inferIngredientScalable } from '../../core/food-catalog';
import {
  formatIngredientRefLabel,
  getIngredientMarketUnitLabel,
} from '../../core/ingredient-catalog';
import { isLocalMealMediaRef, resolveMealImageAttrs } from '../../core/meal-image';
import { formatMacroGrams } from '../../core/unit-converter';
import { IngredientThumbnail } from '../grocery/IngredientThumbnail';
import {
  DEFAULT_MEAL_IMAGE_BY_ID,
  useLocalMealImageResolver,
} from '../meal-plan/useResolvedMealImage';
import type {
  CatalogFoodEntry,
  CatalogIngredient,
  FoodIngredient,
  GroceryCategory,
  IngredientUnit,
  IngredientUnitCategory,
} from '../../types/domain';
import {
  buildEditingCatalogMap,
  buildQuickIngredientDraft,
  computeSelectedIngredientsPreview,
  formatCatalogIngredientMeta,
  GROCERY_CATEGORY_OPTIONS,
  INGREDIENT_UNIT_OPTIONS,
  UNIT_CATEGORY_OPTIONS,
  useCustomFoods,
  type FoodCatalogStoreActions,
} from './useCustomFoods';
import { ContributorByline } from './ContributorByline';
import { CommunityReportSheet, type CommunityReportTarget } from './CommunityReportSheet';

interface CustomFoodsPageProps {
  f7router?: SubpageRouterLike;
  actionsOverride?: Partial<FoodCatalogStoreActions>;
  processImageOverride?: typeof processMealImageFile;
}

type PendingImageAction =
  | { kind: 'keep' }
  | { kind: 'replace'; blob: Blob; previewUrl: string; bytes: number }
  | { kind: 'reset' };

interface SelectedDishIngredient {
  ingredientId: string;
  amountInput: string;
  scalable: boolean;
  portionNote?: string;
}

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
const CATALOG_SECTION_OPTIONS: ReadonlyArray<{ id: 'personal' | 'community'; label: string }> = [
  { id: 'personal', label: 'Kho cá nhân' },
  { id: 'community', label: 'Cộng đồng' },
];

function parseOptionalNumber(raw: string, fallback: number): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return fallback;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function CatalogFoodThumb({
  imageUrl,
  alt,
}: {
  imageUrl?: string;
  alt: string;
  slot?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  if (!imageUrl || failed) {
    return (
      <span
        className="fm-catalog-thumb-fallback"
        style={{ background: 'var(--fm-surface-subtle)', color: 'var(--fm-text-muted)' }}
      >
        <MenuPlateIcon size={18} />
      </span>
    );
  }

  return (
    <img
      {...resolveMealImageAttrs(imageUrl, { kind: 'thumbnail' })}
      alt={alt}
      className="fm-catalog-thumb"
      onError={() => setFailed(true)}
    />
  );
}

export function CustomFoodsPage({
  f7router,
  actionsOverride,
  processImageOverride = processMealImageFile,
}: CustomFoodsPageProps) {
  const {
    customFoods,
    authUser,
    authScope,
    publicProfile,
    publishedCommunityFoods,
    filteredCommunityFoods,
    communityLoading,
    communityStatus,
    communityQuery,
    setCommunityQuery,
    addedCommunityIdSet,
    reportedCommunityFoodIdSet,
    hasCheckableCommunityRefs,
    getCommunityLifecycleStatus,
    getCommunityLatestVersion,
    savePublicProfile,
    refreshCommunityFoods,
    checkCommunityFoodUpdates,
    fetchCommunityFoodVersion,
    applyCommunityFoodUpdate,
    addCommunityFoodToPool,
    removeCommunityFoodFromPool,
    reportCommunityItem,
    showToast,
    requestAuthPrompt,
    catalogById,
    filteredCatalogIngredients,
    ingSearchQuery,
    setIngSearchQuery,
    filteredEntries,
    counts,
    query,
    setQuery,
    originFilter,
    setOriginFilter,
    showDeleted,
    setShowDeleted,
    addCustomFood,
    saveFoodEdit,
    deleteFoodEntry,
    restoreDefaultFood,
    restoreAllDefaultFoods,
    setFoodCustomImage,
    resetFoodImage,
    addCatalogIngredient,
    setIngredientImage,
  } = useCustomFoods(actionsOverride);

  const resolveCatalogImage = useLocalMealImageResolver(filteredEntries.map((e) => e.item));
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const ingImageInputRef = useRef<HTMLInputElement | null>(null);

  const [sheetOpened, setSheetOpened] = useState(false);
  const [editingEntry, setEditingEntry] = useState<CatalogFoodEntry | null>(null);
  const [communityDetailEntry, setCommunityDetailEntry] = useState<CatalogFoodEntry | null>(null);
  const [updateCompare, setUpdateCompare] = useState<{
    entry: CatalogFoodEntry;
    targetVersion: number;
    status: 'loading' | 'ready' | 'error';
    nextPayload?: CommunityFoodPayload;
    error?: string;
  } | null>(null);
  const [sheetMode, setSheetMode] = useState<'dish' | 'quick_ingredient'>('dish');
  const [catalogSection, setCatalogSection] = useState<'personal' | 'community'>('personal');
  const [shareToCommunity, setShareToCommunity] = useState(false);
  const [displayNameDialogOpen, setDisplayNameDialogOpen] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [displayNameError, setDisplayNameError] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<CommunityReportTarget | null>(null);
  const [reportSubmitting, setReportSubmitting] = useState(false);

  const isGuestMode = !authUser || authScope === AUTH_CONSTANTS.GUEST_SCOPE;

  const [name, setName] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [prepNote, setPrepNote] = useState('');
  const [selectedIngredients, setSelectedIngredients] = useState<SelectedDishIngredient[]>([]);
  const [pendingImageAction, setPendingImageAction] = useState<PendingImageAction>({ kind: 'keep' });
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Quick-create ingredient inline state
  const [newIngName, setNewIngName] = useState('');
  const [newIngUnit, setNewIngUnit] = useState<IngredientUnit>('g');
  const [newIngCal, setNewIngCal] = useState('');
  const [newIngProtein, setNewIngProtein] = useState('');
  const [newIngCarbs, setNewIngCarbs] = useState('');
  const [newIngFat, setNewIngFat] = useState('');
  const [newIngPriceDigits, setNewIngPriceDigits] = useState('');
  const [newIngGroceryCat, setNewIngGroceryCat] = useState<GroceryCategory>('meat_seafood');
  const [newIngUnitCat, setNewIngUnitCat] = useState<IngredientUnitCategory>('protein_meat');
  const [newIngUsedAmount, setNewIngUsedAmount] = useState('100');
  const [newIngPendingImg, setNewIngPendingImg] = useState<{ blob: Blob; previewUrl: string } | null>(null);
  const [newIngError, setNewIngError] = useState<string | null>(null);

  const createEmptyFoodFormSnapshot = (): FoodFormSnapshot => ({
    name: '',
    videoUrl: '',
    prepNote: '',
    selectedIngredients: [],
    pendingImageKind: 'keep',
    shareToCommunity: false,
    quickIngredient: {
      name: '',
      unit: 'g',
      cal: '',
      protein: '',
      carbs: '',
      fat: '',
      priceDigits: '',
      groceryCategory: 'meat_seafood',
      unitCategory: 'protein_meat',
      usedAmount: '100',
      hasPendingImage: false,
    },
  });

  const [initialFormSnapshot, setInitialFormSnapshot] = useState<FoodFormSnapshot>(
    createEmptyFoodFormSnapshot,
  );

  useEffect(() => {
    return () => {
      if (pendingImageAction.kind === 'replace') {
        safeRevokeObjectUrl(pendingImageAction.previewUrl);
      }
    };
  }, [pendingImageAction]);

  useEffect(() => {
    return () => {
      if (newIngPendingImg) {
        safeRevokeObjectUrl(newIngPendingImg.previewUrl);
      }
    };
  }, [newIngPendingImg]);

  const effectiveCatalogById = useMemo(
    () => buildEditingCatalogMap(catalogById, editingEntry),
    [catalogById, editingEntry],
  );

  const resolvedDishPreview = useMemo(
    () => computeSelectedIngredientsPreview(selectedIngredients, effectiveCatalogById),
    [selectedIngredients, effectiveCatalogById],
  );

  const resetQuickIngredientForm = () => {
    setNewIngName('');
    setNewIngUnit('g');
    setNewIngCal('');
    setNewIngProtein('');
    setNewIngCarbs('');
    setNewIngFat('');
    setNewIngPriceDigits('');
    setNewIngGroceryCat('meat_seafood');
    setNewIngUnitCat('protein_meat');
    setNewIngUsedAmount('100');
    setNewIngPendingImg((prev) => {
      if (prev) safeRevokeObjectUrl(prev.previewUrl);
      return null;
    });
    setNewIngError(null);
  };

  const resetForm = () => {
    setEditingEntry(null);
    setSheetMode('dish');
    setName('');
    setVideoUrl('');
    setPrepNote('');
    setSelectedIngredients([]);
    setIngSearchQuery('');
    resetQuickIngredientForm();
    setPendingImageAction((prev) => {
      if (prev.kind === 'replace') safeRevokeObjectUrl(prev.previewUrl);
      return { kind: 'keep' };
    });
    setIsProcessingImage(false);
    setErrorMessage(null);
    setShareToCommunity(false);
    setDisplayNameDialogOpen(false);
    setDisplayNameDraft('');
    setDisplayNameError(null);
    setInitialFormSnapshot(createEmptyFoodFormSnapshot());
  };

  const handleOpenSheet = () => {
    resetForm();
    setSheetOpened(true);
  };

  const handleOpenEditSheet = (entry: CatalogFoodEntry) => {
    const { item } = entry;
    const nextSelectedIngredients = item.ingredients.map((ing) => ({
      ingredientId: ing.ingredientId,
      amountInput: String(ing.baseAmount),
      scalable: inferIngredientScalable(ing),
      portionNote: ing.portionNote,
    }));
    const meta = publishedCommunityFoods[item.id];
    const nextShare = Boolean(
      entry.origin === 'custom' &&
        meta?.isShared &&
        authUser &&
        meta.ownerId === authUser.id,
    );
    setEditingEntry(entry);
    setSheetMode('dish');
    setName(item.name);
    setVideoUrl(item.videoUrl ?? '');
    setPrepNote(item.prepNote);
    setSelectedIngredients(nextSelectedIngredients);
    setIngSearchQuery('');
    resetQuickIngredientForm();
    setPendingImageAction((prev) => {
      if (prev.kind === 'replace') safeRevokeObjectUrl(prev.previewUrl);
      return { kind: 'keep' };
    });
    setIsProcessingImage(false);
    setErrorMessage(null);
    setShareToCommunity(nextShare);
    setInitialFormSnapshot({
      name: item.name,
      videoUrl: item.videoUrl ?? '',
      prepNote: item.prepNote,
      selectedIngredients: nextSelectedIngredients.map((sel) => ({
        ingredientId: sel.ingredientId,
        amountInput: sel.amountInput,
        scalable: sel.scalable,
      })),
      pendingImageKind: 'keep',
      shareToCommunity: nextShare,
      quickIngredient: createEmptyFoodFormSnapshot().quickIngredient,
    });
    setSheetOpened(true);
  };

  const isFoodFormModified =
    sheetOpened &&
    isFoodFormDirty(initialFormSnapshot, {
      name,
      videoUrl,
      prepNote,
      selectedIngredients: selectedIngredients.map((sel) => ({
        ingredientId: sel.ingredientId,
        amountInput: sel.amountInput,
        scalable: sel.scalable,
      })),
      pendingImageKind: pendingImageAction.kind,
      shareToCommunity,
      quickIngredient: {
        name: newIngName,
        unit: newIngUnit,
        cal: newIngCal,
        protein: newIngProtein,
        carbs: newIngCarbs,
        fat: newIngFat,
        priceDigits: newIngPriceDigits,
        groceryCategory: newIngGroceryCat,
        unitCategory: newIngUnitCat,
        usedAmount: newIngUsedAmount,
        hasPendingImage: Boolean(newIngPendingImg),
      },
    });

  const {
    sheetRef: foodSheetRef,
    confirmDiscardOpen: foodConfirmDiscardOpen,
    handleSheetOpen: handleFoodSheetOpen,
    handleKeepEditing: handleKeepEditingFoodForm,
    handleConfirmDiscard: handleConfirmDiscardFoodForm,
    closeSheetInstance: closeFoodSheetInstance,
  } = useFormSheetSwipeGuard({
    opened: sheetOpened,
    isDirty: isFoodFormModified,
    sheetSelector: SHEET_SELECTOR,
    disabled: displayNameDialogOpen,
    onDiscard: () => {
      resetForm();
      closeFoodSheetInstance();
      setSheetOpened(false);
    },
  });

  const handleCloseSheet = () => {
    closeFoodSheetInstance();
    setSheetOpened(false);
  };

  const handleSelectCatalogIngredient = (cat: CatalogIngredient) => {
    if (selectedIngredients.some((s) => s.ingredientId === cat.id)) {
      return;
    }
    const defaultAmount = cat.unit === 'piece' ? '1' : '100';
    setSelectedIngredients((prev) => [
      ...prev,
      {
        ingredientId: cat.id,
        amountInput: defaultAmount,
        scalable: cat.scalable,
      },
    ]);
    setErrorMessage(null);
  };

  const handleChangeSelectedAmount = (index: number, nextValue: string) => {
    setSelectedIngredients((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, amountInput: nextValue } : item)),
    );
  };

  const handleRemoveIngredient = (index: number) => {
    setSelectedIngredients((prev) => prev.filter((_, idx) => idx !== index));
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

  const handlePickQuickIngImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNewIngError(null);
    try {
      const processed = await processImageOverride(file);
      const previewUrl = safeCreateObjectUrl(processed.blob);
      setNewIngPendingImg((prev) => {
        if (prev) safeRevokeObjectUrl(prev.previewUrl);
        return { blob: processed.blob, previewUrl };
      });
    } catch (err) {
      setNewIngError(
        err instanceof Error ? err.message : 'Không thể xử lý ảnh. Vui lòng thử lại.',
      );
    }
  };

  const handleCreateQuickIngredient = async () => {
    setNewIngError(null);
    const usedAmount = parseOptionalNumber(newIngUsedAmount, Number.NaN);
    if (!Number.isFinite(usedAmount) || usedAmount <= 0) {
      setNewIngError('Định lượng dùng trong món phải lớn hơn 0');
      return;
    }
    const draft = buildQuickIngredientDraft({
      name: newIngName,
      unit: newIngUnit,
      caloriesInput: newIngCal,
      proteinInput: newIngProtein,
      carbsInput: newIngCarbs,
      fatInput: newIngFat,
      priceDigits: newIngPriceDigits,
      unitCategory: newIngUnitCat,
      groceryCategory: newIngGroceryCat,
    });

    const res = addCatalogIngredient(draft);
    if (!res.ok) {
      setNewIngError(res.error);
      return;
    }

    if (newIngPendingImg) {
      await setIngredientImage(res.item.id, newIngPendingImg.blob, { silent: true });
    }

    setSelectedIngredients((prev) => [
      ...prev,
      {
        ingredientId: res.item.id,
        amountInput: String(usedAmount),
        scalable: res.item.scalable,
      },
    ]);
    resetQuickIngredientForm();
    setSheetMode('dish');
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
    const ingredientRefs: CustomFoodIngredientRef[] = selectedIngredients.map((sel) => ({
      ingredientId: sel.ingredientId,
      baseAmount: parseOptionalNumber(sel.amountInput, Number.NaN),
      scalable: sel.scalable,
      ...(sel.portionNote ? { portionNote: sel.portionNote } : {}),
    }));

    const draft = {
      name,
      videoUrl,
      prepNote,
      ingredients: ingredientRefs,
      ...(editingEntry === null || editingEntry.origin === 'custom'
        ? { shareToCommunity }
        : {}),
    };

    const hasDeferredImageAction =
      (editingEntry === null || editingEntry.origin === 'custom') &&
      pendingImageAction.kind !== 'keep';

    const result = editingEntry
      ? saveFoodEdit(editingEntry, draft, { deferCommunitySync: hasDeferredImageAction })
      : addCustomFood(draft, { deferCommunitySync: hasDeferredImageAction });

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    const communitySyncMode = hasDeferredImageAction ? 'flush' : 'publish';
    if (pendingImageAction.kind === 'replace') {
      await setFoodCustomImage(result.item.id, pendingImageAction.blob, {
        silent: true,
        communitySync: communitySyncMode,
      });
    } else if (pendingImageAction.kind === 'reset') {
      await resetFoodImage(result.item.id, {
        silent: true,
        communitySync: communitySyncMode,
      });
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
    const res = savePublicProfile(displayNameDraft);
    if (!res.ok) {
      setDisplayNameError(res.error);
      return;
    }
    setDisplayNameDialogOpen(false);
    setDisplayNameError(null);
    setShareToCommunity(true);
  };

  useEffect(() => {
    if (catalogSection === 'community' && !isGuestMode) {
      void refreshCommunityFoods();
    }
  }, [catalogSection, isGuestMode, authUser?.id, authScope, refreshCommunityFoods]);

  useEffect(() => {
    if (!isGuestMode && hasCheckableCommunityRefs) {
      void checkCommunityFoodUpdates();
    }
  }, [isGuestMode, hasCheckableCommunityRefs, authUser?.id, authScope, checkCommunityFoodUpdates]);

  const handleOpenUpdateComparison = async (entry: CatalogFoodEntry) => {
    const ref = entry.communityRef;
    if (!ref) return;
    const targetVersion = getCommunityLatestVersion(ref.communityId) ?? ref.pinnedVersion + 1;
    setUpdateCompare({ entry, targetVersion, status: 'loading' });
    const res = await fetchCommunityFoodVersion(ref.communityId, targetVersion);
    setUpdateCompare((prev) => {
      if (!prev || prev.entry.communityRef?.communityId !== ref.communityId) {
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

  const handleCloseUpdateSheet = () => {
    try {
      f7?.sheet?.close('.fm-community-update-sheet');
    } catch {
      // Ignore in test environment
    }
    setUpdateCompare(null);
  };

  const handleSelectCatalogSection = (nextSection: 'personal' | 'community') => {
    setCatalogSection(nextSection);
  };

  const showEmptyCustomCallout =
    customFoods.length === 0 &&
    originFilter !== 'default' &&
    originFilter !== 'community' &&
    query.trim().length === 0;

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

      <m.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        <div className="fm-seg-wrap" style={{ paddingTop: '8px' }}>
          <SegmentedTabs
            options={CATALOG_SECTION_OPTIONS}
            value={catalogSection}
            onChange={handleSelectCatalogSection}
            layoutGroupId="custom-foods-section-tabs"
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
                  Đăng nhập tài khoản để duyệt, tìm kiếm và thêm món từ cộng đồng về Kho món của bạn.
                </p>
                <button
                  type="button"
                  className="fm-cta-pill"
                  onClick={requestAuthPrompt}
                >
                  Đăng nhập
                </button>
              </div>
            ) : communityStatus === 'offline' ? (
              <div className="fm-bento-card fm-community-empty-card">
                <div className="fm-community-empty-title">
                  {COMMUNITY_CATALOG_CONSTANTS.OFFLINE_BROWSE_TITLE}
                </div>
                <p className="fm-community-empty-sub">
                  {COMMUNITY_CATALOG_CONSTANTS.OFFLINE_BROWSE_MESSAGE}
                </p>
                <button
                  type="button"
                  className="fm-btn-soft"
                  onClick={() => void refreshCommunityFoods()}
                >
                  <RefreshIcon size={14} />
                  <span>Thử tải lại</span>
                </button>
              </div>
            ) : communityStatus === 'error' && filteredCommunityFoods.length === 0 ? (
              <div className="fm-bento-card fm-community-empty-card">
                <div className="fm-community-empty-title">Không thể tải danh sách Cộng đồng</div>
                <p className="fm-community-empty-sub">
                  Đã có sự cố khi kết nối. Vui lòng thử lại sau ít phút.
                </p>
                <button
                  type="button"
                  className="fm-btn-soft"
                  onClick={() => void refreshCommunityFoods()}
                >
                  <RefreshIcon size={14} />
                  <span>Thử tải lại</span>
                </button>
              </div>
            ) : (
              <>
                <div className="fm-catalog-toolbar">
                  <div className="fm-search-wrap">
                    <div className="fm-search-box">
                      <SearchGlassIcon size={16} />
                      <input
                        type="text"
                        className="fm-search-input"
                        value={communityQuery}
                        onChange={(e) => setCommunityQuery(e.target.value)}
                        placeholder="Tìm tên món cộng đồng..."
                        aria-label="Tìm món trong Cộng đồng"
                      />
                      {communityQuery.length > 0 && (
                        <button
                          type="button"
                          aria-label="Xóa từ khóa tìm món cộng đồng"
                          className="fm-search-clear"
                          onClick={() => setCommunityQuery('')}
                        >
                          <CloseXIcon size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {communityLoading && filteredCommunityFoods.length === 0 ? (
                  <div
                    className="fm-bento-card"
                    style={{ textAlign: 'center', padding: '24px 18px', color: 'var(--fm-text-muted)' }}
                  >
                    Đang tải món cộng đồng...
                  </div>
                ) : filteredCommunityFoods.length === 0 ? (
                  <div
                    className="fm-bento-card"
                    style={{ textAlign: 'center', padding: '24px 18px', color: 'var(--fm-text-muted)' }}
                  >
                    {communityQuery.trim().length > 0
                      ? 'Không tìm thấy món cộng đồng phù hợp.'
                      : 'Chưa có món ăn nào được chia sẻ trong Cộng đồng.'}
                  </div>
                ) : (
                  <>
                    <BlockTitle>Mới nhất ({filteredCommunityFoods.length})</BlockTitle>
                    <List className="fm-catalog-list fm-community-list" mediaList strongIos outlineIos insetIos dividersIos>
                      {filteredCommunityFoods.map((item) => {
                        const isMine = Boolean(authUser && item.ownerId === authUser.id);
                        const isAdded = addedCommunityIdSet.has(item.communityId);
                        const isReported = reportedCommunityFoodIdSet.has(item.communityId);
                        const macroLine = `Đạm ${item.payload.baseProtein}g | Tinh bột ${item.payload.baseCarbs}g | Béo ${item.payload.baseFat}g`;
                        return (
                          <ListItem
                            key={item.communityId}
                            title={item.payload.name}
                            subtitle={macroLine}
                          >
                            <CatalogFoodThumb
                              slot="media"
                              imageUrl={item.payload.imageUrl}
                              alt={item.payload.name}
                            />
                            <span slot="after" className="fm-catalog-kcal tabular-nums">
                              {item.payload.baseCalories} kcal
                            </span>
                            <div slot="text" className="fm-community-card-footer">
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
                                        aria-label={`Đã có trong kho: ${item.payload.name}`}
                                      >
                                        <CheckPopIcon size={12} />
                                        <span>Đã có trong kho</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="fm-community-add-btn is-primary"
                                        aria-label={`Thêm vào Kho món: ${item.payload.name}`}
                                        onClick={() => addCommunityFoodToPool(item)}
                                      >
                                        <PlusTinyIcon size={12} />
                                        <span>Thêm vào Kho món</span>
                                      </button>
                                    )}
                                    {isReported ? (
                                      <button
                                        type="button"
                                        disabled
                                        className="fm-community-report-btn is-reported"
                                        aria-label={`Đã báo cáo: ${item.payload.name}`}
                                      >
                                        <FlagReportIcon size={12} />
                                        <span>Đã báo cáo</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="fm-community-report-btn"
                                        aria-label={`Báo cáo: ${item.payload.name}`}
                                        onClick={() =>
                                          setReportTarget({
                                            targetType: 'food',
                                            targetId: item.communityId,
                                            ownerId: item.ownerId,
                                            name: item.payload.name,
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
                          </ListItem>
                        );
                      })}
                    </List>
                  </>
                )}
              </>
            )}
          </div>
        ) : (
          <>
        <m.div className="fm-catalog-toolbar" variants={widgetItemVariants}>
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
            {counts.communityCount > 0 && (
              <button
                type="button"
                className={`fm-day-toggle-pill ${originFilter === 'community' ? 'is-active' : ''}`}
                onClick={() => setOriginFilter('community')}
              >
                Từ cộng đồng ({counts.communityCount})
              </button>
            )}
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
        </m.div>

        {counts.hasDefaultModifications && (
          <m.div className="fm-catalog-restore-banner" variants={widgetItemVariants}>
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
          </m.div>
        )}

        {showEmptyCustomCallout && (
          <m.div variants={widgetItemVariants}>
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
                  Tự thêm món quen thuộc từ Kho nguyên liệu hoặc chạm vào bất kỳ món mặc định nào bên dưới để tùy chỉnh.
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
          </m.div>
        )}

        <m.div variants={widgetItemVariants}>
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
                  const isCommunityOrigin = entry.origin === 'community';
                  const originLabel = entry.isDeleted
                    ? 'Đã xóa'
                    : isCommunityOrigin
                      ? 'Cộng đồng'
                      : entry.origin === 'custom'
                        ? 'Món của tôi'
                        : entry.isOverridden
                          ? 'Đã sửa'
                          : 'Mặc định';
                  const originClass = entry.isDeleted
                    ? 'is-deleted'
                    : isCommunityOrigin
                      ? 'is-yours'
                      : entry.origin === 'custom'
                        ? 'is-custom'
                        : entry.isOverridden
                          ? 'is-overridden'
                          : 'is-default';
                  const macroLine = `Đạm ${entry.item.baseProtein}g | Tinh bột ${entry.item.baseCarbs}g | Béo ${entry.item.baseFat}g`;

                  const resolvedListImage = resolveCatalogImage(entry.item.id, entry.item.imageUrl);
                  const mediaEl = (
                    <CatalogFoodThumb
                      slot="media"
                      imageUrl={resolvedListImage}
                      alt={entry.item.name}
                    />
                  );

                  const lifecycle =
                    isCommunityOrigin && entry.communityRef
                      ? getCommunityLifecycleStatus(entry.communityRef)
                      : null;
                  const tagsEl = (
                    <div slot="text" className="fm-catalog-tags">
                      <span className={`fm-catalog-tag ${originClass}`}>{originLabel}</span>
                      <span className="fm-catalog-tag is-slot">
                        {entry.item.ingredients.length} nguyên liệu
                      </span>
                      {lifecycle === 'update-available' && (
                        <button
                          type="button"
                          className="fm-community-update-pill"
                          aria-label={`Có bản cập nhật: ${entry.item.name}`}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            void handleOpenUpdateComparison(entry);
                          }}
                        >
                          <span className="fm-community-update-dot" aria-hidden="true" />
                          <span>Có bản cập nhật</span>
                        </button>
                      )}
                      {lifecycle === 'removed' && (
                        <span className="fm-catalog-tag is-removed">Tác giả đã gỡ</span>
                      )}
                      {isCommunityOrigin && entry.communityRef && (
                        <ContributorByline
                          displayName={entry.communityRef.contributorName}
                          avatarUrl={entry.communityRef.contributorAvatarUrl}
                        />
                      )}
                      {entry.origin === 'custom' && entry.item.forkedFrom && (
                        <ContributorByline
                          prefix="dựa trên món của"
                          displayName={entry.item.forkedFrom.contributorName}
                          avatarUrl={entry.item.forkedFrom.contributorAvatarUrl}
                        />
                      )}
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
                        if (entry.origin === 'community') {
                          setCommunityDetailEntry(entry);
                          return;
                        }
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
                  className="fm-btn-primary"
                  onClick={handleOpenSheet}
                >
                  Thêm món mới
                </button>
              </Block>
            </>
          )}
        </m.div>
          </>
        )}
      </m.div>

      <SheetPortal>
        <Sheet
          ref={foodSheetRef}
          className="fm-add-custom-food-sheet"
          containerEl=".framework7-root"
          opened={sheetOpened}
          onSheetOpen={handleFoodSheetOpen}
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
            {sheetMode === 'quick_ingredient' ? (
              <>
                <button
                  type="button"
                  aria-label="Quay lại món ăn"
                  className="fm-icon-btn"
                  onClick={() => setSheetMode('dish')}
                >
                  <ChevronLeftIcon size={18} />
                </button>
                <h2 className="fm-sheet-title">Tạo nguyên liệu mới</h2>
              </>
            ) : (
              <h2 className="fm-sheet-title">
                {editingEntry
                  ? editingEntry.origin === 'default'
                    ? 'Tùy chỉnh món mặc định'
                    : editingEntry.origin === 'community'
                      ? 'Chỉnh sửa thành bản riêng'
                      : 'Sửa món ăn'
                  : 'Thêm món ăn mới'}
              </h2>
            )}
            <button
              type="button"
              aria-label="Đóng biểu mẫu món ăn"
              className="fm-sheet-close"
              onClick={handleCloseSheet}
            >
              <CloseXIcon />
            </button>
          </div>

          {sheetOpened && sheetMode === 'quick_ingredient' && (
            <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
              <div className="fm-ing-photo-row">
                <div className="fm-ing-photo-preview">
                  {newIngPendingImg?.previewUrl ? (
                    <img
                      src={newIngPendingImg.previewUrl}
                      alt={newIngName || 'Ảnh nguyên liệu mới'}
                      className="fm-ing-thumb-img"
                    />
                  ) : (
                    <CameraImageIcon size={22} />
                  )}
                </div>
                <div className="fm-ing-photo-actions">
                  <input
                    ref={ingImageInputRef}
                    type="file"
                    accept={MEAL_IMAGE_CONSTANTS.CUSTOM_ACCEPTED_MIME_TYPES}
                    aria-label="Chọn ảnh cho nguyên liệu mới"
                    style={{ display: 'none' }}
                    onChange={(e) => void handlePickQuickIngImage(e)}
                  />
                  <button
                    type="button"
                    className="fm-btn-soft"
                    onClick={() => ingImageInputRef.current?.click()}
                  >
                    <CameraImageIcon size={15} />
                    <span>Chọn / Chụp ảnh</span>
                  </button>
                </div>
              </div>

              <List strongIos outlineIos insetIos dividersIos>
                <ListInput
                  inputId="quick-ing-name"
                  label="Tên nguyên liệu"
                  type="text"
                  placeholder="VD: Cá hồi Na Uy, Bơ sáp..."
                  value={newIngName}
                  onInput={(e) => setNewIngName((e.target as HTMLInputElement).value)}
                />
                <ListInput
                  inputId="quick-ing-used-amount"
                  label={`Định lượng dùng trong món (${newIngUnit === 'piece' ? 'quả/cái' : newIngUnit})`}
                  type="text"
                  inputmode="decimal"
                  placeholder="100"
                  value={newIngUsedAmount}
                  onInput={(e) => setNewIngUsedAmount((e.target as HTMLInputElement).value)}
                />
                <ListInput
                  inputId="quick-ing-price"
                  label={`Đơn giá mỗi 1 ${getIngredientMarketUnitLabel(newIngUnit, newIngUnitCat)} (VNĐ)`}
                  type="text"
                  inputmode="numeric"
                  placeholder="120.000"
                  value={newIngPriceDigits ? Number(newIngPriceDigits).toLocaleString('vi-VN') : ''}
                  onInput={(e) => {
                    const digits = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 9);
                    setNewIngPriceDigits(digits);
                  }}
                />
              </List>

              <BlockTitle style={{ marginTop: '4px', marginBottom: '6px' }}>Đơn vị tính</BlockTitle>
              <div className="fm-cat-chip-grid">
                {INGREDIENT_UNIT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={newIngUnit === opt.id ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'}
                    onClick={() => {
                      setNewIngUnit(opt.id);
                      setNewIngUsedAmount(opt.id === 'piece' ? '1' : '100');
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <BlockTitle style={{ marginTop: '12px', marginBottom: '6px' }}>
                Dinh dưỡng trên {formatIngredientRefLabel(newIngUnit)}
              </BlockTitle>
              <div className="fm-ing-macro-grid">
                <label className="fm-ing-macro-field">
                  <span>Calo (kcal)</span>
                  <input
                    id="quick-ing-cal"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={newIngCal}
                    onChange={(e) => setNewIngCal(e.target.value)}
                  />
                </label>
                <label className="fm-ing-macro-field">
                  <span>Đạm (g)</span>
                  <input
                    id="quick-ing-protein"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={newIngProtein}
                    onChange={(e) => setNewIngProtein(e.target.value)}
                  />
                </label>
                <label className="fm-ing-macro-field">
                  <span>Tinh bột (g)</span>
                  <input
                    id="quick-ing-carbs"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={newIngCarbs}
                    onChange={(e) => setNewIngCarbs(e.target.value)}
                  />
                </label>
                <label className="fm-ing-macro-field">
                  <span>Chất béo (g)</span>
                  <input
                    id="quick-ing-fat"
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={newIngFat}
                    onChange={(e) => setNewIngFat(e.target.value)}
                  />
                </label>
              </div>

              <BlockTitle style={{ marginTop: '12px', marginBottom: '6px' }}>Nhóm đi chợ</BlockTitle>
              <div className="fm-cat-chip-grid">
                {GROCERY_CATEGORY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={
                      newIngGroceryCat === opt.id ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'
                    }
                    onClick={() => setNewIngGroceryCat(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <BlockTitle style={{ marginTop: '12px', marginBottom: '6px' }}>
                Nhóm đơn vị hiển thị
              </BlockTitle>
              <div className="fm-cat-chip-grid">
                {UNIT_CATEGORY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={
                      newIngUnitCat === opt.id ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'
                    }
                    onClick={() => setNewIngUnitCat(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {newIngError && (
                <div className="fm-ing-form-error" role="alert">
                  {newIngError}
                </div>
              )}

              <Block style={{ marginTop: '14px' }}>
                <button
                  type="button"
                  className="fm-btn-primary"
                  onClick={() => void handleCreateQuickIngredient()}
                >
                  Lưu nguyên liệu &amp; Thêm vào món
                </button>
              </Block>
            </PageContent>
          )}

          {sheetOpened && sheetMode === 'dish' && (
            <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
              {editingEntry?.origin === 'community' && (
                <div className="fm-community-fork-banner">
                  Lưu thay đổi sẽ tạo bản riêng trong Kho món của bạn, giữ ghi nguồn tác giả và ngừng nhận cập nhật.
                </div>
              )}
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

                return (
                  <div className="fm-food-image-picker-card">
                    <div
                      className="fm-food-image-preview"
                      style={
                        !formPreviewUrl
                          ? { background: 'var(--fm-surface-subtle)', color: 'var(--fm-text-muted)' }
                          : undefined
                      }
                    >
                      {formPreviewUrl ? (
                        <img
                          src={formPreviewUrl}
                          alt={name.trim() || editingEntry?.item.name || 'Ảnh món ăn'}
                        />
                      ) : (
                        <MenuPlateIcon size={24} />
                      )}
                    </div>

                    <div className="fm-food-image-picker-body">
                      <div className="fm-food-image-picker-title">Ảnh món ăn</div>
                      <div className="fm-food-image-picker-sub">
                        {pendingImageAction.kind === 'replace'
                          ? 'Ảnh mới đã sẵn sàng'
                          : hasCustomOrPendingImage
                            ? 'Đang dùng ảnh của bạn'
                            : 'Chọn ảnh từ thiết bị cho món ăn này'}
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

              <div className="fm-food-macro-summary-card" aria-label="Tổng dinh dưỡng tự tính">
                <div className="fm-food-macro-summary-head">
                  <span className="fm-food-macro-summary-title">
                    Tổng dinh dưỡng tự tính ({selectedIngredients.length} nguyên liệu)
                  </span>
                  <span className="fm-food-macro-summary-kcal tabular-nums">
                    {resolvedDishPreview.totals.baseCalories} kcal
                  </span>
                </div>
                <div className="fm-food-macro-summary-grid">
                  <div className="fm-food-macro-pill">
                    <span>Đạm</span>
                    <strong style={{ color: 'var(--fm-macro-protein)' }}>
                      {formatMacroGrams(resolvedDishPreview.totals.baseProtein)}g
                    </strong>
                  </div>
                  <div className="fm-food-macro-pill">
                    <span>Tinh bột</span>
                    <strong style={{ color: 'var(--fm-macro-carbs)' }}>
                      {formatMacroGrams(resolvedDishPreview.totals.baseCarbs)}g
                    </strong>
                  </div>
                  <div className="fm-food-macro-pill">
                    <span>Chất béo</span>
                    <strong style={{ color: 'var(--fm-macro-fat)' }}>
                      {formatMacroGrams(resolvedDishPreview.totals.baseFat)}g
                    </strong>
                  </div>
                </div>
              </div>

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
              </List>

              <BlockTitle style={{ marginTop: '10px', marginBottom: '6px' }}>
                Nguyên liệu thành phần ({selectedIngredients.length})
              </BlockTitle>
              {selectedIngredients.length > 0 && (
                <div className="fm-food-selected-ing-list" role="list">
                  {resolvedDishPreview.rows.map((row, idx) => {
                    const cat = row.ingredient;
                    const nut = row.nutrition;
                    return (
                      <div key={`${cat.id}_${idx}`} className="fm-food-selected-ing-row" role="listitem">
                        <div className="fm-food-selected-ing-top">
                          <IngredientThumbnail name={cat.name} imageUrl={cat.imageUrl} size={38} />
                          <div className="fm-food-selected-ing-info">
                            <div className="fm-food-selected-ing-name">{cat.name}</div>
                            <div className="fm-food-selected-ing-macros tabular-nums">
                              {nut.calories} kcal | Đ {formatMacroGrams(nut.proteinGrams)}g / TB{' '}
                              {formatMacroGrams(nut.carbsGrams)}g / B {formatMacroGrams(nut.fatGrams)}g
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label={`Xóa nguyên liệu ${cat.name}`}
                            className="fm-micro-icon-btn"
                            onClick={() => handleRemoveIngredient(idx)}
                          >
                            <CloseXIcon size={14} />
                          </button>
                        </div>

                        <div className="fm-food-selected-ing-controls">
                          <span className="fm-food-ing-scale-label">Định lượng</span>
                          <div className="fm-food-ing-amount-group">
                            <input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Định lượng ${cat.name}`}
                              className="fm-food-ing-amount-input tabular-nums"
                              value={selectedIngredients[idx]?.amountInput ?? String(row.amount)}
                              onChange={(e) => handleChangeSelectedAmount(idx, e.target.value)}
                            />
                            <span className="fm-food-ing-unit-label">{row.unitLabel}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <BlockTitle style={{ marginTop: '12px', marginBottom: '6px' }}>
                Chọn từ Kho nguyên liệu
              </BlockTitle>
              <div className="fm-search-wrap">
                <div className="fm-search-box">
                  <SearchGlassIcon size={16} />
                  <input
                    type="text"
                    className="fm-search-input"
                    value={ingSearchQuery}
                    onChange={(e) => setIngSearchQuery(e.target.value)}
                    placeholder="Tìm nguyên liệu trong Kho nguyên liệu..."
                    aria-label="Tìm nguyên liệu từ Kho nguyên liệu"
                  />
                  {ingSearchQuery.length > 0 && (
                    <button
                      type="button"
                      aria-label="Xóa từ khóa nguyên liệu"
                      className="fm-search-clear"
                      onClick={() => setIngSearchQuery('')}
                    >
                      <CloseXIcon size={12} />
                    </button>
                  )}
                </div>
              </div>

              <div className="fm-food-ing-picker-list">
                {filteredCatalogIngredients.map((cat) => {
                  const alreadyAdded = selectedIngredients.some((s) => s.ingredientId === cat.id);
                  return (
                    <div key={cat.id} className="fm-food-ing-picker-row">
                      <IngredientThumbnail name={cat.name} imageUrl={cat.imageUrl} size={36} />
                      <div className="fm-food-ing-picker-info">
                        <div className="fm-food-ing-picker-name">
                          <span>{cat.name}</span>
                          {cat.origin === 'community' && (
                            <span className="fm-catalog-tag is-yours" style={{ marginLeft: '6px' }}>
                              Cộng đồng
                            </span>
                          )}
                        </div>
                        <div className="fm-food-ing-picker-meta">
                          {formatCatalogIngredientMeta(cat)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyAdded}
                        className={`fm-swap-pill ${alreadyAdded ? '' : 'is-primary-soft'}`}
                        aria-label={`Chọn nguyên liệu ${cat.name}`}
                        onClick={() => handleSelectCatalogIngredient(cat)}
                      >
                        {alreadyAdded ? (
                          'Đã thêm'
                        ) : (
                          <>
                            <PlusTinyIcon size={12} />
                            <span>Chọn</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              <Block style={{ marginTop: '10px' }}>
                <button
                  type="button"
                  className="fm-btn-soft"
                  aria-label="Tạo nguyên liệu mới tại chỗ"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => {
                    resetQuickIngredientForm();
                    setSheetMode('quick_ingredient');
                  }}
                >
                  <PlusTinyIcon size={15} />
                  <span>Tạo nguyên liệu mới</span>
                </button>
              </Block>

              {(editingEntry === null || editingEntry.origin === 'custom') && (
                <div className="fm-community-share-card">
                  <div className="fm-community-share-row">
                    <div className="fm-community-share-text">
                      <div className="fm-community-share-title">Chia sẻ cho cộng đồng</div>
                      <div className="fm-community-share-sub">
                        {isGuestMode
                          ? 'Đăng nhập tài khoản để chia sẻ món ăn với cộng đồng'
                          : 'Công khai công thức món ăn kèm tên hiển thị của bạn'}
                      </div>
                    </div>
                    <label className="toggle toggle-init">
                      <input
                        type="checkbox"
                        role="switch"
                        aria-label="Chia sẻ cho cộng đồng"
                        checked={isGuestMode ? false : shareToCommunity}
                        disabled={isGuestMode}
                        onChange={(e) => handleToggleShareToCommunity(e.target.checked)}
                      />
                      <span className="toggle-icon" />
                    </label>
                  </div>
                  {isGuestMode && (
                    <div className="fm-community-guest-row">
                      <span className="fm-community-guest-hint">
                        Chế độ Khách chưa thể chia sẻ lên cộng đồng.
                      </span>
                      <button
                        type="button"
                        className="fm-swap-pill is-primary-soft"
                        onClick={requestAuthPrompt}
                      >
                        Đăng nhập
                      </button>
                    </div>
                  )}
                </div>
              )}

              <Block style={{ marginTop: '16px' }}>
                <button
                  type="button"
                  className="fm-btn-primary"
                  onClick={handleSave}
                >
                  {editingEntry?.origin === 'community' ? 'Lưu thành bản riêng' : 'Lưu món ăn'}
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

                {editingEntry !== null && editingEntry.origin !== 'community' && (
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

        <DiscardChangesDialog
          opened={foodConfirmDiscardOpen}
          titleId="food-discard-dialog-title"
          onDiscard={handleConfirmDiscardFoodForm}
          onKeepEditing={handleKeepEditingFoodForm}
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
              aria-labelledby="community-display-name-title"
              style={{ display: 'block' }}
            >
              <div className="dialog-inner">
                <div id="community-display-name-title" className="dialog-title">
                  Tên hiển thị cộng đồng
                </div>
                <div className="dialog-text">
                  Tên này sẽ hiển thị cùng món ăn bạn chia sẻ (không dùng email).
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

        <Sheet
          className="fm-community-detail-sheet"
          containerEl=".framework7-root"
          opened={communityDetailEntry !== null}
          onSheetClosed={() => setCommunityDetailEntry(null)}
          backdrop
          closeByBackdropClick
          swipeToClose
          style={{
            height: 'auto',
            maxHeight: '82vh',
            borderTopLeftRadius: '28px',
            borderTopRightRadius: '28px',
          }}
        >
          <div className="fm-sheet-handle" />
          <div className="fm-sheet-head">
            <h2 className="fm-sheet-title">Chi tiết món cộng đồng</h2>
            <button
              type="button"
              aria-label="Đóng chi tiết món cộng đồng"
              className="fm-sheet-close"
              onClick={() => {
                try {
                  f7?.sheet?.close('.fm-community-detail-sheet');
                } catch {
                  // Ignore in test environment
                }
                setCommunityDetailEntry(null);
              }}
            >
              <CloseXIcon />
            </button>
          </div>
          {communityDetailEntry && (
            <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
              <div className="fm-community-detail-head">
                {communityDetailEntry.item.imageUrl && (
                  <CatalogFoodThumb
                    imageUrl={communityDetailEntry.item.imageUrl}
                    alt={communityDetailEntry.item.name}
                  />
                )}
                <div className="fm-community-detail-head-meta">
                  <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--fm-text-primary)' }}>
                    {communityDetailEntry.item.name}
                  </div>
                  {communityDetailEntry.communityRef && (
                    <div style={{ marginTop: '6px' }}>
                      <ContributorByline
                        displayName={communityDetailEntry.communityRef.contributorName}
                        avatarUrl={communityDetailEntry.communityRef.contributorAvatarUrl}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="fm-food-macro-summary-card">
                <div className="fm-food-macro-summary-head">
                  <span className="fm-food-macro-summary-title">
                    Dinh dưỡng ({communityDetailEntry.item.ingredients.length} nguyên liệu)
                  </span>
                  <span className="fm-food-macro-summary-kcal tabular-nums">
                    {communityDetailEntry.item.baseCalories} kcal
                  </span>
                </div>
                <div className="fm-food-macro-summary-grid">
                  <div className="fm-food-macro-pill">
                    <span>Đạm</span>
                    <strong style={{ color: 'var(--fm-macro-protein)' }}>
                      {formatMacroGrams(communityDetailEntry.item.baseProtein)}g
                    </strong>
                  </div>
                  <div className="fm-food-macro-pill">
                    <span>Tinh bột</span>
                    <strong style={{ color: 'var(--fm-macro-carbs)' }}>
                      {formatMacroGrams(communityDetailEntry.item.baseCarbs)}g
                    </strong>
                  </div>
                  <div className="fm-food-macro-pill">
                    <span>Chất béo</span>
                    <strong style={{ color: 'var(--fm-macro-fat)' }}>
                      {formatMacroGrams(communityDetailEntry.item.baseFat)}g
                    </strong>
                  </div>
                </div>
              </div>

              {communityDetailEntry.item.prepNote && (
                <div
                  style={{
                    margin: '0 16px 12px',
                    padding: '10px 14px',
                    borderRadius: '14px',
                    background: 'var(--fm-surface)',
                    border: '1px solid var(--fm-border)',
                    fontSize: 'var(--fm-text-caption)',
                    color: 'var(--fm-text-muted)',
                  }}
                >
                  {communityDetailEntry.item.prepNote}
                </div>
              )}

              {communityDetailEntry.communityRef &&
                getCommunityLifecycleStatus(communityDetailEntry.communityRef) ===
                  'update-available' && (
                  <div className="fm-community-detail-notice is-update">
                    <span>Tác giả vừa cập nhật công thức mới cho món này.</span>
                    <button
                      type="button"
                      className="fm-community-update-pill"
                      onClick={() => {
                        const target = communityDetailEntry;
                        try {
                          f7?.sheet?.close('.fm-community-detail-sheet');
                        } catch {
                          // Ignore in test environment
                        }
                        setCommunityDetailEntry(null);
                        void handleOpenUpdateComparison(target);
                      }}
                    >
                      <span className="fm-community-update-dot" aria-hidden="true" />
                      <span>Xem bản cập nhật mới</span>
                    </button>
                  </div>
                )}

              {communityDetailEntry.communityRef &&
                getCommunityLifecycleStatus(communityDetailEntry.communityRef) === 'removed' && (
                  <div className="fm-community-detail-notice is-removed">
                    Tác giả đã gỡ món này khỏi Cộng đồng. Bạn vẫn có thể tiếp tục dùng hoặc chỉnh sửa thành bản riêng.
                  </div>
                )}

              <Block style={{ marginTop: '14px' }}>
                <button
                  type="button"
                  className="fm-btn-primary"
                  onClick={() => {
                    const target = communityDetailEntry;
                    try {
                      f7?.sheet?.close('.fm-community-detail-sheet');
                    } catch {
                      // Ignore in test environment
                    }
                    setCommunityDetailEntry(null);
                    handleOpenEditSheet(target);
                  }}
                >
                  <EditPenIcon size={15} />
                  <span>Chỉnh sửa thành bản riêng</span>
                </button>
                <button
                  type="button"
                  className="fm-btn-danger-soft"
                  style={{ width: '100%', marginTop: '10px', justifyContent: 'center' }}
                  onClick={() => {
                    const ref = communityDetailEntry.communityRef;
                    if (ref) {
                      removeCommunityFoodFromPool(ref.communityId);
                      if (originFilter === 'community' && counts.communityCount <= 1) {
                        setOriginFilter('all');
                      }
                    }
                    try {
                      f7?.sheet?.close('.fm-community-detail-sheet');
                    } catch {
                      // Ignore in test environment
                    }
                    setCommunityDetailEntry(null);
                  }}
                >
                  <TrashIcon size={15} />
                  <span>Gỡ khỏi Kho món</span>
                </button>
              </Block>
            </PageContent>
          )}
        </Sheet>

        <Sheet
          className="fm-community-update-sheet"
          containerEl=".framework7-root"
          opened={updateCompare !== null}
          onSheetClosed={() => setUpdateCompare(null)}
          backdrop
          closeByBackdropClick
          swipeToClose
          style={{
            height: 'auto',
            maxHeight: '84vh',
            borderTopLeftRadius: '28px',
            borderTopRightRadius: '28px',
          }}
        >
          <div className="fm-sheet-handle" />
          <div className="fm-sheet-head">
            <h2 className="fm-sheet-title">Cập nhật món ăn</h2>
            <button
              type="button"
              aria-label="Đóng đối chiếu cập nhật"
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
                    onClick={() => void handleOpenUpdateComparison(updateCompare.entry)}
                  >
                    <RefreshIcon size={14} />
                    <span>Thử lại</span>
                  </button>
                </div>
              ) : (
                (() => {
                  const diff = computeCommunityFoodNutritionDiff(
                    updateCompare.entry.item,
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
                        {updateCompare.entry.communityRef && (
                          <div style={{ marginTop: '6px' }}>
                            <ContributorByline
                              displayName={updateCompare.entry.communityRef.contributorName}
                              avatarUrl={updateCompare.entry.communityRef.contributorAvatarUrl}
                            />
                          </div>
                        )}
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
                        {diff.ingredientCountBefore !== diff.ingredientCountAfter && (
                          <div className="fm-community-diff-row">
                            <span className="fm-community-diff-label">Nguyên liệu</span>
                            <div className="fm-community-diff-values tabular-nums">
                              <span className="fm-community-diff-old">
                                {diff.ingredientCountBefore}
                              </span>
                              <ArrowRightIcon size={13} />
                              <span className="fm-community-diff-new">
                                {diff.ingredientCountAfter}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      <p className="fm-community-diff-note">
                        Chọn Cập nhật sẽ tự động tính lại các bữa chưa ăn trong tuần. Các bữa đã ăn được giữ nguyên.
                      </p>

                      <Block style={{ marginTop: '14px' }}>
                        <button
                          type="button"
                          className="fm-btn-primary"
                          onClick={() => {
                            const ref = updateCompare.entry.communityRef;
                            if (ref && updateCompare.nextPayload) {
                              applyCommunityFoodUpdate(
                                ref.communityId,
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
                            showToast('Đã giữ bản hiện tại', 'info');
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
        sheetClassName="fm-community-food-report-sheet"
        submitting={reportSubmitting}
        onClose={() => setReportTarget(null)}
        onSubmit={async (reason) => {
          if (!reportTarget || reportSubmitting) return false;
          setReportSubmitting(true);
          try {
            const res = await reportCommunityItem({
              targetType: reportTarget.targetType,
              targetId: reportTarget.targetId,
              ownerId: reportTarget.ownerId,
              reason,
            });
            return res.ok;
          } finally {
            setReportSubmitting(false);
          }
        }}
      />
    </>
  );
}

export default CustomFoodsPage;
