import React, { useState } from 'react';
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
import { SubpageHeader, type SubpageRouterLike } from '../../components/layout/LazySubpage';
import { BanCircleIcon, CloseXIcon, MenuPlateIcon, PlusTinyIcon } from '../../components/ui';
import { CUSTOM_FOOD_CONSTANTS } from '../../config/constants';
import { widgetContainerVariants, widgetItemVariants } from '../../config/motion';
import { validateCustomIngredientDraft, type CustomIngredientDraft } from '../../core/custom-food';
import type {
  CookingStyle,
  FoodItem,
  GroceryCategory,
  IngredientUnit,
  IngredientUnitCategory,
  MealSlotType,
} from '../../types/domain';
import {
  COOKING_STYLE_OPTIONS,
  formatCustomFoodSubtitle,
  formatCustomIngredientSubtitle,
  getIngredientMarketUnitMeta,
  GROCERY_CATEGORY_OPTIONS,
  INGREDIENT_UNIT_OPTIONS,
  MEAL_SLOT_OPTIONS,
  UNIT_CATEGORY_OPTIONS,
  useCustomFoods,
} from './useCustomFoods';

interface CustomFoodsPageProps {
  f7router?: SubpageRouterLike;
}

const SHEET_SELECTOR = '.fm-add-custom-food-sheet';

function toggleSelection<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function parseOptionalNumber(raw: string, fallback: number): number {
  const normalized = raw.trim().replace(',', '.');
  return normalized === '' ? fallback : Number(normalized);
}

