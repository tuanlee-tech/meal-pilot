import React from 'react';
import { Stepper } from 'framework7-react';
import { SegmentedTabs } from '../../components/ui';
import { NUTRITION_CONSTANTS } from '../../config/constants';
import type {
  BiologicalSex,
  GoalType,
  MacroCalorieSplit,
  NutritionPlanResult,
} from '../../types/domain';

const SEX_OPTIONS: ReadonlyArray<{ id: BiologicalSex; label: string }> = [
  { id: 'male', label: 'Nam' },
  { id: 'female', label: 'Nữ' },
];

const GOAL_OPTIONS: ReadonlyArray<{ id: GoalType; label: string }> = [
  { id: 'cut', label: 'Giảm mỡ' },
  { id: 'maintain', label: 'Giữ cân' },
  { id: 'bulk', label: 'Tăng cơ' },
];

const GOAL_LABELS: Record<GoalType, string> = {
  cut: 'Giảm mỡ',
  maintain: 'Giữ cân',
  bulk: 'Tăng cơ',
};

export interface BodyProfileEditorProps {
  idPrefix: string;
  heroLabel: string;
  layoutGroupPrefix: string;
  sex: BiologicalSex;
  onSexChange: (next: BiologicalSex) => void;
  goal: GoalType;
  onGoalChange: (next: GoalType) => void;
  ageYears: string;
  onAgeYearsChange: (next: string) => void;
  heightCm: string;
  onHeightCmChange: (next: string) => void;
  weightKg: string;
  onWeightKgChange: (next: string) => void;
  weightLabel?: string;
  targetWeightKg: string;
  onTargetWeightKgChange: (next: string) => void;
  bodyFatPct: string;
  onBodyFatPctChange: (next: string) => void;
  dailySteps: string;
  onDailyStepsChange: (next: string) => void;
  onSelectStepPreset: (steps: number) => void;
  workoutsPerWeek: number;
  onWorkoutsPerWeekChange: (next: number) => void;
  previewPlan: NutritionPlanResult;
  macroSplit: MacroCalorieSplit;
  bmiCategoryLabel: string;
  isCheckpointLocked?: boolean;
  deltaBadge?: string | null;
  isAtCalorieFloor?: boolean;
  afterHeroSlot?: React.ReactNode;
}

