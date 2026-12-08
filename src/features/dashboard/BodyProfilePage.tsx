import React from 'react';
import { f7 } from 'framework7-react';
import {
  navigateSubpageBack,
  SubpageHeader,
  type SubpageRouterLike,
} from '../../components/layout/LazySubpage';
import { LockGlyphIcon } from '../../components/ui';
import { RECALIBRATION_CONSTANTS } from '../../config/constants';
import { clampUnitRatio } from '../../core/calculator';
import { BodyProfileEditor } from './BodyProfileEditor';
import { useDashboard } from './useDashboard';
import { useProfileForm } from './useProfileForm';

interface BodyProfilePageProps {
  f7router?: SubpageRouterLike;
}

export function BodyProfilePage({ f7router }: BodyProfilePageProps) {
  const {
    profile,
    baselineCheckpoint,
    metabolicAdjustment,
    recalibrationEligibility,
    recalibrationPreview,
    updateProfileAndRecalculate,
    runMetabolicRecalibration,
    resetBaselineCheckpoint,
  } = useDashboard();

  const {
    sex,
    setSex,
    ageYears,
    setAgeYears,
    heightCm,
    setHeightCm,
    weightKg,
    setWeightKg,
    targetWeightKg,
    setTargetWeightKg,
    bodyFatPct,
    setBodyFatPct,
    dailySteps,
    setDailySteps,
    selectDailyStepPreset,
    workoutsPerWeek,
    setWorkoutsPerWeek,
    goal,
    setGoal,
    previewPlan,
    macroSplit,
    bmiCategoryLabel,
    isCheckpointLocked,
    isAtCalorieFloor,
    deltaBadge,
    rateText,
    projectedStepText,
    submitProfile,
  } = useProfileForm({
    opened: true,
    profile,
    baselineCheckpoint,
    metabolicAdjustment,
    recalibrationPreview,
    onSave: updateProfileAndRecalculate,
  });

  const handleSave = () => {
    submitProfile();
    navigateSubpageBack(f7router);
  };

  const handleResetConfirm = () => {
    f7?.dialog
      ?.create({
        title: 'Đặt lại Checkpoint mới',
        text: 'Thao tác này mở khóa nhập lại cân nặng gốc, tỷ lệ mỡ gốc và xóa bộ bù trừ hiệu chỉnh cũ để bắt đầu chu kỳ mới. Lịch sử chỉ số cơ thể vẫn được giữ nguyên.',
        buttons: [
          { text: 'Hủy' },
          {
            text: 'Đặt lại',
            strong: true,
            onClick: () => {
              resetBaselineCheckpoint();
            },
          },
        ],
      })
      .open();
  };

  const clampedDays = Math.min(
    recalibrationEligibility.daysElapsed,
    RECALIBRATION_CONSTANTS.MIN_CYCLE_DAYS,
  );
  const clampedWeighIns = Math.min(
    recalibrationEligibility.weighInsCount,
    RECALIBRATION_CONSTANTS.MIN_WEIGH_INS_IN_WINDOW,
  );
  const daysRatio = clampUnitRatio(clampedDays, RECALIBRATION_CONSTANTS.MIN_CYCLE_DAYS);
  const weighInsRatio = clampUnitRatio(
    clampedWeighIns,
    RECALIBRATION_CONSTANTS.MIN_WEIGH_INS_IN_WINDOW,
  );

  const checkpointSlot = baselineCheckpoint ? (
    <section className="fm-checkpoint-card" aria-label="Checkpoint gốc">
      <div className="fm-checkpoint-head">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '13px' }}>
          <LockGlyphIcon size={15} />
          <span>Checkpoint gốc</span>
        </div>
        <span className="fm-recal-status-pill is-locked-badge tabular-nums">
          Từ {baselineCheckpoint.capturedAt}
        </span>
      </div>
      <div className="fm-checkpoint-grid tabular-nums">
        <div>
          <div className="fm-checkpoint-label">Cân nặng gốc</div>
          <div className="fm-checkpoint-val">{baselineCheckpoint.weightKg.toFixed(1)} kg</div>
        </div>
        <div>
          <div className="fm-checkpoint-label">Tỷ lệ mỡ gốc</div>
          <div className="fm-checkpoint-val">
            {baselineCheckpoint.bodyFatPct > 0 ? `${baselineCheckpoint.bodyFatPct}%` : 'Tự ước tính'}
          </div>
        </div>
      </div>
      <div className="fm-checkpoint-note">
        Thông số gốc được khóa chỉ đọc để giữ mốc so sánh xuyên suốt hành trình và không bị ghi đè khi ghi cân hằng ngày.
      </div>
    </section>
  ) : (
    <section className="fm-sample-sheet-notice">
      <div style={{ fontWeight: 700, fontSize: '13px' }}>Đang ở chế độ thông số mẫu</div>
      <div style={{ fontSize: '12px', marginTop: '3px', lineHeight: 1.45, opacity: 0.85 }}>
        Nhập cân nặng và tỷ lệ mỡ thực tế bên dưới rồi bấm Lưu để chốt Mốc khởi điểm bất biến.
      </div>
    </section>
  );

  return (
    <>
      <SubpageHeader title="Hồ sơ cơ thể" f7router={f7router} />

      <div className="fm-bp-shell fm-page-end">
        <BodyProfileEditor
          idPrefix="profile-"
          heroLabel="Kế hoạch dinh dưỡng"
          layoutGroupPrefix="body-profile"
          sex={sex}
          onSexChange={setSex}
          goal={goal}
          onGoalChange={setGoal}
          ageYears={ageYears}
          onAgeYearsChange={setAgeYears}
          heightCm={heightCm}
          onHeightCmChange={setHeightCm}
          weightKg={weightKg}
          onWeightKgChange={setWeightKg}
          weightLabel="Cân nặng gốc (kg)"
          targetWeightKg={targetWeightKg}
          onTargetWeightKgChange={setTargetWeightKg}
          bodyFatPct={bodyFatPct}
          onBodyFatPctChange={setBodyFatPct}
          dailySteps={dailySteps}
          onDailyStepsChange={setDailySteps}
          onSelectStepPreset={selectDailyStepPreset}
          workoutsPerWeek={workoutsPerWeek}
          onWorkoutsPerWeekChange={setWorkoutsPerWeek}
          previewPlan={previewPlan}
          macroSplit={macroSplit}
          bmiCategoryLabel={bmiCategoryLabel}
          isCheckpointLocked={isCheckpointLocked}
          deltaBadge={deltaBadge}
          isAtCalorieFloor={isAtCalorieFloor}
          afterHeroSlot={checkpointSlot}
        />

        {/* KHỐI HIỆU CHỈNH SINH HỌC HÀNG TUẦN */}
        <section className="fm-recal-card" aria-label="Hiệu chỉnh sinh học hàng tuần">
          <div className="fm-checkpoint-head">
            <span style={{ fontWeight: 700, fontSize: '13.5px' }}>Hiệu chỉnh sinh học</span>
            <span
              className={`fm-recal-status-pill ${recalibrationEligibility.eligible ? 'is-ready' : 'is-locked'}`}
            >
              {recalibrationEligibility.eligible ? 'Sẵn sàng' : 'Đang khóa'}
            </span>
          </div>

          <div className="fm-recal-progress-grid tabular-nums">
            <div className="fm-recal-progress-item">
              <div className="fm-recal-progress-head">
                <span>Chu kỳ 7 ngày</span>
                <span>
                  {clampedDays}/{RECALIBRATION_CONSTANTS.MIN_CYCLE_DAYS} ngày
                </span>
              </div>
              <div className="fm-recal-progress-track">
                <div
                  className="fm-recal-progress-fill"
                  style={{ width: `${Math.round(daysRatio * 100)}%` }}
                />
              </div>
            </div>

            <div className="fm-recal-progress-item">
              <div className="fm-recal-progress-head">
                <span>Lần cân gần nhất</span>
                <span>
                  {clampedWeighIns}/{RECALIBRATION_CONSTANTS.MIN_WEIGH_INS_IN_WINDOW} lần cân
                </span>
              </div>
              <div className="fm-recal-progress-track">
                <div
                  className="fm-recal-progress-fill"
                  style={{ width: `${Math.round(weighInsRatio * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {recalibrationEligibility.eligible && recalibrationPreview ? (
            <>
              <div className="fm-recal-grid tabular-nums">
                <div>
                  <div className="fm-checkpoint-label">TB 7 ngày qua</div>
                  <div className="fm-checkpoint-val">
                    {recalibrationPreview.rollingAvgWeightKg.toFixed(1)} kg
                  </div>
                </div>
                <div>
                  <div className="fm-checkpoint-label">Tốc độ thực tế</div>
                  <div className="fm-checkpoint-val">{rateText}</div>
                </div>
              </div>
              <div className="fm-recal-summary tabular-nums">
                Đề xuất: <strong>{projectedStepText}</strong> để đạt{' '}
                <strong>{recalibrationPreview.nextPlan.targetCalories} kcal</strong> và{' '}
                <strong>{recalibrationPreview.nextPlan.proteinGrams}g Đạm</strong>.
              </div>
              <button
                type="button"
                className="fm-btn-primary"
                style={{ marginTop: '10px', height: '42px' }}
                onClick={() => runMetabolicRecalibration()}
              >
                Hiệu chỉnh sinh học
              </button>
            </>
          ) : (
            <>
              <div className="fm-recal-locked-text tabular-nums">
                {recalibrationEligibility.reason === 'NO_CHECKPOINT' ? (
                  <span>
                    Hãy lưu Hồ sơ cơ thể lần đầu để chốt Mốc khởi điểm trước khi bắt đầu chu kỳ 7 ngày.
                  </span>
                ) : (
                  <>
                    <div>
                      {recalibrationEligibility.daysRemaining > 0
                        ? `Còn thiếu ${recalibrationEligibility.daysRemaining} ngày để đủ chu kỳ ${RECALIBRATION_CONSTANTS.MIN_CYCLE_DAYS} ngày (đã qua ${recalibrationEligibility.daysElapsed} ngày).`
                        : `Đã đủ chu kỳ ${RECALIBRATION_CONSTANTS.MIN_CYCLE_DAYS} ngày.`}
                    </div>
                    <div style={{ marginTop: '3px' }}>
                      {recalibrationEligibility.weighInsRemaining > 0
                        ? `Còn thiếu ${recalibrationEligibility.weighInsRemaining} lần cân (${recalibrationEligibility.weighInsCount}/${RECALIBRATION_CONSTANTS.MIN_WEIGH_INS_IN_WINDOW} lần trong ${RECALIBRATION_CONSTANTS.ROLLING_WINDOW_DAYS} ngày gần nhất).`
                        : `Đã đủ ${recalibrationEligibility.weighInsCount}/${RECALIBRATION_CONSTANTS.MIN_WEIGH_INS_IN_WINDOW} lần cân trong ${RECALIBRATION_CONSTANTS.ROLLING_WINDOW_DAYS} ngày gần nhất.`}
                    </div>
                  </>
                )}
                {metabolicAdjustment.lastRecalibratedAt && (
                  <div style={{ marginTop: '4px', opacity: 0.78 }}>
                    Lần hiệu chỉnh gần nhất: {metabolicAdjustment.lastRecalibratedAt}
                  </div>
                )}
              </div>
              <button
                type="button"
                className="fm-btn-soft fm-recal-btn-disabled"
                disabled
                style={{ marginTop: '10px' }}
              >
                Hiệu chỉnh sinh học
              </button>
            </>
          )}
        </section>

        <div className="fm-bp-actions">
          <button type="button" className="fm-btn-primary" onClick={handleSave}>
            {isCheckpointLocked
              ? 'Lưu thay đổi Hồ sơ cơ thể'
              : 'Lưu hồ sơ & Chốt Mốc khởi điểm'}
          </button>
          {isCheckpointLocked && (
            <button type="button" className="fm-btn-danger-soft" onClick={handleResetConfirm}>
              Đặt lại Checkpoint mới
            </button>
          )}
        </div>
      </div>
    </>
  );
}

export default BodyProfilePage;
