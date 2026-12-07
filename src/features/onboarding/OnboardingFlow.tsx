import React from 'react';
import {
  List,
  ListInput,
  ListItem,
  Page,
  Stepper,
  View,
} from 'framework7-react';
import {
  ChevronLeftIcon,
  FlamePulseIcon,
  MenuPlateIcon,
  SegmentedTabs,
  SparkRingIcon,
} from '../../components/ui';
import { NUTRITION_CONSTANTS } from '../../config/constants';
import type { BiologicalSex, GoalType } from '../../types/domain';
import { COOKING_FILTERS, MEAL_STRUCTURE_OPTIONS } from '../meal-plan/constants';
import { useOnboarding } from './useOnboarding';

interface OnboardingFlowProps {
  onRequestAuth?: () => void;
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

export function OnboardingFlow({ onRequestAuth }: OnboardingFlowProps) {
  const {
    step,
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
    workoutsPerWeek,
    setWorkoutsPerWeek,
    goal,
    setGoal,
    mealStructure,
    setMealStructure,
    cookingStyle,
    setCookingStyle,
    previewPlan,
    errorMessage,
    goNextFromStep1,
    goNextFromStep2,
    goBack,
    finishOnboarding,
    notifyAuthPending,
    authUser,
  } = useOnboarding();

  const handleAuthClick = () => {
    if (onRequestAuth) {
      onRequestAuth();
      return;
    }
    notifyAuthPending();
  };

  return (
    <View main>
      <Page noNavbar name="onboarding" className="fm-onboarding-page">
        <div className="fm-onboarding-shell">
          <div className="fm-onboarding-progress" aria-label={`Bước ${step} trên 3`}>
            {[1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`fm-onboarding-dot ${step >= idx ? 'is-active' : ''}`}
              />
            ))}
            <span className="fm-onboarding-step-label tabular-nums">Bước {step}/3</span>
          </div>

          {step === 1 && (
            <section className="fm-onboarding-step">
              <div className="fm-onboarding-hero">
                <div className="fm-onboarding-hero-badge">
                  <FlamePulseIcon size={28} />
                </div>
                <h1 className="fm-onboarding-title">Chào mừng đến với MealPilot</h1>
                <p className="fm-onboarding-subtitle">
                  Chế độ lái tự động cho dinh dưỡng thể hình hằng tuần: tính calo chuẩn xác, tự động co giãn khẩu phần và gom danh sách đi chợ.
                </p>
              </div>

              <div className="fm-onboarding-highlights">
                <div className="fm-onboarding-highlight-row">
                  <span className="fm-onboarding-highlight-icon">
                    <SparkRingIcon size={18} />
                  </span>
                  <div>
                    <div className="fm-onboarding-highlight-title">Mốc khởi điểm bất biến</div>
                    <div className="fm-onboarding-highlight-sub">
                      Theo dõi cân nặng mỗi ngày mà không làm nhảy khẩu phần.
                    </div>
                  </div>
                </div>
                <div className="fm-onboarding-highlight-row">
                  <span className="fm-onboarding-highlight-icon">
                    <MenuPlateIcon size={18} />
                  </span>
                  <div>
                    <div className="fm-onboarding-highlight-title">Thực đơn 7 ngày linh hoạt</div>
                    <div className="fm-onboarding-highlight-sub">
                      Đổi món, đổi buổi và tự động cân chỉnh theo đơn vị đời thường.
                    </div>
                  </div>
                </div>
              </div>

              <div className="fm-onboarding-actions">
                {authUser ? (
                  <>
                    <div className="fm-onboarding-summary-card" style={{ marginBottom: '4px' }}>
                      Đang đăng nhập: <strong>{authUser.email || authUser.displayName}</strong>
                    </div>
                    <button
                      type="button"
                      className="fm-btn-primary"
                      onClick={goNextFromStep1}
                    >
                      Tiếp tục thiết lập hồ sơ
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="fm-btn-primary"
                      onClick={goNextFromStep1}
                    >
                      Dùng ngay không cần đăng nhập
                    </button>
                    <button
                      type="button"
                      className="fm-btn-soft"
                      onClick={handleAuthClick}
                    >
                      Đăng nhập với Google / Email
                    </button>
                  </>
                )}
              </div>
            </section>
          )}

