import React, { useEffect, useMemo, useState } from 'react';
import {
  Block,
  BlockTitle,
  Card,
  CardContent,
  PieChart,
} from 'framework7-react';
import {m} from 'motion/react';
import { navigateSubpageBack, SubpageHeader, type SubpageRouterLike } from '../../components/layout/LazySubpage';
import {
  BanCircleIcon,
  CheckPopIcon,
  InfoCircleIcon,
  PlayVideoIcon,
  RollingDiceIcon,
} from '../../components/ui';
import { MEAL_STRUCTURE_CONSTANTS } from '../../config/constants';
import { widgetContainerVariants, widgetItemVariants } from '../../config/motion';
import { buildEffectiveIngredientCatalog } from '../../core/community-catalog';
import { isEmptyMeal } from '../../core/meal-matcher';
import { buildIngredientBreakdownRow, formatMacroGrams } from '../../core/unit-converter';
import { parsePrepNote } from '../../core/prep-note';
import { useAppStore } from '../../store/useAppStore';
import type { CatalogIngredient, MealSlotType } from '../../types/domain';
import { IngredientThumbnail } from '../grocery/IngredientThumbnail';
import { useMealDetailVideo } from './useMealDetailVideo';

const SLOT_NAMES: Record<MealSlotType, string> = {
  breakfast: 'Bữa Sáng (07:15)',
  lunch: 'Bữa Trưa (12:15)',
  snack: 'Bữa Xế (16:30)',
  dinner: 'Bữa Tối (19:45)',
};

interface MealDetailPageProps {
  dayIndex?: string;
  mealIndex?: string;
  f7router?: SubpageRouterLike;
}

