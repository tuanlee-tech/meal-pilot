import React, { useState } from 'react';
import {
  Block,
  BlockTitle,
  Card,
  CardContent,
  List,
  ListItem,
  PieChart,
} from 'framework7-react';
import { motion } from 'motion/react';
import { navigateSubpageBack, SubpageHeader, type SubpageRouterLike } from '../../components/layout/LazySubpage';
import {
  BanCircleIcon,
  CheckPopIcon,
  PlayVideoIcon,
  RollingDiceIcon,
  SearchGlassIcon,
} from '../../components/ui';
import { widgetContainerVariants, widgetItemVariants } from '../../config/motion';
import { useAppStore } from '../../store/useAppStore';
import type { MealSlotType } from '../../types/domain';
import { CookingVideoModal } from './CookingVideoModal';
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
  const toggleMealEaten = useAppStore((s) => s.toggleMealEaten);
  const rerollMeal = useAppStore((s) => s.rerollMeal);
  const excludeFoodItem = useAppStore((s) => s.excludeFoodItem);
  const [rollCount, setRollCount] = useState(0);
  const [videoModalOpen, setVideoModalOpen] = useState(false);

  const meal = day?.meals[mIdx];
  const cookingVideo = useMealDetailVideo(meal?.foodId, meal?.name);

  if (!day || !meal) {
    return (
      <>
        <SubpageHeader title="Chi tiết món ăn" f7router={f7router} />
        <Block strong inset>
          Không tìm thấy thông tin món ăn.
        </Block>
      </>
    );
  }

  return (
    <>
      <SubpageHeader title="Chi tiết món ăn" f7router={f7router} />

      <motion.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={widgetItemVariants}>
          <Card outlineIos>
          <CardContent>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--f7-theme-color)', marginBottom: '4px' }}>
              {day.dayLabel} — {SLOT_NAMES[meal.slotType]}
            </div>
            <motion.h2
              key={meal.foodId}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              style={{ margin: '0 0 12px', fontSize: '19px', fontWeight: 700, lineHeight: 1.28 }}
            >
              {meal.name}
            </motion.h2>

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
                  <div style={{ fontSize: '11px', color: '#0a84ff' }}>Đạm</div>
                  <strong style={{ fontSize: '16px', color: '#0a84ff' }} className="tabular-nums">
                    {meal.proteinGrams}g
                  </strong>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#12b76a' }}>Tinh bột</div>
                  <strong style={{ fontSize: '16px', color: '#12b76a' }} className="tabular-nums">
                    {meal.carbsGrams}g
                  </strong>
                </div>
                <div>
                  <div style={{ fontSize: '11px', color: '#f79009' }}>Chất béo</div>
                  <strong style={{ fontSize: '16px', color: '#f79009' }} className="tabular-nums">
                    {meal.fatGrams}g
                  </strong>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        </motion.div>

        <motion.div variants={widgetItemVariants}>
          <BlockTitle>Định lượng đơn vị thân thuộc</BlockTitle>
          <List strongIos outlineIos insetIos dividersIos>
            {meal.ingredients.map((ing) => (
              <ListItem
                key={ing.ingredientId}
                title={ing.name}
                after={ing.friendlyDisplay}
              />
            ))}
          </List>
        </motion.div>

        <motion.div variants={widgetItemVariants}>
          <BlockTitle>Cách chế biến nhanh</BlockTitle>
          <Card outlineIos>
            <CardContent>
              <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.55 }}>{meal.prepNote}</p>
            </CardContent>
          </Card>
        </motion.div>

        {cookingVideo && (
          <motion.div variants={widgetItemVariants}>
            <BlockTitle>Video hướng dẫn</BlockTitle>
            <Card outlineIos>
              <CardContent>
                {cookingVideo.embedUrl ? (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    className="fm-btn-soft"
                    onClick={() => setVideoModalOpen(true)}
                  >
                    <PlayVideoIcon size={16} />
                    <span>Xem video hướng dẫn</span>
                  </motion.button>
                ) : (
                  <a
                    href={cookingVideo.searchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fm-btn-soft external"
                    style={{ textDecoration: 'none' }}
                  >
                    <SearchGlassIcon size={16} />
                    <span>Tìm video trên YouTube</span>
                  </a>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        <motion.div variants={widgetItemVariants}>
          <Block style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '14px' }}>
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            className={meal.eaten ? 'fm-btn-primary is-done' : 'fm-btn-primary'}
            onClick={() => toggleMealEaten(dIdx, mIdx)}
          >
            <CheckPopIcon size={16} />
            <span>{meal.eaten ? 'Đã ăn xong bữa này' : 'Đánh dấu Đã ăn xong'}</span>
          </motion.button>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <motion.button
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
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              className="fm-btn-danger-soft"
              onClick={() => {
                excludeFoodItem(meal.foodId);
                navigateSubpageBack(f7router);
              }}
            >
              <BanCircleIcon size={15} />
              <span>Ẩn món này</span>
            </motion.button>
          </div>
        </Block>
        </motion.div>
      </motion.div>

      <CookingVideoModal
        opened={videoModalOpen}
        mealName={meal.name}
        embedUrl={cookingVideo?.embedUrl ?? null}
        onClose={() => setVideoModalOpen(false)}
      />
    </>
  );
}

export default MealDetailPage;