export function CustomFoodsPage({ f7router }: CustomFoodsPageProps) {
  const { customFoods, addCustomFood, updateCustomFood, deleteCustomFood } = useCustomFoods();
  const [sheetOpened, setSheetOpened] = useState(false);
  const [editingFoodId, setEditingFoodId] = useState<string | null>(null);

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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resetIngredientDraft = () => {
    setIngName('');
    setIngAmountInput('');
    setIngUnit('g');
    setIngUnitCategory('protein_meat');
    setIngGroceryCategory('meat_seafood');
    setIngPriceDigits('');
  };

  const resetForm = () => {
    setEditingFoodId(null);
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
    setErrorMessage(null);
  };

  const handleOpenSheet = () => {
    resetForm();
    setSheetOpened(true);
  };

  const handleOpenEditSheet = (item: FoodItem) => {
    setEditingFoodId(item.id);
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
        name: ing.name,
        baseAmount: ing.baseAmount,
        unit: ing.unit,
        unitCategory: ing.unitCategory,
        groceryCategory: ing.groceryCategory,
        pricePerUnitVnd: ing.pricePerUnitVnd,
      })),
    );
    resetIngredientDraft();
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
    };

    const validated = validateCustomIngredientDraft(draft);
    if (!validated.ok) {
      setErrorMessage(validated.error);
      return;
    }

    setIngredients((prev) => [
      ...prev,
      {
        name: validated.ingredient.name,
        baseAmount: validated.ingredient.baseAmount,
        unit: validated.ingredient.unit,
        unitCategory: validated.ingredient.unitCategory,
        groceryCategory: validated.ingredient.groceryCategory,
        pricePerUnitVnd: validated.ingredient.pricePerUnitVnd,
      },
    ]);
    resetIngredientDraft();
    setErrorMessage(null);
  };

  const handleRemoveIngredient = (index: number) => {
    setIngredients((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = () => {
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

    const result = editingFoodId
      ? updateCustomFood(editingFoodId, draft)
      : addCustomFood(draft);

    if (!result.ok) {
      setErrorMessage(result.error);
      return;
    }

    resetForm();
    handleCloseSheet();
  };

  const handleRequestDelete = () => {
    if (!editingFoodId) return;
    const targetFoodId = editingFoodId;
    const displayName = name.trim() || 'món ăn này';
    f7.dialog
      .create({
        title: 'Xóa món ăn',
        text: `Bạn có chắc chắn muốn xóa "${displayName}" khỏi Món ăn của tôi? Các bữa đã lên trong tuần hiện tại vẫn được giữ nguyên.`,
        buttons: [
          { text: 'Hủy' },
          {
            text: 'Xóa món',
            color: 'red',
            onClick: () => {
              deleteCustomFood(targetFoodId);
              resetForm();
              handleCloseSheet();
            },
          },
        ],
      })
      .open();
  };

  return (
    <>
      <SubpageHeader title="Món ăn của tôi" f7router={f7router}>
        {customFoods.length > 0 && (
          <button
            type="button"
            className="fm-icon-btn"
            aria-label="Thêm món mới"
            onClick={handleOpenSheet}
            style={{ marginLeft: 'auto' }}
          >
            <PlusTinyIcon size={16} />
          </button>
        )}
      </SubpageHeader>

      <motion.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        {customFoods.length === 0 ? (
          <motion.div variants={widgetItemVariants}>
            <div className="fm-bento-card" style={{ textAlign: 'center', padding: '28px 20px' }}>
              <div
                className="fm-bento-mini-icon"
                style={{
                  margin: '0 auto 12px',
                  background: 'rgba(10, 132, 255, 0.14)',
                  color: '#0a84ff',
                }}
              >
                <MenuPlateIcon size={18} />
              </div>
              <div
                style={{
                  fontSize: 'var(--fm-text-title)',
                  fontWeight: 600,
                  color: 'var(--fm-text-primary)',
                }}
              >
                Chưa có món ăn của tôi
              </div>
              <p
                style={{
                  fontSize: 'var(--fm-text-caption)',
                  color: 'var(--fm-text-muted)',
                  margin: '8px 0 18px',
                  lineHeight: 1.5,
                }}
              >
                Tự thêm món ăn quen thuộc hằng ngày để hệ thống đưa vào Thực đơn tuần và Đổi món.
              </p>
              <button
                type="button"
                className="button button-fill button-round button-large"
                onClick={handleOpenSheet}
              >
                Thêm món mới
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div variants={widgetItemVariants}>
            <BlockTitle>Danh sách món ({customFoods.length})</BlockTitle>
            <List mediaList strongIos outlineIos insetIos dividersIos>
              {customFoods.map((item) => (
                <ListItem
                  key={item.id}
                  link="#"
                  title={item.name}
                  after={`${item.baseCalories} kcal`}
                  subtitle={formatCustomFoodSubtitle(item)}
                  onClick={(e: React.MouseEvent) => {
                    e.preventDefault();
                    handleOpenEditSheet(item);
                  }}
                />
              ))}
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
          </motion.div>
        )}
      </motion.div>

      <Sheet
        className="fm-add-custom-food-sheet"
        opened={sheetOpened}
        onSheetClosed={() => setSheetOpened(false)}
        backdrop
        closeByBackdropClick
        style={{
          height: 'auto',
          maxHeight: '88vh',
          borderTopLeftRadius: '28px',
          borderTopRightRadius: '28px',
        }}
      >
        <div className="fm-sheet-handle" />
        <div className="fm-sheet-head">
          <h2 className="fm-sheet-title">{editingFoodId ? 'Sửa món ăn' : 'Thêm món ăn mới'}</h2>
          <button
            type="button"
            aria-label="Đóng biểu mẫu món ăn"
            className="fm-sheet-close"
            onClick={handleCloseSheet}
          >
            <CloseXIcon />
          </button>
        </div>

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
              {ingredients.map((ing, idx) => (
                <ListItem
                  key={`${ing.name}_${ing.unit}_${idx}`}
                  title={ing.name}
                  subtitle={formatCustomIngredientSubtitle(ing)}
                >
                  <button
                    slot="after"
                    type="button"
                    aria-label={`Xóa nguyên liệu ${ing.name}`}
                    className="fm-icon-btn"
                    onClick={() => handleRemoveIngredient(idx)}
                  >
                    <CloseXIcon size={14} />
                  </button>
                </ListItem>
              ))}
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
                const digits = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 9);
                setIngPriceDigits(digits);
              }}
            />
          </List>

          <BlockTitle style={{ marginTop: '8px', marginBottom: '6px' }}>Đơn vị</BlockTitle>
          <div className="fm-cat-chip-grid">
            {INGREDIENT_UNIT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={ingUnit === opt.id ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'}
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
                  ingUnitCategory === opt.id ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'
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
                  ingGroceryCategory === opt.id ? 'fm-day-toggle-pill is-active' : 'fm-day-toggle-pill'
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
            {editingFoodId !== null && (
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
      </Sheet>
    </>
  );
}

export default CustomFoodsPage;