export function MealDetailPage({ dayIndex = '0', mealIndex = '0', f7router }: MealDetailPageProps) {
  const dIdx = Number(dayIndex);
  const mIdx = Number(mealIndex);

  const day = useAppStore((s) => s.days[dIdx]);
  const ingredientCatalog = useAppStore((s) => s.ingredientCatalog);
  const communityIngredientRefs = useAppStore((s) => s.communityIngredientRefs);
  const communityIngredientCache = useAppStore((s) => s.communityIngredientCache);
  const effectiveIngredientCatalog = useMemo(
    () =>
      buildEffectiveIngredientCatalog(
        ingredientCatalog,
        communityIngredientRefs,
        communityIngredientCache,
      ),
    [ingredientCatalog, communityIngredientRefs, communityIngredientCache],
  );
  const catalogById = useMemo(() => {
    const map = new Map<string, CatalogIngredient>();
    for (const ing of effectiveIngredientCatalog) {
      map.set(ing.id, ing);
    }
    return map;
  }, [effectiveIngredientCatalog]);
  const toggleMealEaten = useAppStore((s) => s.toggleMealEaten);
  const rerollMeal = useAppStore((s) => s.rerollMeal);
  const excludeFoodItem = useAppStore((s) => s.excludeFoodItem);
  const resetMealToAuto = useAppStore((s) => s.resetMealToAuto);
  const setMealIngredientAmount = useAppStore((s) => s.setMealIngredientAmount);
  const removeMealSlotDish = useAppStore((s) => s.removeMealSlotDish);
  const [rollCount, setRollCount] = useState(0);

  const meal = day?.meals[mIdx];
  const slotDishCount = day && meal
    ? day.meals.filter((m) => m.slotType === meal.slotType && !isEmptyMeal(m)).length
    : 0;
  const bookmarkUrl = useMealDetailVideo(meal?.foodId);
  const [draftAmounts, setDraftAmounts] = useState<Record<number, string>>({});

  useEffect(() => {
    setDraftAmounts({});
  }, [dIdx, mIdx, meal?.ingredients]);

  const prepGuide = useMemo(() => parsePrepNote(meal?.prepNote), [meal?.prepNote]);

  if (!day || !meal || isEmptyMeal(meal)) {
    return (
      <>
        <SubpageHeader title="Chi tiết món ăn" f7router={f7router} />
        <Block strong inset>
          {meal && isEmptyMeal(meal)
            ? 'Khung bữa này đang để trống (ăn ngoài). Quay lại Thực đơn để chọn món bất cứ lúc nào.'
            : 'Không tìm thấy thông tin món ăn.'}
        </Block>
      </>
    );
  }

  return (
    <>
      <SubpageHeader title="Chi tiết món ăn" f7router={f7router} />

      <m.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        <m.div variants={widgetItemVariants}>
          <Card outlineIos>
          <CardContent>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--f7-theme-color)', marginBottom: '4px' }}>
              {day.dayLabel} — {SLOT_NAMES[meal.slotType]}
            </div>
            <m.h2
              key={meal.foodId}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              style={{ margin: '0 0 12px', fontSize: '19px', fontWeight: 700, lineHeight: 1.28 }}
            >
              {meal.name}
            </m.h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <PieChart
                size={112}
                tooltip
                datasets={[
                  { label: 'Đạm (g)', value: meal.proteinGrams * 4, color: '#0a84ff' },
                  { label: 'Tinh bột (g)', value: meal.carbsGrams * 4, color: '#12b76a' },
                  { label: 'Chất béo (g)', value: meal.fatGrams * 9, color: '#f79009' },
                ]}
              />
              <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '11px', opacity: 0.65 }}>Năng lượng</div>
                  <strong style={{ fontSize: '16px' }} className="tabular-nums">
                    {meal.calories} kcal
                  </strong>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--fm-macro-protein)' }}>Đạm</div>
                  <strong style={{ fontSize: '16px', color: 'var(--fm-macro-protein)' }} className="tabular-nums">
                    {formatMacroGrams(meal.proteinGrams)}g
                  </strong>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--fm-macro-carbs)' }}>Tinh bột</div>
                  <strong style={{ fontSize: '16px', color: 'var(--fm-macro-carbs)' }} className="tabular-nums">
                    {formatMacroGrams(meal.carbsGrams)}g
                  </strong>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--fm-macro-fat)' }}>Chất béo</div>
                  <strong style={{ fontSize: '16px', color: 'var(--fm-macro-fat)' }} className="tabular-nums">
                    {formatMacroGrams(meal.fatGrams)}g
                  </strong>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        </m.div>

        <m.div variants={widgetItemVariants}>
          <div className="fm-auto-balance-bar">
            <span className="fm-auto-balance-status">
              {meal.isManualPortion
                ? 'Đang chỉnh tay khối lượng nguyên liệu'
                : 'Đang tự động cân theo hồ sơ'}
            </span>
            <button
              type="button"
              className="fm-swap-pill is-primary-soft"
              onClick={() => resetMealToAuto(dIdx, mIdx)}
            >
              Tự động cân theo hồ sơ
            </button>
          </div>
          <BlockTitle>Định lượng &amp; Macro nguyên liệu</BlockTitle>
          {meal.ingredients.length === 0 ? (
            <Card outlineIos>
              <CardContent>
                <p style={{ margin: 0, fontSize: 'var(--fm-text-caption)', color: 'var(--fm-text-muted)' }}>
                  Chưa khai báo nguyên liệu chi tiết
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="fm-ing-breakdown-card" role="list">
              {meal.ingredients.map((ing, ingIdx) => {
                const row = buildIngredientBreakdownRow(ing);
                const step =
                  ing.unit === 'piece'
                    ? MEAL_STRUCTURE_CONSTANTS.MANUAL_PIECE_STEP
                    : ing.unit === 'ml'
                      ? MEAL_STRUCTURE_CONSTANTS.MANUAL_ML_STEP
                      : MEAL_STRUCTURE_CONSTANTS.MANUAL_GRAM_STEP;
                return (
                  <div key={row.ingredientId} className="fm-ing-row" role="listitem">
                    <div className="fm-ing-top">
                      <IngredientThumbnail
                        name={row.name}
                        imageUrl={catalogById.get(ing.ingredientId)?.imageUrl ?? ing.imageUrl}
                        size={36}
                      />
                      <div className="fm-ing-info">
                        <div className="fm-ing-name">{row.name}</div>
                        {row.portionLabel && <div className="fm-ing-portion">{row.portionLabel}</div>}
                      </div>
                      <div className="fm-ing-stepper no-swipeback">
                        <button
                          type="button"
                          aria-label={`Giảm định lượng ${row.name}`}
                          className="fm-ing-step-btn"
                          onClick={() =>
                            setMealIngredientAmount(dIdx, mIdx, ingIdx, ing.scaledAmount - step)
                          }
                        >
                          -
                        </button>
                        <div className="fm-ing-input-wrap">
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label={`Khối lượng ${row.name}`}
                            className="fm-ing-amount-input tabular-nums"
                            value={draftAmounts[ingIdx] ?? String(ing.scaledAmount)}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setDraftAmounts((prev) => ({ ...prev, [ingIdx]: raw }));
                              const parsed = Number(raw);
                              if (raw.trim() !== '' && Number.isFinite(parsed) && parsed > 0) {
                                setMealIngredientAmount(dIdx, mIdx, ingIdx, parsed);
                              }
                            }}
                            onBlur={() => {
                              setDraftAmounts((prev) => {
                                const next = { ...prev };
                                delete next[ingIdx];
                                return next;
                              });
                            }}
                          />
                          <span className="fm-ing-unit-suffix">
                            {ing.unit === 'piece' ? 'quả' : ing.unit}
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`Tăng định lượng ${row.name}`}
                          className="fm-ing-step-btn"
                          onClick={() =>
                            setMealIngredientAmount(dIdx, mIdx, ingIdx, ing.scaledAmount + step)
                          }
                        >
                          +
                        </button>
                      </div>
                    </div>
                    {row.macros && (
                      <div className="fm-ing-macros">
                        <div className="fm-ing-macro-cell">
                          <span className="fm-ing-macro-lbl">Calo</span>
                          <span className="fm-ing-macro-val">{row.macros.calories} kcal</span>
                        </div>
                        <div className={`fm-ing-macro-cell is-protein${row.macros.isProteinZero ? ' is-zero' : ''}`}>
                          <span className="fm-ing-macro-lbl">Đạm</span>
                          <span className="fm-ing-macro-val">{row.macros.proteinText}</span>
                        </div>
                        <div className={`fm-ing-macro-cell is-carbs${row.macros.isCarbsZero ? ' is-zero' : ''}`}>
                          <span className="fm-ing-macro-lbl">Tinh bột</span>
                          <span className="fm-ing-macro-val">{row.macros.carbsText}</span>
                        </div>
                        <div className={`fm-ing-macro-cell is-fat${row.macros.isFatZero ? ' is-zero' : ''}`}>
                          <span className="fm-ing-macro-lbl">Chất béo</span>
                          <span className="fm-ing-macro-val">{row.macros.fatText}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </m.div>

        <m.div variants={widgetItemVariants}>
          <BlockTitle>Cách chế biến nhanh</BlockTitle>
          {prepGuide.steps.length > 0 || prepGuide.tip ? (
            <div className="fm-prep-card">
              {prepGuide.steps.length > 0 && (
                <ol className={`fm-prep-steps${prepGuide.steps.length === 1 ? ' is-single' : ''}`}>
                  {prepGuide.steps.map((step, idx) => (
                    <li key={idx} className={`fm-prep-step${prepGuide.steps.length === 1 ? ' is-single' : ''}`}>
                      {prepGuide.steps.length > 1 && <span className="fm-prep-step-index">{idx + 1}</span>}
                      <p className="fm-prep-step-text">
                        {step.segments.map((seg, sIdx) => (
                          <span key={sIdx}>
                            {seg.kind === 'text' ? seg.text : (
                              <span className={`fm-prep-chip is-${seg.kind}`}>{seg.text}</span>
                            )}
                          </span>
                        ))}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
              {prepGuide.tip && (
                <div className="fm-prep-tip">
                  <span className="fm-prep-tip-icon"><InfoCircleIcon size={16} /></span>
                  <div className="fm-prep-tip-body">
                    <span className="fm-prep-tip-label">Mẹo</span>
                    <p>{prepGuide.tip}</p>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </m.div>

        {bookmarkUrl && (
          <m.div variants={widgetItemVariants}>
            <BlockTitle>Liên kết công thức</BlockTitle>
            <Card outlineIos>
              <CardContent>
                <a
                  href={bookmarkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="fm-btn-soft external"
                  style={{ textDecoration: 'none' }}
                >
                  <PlayVideoIcon size={16} />
                  <span>Xem video / công thức gốc</span>
                </a>
              </CardContent>
            </Card>
          </m.div>
        )}

        <m.div variants={widgetItemVariants}>
          <Block style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '14px' }}>
          <m.button
            type="button"
            whileTap={{ scale: 0.98 }}
            className={meal.eaten ? 'fm-btn-primary is-done' : 'fm-btn-primary'}
            onClick={() => toggleMealEaten(dIdx, mIdx)}
          >
            <CheckPopIcon size={16} />
            <span>{meal.eaten ? 'Đã ăn xong bữa này' : 'Đánh dấu Đã ăn xong'}</span>
          </m.button>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <m.button
              type="button"
              whileTap={{ scale: 0.97 }}
              className="fm-btn-soft"
              onClick={() => {
                setRollCount((c) => c + 1);
                rerollMeal(dIdx, mIdx);
              }}
            >
              <RollingDiceIcon rollCount={rollCount} size={15} />
              <span>Đổi món khác</span>
            </m.button>
            <m.button
              type="button"
              whileTap={{ scale: 0.97 }}
              className="fm-btn-danger-soft"
              onClick={() => {
                removeMealSlotDish(dIdx, mIdx);
                navigateSubpageBack(f7router);
              }}
            >
              <BanCircleIcon size={15} />
              <span>{slotDishCount > 1 ? 'Gỡ món khỏi bữa' : 'Ăn ngoài (trống)'}</span>
            </m.button>
          </div>
          <m.button
            type="button"
            whileTap={{ scale: 0.97 }}
            className="fm-btn-soft"
            onClick={() => {
              excludeFoodItem(meal.foodId);
              navigateSubpageBack(f7router);
            }}
          >
            <BanCircleIcon size={15} />
            <span>Ẩn món khỏi vòng quay</span>
          </m.button>
        </Block>
        </m.div>
      </m.div>
    </>
  );
}

export default MealDetailPage;