          {step === 2 && (
            <section className="fm-onboarding-step">
              <div className="fm-onboarding-header-row">
                <button
                  type="button"
                  className="fm-icon-btn"
                  aria-label="Quay lại bước 1"
                  onClick={goBack}
                >
                  <ChevronLeftIcon size={18} />
                </button>
                <div>
                  <h1 className="fm-onboarding-heading">Hồ sơ cơ thể</h1>
                  <p className="fm-onboarding-caption">
                    Thông số này dùng để chốt Mốc khởi điểm và tính calo mục tiêu.
                  </p>
                </div>
              </div>

              <div className="fm-profile-preview-card" style={{ margin: '0 0 12px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    fontWeight: 600,
                    fontSize: '14px',
                  }}
                >
                  <span>Kế hoạch dinh dưỡng dự kiến</span>
                  <span style={{ color: 'var(--f7-theme-color)', fontWeight: 700 }} className="tabular-nums">
                    {previewPlan.targetCalories} kcal/ngày
                  </span>
                </div>
                <div style={{ marginTop: '4px', fontSize: '12px', opacity: 0.85 }} className="tabular-nums">
                  TDEE {previewPlan.tdee} / LBM {previewPlan.lbmKg}kg / {previewPlan.proteinGrams}P - {previewPlan.carbsGrams}C - {previewPlan.fatGrams}F
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  style={{
                    marginBottom: '12px',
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

              <div className="fm-onboarding-seg-block">
                <div className="fm-onboarding-field-label">Giới tính sinh học</div>
                <SegmentedTabs
                  options={SEX_OPTIONS}
                  value={sex}
                  onChange={setSex}
                  layoutGroupId="onboarding-sex-tabs"
                  compact
                  ariaLabel="Giới tính sinh học"
                />
              </div>

              <div className="fm-onboarding-seg-block">
                <div className="fm-onboarding-field-label">Mục tiêu</div>
                <SegmentedTabs
                  options={GOAL_OPTIONS}
                  value={goal}
                  onChange={setGoal}
                  layoutGroupId="onboarding-goal-tabs"
                  ariaLabel="Mục tiêu dinh dưỡng"
                />
              </div>

              <List strongIos insetIos dividersIos style={{ margin: '8px 0 16px' }}>
                <ListInput
                  inputId="onboarding-age-years"
                  label="Tuổi (năm)"
                  type="number"
                  value={ageYears}
                  onInput={(e) => setAgeYears((e.target as HTMLInputElement).value)}
                />
                <ListInput
                  inputId="onboarding-height-cm"
                  label="Chiều cao (cm)"
                  type="number"
                  value={heightCm}
                  onInput={(e) => setHeightCm((e.target as HTMLInputElement).value)}
                />
                <ListInput
                  inputId="onboarding-weight-kg"
                  label="Cân nặng hiện tại (kg)"
                  type="number"
                  step="0.1"
                  value={weightKg}
                  onInput={(e) => setWeightKg((e.target as HTMLInputElement).value)}
                />
                <ListInput
                  inputId="onboarding-target-weight-kg"
                  label="Cân nặng mục tiêu (kg)"
                  type="number"
                  step="0.1"
                  value={targetWeightKg}
                  onInput={(e) => setTargetWeightKg((e.target as HTMLInputElement).value)}
                />
                <ListInput
                  inputId="onboarding-body-fat"
                  label="Body Fat % (0 nếu chưa đo)"
                  type="number"
                  step="0.5"
                  placeholder="Để trống để tự ước tính"
                  value={bodyFatPct}
                  onInput={(e) => setBodyFatPct((e.target as HTMLInputElement).value)}
                />
                <ListInput
                  inputId="onboarding-daily-steps"
                  label="Bước đi bộ / ngày"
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
                    max={NUTRITION_CONSTANTS.MAX_WORKOUTS_PER_WEEK}
                    round
                    onStepperChange={(val) => setWorkoutsPerWeek(Number(val))}
                  />
                </ListItem>
              </List>

              <div className="fm-onboarding-actions">
                <button type="button" className="fm-btn-primary" onClick={goNextFromStep2}>
                  Tiếp tục
                </button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="fm-onboarding-step">
              <div className="fm-onboarding-header-row">
                <button
                  type="button"
                  className="fm-icon-btn"
                  aria-label="Quay lại bước 2"
                  onClick={goBack}
                >
                  <ChevronLeftIcon size={18} />
                </button>
                <div>
                  <h1 className="fm-onboarding-heading">Cấu trúc bữa ăn & Phong cách</h1>
                  <p className="fm-onboarding-caption">
                    Chọn nhịp ăn uống phù hợp nhất để MealPilot sinh thực đơn tuần đầu tiên.
                  </p>
                </div>
              </div>

              <div className="fm-onboarding-field-label" style={{ marginTop: '6px' }}>
                Số bữa ăn mỗi ngày
              </div>
              <div className="fm-onboarding-choice-stack">
                {MEAL_STRUCTURE_OPTIONS.map((opt) => {
                  const active = mealStructure === opt.value;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`fm-onboarding-choice-card ${active ? 'is-active' : ''}`}
                      onClick={() => setMealStructure(opt.value)}
                    >
                      <div className="fm-onboarding-choice-title">{opt.label}</div>
                      <div className="fm-onboarding-choice-sub">{opt.slotsSummary}</div>
                    </button>
                  );
                })}
              </div>

              <div className="fm-onboarding-field-label" style={{ marginTop: '14px' }}>
                Phong cách nấu ưa thích
              </div>
              <div className="fm-onboarding-style-grid">
                {COOKING_FILTERS.map((opt) => {
                  const active = cookingStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`fm-onboarding-style-pill ${active ? 'is-active' : ''}`}
                      onClick={() => setCookingStyle(opt.id)}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="fm-onboarding-summary-card tabular-nums">
                <div>
                  Mục tiêu: <strong>{previewPlan.targetCalories} kcal/ngày</strong>
                </div>
                <div style={{ marginTop: '4px', fontSize: '12px', color: 'var(--fm-text-muted)' }}>
                  {previewPlan.proteinGrams}g Đạm / {previewPlan.carbsGrams}g Tinh bột / {previewPlan.fatGrams}g Chất béo
                </div>
              </div>

              <div className="fm-onboarding-actions">
                <button type="button" className="fm-btn-primary" onClick={finishOnboarding}>
                  Tạo thực đơn & Bắt đầu
                </button>
              </div>
            </section>
          )}
        </div>
      </Page>
    </View>
  );
}

export default OnboardingFlow;
