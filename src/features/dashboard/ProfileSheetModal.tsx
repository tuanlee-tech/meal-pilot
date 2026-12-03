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
import { CloseXIcon, SegmentedTabs } from '../../components/ui';
import { NUTRITION_CONSTANTS } from '../../config/constants';
import { calculateNutritionPlan } from '../../core/calculator';
import type { BiologicalSex, BodyProfileInput, GoalType } from '../../types/domain';

interface ProfileSheetModalProps {
  opened: boolean;
  onClose: () => void;
  profile: BodyProfileInput;
  startWeightKg: number;
  onSave: (nextProfile: BodyProfileInput, startWeightKg: number) => void;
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
  onSave,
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
    if (opened) {
      setSex(profile.sex ?? NUTRITION_CONSTANTS.DEFAULT_SEX);
      setAgeYears(String(profile.ageYears ?? NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS));
      setHeightCm(String(profile.heightCm ?? NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM));
      setWeightKg(String(profile.weightKg));
      setTargetWeightKg(String(profile.targetWeightKg ?? 65));
      setBodyFatPct(profile.bodyFatPct > 0 ? String(profile.bodyFatPct) : '');
      setDailySteps(String(profile.dailySteps));
      setWorkoutsPerWeek(profile.workoutsPerWeek);
      setGoal(profile.goal);
    }
  }, [opened, profile]);

  const parsedBodyFat = Math.max(0, Number(bodyFatPct) || 0);

  const previewPlan = useMemo(
    () =>
      calculateNutritionPlan({
        sex,
        ageYears: Number(ageYears) || NUTRITION_CONSTANTS.DEFAULT_AGE_YEARS,
        heightCm: Number(heightCm) || NUTRITION_CONSTANTS.DEFAULT_HEIGHT_CM,
        weightKg: Number(weightKg) || profile.weightKg,
        bodyFatPct: parsedBodyFat,
        dailySteps: Number(dailySteps) || 0,
        workoutsPerWeek,
        goal,
        targetWeightKg: Number(targetWeightKg) || 65,
      }),
    [sex, ageYears, heightCm, weightKg, parsedBodyFat, dailySteps, workoutsPerWeek, goal, targetWeightKg, profile],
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
        weightKg: Number(weightKg) || profile.weightKg,
        bodyFatPct: parsedBodyFat,
        dailySteps: Math.max(0, Number(dailySteps) || 0),
        workoutsPerWeek,
        goal,
        targetWeightKg: Number(targetWeightKg) || 65,
      },
      startWeightKg,
    );
    handleClose();
  };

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
        <h2 className="fm-sheet-title">Hồ sơ sinh học</h2>
        <button type="button" aria-label="Đóng hồ sơ" className="fm-sheet-close" onClick={handleClose}>
          <CloseXIcon />
        </button>
      </div>

      <PageContent style={{ paddingTop: 0, paddingBottom: '28px' }}>
        <div
          style={{
            margin: '4px 16px 10px',
            padding: '14px 16px',
            borderRadius: '18px',
            background: 'rgba(18, 183, 106, 0.12)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: '14px' }}>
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
          {previewPlan.targetCalories === NUTRITION_CONSTANTS.MIN_SAFE_CALORIES && (
            <div style={{ marginTop: '4px', fontSize: '12px', fontWeight: 600, color: '#f79009' }}>
              Đã khóa sàn an toàn {NUTRITION_CONSTANTS.MIN_SAFE_CALORIES} kcal/ngày
            </div>
          )}
        </div>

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
          <ListInput
            label="Cân hiện tại (kg)"
            type="number"
            step="0.1"
            value={weightKg}
            onInput={(e) => setWeightKg((e.target as HTMLInputElement).value)}
          />
          <ListInput
            label="Cân mục tiêu (kg)"
            type="number"
            step="0.1"
            value={targetWeightKg}
            onInput={(e) => setTargetWeightKg((e.target as HTMLInputElement).value)}
          />
          <ListInput
            label="Body Fat % (0 nếu chưa đo)"
            type="number"
            step="0.5"
            placeholder="Để trống hoặc 0 để tự ước tính"
            value={bodyFatPct}
            onInput={(e) => setBodyFatPct((e.target as HTMLInputElement).value)}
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

        <Block>
          <Button fill round large onClick={handleSave}>
            Lưu & Tính lại thực đơn 7 ngày
          </Button>
        </Block>
      </PageContent>
    </Sheet>
  );
}
