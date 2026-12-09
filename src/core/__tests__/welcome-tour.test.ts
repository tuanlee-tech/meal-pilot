import { describe, expect, it } from 'vitest';
import {
  createDefaultAppState,
  hydratePersistedAppState,
} from '../../storage/app-storage';
import { resolveInitialCloudSyncDecision } from '../cloud-sync';
import {
  WELCOME_TOUR_STEPS,
  isLastWelcomeTourStep,
  nextWelcomeTourStep,
  shouldShowWelcomeTour,
} from '../welcome-tour';

describe('welcome-tour core state machine', () => {
  it('hiển thị Tour làm quen cho người dùng mới vừa hoàn tất onboarding và chưa xem tour', () => {
    expect(
      shouldShowWelcomeTour({
        onboardingCompleted: true,
        welcomeTourCompleted: false,
      }),
    ).toBe(true);
  });

  it('không hiển thị Tour làm quen khi người dùng đã xem hoặc đã bỏ qua', () => {
    expect(
      shouldShowWelcomeTour({
        onboardingCompleted: true,
        welcomeTourCompleted: true,
      }),
    ).toBe(false);
  });

  it('không tự động hiển thị Tour làm quen cho người dùng cũ thiếu cờ tour', () => {
    expect(
      shouldShowWelcomeTour({
        onboardingCompleted: true,
      }),
    ).toBe(false);
  });

  it('không hiển thị Tour làm quen khi chưa hoàn tất onboarding', () => {
    expect(
      shouldShowWelcomeTour({
        onboardingCompleted: false,
        welcomeTourCompleted: false,
      }),
    ).toBe(false);
    expect(
      shouldShowWelcomeTour({
        onboardingCompleted: false,
      }),
    ).toBe(false);
  });

  it('định nghĩa đúng 4 bước theo thứ tự tab của BottomDock và không chứa ký tự nhiễu', () => {
    expect(WELCOME_TOUR_STEPS).toHaveLength(4);
    expect(WELCOME_TOUR_STEPS.map((s) => [s.tabKey, s.title])).toEqual([
      ['dashboard', 'Hôm nay'],
      ['mealplan', 'Thực đơn'],
      ['grocery', 'Mua sắm'],
      ['wallet', 'Tài khoản'],
    ]);
    for (const step of WELCOME_TOUR_STEPS) {
      expect(step.description.trim().length).toBeGreaterThan(0);
      expect(step.description).not.toMatch(/[•·→↗✓]/);
      expect(step.title).not.toMatch(/[•·→↗✓]/);
    }
  });

  it('chuyển bước và kiểm tra bước cuối chính xác trong phạm vi 0..3', () => {
    expect(nextWelcomeTourStep(0)).toBe(1);
    expect(nextWelcomeTourStep(1)).toBe(2);
    expect(nextWelcomeTourStep(2)).toBe(3);
    expect(nextWelcomeTourStep(3)).toBe(3);

    expect(isLastWelcomeTourStep(0)).toBe(false);
    expect(isLastWelcomeTourStep(1)).toBe(false);
    expect(isLastWelcomeTourStep(2)).toBe(false);
    expect(isLastWelcomeTourStep(3)).toBe(true);
  });
});

describe('welcome-tour storage hydration & cloud sync', () => {
  it('khởi tạo mặc định welcomeTourCompleted = false cho người dùng mới', () => {
    const fresh = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    expect(fresh.welcomeTourCompleted).toBe(false);
  });

  it('coi người dùng cũ có onboardingCompleted === true nhưng thiếu cờ tour là đã xem', () => {
    const legacyRaw = {
      ...createDefaultAppState(new Date('2026-12-09T00:00:00.000Z')),
      onboardingCompleted: true,
    } as Record<string, unknown>;
    delete legacyRaw.welcomeTourCompleted;

    const hydrated = hydratePersistedAppState(legacyRaw);
    expect(hydrated).not.toBeNull();
    expect(hydrated!.welcomeTourCompleted).toBe(true);
    expect(shouldShowWelcomeTour(hydrated!)).toBe(false);
  });

  it('coi dữ liệu rất cũ thiếu cả onboardingCompleted lẫn welcomeTourCompleted nhưng có dữ liệu người dùng là đã xem tour', () => {
    const base = createDefaultAppState(new Date('2026-12-09T00:00:00.000Z'));
    const veryOldRaw = {
      ...base,
      profile: { ...base.profile, weightKg: 73 },
    } as Record<string, unknown>;
    delete veryOldRaw.onboardingCompleted;
    delete veryOldRaw.welcomeTourCompleted;

    const hydrated = hydratePersistedAppState(veryOldRaw);
    expect(hydrated).not.toBeNull();
    expect(hydrated!.onboardingCompleted).toBe(true);
    expect(hydrated!.welcomeTourCompleted).toBe(true);
    expect(shouldShowWelcomeTour(hydrated!)).toBe(false);
  });

  it('giữ welcomeTourCompleted = false khi onboardingCompleted === false và thiếu cờ tour', () => {
    const newUserRaw = {
      ...createDefaultAppState(new Date('2026-12-09T00:00:00.000Z')),
      onboardingCompleted: false,
    } as Record<string, unknown>;
    delete newUserRaw.welcomeTourCompleted;

    const hydrated = hydratePersistedAppState(newUserRaw);
    expect(hydrated).not.toBeNull();
    expect(hydrated!.welcomeTourCompleted).toBe(false);
  });

  it('giữ nguyên welcomeTourCompleted = false khi người dùng vừa hoàn tất onboarding nhưng chưa xem tour', () => {
    const pendingTourRaw = {
      ...createDefaultAppState(new Date('2026-12-09T00:00:00.000Z')),
      onboardingCompleted: true,
      welcomeTourCompleted: false,
    };

    const hydrated = hydratePersistedAppState(pendingTourRaw);
    expect(hydrated).not.toBeNull();
    expect(hydrated!.welcomeTourCompleted).toBe(false);
    expect(shouldShowWelcomeTour(hydrated!)).toBe(true);
  });

  it('gộp trạng thái welcomeTourCompleted từ Chế độ Khách lên Tài khoản người dùng khi đồng bộ', () => {
    const guestState = {
      ...createDefaultAppState(new Date('2026-12-09T00:00:00.000Z')),
      onboardingCompleted: true,
      welcomeTourCompleted: true,
    };

    const decision = resolveInitialCloudSyncDecision({
      remote: null,
      localUserState: null,
      localMeta: { dirty: false, lastSyncedAt: null, localUpdatedAt: null },
      guestState,
      allowGuestMerge: true,
    });

    expect(decision.action).toBe('merge_guest_to_cloud');
    if (decision.action === 'merge_guest_to_cloud') {
      expect(decision.state.welcomeTourCompleted).toBe(true);
    }
  });
});
