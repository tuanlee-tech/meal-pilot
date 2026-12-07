import React, { useEffect, useMemo, useState } from 'react';
import {
  Block,
  BlockTitle,
  Button,
  f7,
  List,
  ListInput,
  ListItem,
  PageContent,
  Sheet,
  Stepper,
} from 'framework7-react';
import { CloseXIcon, LockGlyphIcon, SegmentedTabs } from '../../components/ui';
import { NUTRITION_CONSTANTS } from '../../config/constants';
import { calculateNutritionPlan } from '../../core/calculator';
import type {
  BaselineCheckpoint,
  BiologicalSex,
  BodyProfileInput,
  GoalType,
  MetabolicAdjustment,
  RecalibrationComputationResult,
  RecalibrationEligibility,
} from '../../types/domain';

interface ProfileSheetModalProps {
  opened: boolean;
  onClose: () => void;
  profile: BodyProfileInput;
  startWeightKg: number;
  baselineCheckpoint: BaselineCheckpoint | null;
  metabolicAdjustment: MetabolicAdjustment;
  recalibrationEligibility: RecalibrationEligibility;
  recalibrationPreview: RecalibrationComputationResult | null;
  onSave: (nextProfile: BodyProfileInput, startWeightKg: number) => void;
  onRecalibrate: () => void;
  onResetCheckpoint: () => void;
}

const SEX_OPTIONS: ReadonlyArray<{ id: BiologicalSex; label: string }> = [
  { id: 'male', label: 'Nam' },
  { id: 'female', label: 'Nữ' },
];

const GOAL_OPTIONS: ReadonlyArray<{ id: GoalType; label: string }> = [
  { id: 'cut', label: 'Giảm mỡ' },
  { id: 'maintain', label: 'Giữ cân' },
  { id: 'bulk', label: 'Tăng cơ' },
];

