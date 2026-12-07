import React, { Suspense, lazy, useState } from 'react';
import { f7 } from 'framework7-react';
import { motion } from 'motion/react';
import { IsolatedTabPage } from '../../components/layout/IsolatedTabPage';
import {
  ArrowUpRightIcon,
  CheckPopIcon,
  ChevronRightIcon,
  FlamePulseIcon,
  MoonMinimalIcon,
  ScaleGlyphIcon,
  StepsGlyphIcon,
  SunMinimalIcon,
  TuneSlidersIcon,
} from '../../components/ui';
import { MEAL_IMAGE_CONSTANTS } from '../../config/constants';
import {
  PROGRESS_SPRING_TRANSITION,
  WIDGET_TAP,
  widgetContainerVariants,
  widgetItemVariants,
} from '../../config/motion';
import { clampUnitRatio } from '../../core/calculator';
import type { MealSlotType } from '../../types/domain';
import { MealThumbnail } from '../meal-plan/MealThumbnail';
import { useDashboard } from './useDashboard';

const LazyMetricSheetModal = lazy(() => import('./MetricSheetModal'));
const LazyProfileSheetModal = lazy(() => import('./ProfileSheetModal'));

interface DashboardPageProps {
  isActive?: boolean;
  onGoToMealPlan: () => void;
}

const SLOT_SHORT_TIME: Record<MealSlotType, string> = {
  breakfast: 'SÁNG 07:15',
  lunch: 'TRƯA 12:15',
  snack: 'XẾ 16:30',
  dinner: 'TỐI 19:45',
};

export function DashboardPage({ isActive = true, onGoToMealPlan }: DashboardPageProps) {
  return (
    <IsolatedTabPage pageName="dashboard" isActive={isActive}>
      {(active) => <DashboardTabContent isActive={active} onGoToMealPlan={onGoToMealPlan} />}
    </IsolatedTabPage>
  );
}