export function BodyProfileEditor({
  idPrefix,
  heroLabel,
  layoutGroupPrefix,
  sex,
  onSexChange,
  goal,
  onGoalChange,
  ageYears,
  onAgeYearsChange,
  heightCm,
  onHeightCmChange,
  weightKg,
  onWeightKgChange,
  weightLabel = 'Cân nặng gốc (kg)',
  targetWeightKg,
  onTargetWeightKgChange,
  bodyFatPct,
  onBodyFatPctChange,
  dailySteps,
  onDailyStepsChange,
  onSelectStepPreset,
  workoutsPerWeek,
  onWorkoutsPerWeekChange,
  previewPlan,
  macroSplit,
  bmiCategoryLabel,
  isCheckpointLocked = false,
  deltaBadge = null,
  isAtCalorieFloor = false,
  afterHeroSlot,
}: BodyProfileEditorProps) {
  const numericSteps = Number(dailySteps) || 0;

  return (
    <div className="fm-bp-stack">
      {/* HERO BENTO CARD */}
      <section className="fm-bp-hero" aria-label={heroLabel}>
        <div className="fm-bp-hero-head">
          <span className="fm-bp-hero-kicker">{heroLabel}</span>
          <span className="fm-pill fm-pill-green">{GOAL_LABELS[goal]}</span>
        </div>

        <div className="fm-bp-calorie-row">
          <span className="fm-bp-calorie-val tabular-nums">
            {previewPlan.targetCalories.toLocaleString('vi-VN')}
          </span>
          <span className="fm-bp-calorie-unit">kcal/ngày</span>
        </div>

        {deltaBadge && (
          <div className="fm-bp-status-note is-accent tabular-nums">
            Đang áp dụng: {deltaBadge}
          </div>
        )}
        {isAtCalorieFloor && (
          <div className="fm-bp-status-note is-warning tabular-nums">
            Đã khóa sàn an toàn {NUTRITION_CONSTANTS.MIN_SAFE_CALORIES} kcal/ngày
          </div>
        )}

        {/* THANH TỶ LỆ ĐẠM / TINH BỘT / CHẤT BÉO */}
        <div className="fm-bp-macro-section">
          <div className="fm-bp-macro-bar" aria-label="Tỷ lệ Đạm, Tinh bột và Chất béo">
            <span
              className="fm-bp-macro-seg is-protein"
              style={{ width: `${macroSplit.proteinPct}%` }}
            />
            <span
              className="fm-bp-macro-seg is-carbs"
              style={{ width: `${macroSplit.carbsPct}%` }}
            />
            <span
              className="fm-bp-macro-seg is-fat"
              style={{ width: `${macroSplit.fatPct}%` }}
            />
          </div>

          <div className="fm-bp-macro-legend tabular-nums">
            <div className="fm-bp-macro-item">
              <div className="fm-bp-macro-label-row">
                <span className="fm-macro-dot" style={{ background: 'var(--fm-macro-protein)' }} />
                <span>Đạm</span>
              </div>
              <div className="fm-bp-macro-val">
                {previewPlan.proteinGrams}g ({macroSplit.proteinPct}%)
              </div>
            </div>

            <div className="fm-bp-macro-item">
              <div className="fm-bp-macro-label-row">
                <span className="fm-macro-dot" style={{ background: 'var(--fm-macro-carbs)' }} />
                <span>Tinh bột</span>
              </div>
              <div className="fm-bp-macro-val">
                {previewPlan.carbsGrams}g ({macroSplit.carbsPct}%)
              </div>
            </div>

            <div className="fm-bp-macro-item">
              <div className="fm-bp-macro-label-row">
                <span className="fm-macro-dot" style={{ background: 'var(--fm-macro-fat)' }} />
                <span>Chất béo</span>
              </div>
              <div className="fm-bp-macro-val">
                {previewPlan.fatGrams}g ({macroSplit.fatPct}%)
              </div>
            </div>
          </div>
        </div>

        {/* 4 THẺ CHỈ SỐ BENTO (BMR / TDEE / LBM / BMI) */}
        <div className="fm-bp-metrics-grid tabular-nums">
          <div className="fm-bp-metric-tile">
            <div className="fm-bp-metric-kicker">BMR</div>
            <div className="fm-bp-metric-val">
              {previewPlan.bmr.toLocaleString('vi-VN')} kcal
            </div>
            <div className="fm-bp-metric-sub">Chuyển hóa nền</div>
          </div>

          <div className="fm-bp-metric-tile">
            <div className="fm-bp-metric-kicker">TDEE</div>
            <div className="fm-bp-metric-val">
              {previewPlan.tdee.toLocaleString('vi-VN')} kcal
            </div>
            <div className="fm-bp-metric-sub">Tiêu hao ngày</div>
          </div>

          <div className="fm-bp-metric-tile">
            <div className="fm-bp-metric-kicker">LBM</div>
            <div className="fm-bp-metric-val">{previewPlan.lbmKg} kg</div>
            <div className="fm-bp-metric-sub">
              {previewPlan.bodyFatEstimated
                ? `Mỡ ước tính ${previewPlan.clampedBodyFatPct}%`
                : `Mỡ cơ thể ${previewPlan.clampedBodyFatPct}%`}
            </div>
          </div>

          <div className="fm-bp-metric-tile">
            <div className="fm-bp-metric-kicker">BMI</div>
            <div className="fm-bp-metric-val-row">
              <span className="fm-bp-metric-val">{previewPlan.bmi}</span>
              <span className={`fm-bp-bmi-badge is-${previewPlan.bmiCategory}`}>
                {bmiCategoryLabel}
              </span>
            </div>
            <div className="fm-bp-metric-sub">Chỉ số khối cơ thể</div>
          </div>
        </div>
      </section>

      {afterHeroSlot}

      {/* GIỚI TÍNH & MỤC TIÊU */}
      <section className="fm-bp-card">
        <div className="fm-bp-seg-group">
          <div className="fm-bp-field-label">Giới tính sinh học</div>
          <SegmentedTabs
            options={SEX_OPTIONS}
            value={sex}
            onChange={onSexChange}
            layoutGroupId={`${layoutGroupPrefix}-sex-tabs`}
            compact
            ariaLabel="Giới tính sinh học"
          />
        </div>

        <div className="fm-bp-seg-group">
          <div className="fm-bp-field-label">Chiến lược dinh dưỡng</div>
          <SegmentedTabs
            options={GOAL_OPTIONS}
            value={goal}
            onChange={onGoalChange}
            layoutGroupId={`${layoutGroupPrefix}-goal-tabs`}
            ariaLabel="Chiến lược dinh dưỡng"
          />
        </div>
      </section>

      {/* LƯỚI NHẬP LIỆU GỌN */}
      <section className="fm-bp-card">
        <div className="fm-bp-section-title">Chỉ số cơ thể</div>
        <div className="fm-bp-input-grid">
          <div className="fm-bp-field">
            <label htmlFor={`${idPrefix}age-years`} className="fm-bp-field-label">
              Tuổi (năm)
            </label>
            <input
              id={`${idPrefix}age-years`}
              type="number"
              inputMode="numeric"
              min={NUTRITION_CONSTANTS.MIN_AGE_YEARS}
              max={NUTRITION_CONSTANTS.MAX_AGE_YEARS}
              className="fm-bp-input tabular-nums"
              value={ageYears}
              onInput={(e) => onAgeYearsChange((e.target as HTMLInputElement).value)}
              onChange={(e) => onAgeYearsChange(e.target.value)}
            />
          </div>

          <div className="fm-bp-field">
            <label htmlFor={`${idPrefix}height-cm`} className="fm-bp-field-label">
              Chiều cao (cm)
            </label>
            <input
              id={`${idPrefix}height-cm`}
              type="number"
              inputMode="numeric"
              min={NUTRITION_CONSTANTS.MIN_HEIGHT_CM}
              max={NUTRITION_CONSTANTS.MAX_HEIGHT_CM}
              className="fm-bp-input tabular-nums"
              value={heightCm}
              onInput={(e) => onHeightCmChange((e.target as HTMLInputElement).value)}
              onChange={(e) => onHeightCmChange(e.target.value)}
            />
          </div>

          {!isCheckpointLocked && (
            <div className="fm-bp-field">
              <label htmlFor={`${idPrefix}weight-kg`} className="fm-bp-field-label">
                {weightLabel}
              </label>
              <input
                id={`${idPrefix}weight-kg`}
                type="number"
                inputMode="decimal"
                step="0.1"
                className="fm-bp-input tabular-nums"
                value={weightKg}
                onInput={(e) => onWeightKgChange((e.target as HTMLInputElement).value)}
                onChange={(e) => onWeightKgChange(e.target.value)}
              />
            </div>
          )}

          <div className={`fm-bp-field ${isCheckpointLocked ? 'is-full' : ''}`}>
            <label htmlFor={`${idPrefix}target-weight-kg`} className="fm-bp-field-label">
              Cân nặng mục tiêu (kg)
            </label>
            <input
              id={`${idPrefix}target-weight-kg`}
              type="number"
              inputMode="decimal"
              step="0.1"
              className="fm-bp-input tabular-nums"
              value={targetWeightKg}
              onInput={(e) => onTargetWeightKgChange((e.target as HTMLInputElement).value)}
              onChange={(e) => onTargetWeightKgChange(e.target.value)}
            />
          </div>

          {!isCheckpointLocked && (
            <div className="fm-bp-field is-full">
              <label htmlFor={`${idPrefix}body-fat`} className="fm-bp-field-label">
                Body Fat % (0 nếu chưa đo)
              </label>
              <input
                id={`${idPrefix}body-fat`}
                type="number"
                inputMode="decimal"
                step="0.5"
                placeholder="Để trống hoặc 0 để tự ước tính"
                className="fm-bp-input tabular-nums"
                value={bodyFatPct}
                onInput={(e) => onBodyFatPctChange((e.target as HTMLInputElement).value)}
                onChange={(e) => onBodyFatPctChange(e.target.value)}
              />
            </div>
          )}
        </div>
      </section>

      {/* VẬN ĐỘNG & CHIP CHỌN NHANH BƯỚC CHÂN */}
      <section className="fm-bp-card">
        <div className="fm-bp-section-title">Mức độ vận động</div>

        <div className="fm-bp-field">
          <label htmlFor={`${idPrefix}daily-steps`} className="fm-bp-field-label">
            Số bước đi bộ / ngày
          </label>
          <input
            id={`${idPrefix}daily-steps`}
            type="number"
            inputMode="numeric"
            step="500"
            className="fm-bp-input tabular-nums"
            value={dailySteps}
            onInput={(e) => onDailyStepsChange((e.target as HTMLInputElement).value)}
            onChange={(e) => onDailyStepsChange(e.target.value)}
          />
          <div className="fm-bp-step-chips" role="group" aria-label="Chọn nhanh số bước mỗi ngày">
            {NUTRITION_CONSTANTS.DAILY_STEP_PRESETS.map((preset) => {
              const active = numericSteps === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={active}
                  className={`fm-bp-step-chip tabular-nums ${active ? 'is-active' : ''}`}
                  onClick={() => onSelectStepPreset(preset)}
                >
                  {preset.toLocaleString('vi-VN')}
                </button>
              );
            })}
          </div>
        </div>

        <div className="fm-bp-stepper-row no-swipeback">
          <span className="fm-bp-stepper-label">Số buổi tập / tuần</span>
          <Stepper
            className="fm-bp-stepper no-swipeback"
            value={workoutsPerWeek}
            min={0}
            max={NUTRITION_CONSTANTS.MAX_WORKOUTS_PER_WEEK}
            onStepperChange={(val) => onWorkoutsPerWeekChange(Number(val))}
          />
        </div>
      </section>
    </div>
  );
}