export function ProfileSheetModal({
  opened,
  onClose,
  profile,
  startWeightKg,
  baselineCheckpoint,
  metabolicAdjustment,
  recalibrationEligibility,
  recalibrationPreview,
  onSave,
  onRecalibrate,
  onResetCheckpoint,
}: ProfileSheetModalProps) {
  const [sex, setSex] = useState<BiologicalSex>(profile.sex ?? NUTRITION_CONSTANTS.DEFAULT_SEX);
  const [ageYears, setAgeYears] = useState(
    String(profile.ageYears ?? NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS),
  );
  const [heightCm, setHeightCm] = useState(
    String(profile.heightCm ?? NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM),
  );
  const [weightKg, setWeightKg] = useState(String(profile.weightKg));
  const [targetWeightKg, setTargetWeightKg] = useState(String(profile.targetWeightKg ?? 65));
  const [bodyFatPct, setBodyFatPct] = useState(String(profile.bodyFatPct || ''));
  const [dailySteps, setDailySteps] = useState(String(profile.dailySteps));
  const [workoutsPerWeek, setWorkoutsPerWeek] = useState(profile.workoutsPerWeek);
  const [goal, setGoal] = useState<GoalType>(profile.goal);

  useEffect(() => {
    if (opened || baselineCheckpoint === null) {
      setSex(profile.sex ?? NUTRITION_CONSTANTS.DEFAULT_SEX);
      setAgeYears(String(profile.ageYears ?? NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS));
      setHeightCm(String(profile.heightCm ?? NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM));
      setWeightKg(String(baselineCheckpoint ? baselineCheckpoint.weightKg : profile.weightKg));
      setTargetWeightKg(String(profile.targetWeightKg ?? 65));
      const sourceBf = baselineCheckpoint ? baselineCheckpoint.bodyFatPct : profile.bodyFatPct;
      setBodyFatPct(sourceBf > 0 ? String(sourceBf) : '');
      setDailySteps(String(profile.dailySteps));
      setWorkoutsPerWeek(profile.workoutsPerWeek);
      setGoal(profile.goal);
    }
  }, [opened, profile, baselineCheckpoint]);

  const parsedBodyFat = baselineCheckpoint
    ? baselineCheckpoint.bodyFatPct
    : Math.max(0, Number(bodyFatPct) || 0);
  const effectiveWeightKg = baselineCheckpoint
    ? baselineCheckpoint.weightKg
    : Number(weightKg) || profile.weightKg;

  const previewPlan = useMemo(
    () =>
      calculateNutritionPlan(
        {
          sex,
          ageYears: Number(ageYears) || NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS,
          heightCm: Number(heightCm) || NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM,
          weightKg: effectiveWeightKg,
          bodyFatPct: parsedBodyFat,
          dailySteps: Number(dailySteps) || 0,
          workoutsPerWeek,
          goal,
          targetWeightKg: Number(targetWeightKg) || 65,
        },
        metabolicAdjustment,
      ),
    [
      sex,
      ageYears,
      heightCm,
      effectiveWeightKg,
      parsedBodyFat,
      dailySteps,
      workoutsPerWeek,
      goal,
      targetWeightKg,
      metabolicAdjustment,
    ],
  );

  const handleClose = () => {
    try {
      f7?.sheet?.close('.fm-profile-sheet');
    } catch {
      // Ignore in test environment
    }
    onClose();
  };

  const handleSave = () => {
    onSave(
      {
        sex,
        ageYears: Math.min(90, Math.max(14, Number(ageYears) || NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS)),
        heightCm: Math.min(230, Math.max(120, Number(heightCm) || NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM)),
        weightKg: effectiveWeightKg,
        bodyFatPct: parsedBodyFat,
        dailySteps: Math.max(0, Number(dailySteps) || 0),
        workoutsPerWeek,
        goal,
        targetWeightKg: Number(targetWeightKg) || 65,
      },
      baselineCheckpoint ? baselineCheckpoint.weightKg : startWeightKg,
    );
    handleClose();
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
              onResetCheckpoint();
            },
          },
        ],
      })
      .open();
  };

  const isCheckpointLocked = baselineCheckpoint !== null;
  const deltaBadge =
    metabolicAdjustment.deltaCalories > 0
      ? `+${metabolicAdjustment.deltaCalories} kcal hiệu chỉnh`
      : metabolicAdjustment.deltaCalories < 0
        ? `${metabolicAdjustment.deltaCalories} kcal hiệu chỉnh`
        : null;

  const rateText =
    recalibrationPreview !== null
      ? `${recalibrationPreview.weeklyRatePct > 0 ? '+' : ''}${recalibrationPreview.weeklyRatePct}%/tuần`
      : '';

  const projectedStepText =
    recalibrationPreview !== null
      ? recalibrationPreview.stepCalories > 0
        ? `+${recalibrationPreview.stepCalories} kcal`
        : recalibrationPreview.stepCalories < 0
          ? `${recalibrationPreview.stepCalories} kcal`
          : 'Giữ nguyên calo'
      : '';

  return (
    <Sheet
      className="fm-profile-sheet"
      opened={opened}
      onSheetClosed={onClose}
      backdrop
      closeByBackdropClick
      style={{ height: 'auto', maxHeight: '90vh', borderTopLeftRadius: '28px', borderTopRightRadius: '28px' }}
    >
      <div className="fm-sheet-handle" />
      <div className="fm-sheet-head">
        <h2 className="fm-sheet-title">Hồ sơ cơ thể</h2>
        <button type="button" aria-label="Đóng hồ sơ" className="fm-sheet-close" onClick={handleClose}>
          <CloseXIcon />
        </button>
      </div>

      <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
        <div className="fm-profile-preview-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '14px' }}>
            <span>Khẩu phần đề xuất</span>
            <span style={{ color: 'var(--f7-theme-color)', fontWeight: 700 }} className="tabular-nums">
              {previewPlan.targetCalories} kcal/ngày
            </span>
          </div>
          <div style={{ marginTop: '4px', fontSize: '12px', opacity: 0.85 }} className="tabular-nums">
            BMI {previewPlan.bmi} / LBM {previewPlan.lbmKg}kg / TDEE {previewPlan.tdee}
          </div>
          <div style={{ marginTop: '3px', fontSize: '11.5px', opacity: 0.78 }} className="tabular-nums">
            {previewPlan.proteinGrams}P - {previewPlan.carbsGrams}C - {previewPlan.fatGrams}F
            {previewPlan.bodyFatEstimated
              ? ` (Ước tính mỡ ${previewPlan.clampedBodyFatPct}%)`
              : ''}
          </div>
          {deltaBadge && (
            <div style={{ marginTop: '5px', fontSize: '11.5px', fontWeight: 600, color: 'var(--f7-theme-color)' }} className="tabular-nums">
              Đang áp dụng: {deltaBadge}
            </div>
          )}
          {previewPlan.targetCalories === NUTRITION_CONSTANTS.MIN_SAFE_CALORIES && (
            <div style={{ marginTop: '4px', fontSize: '12px', fontWeight: 600, color: '#f79009' }}>
              Đã khóa sàn an toàn {NUTRITION_CONSTANTS.MIN_SAFE_CALORIES} kcal/ngày
            </div>
          )}
        </div>

        {/* KHỐI MỐC KHỞI ĐIỂM BẤT BIẾN */}
        {isCheckpointLocked ? (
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
        )}

        <BlockTitle style={{ marginTop: '8px' }}>Giới tính sinh học</BlockTitle>
        <div className="fm-seg-wrap">
          <SegmentedTabs
            options={SEX_OPTIONS}
            value={sex}
            onChange={setSex}
            layoutGroupId="profile-sex-tabs"
            compact
            ariaLabel="Giới tính sinh học"
          />
        </div>

        <BlockTitle style={{ marginTop: '4px' }}>Chiến lược dinh dưỡng</BlockTitle>
        <div className="fm-seg-wrap">
          <SegmentedTabs
            options={GOAL_OPTIONS}
            value={goal}
            onChange={setGoal}
            layoutGroupId="profile-goal-tabs"
            ariaLabel="Chiến lược dinh dưỡng"
          />
        </div>

        <List strongIos insetIos dividersIos>
          <ListInput
            label="Tuổi (năm)"
            type="number"
            min="14"
            max="90"
            value={ageYears}
            onInput={(e) => setAgeYears((e.target as HTMLInputElement).value)}
          />
          <ListInput
            label="Chiều cao (cm)"
            type="number"
            min="120"
            max="230"
            value={heightCm}
            onInput={(e) => setHeightCm((e.target as HTMLInputElement).value)}
          />
          {!isCheckpointLocked && (
            <>
              <ListInput
                label="Cân nặng gốc (kg)"
                type="number"
                step="0.1"
                value={weightKg}
                onInput={(e) => setWeightKg((e.target as HTMLInputElement).value)}
              />
              <ListInput
                label="Body Fat % (0 nếu chưa đo)"
                type="number"
                step="0.5"
                placeholder="Để trống hoặc 0 để tự ước tính"
                value={bodyFatPct}
                onInput={(e) => setBodyFatPct((e.target as HTMLInputElement).value)}
              />
            </>
          )}
          <ListInput
            label="Cân mục tiêu (kg)"
            type="number"
            step="0.1"
            value={targetWeightKg}
            onInput={(e) => setTargetWeightKg((e.target as HTMLInputElement).value)}
          />
          <ListInput
            label="Số bước đi bộ / ngày"
            type="number"
            step="500"
            value={dailySteps}
            onInput={(e) => setDailySteps((e.target as HTMLInputElement).value)}
          />
          <ListItem title="Số buổi tập / tuần">
            <Stepper
              slot="after"
              value={workoutsPerWeek}
              min={0}
              max={7}
              round
              onStepperChange={(val) => setWorkoutsPerWeek(Number(val))}
            />
          </ListItem>
        </List>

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

          {recalibrationEligibility.eligible && recalibrationPreview ? (
            <>
              <div className="fm-recal-grid tabular-nums">
                <div>
                  <div className="fm-checkpoint-label">TB 7 ngày qua</div>
                  <div className="fm-checkpoint-val">{recalibrationPreview.rollingAvgWeightKg.toFixed(1)} kg</div>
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
                onClick={() => onRecalibrate()}
              >
                Hiệu chỉnh sinh học
              </button>
            </>
          ) : (
            <>
              <div className="fm-recal-locked-text tabular-nums">
                {recalibrationEligibility.reason === 'NO_CHECKPOINT' ? (
                  <span>Hãy lưu Hồ sơ cơ thể lần đầu để chốt Mốc khởi điểm trước khi bắt đầu chu kỳ 7 ngày.</span>
                ) : (
                  <>
                    <div>
                      {recalibrationEligibility.daysRemaining > 0
                        ? `Còn thiếu ${recalibrationEligibility.daysRemaining} ngày để đủ chu kỳ 7 ngày (đã qua ${recalibrationEligibility.daysElapsed} ngày).`
                        : 'Đã đủ chu kỳ 7 ngày.'}
                    </div>
                    <div style={{ marginTop: '3px' }}>
                      {recalibrationEligibility.weighInsRemaining > 0
                        ? `Còn thiếu ${recalibrationEligibility.weighInsRemaining} lần cân (${recalibrationEligibility.weighInsCount}/3 lần trong 7 ngày gần nhất).`
                        : `Đã đủ ${recalibrationEligibility.weighInsCount}/3 lần cân trong 7 ngày gần nhất.`}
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

        <Block style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <Button fill round large onClick={handleSave}>
            {isCheckpointLocked ? 'Lưu thay đổi Hồ sơ cơ thể' : 'Lưu hồ sơ & Chốt Mốc khởi điểm'}
          </Button>
          {isCheckpointLocked && (
            <button type="button" className="fm-btn-danger-soft" onClick={handleResetConfirm}>
              Đặt lại Checkpoint mới
            </button>
          )}
        </Block>
      </PageContent>
    </Sheet>
  );
}