function DashboardTabContent({
  isActive,
  onGoToMealPlan,
}: {
  isActive: boolean;
  onGoToMealPlan: () => void;
}) {
  const {
    checkpointWeightKg,
    currentWeightKg,
    isSampleProfile,
    baselineCheckpoint,
    metabolicAdjustment,
    recalibrationEligibility,
    recalibrationPreview,
    targetWeightKg,
    profile,
    plan,
    milestones,
    latestMetric,
    weightDelta,
    activeDay,
    eatenStats,
    themeMode,
    setThemeMode,
    toggleMealEaten,
    profileSheetOpen,
    setProfileSheetOpen,
    metricSheetOpen,
    setMetricSheetOpen,
    updateProfileAndRecalculate,
    runMetabolicRecalibration,
    resetBaselineCheckpoint,
    addBodyMetric,
  } = useDashboard({ isActive });

  const [profileSheetMounted, setProfileSheetMounted] = useState(false);
  const [metricSheetMounted, setMetricSheetMounted] = useState(false);
  if (profileSheetOpen && !profileSheetMounted) setProfileSheetMounted(true);
  if (metricSheetOpen && !metricSheetMounted) setMetricSheetMounted(true);

  const remainingCalories = Math.max(0, plan.targetCalories - eatenStats.calories);
  const calRatio = clampUnitRatio(eatenStats.calories, plan.targetCalories);
  const calPct = Math.round(calRatio * 100);
  const proRatio = clampUnitRatio(eatenStats.protein, plan.proteinGrams);
  const proPct = Math.round(proRatio * 100);
  const carbRatio = clampUnitRatio(eatenStats.carbs, plan.carbsGrams);
  const fatRatio = clampUnitRatio(eatenStats.fat, plan.fatGrams);

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - calRatio);

  const nextMealIndex = activeDay?.meals.findIndex((m) => !m.isEmpty && m.foodId !== '' && !m.eaten) ?? -1;
  const nextMeal = nextMealIndex >= 0 && activeDay ? activeDay.meals[nextMealIndex] : null;
  const todayFormatted = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
  }).format(new Date());

  const navigateHistory = () => {
    try {
      f7?.views?.current?.router?.navigate('/metrics-history/');
    } catch {
      // Fallback
    }
  };

  return (
    <>
      <header className="fm-topbar">
        <div>
          <div className="fm-eyebrow">
            <span className="fm-eyebrow-dot" />
            <span>
              {activeDay?.dayLabel ?? 'Thứ 2'}, {todayFormatted}
            </span>
          </div>
          <h1 className="fm-page-heading">Hôm nay</h1>
        </div>

        <div className="fm-top-actions">
          <motion.button
            type="button"
            aria-label="Cài đặt hồ sơ sinh học"
            className="fm-icon-btn"
            whileTap={{ scale: 0.9 }}
            onClick={() => setProfileSheetOpen(true)}
          >
            <TuneSlidersIcon />
          </motion.button>
          <motion.button
            type="button"
            aria-label="Đổi giao diện Sáng hoặc Tối"
            className="fm-icon-btn"
            whileTap={{ scale: 0.9, rotate: 20 }}
            onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')}
          >
            {themeMode === 'dark' ? <SunMinimalIcon /> : <MoonMinimalIcon />}
          </motion.button>
        </div>
      </header>

      <motion.div
        className="fm-page-end"
        variants={widgetContainerVariants}
        initial="hidden"
        animate="visible"
      >
        {isSampleProfile && (
          <motion.section className="fm-sample-banner" variants={widgetItemVariants}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="fm-sample-banner-title">Thông số mẫu tham khảo</div>
              <div className="fm-sample-banner-sub">
                Lưu Hồ sơ cơ thể để chốt Mốc khởi điểm bất biến cho hành trình của bạn.
              </div>
            </div>
            <button
              type="button"
              className="fm-sample-banner-btn"
              onClick={() => setProfileSheetOpen(true)}
            >
              Thiết lập
            </button>
          </motion.section>
        )}

        {/* TẦNG 1: ASYMMETRIC BENTO 60 / 40 (HERO CALO TRÁI + 2 TILE PHẢI) */}
        <section className="fm-bento-hero-grid">
          {/* Card Calo cao 2 tầng bên trái — Minimal Ring Chart */}
          <motion.div className="fm-hero-tall" variants={widgetItemVariants}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="fm-hero-kicker">Còn lại</div>
              <span className="fm-hero-pct-chip tabular-nums">{calPct}%</span>
            </div>

            <div className="fm-hero-ring-stage">
              <div className="fm-dial-wrap" style={{ width: '136px', height: '136px' }}>
                <svg width="136" height="136" viewBox="0 0 136 136" style={{ transform: 'rotate(-90deg)' }}>
                  <circle
                    cx="68"
                    cy="68"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(142, 142, 147, 0.22)"
                    strokeWidth="9"
                    strokeDasharray="2.5 5.5"
                  />
                  <motion.circle
                    cx="68"
                    cy="68"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--f7-theme-color)"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    initial={{ strokeDashoffset: ringCircumference }}
                    animate={{ strokeDashoffset: ringOffset }}
                    transition={{ type: 'spring', stiffness: 120, damping: 22 }}
                  />
                </svg>
                <div className="fm-dial-center">
                  <FlamePulseIcon size={26} />
                  <div className="fm-hero-ring-val tabular-nums">
                    {remainingCalories.toLocaleString('vi-VN')}
                  </div>
                  <div className="fm-hero-ring-unit">kcal</div>
                </div>
              </div>
            </div>

            <div className="fm-hero-foot-minimal">
              <span className="tabular-nums">
                {eatenStats.calories.toLocaleString('vi-VN')} / {plan.targetCalories.toLocaleString('vi-VN')}
              </span>
              <span className="tabular-nums">BMI {plan.bmi}</span>
            </div>
          </motion.div>

          {/* 2 Mini-cards xếp dọc bên phải */}
          <div className="fm-side-stack">
            <motion.button
              type="button"
              className="fm-mini-tile is-weight"
              variants={widgetItemVariants}
              whileTap={WIDGET_TAP}
              onClick={() => setMetricSheetOpen(true)}
            >
              <div className="fm-mini-head">
                <span
                  className="fm-mini-badge"
                  style={{ background: 'rgba(139, 92, 246, 0.14)', color: '#8b5cf6' }}
                >
                  <ScaleGlyphIcon size={16} />
                </span>
                <span className="fm-mini-kicker">Ghi cân</span>
              </div>
              <div style={{ marginTop: '10px' }}>
                <div className="fm-bento-big-num">{currentWeightKg.toFixed(1)} kg</div>
                <div className="fm-bento-sub" style={{ fontSize: '11px' }}>
                  {weightDelta > 0 ? `+${weightDelta.toFixed(1)}` : weightDelta.toFixed(1)}kg so với mốc {checkpointWeightKg.toFixed(1)}kg
                </div>
              </div>
            </motion.button>

            <motion.button
              type="button"
              className="fm-mini-tile is-steps"
              variants={widgetItemVariants}
              whileTap={WIDGET_TAP}
              onClick={() => setProfileSheetOpen(true)}
            >
              <div className="fm-mini-head">
                <span
                  className="fm-mini-badge"
                  style={{ background: 'rgba(247, 144, 9, 0.14)', color: '#f79009' }}
                >
                  <StepsGlyphIcon size={16} />
                </span>
                <span className="fm-mini-kicker">Vận động</span>
              </div>
              <div style={{ marginTop: '10px' }}>
                <div className="fm-bento-big-num">{profile.dailySteps.toLocaleString('vi-VN')}</div>
                <div className="fm-bento-sub" style={{ fontSize: '11px' }}>
                  TDEE {plan.tdee} / {latestMetric?.sleepHours ?? 7.5}h
                </div>
              </div>
            </motion.button>
          </div>
        </section>

        {/* TẦNG 2: ĐẢO CHIỀU BẤT ĐỐI XỨNG 44 / 56 (ĐẠM ƯU TIÊN TRÁI + CARB/FAT & TIẾN ĐỘ BỮA PHẢI) */}
        <section className="fm-bento-mid-grid">
          {/* Card Đạm ưu tiên bên trái */}
          <motion.div className="fm-protein-tall" variants={widgetItemVariants}>
            <div>
              <div className="fm-macro-tile-head">
                <span className="fm-macro-dot" style={{ background: '#2e90fa' }} />
                <span>Đạm ưu tiên</span>
              </div>
              <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 700, marginTop: '8px', lineHeight: 1.05 }}>
                {eatenStats.protein}
                <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--fm-text-muted)' }}>
                  /{plan.proteinGrams}g
                </span>
              </div>
            </div>

            <div style={{ marginTop: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--fm-text-muted)', marginBottom: '5px' }}>
                <span>Giữ cơ nạc</span>
                <span className="tabular-nums" style={{ fontWeight: 700, color: '#2e90fa' }}>
                  {proPct}%
                </span>
              </div>
              <div className="fm-macro-track" style={{ height: '7px', marginTop: 0 }}>
                <motion.div
                  className="fm-macro-fill"
                  style={{ background: '#2e90fa', transform: `scaleX(${proRatio})` }}
                  initial={false}
                  animate={{ scaleX: proRatio }}
                  transition={PROGRESS_SPRING_TRANSITION}
                />
              </div>
            </div>
          </motion.div>

          {/* Cột phải: Tinh bột & Chất béo + Tiến độ bữa ăn */}
          <div className="fm-side-stack">
            <motion.div className="fm-dual-macro-card" variants={widgetItemVariants}>
              <div className="fm-dual-macro-row">
                <div className="fm-dual-macro-top">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--fm-text-muted)' }}>
                    <span className="fm-macro-dot" style={{ background: '#12b76a' }} />
                    Tinh bột
                  </span>
                  <span className="tabular-nums">
                    {eatenStats.carbs}
                    <span style={{ color: 'var(--fm-text-muted)', fontWeight: 500 }}>/{plan.carbsGrams}g</span>
                  </span>
                </div>
                <div className="fm-macro-track" style={{ marginTop: 0 }}>
                  <motion.div
                    className="fm-macro-fill"
                    style={{ background: '#12b76a', transform: `scaleX(${carbRatio})` }}
                    initial={false}
                    animate={{ scaleX: carbRatio }}
                    transition={{ ...PROGRESS_SPRING_TRANSITION, delay: 0.04 }}
                  />
                </div>
              </div>

              <div className="fm-dual-macro-row">
                <div className="fm-dual-macro-top">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--fm-text-muted)' }}>
                    <span className="fm-macro-dot" style={{ background: '#f79009' }} />
                    Chất béo
                  </span>
                  <span className="tabular-nums">
                    {eatenStats.fat}
                    <span style={{ color: 'var(--fm-text-muted)', fontWeight: 500 }}>/{plan.fatGrams}g</span>
                  </span>
                </div>
                <div className="fm-macro-track" style={{ marginTop: 0 }}>
                  <motion.div
                    className="fm-macro-fill"
                    style={{ background: '#f79009', transform: `scaleX(${fatRatio})` }}
                    initial={false}
                    animate={{ scaleX: fatRatio }}
                    transition={{ ...PROGRESS_SPRING_TRANSITION, delay: 0.08 }}
                  />
                </div>
              </div>
            </motion.div>

            <motion.button
              type="button"
              className="fm-meal-progress-card"
              variants={widgetItemVariants}
              whileTap={WIDGET_TAP}
              onClick={onGoToMealPlan}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 600 }}>
                  Tiến độ bữa ăn
                </span>
                <span className="tabular-nums" style={{ fontSize: '12px', fontWeight: 700, color: 'var(--f7-theme-color)', display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                  {eatenStats.eatenCount}/{eatenStats.totalMeals}
                  <ChevronRightIcon size={13} />
                </span>
              </div>
              <div className="fm-meal-slots-pills">
                {(activeDay?.meals ?? []).map((meal, idx) => (
                  <span key={`${meal.slotType}-${idx}`} className={meal.eaten ? 'fm-slot-pip is-done' : 'fm-slot-pip'} />
                ))}
              </div>
            </motion.button>
          </div>
        </section>

        {/* TẦNG 3: SPOTLIGHT BỮA TIẾP THEO */}
        {nextMeal && activeDay ? (
          <motion.div
            className="fm-upnext-card"
            variants={widgetItemVariants}
            whileTap={WIDGET_TAP}
            onClick={onGoToMealPlan}
          >
            <div className="fm-upnext-main">
              <MealThumbnail
                meal={nextMeal}
                size={MEAL_IMAGE_CONSTANTS.SPOTLIGHT_THUMB_DISPLAY_SIZE_PX}
                viewOnly
                aboveTheFold
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="fm-eyebrow" style={{ letterSpacing: '0.06em' }}>
                  <span>Bữa tiếp theo — {SLOT_SHORT_TIME[nextMeal.slotType]}</span>
                </div>
                <div
                  style={{
                    marginTop: '4px',
                    fontSize: '15px',
                    fontWeight: 600,
                    color: 'var(--fm-text-primary)',
                    lineHeight: 1.32,
                  }}
                >
                  {nextMeal.name}
                </div>
                <div
                  className="tabular-nums"
                  style={{ marginTop: '4px', fontSize: '12px', fontWeight: 500, color: 'var(--fm-text-muted)' }}
                >
                  {nextMeal.calories} kcal / {nextMeal.proteinGrams}g Đạm
                </div>
              </div>
            </div>

            <div className="fm-upnext-footer">
              <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--fm-text-muted)' }}>
                Chạm thẻ để xem thực đơn
              </span>
              <motion.button
                type="button"
                className="fm-cta-pill"
                whileTap={{ scale: 0.94 }}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleMealEaten(activeDay.dayIndex, nextMealIndex);
                }}
              >
                <CheckPopIcon size={13} />
                <span>Ăn xong</span>
              </motion.button>
            </div>
          </motion.div>
        ) : (
          <motion.div className="fm-upnext-card" variants={widgetItemVariants} onClick={onGoToMealPlan}>
            <div>
              <div className="fm-eyebrow" style={{ color: 'var(--f7-theme-color)' }}>
                Hoàn thành {eatenStats.eatenCount}/{eatenStats.totalMeals} bữa hôm nay
              </div>
              <div style={{ marginTop: '3px', fontSize: '14px', fontWeight: 700 }}>
                Chạm để xem lại thực đơn tuần
              </div>
            </div>
            <span className="fm-cta-pill">Thực đơn</span>
          </motion.div>
        )}

        {/* TẦNG 4: DARK CONTRAST ROADMAP 3 CỘT MỐC */}
        <motion.section className="fm-dark-roadmap" variants={widgetItemVariants}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: '13.5px', fontWeight: 600 }}>3 Cột mốc cân nặng</div>
              <div style={{ fontSize: '11.5px', opacity: 0.68, marginTop: '2px' }}>
                Mốc gốc {checkpointWeightKg.toFixed(1)}kg, LBM {plan.lbmKg}kg (theo dõi, không tự đổi calo)
              </div>
            </div>
            <button type="button" className="fm-roadmap-btn" onClick={navigateHistory}>
              <span>Biểu đồ</span>
              <ArrowUpRightIcon size={13} />
            </button>
          </div>

          <div className="fm-track-wrap">
            <div className="fm-track-line" />
            {milestones.map((m) => (
              <div key={m.stage} className="fm-track-node">
                <div className={`fm-track-dot ${m.reached ? 'is-reached' : ''}`}>
                  {m.reached ? <CheckPopIcon size={13} /> : m.stage}
                </div>
                <div className="tabular-nums" style={{ fontSize: '15px', fontWeight: 700 }}>
                  {m.targetKg} kg
                </div>
                <div
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 600,
                    color: m.reached ? '#4ade80' : '#94a3b8',
                    marginTop: '1px',
                  }}
                >
                  {m.reached ? 'Đã chạm' : `Chặng ${m.stage}`}
                </div>
              </div>
            ))}
          </div>
        </motion.section>
      </motion.div>

      {profileSheetMounted && (
        <Suspense fallback={null}>
          <LazyProfileSheetModal
            opened={profileSheetOpen}
            onClose={() => setProfileSheetOpen(false)}
            profile={profile}
            baselineCheckpoint={baselineCheckpoint}
            metabolicAdjustment={metabolicAdjustment}
            recalibrationEligibility={recalibrationEligibility}
            recalibrationPreview={recalibrationPreview}
            onSave={updateProfileAndRecalculate}
            onRecalibrate={runMetabolicRecalibration}
            onResetCheckpoint={resetBaselineCheckpoint}
          />
        </Suspense>
      )}

      {metricSheetMounted && (
        <Suspense fallback={null}>
          <LazyMetricSheetModal
            opened={metricSheetOpen}
            onClose={() => setMetricSheetOpen(false)}
            defaultWeightKg={currentWeightKg}
            defaultBodyFatPct={latestMetric?.bodyFatPct || profile.bodyFatPct}
            latestMetricDate={latestMetric?.date}
            onAddMetric={addBodyMetric}
          />
        </Suspense>
      )}
    </>
  );
}
